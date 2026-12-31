import { useEffect, useMemo, useRef } from "react";
import * as T from "three";
import { useFrame } from "@react-three/fiber";
import { useTexture } from "@react-three/drei";
import { placeLabel } from "./labels";
import { showPhase } from "./ViewDial";
import { Halo } from "./Galaxy";
import { Dust } from "./SkyDust";
import {
  spin,
  tilt,
  stormNormal,
  jupiterFragment,
  projectWinds,
} from "./jupiter";
import { byId } from "./catalog";
import { bodySize, cloudStep, location, type Sim } from "./sim";

import {
  planets,
  surfaceVertex,
  rockFragment,
  cloudFragment,
  distantFragment,
  ringFragment,
  ringShadow,
  narrowRings,
} from "./planets";
import { starFragment, prominence } from "./stars";

const stars = ["sun", "sirius", "vega", "betel", "polaris", "proxima"];
const vertical = new T.Vector3(0, 1, 0);
const dawn = new T.Vector3(-0.35, 0.88, -0.84);
const earthFragment = `
uniform sampler2D base,cloud,night,relief,sea;
uniform float time,sunrise,fillLight;
uniform vec3 sunDirection;
varying vec3 n,local,eye,localLight;
varying vec2 coord;
void main(){
 vec3 N=normalize(n), V=normalize(eye);
 float edge=clamp(1.-dot(V,N),0.,1.);
 vec3 f=texture2D(base,coord).rgb;
 vec3 L=sunDirection;
 float facing=dot(N,L);

  float day=mix(smoothstep(-.085,.14,facing),1.,fillLight);
  float light=mix(day*(.12+.94*pow(max(facing,0.),.65)),.94-.32*edge*edge,fillLight);
  vec3 c=pow(f,vec3(2.1))*(vec3(.032,.046,.072)+light*1.35);
   // Differential advection and a second, faster high cloud deck.
   float wind=.0012+.00065*cos(18.*coord.y);
   vec2 at=vec2(fract(coord.x+time*wind),coord.y);
   vec2 cirrusUV=vec2(fract(coord.x+.38+time*.0026),coord.y);
   float clouds=textureGrad(cloud,at,dFdx(coord),dFdy(coord)).r;
   float cirrus=textureGrad(cloud,cirrusUV,dFdx(coord),dFdy(coord)).r;
   clouds+=.18*cirrus*cirrus*(1.-clouds);
   // Follow sunlight to a spherical cloud shell. Shadows grow at grazing angles.
   vec3 p=normalize(local), east=normalize(vec3(p.z,0.,-p.x)), north=cross(p,east);
   float mu=max(0.,facing);
   float travel=sqrt(mu*mu+.006)-mu;
   vec2 shift=vec2(dot(localLight,east)/max(.08,length(p.xz)),2.*dot(localLight,north))*travel/6.2831853;
   vec2 shadowUV=vec2(fract(at.x+shift.x),at.y+shift.y);
   float shade=textureGrad(cloud,shadowUV,dFdx(coord),dFdy(coord)).r;
   vec2 bump=texture2D(relief,coord).rg-.5;
   float ocean=texture2D(sea,coord).r;
   vec3 H=normalize(V+L);
   float spec=pow(max(0.,dot(H,N)),85.)*ocean*smoothstep(0.,.14,mu);
   float slope=dot(bump,vec2(dot(localLight,east),dot(localLight,north)));
   c*=1.+clamp(slope*1.8,-.38,.38)*day*(1.-ocean);
   c=c*vec3(.86,1.,1.19)+vec3(.005,.042,.13)*ocean*light+vec3(1.,.87,.68)*spec*(.42+edge)*(1.-fillLight);
   c*=1.-.60*shade*day*(1.-.87*fillLight);
   // A short second sample lights the sunward edge of thick cloud banks.
   float rimCloud=textureGrad(cloud,vec2(fract(at.x+.32*shift.x),at.y+.32*shift.y),dFdx(coord),dFdy(coord)).r;
   float reliefCloud=clamp(.85*(clouds-rimCloud),-.26,.24)*(1.-fillLight);
   float dusk=exp(-abs(facing)*13.)*(1.-fillLight);
   vec3 sunlight=mix(vec3(1.,.99,.98),vec3(1.,.42,.16),dusk);
   c=mix(c,vec3(.002,.006,.015)+sunlight*(light*(1.+reliefCloud)+.1*dusk),clamp(pow(clouds,1.32)*1.3,0.,1.));
   vec3 city=texture2D(night,coord).rgb;
   c+=city*city*vec3(3.1,1.82,.74)*(1.-day)*(1.-.65*clouds);
   // Roll highlights off smoothly so the polar caps retain texture.
   vec3 highlights=max(c-.63,0.);
   c=min(c,vec3(.63))+.34*(1.-exp(-highlights/.34));
   c+=vec3(.04,.3,1.)*pow(edge,3.)*(.048+1.48*day)*(1.-.58*fillLight);
   c+=vec3(.79,.96,1.)*pow(edge,10.)*day*(1.-.80*fillLight);
   c+=vec3(1.,.25,.042)*pow(edge,3.)*dusk*(.44+sunrise);

 gl_FragColor=vec4(c,1.);
 #include <colorspace_fragment>
}`;
const atmosphere = `
varying vec3 n,eye;
uniform vec3 sunDirection,scatter;
uniform float strength,fillLight;
void main(){
 vec3 V=normalize(eye), N=normalize(n);
 float depth=clamp(-dot(N,V)/.319,0.,1.);
 vec3 tangent=normalize(N-dot(N,V)*V);
 float light=smoothstep(-.18,.48,dot(tangent,sunDirection));
 light=mix(light,.57,fillLight);
 float forward=pow(max(0.,dot(-V,sunDirection)),6.);
 gl_FragColor=vec4(scatter*(.04+light*(1.85+2.*forward)),strength*pow(depth,4.));
 #include <colorspace_fragment>
}`;
// Billboard coordinates follow the apparent radius of the sphere, even at close zoom.
function Corona({ sim, r, color }: { sim: Sim; r: number; color: string }) {
  const mesh = useRef<T.Mesh>(null!);
  const material = useRef<T.ShaderMaterial>(null!);
  const work = useMemo(
    () => ({ q: new T.Quaternion(), v: new T.Vector3() }),
    [],
  );
  const cloud = useTexture("/cloud.webp");
  const uniforms = useMemo(
    () => ({
      tint: { value: new T.Color(color) },
      time: { value: 0 },
      cloud: { value: cloud },
    }),
    [color, cloud],
  );
  useFrame(({ camera }) => {
    const m = mesh.current;
    m.parent!.getWorldQuaternion(work.q);
    m.quaternion.copy(work.q.invert()).multiply(camera.quaternion);
    const d = m.getWorldPosition(work.v).distanceTo(camera.position);
    m.scale.setScalar(
      (3.65 * r) / Math.sqrt(1 - Math.min(0.65, (r * r) / (d * d))),
    );
    material.current.uniforms.time.value = sim.t;
  });
  return (
    <mesh ref={mesh}>
      <planeGeometry />
      <shaderMaterial
        ref={material}
        uniforms={uniforms}
        transparent
        depthWrite={false}
        blending={T.AdditiveBlending}
        vertexShader={`varying vec2 p; void main(){p=position.xy*3.65;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`}
        fragmentShader={`varying vec2 p;uniform float time;uniform vec3 tint;uniform sampler2D cloud;
   void main(){
    float radius=length(p);
    float d=radius-1.;
    if(d<-.02||d>.81)discard;
    vec2 a=p/radius;
    float warp=texture2D(cloud,a*.36+.5+time*.001).r;
    vec2 uv=(a+.1*d+.06*warp)*.42+.5;
    float ray=texture2D(cloud,uv+.03*vec2(cos(time*.17),sin(time*.17))).r;
    float filaments=pow(.4+ray*.94,4.);
    float fall=exp(-max(0.,d)*(11.+24.*warp));
    float light=fall*filaments*.53+.42*exp(-max(0.,d)*78.)+.104*exp(-max(0.,d)*5.3);
    gl_FragColor=vec4(tint,light*(1.-smoothstep(.5,.81,d)));
   }`}
      />
    </mesh>
  );
}
export function Globe({
  id,
  sim,
  select,
}: {
  id: string;
  sim: Sim;
  select: (id: string, quick?: boolean) => void;
}) {
  const b = byId[id],
    r = bodySize(id, sim.solar),
    isStar = b.kind === "恒星";
  const root = useRef<T.Group>(null!),
    surface = useRef<T.Mesh>(null!),
    hit = useRef<T.Mesh>(null!);
  const earth = id === "earth",
    moon = id === "moon";
  const selected = sim.selected === id;
  const terrain = moon || id === "mercury" || id === "mars";
  const planet = planets[id];
  const res = selected ? [1024, 2048, 4096, 4096][sim.quality] : 512;
  const jupiter = id === "jupiter" && selected;
  const fragment = isStar
    ? starFragment
    : earth
      ? earthFragment
      : !selected
        ? distantFragment
        : jupiter
          ? jupiterFragment
          : terrain
            ? rockFragment
            : cloudFragment;
  const path = (name: string, limit = 4096) =>
    "/assets/planets/" + name + "-" + Math.min(res, limit) + ".webp";
  // Load only the maps a surface uses. Reuse one noise texture for all stars.
  const noise = useTexture("/cloud.webp");
  const [base, extra, lights, height, water] = useTexture([
    jupiter
      ? "/assets/planets/jupiter-opal-" +
        [1024, 2048, 3600, 3600][sim.quality] +
        ".webp"
      : isStar && id !== "sun"
        ? "/cloud.webp"
        : path(id, ["uranus", "neptune"].includes(id) ? 2048 : 4096),
    ...(earth
      ? [
          path("clouds"),
          path("night"),
          path("normal", 2048),
          path("ocean", 2048),
        ]
      : moon && selected
        ? [path("elevation")]
        : terrain && selected
          ? [path(id + "-height")]
          : isStar && selected
            ? ["/assets/planets/granules.webp"]
            : id === "saturn"
              ? ["/assets/planets/rings-2048.webp"]
              : []),
  ]);
  // The loader caches decoded maps. Release the full-size GPU copies
  // on departure, keeping the shared sky and granulation maps alive.
  useEffect(() => {
    if (!selected || isStar) return;
    return () => {
      for (const map of [base, extra, lights, height, water]) map?.dispose();
    };
  }, [selected, isStar, base, extra, lights, height, water]);
  const cloud = earth ? extra : noise,
    night = lights ?? noise,
    relief = terrain ? (extra ?? noise) : (height ?? noise),
    sea = water ?? noise;
  const u = useMemo(
    () => ({
      fillLight: { value: 0 },
      style: { value: stars.indexOf(id) },
      granules: { value: extra ?? noise },
      study: { value: 0 },
      moon: { value: moon },
      mars: { value: id === "mars" },
      venus: { value: id === "venus" },
      saturn: { value: id === "saturn" },
      uranus: { value: id === "uranus" },
      reliefScale: { value: moon ? 0.051 : id === "mars" ? 0.03 : 0.024 },
      base: { value: base },
      sunDirection: { value: new T.Vector3() },
      cloud: { value: cloud },
      night: { value: night },
      relief: { value: relief },
      sea: { value: sea },
      rings: { value: extra ?? noise },
      time: { value: 0 },
      sunrise: { value: 0 },
    }),
    [id, selected, moon, noise, base, extra, cloud, night, relief, sea],
  );
  const atmosphereMaterial = useRef<T.ShaderMaterial>(null);
  const ringMaterial = useRef<T.ShaderMaterial>(null);
  const companion = useRef<T.Group>(null);
  const project = useMemo(() => new T.Vector3(), []);
  const orbitAxis = useMemo(() => new T.Vector3(), []);
  const normal = useMemo(() => new T.Vector3(), []);
  useFrame(({ camera, size }) => {
    const obj = root.current;
    location(id, sim, obj.position);
    // Keep the camera path clear while the opening shot pulls back.
    obj.visible =
      !sim.intro || !sim.solar || earth || moon || sim.introTime > 3.35;
    if (!obj.visible) return;
    const uniforms = (surface.current.material as T.ShaderMaterial).uniforms;
    obj.getWorldPosition(project);
    const study = selected && sim.study;
    const film = sim.intro || sim.tour || sim.storm;
    const sunrise = !earth
      ? 0
      : sim.intro
        ? 1 - T.MathUtils.smoothstep(sim.introTime, 0, 2.5)
        : sim.tour && sim.chapter === 0
          ? 1 - T.MathUtils.smoothstep(sim.tourTime, 0.2, 5.4)
          : 0;
    const elapsed = selected ? sim.t - sim.focusStart : sim.t;
    const sun = uniforms.sunDirection.value as T.Vector3;
    const fullLight = selected && !film && sim.fullLight;
    uniforms.fillLight.value = fullLight ? 1 : 0;
    if (!isStar) {
      // Both modes start in world space. Transform once for all material layers.
      if (!selected || (!film && sim.sunAngle === null)) {
        sun.copy(project).negate();
      } else {
        if (terrain)
          sun.set(-0.82, 0.38, study ? (id === "mars" ? 0.32 : 0.045) : 0.72);
        else if (id === "saturn") sun.set(-0.88, study ? 0.615 : 0.216, 0.55);
        else if (jupiter) sun.set(-0.76, 0.45, 0.6);
        else sun.set(-0.84, earth ? 0.34 : 0.42, earth ? 0.42 : 0.68);
        if (sunrise) sun.lerp(dawn, sunrise);
        // A slowly advancing model Sun preserves a useful opening phase.
        // The "follow" option above uses the orbit's actual position instead.
        if (!film && !fullLight) {
          orbitAxis.set(0, 0, 1).transformDirection(obj.parent!.matrixWorld);
          sun.applyAxisAngle(orbitAxis, elapsed * (moon ? 0.045 : 0.022));
        }
        if (!film && sim.sunAngle)
          sun.applyAxisAngle(vertical, T.MathUtils.degToRad(sim.sunAngle));
      }
      sun.transformDirection(camera.matrixWorldInverse);
      // R3F shallow-copies uniform wrappers. Vectors keep their identity,
      // but primitive uniforms must be updated on each material.
      if (atmosphereMaterial.current)
        atmosphereMaterial.current.uniforms.fillLight.value =
          uniforms.fillLight.value;
      if (ringMaterial.current)
        ringMaterial.current.uniforms.fillLight.value =
          uniforms.fillLight.value;
      if (selected && !film) showPhase(sun);
    }
    uniforms.study.value = study ? 1 : 0;
    if (companion.current) {
      const phase = elapsed * 0.042;
      companion.current.position.set(
        r * 1.48 * Math.cos(phase),
        r * 0.43 * Math.sin(phase + 0.45),
        r * 1.46 * Math.sin(phase),
      );
    }
    if (id === "polaris")
      obj.scale.setScalar(1 + 0.065 * Math.sin(elapsed * 1.4));
    uniforms.time.value = elapsed;
    uniforms.sunrise.value = sunrise;
    if (jupiter) {
      uniforms.time.value =
        elapsed + sim.cloudOffset + (sim.later ? cloudStep : 0);
    }
    surface.current.rotation.y = jupiter
      ? spin(sim)
      : planet
        ? planet.phase + elapsed * planet.speed
        : earth
          ? elapsed * 0.041 - 1.87
          : elapsed * (id === "vega" ? 0.23 : 0.043);
    if (selected && !isStar && !jupiter)
      surface.current.rotation.y += sim.manualSpin;
    if (jupiter) {
      if (sim.storm && sim.winds) projectWinds(surface.current, camera, size);
      const pin = document.getElementById("storm-pin");
      if (pin) {
        const point = surface.current.localToWorld(stormNormal(normal));
        const visible =
          point.sub(project).dot(project.subVectors(camera.position, project)) >
          r * r;
        surface.current.localToWorld(stormNormal(point)).project(camera);
        const x = (1 + point.x) * size.width * 0.5,
          y = (1 - point.y) * size.height * 0.5;
        pin.style.visibility =
          visible && point.z < 1 && x > 20 && y > 65 && y < size.height - 40
            ? "visible"
            : "hidden";
        pin.style.transform = "translate3d(" + x + "px," + y + "px,0)";
        obj.getWorldPosition(project);
      }
    }
    const d = project.distanceTo(camera.position);
    hit.current.scale.setScalar(
      Math.max(
        r * 1.08,
        (d * 0.46 * (size.width < 700 ? 22 : 17)) / size.height,
      ),
    );
    project.project(camera);
    const el = document.getElementById("tag-" + id);
    if (el) {
      const x = ((project.x + 1) * size.width) / 2,
        y = ((1 - project.y) * size.height) / 2;
      const radius = (r * size.height) / (d * 0.46);
      const show =
        !sim.clean &&
        !sim.tour &&
        !sim.intro &&
        project.z < 1 &&
        project.z > 0 &&
        x > 12 &&
        x < size.width - 24 &&
        y > 74 &&
        y < size.height - 86 &&
        (!sim.selected || sim.hover === id) &&
        d > r * (sim.solar ? 8 : 20);
      el.style.visibility = show ? "visible" : "hidden";
      if (show) placeLabel(el, id, x, y, radius, size.width, size.height, sim);
    }
  });
  return (
    <group ref={root}>
      <mesh
        ref={hit}
        onPointerOver={(e) => {
          e.stopPropagation();
          sim.hover = id;
          document.body.dataset.hover = id;
          document.getElementById("tag-" + id)?.classList.add("hot");
        }}
        onPointerOut={() => {
          if (sim.hover === id) {
            sim.hover = "";
            delete document.body.dataset.hover;
          }
          document.getElementById("tag-" + id)?.classList.remove("hot");
        }}
        onClick={(e) => {
          e.stopPropagation();
          if (!selected && !sim.intro && !sim.tour && e.delta < 6)
            select(id, e.nativeEvent.detail > 1);
        }}
        onDoubleClick={(e) => {
          e.stopPropagation();
          if (!selected && !sim.intro && !sim.tour) select(id, true);
        }}
      >
        <sphereGeometry args={[1, 16, 12]} />
        <meshBasicMaterial colorWrite={false} depthWrite={false} />
      </mesh>
      <group
        scale={r}
        rotation={
          jupiter
            ? tilt
            : (planet?.tilt ?? [id === "vega" ? 0.9 : 0.66, 0, 0.07])
        }
      >
        <mesh
          ref={surface}
          scale-y={id === "vega" ? 0.79 : (planet?.pole ?? 1)}
        >
          <sphereGeometry
            args={[
              1,
              selected ? (terrain && !sim.low ? 384 : 192) : 48,
              selected ? (terrain && !sim.low ? 256 : 128) : 32,
            ]}
          />
          <shaderMaterial
            key={selected ? "close" : "orbit"}
            defines={selected && terrain ? { TERRAIN: 1 } : {}}
            vertexShader={surfaceVertex}
            fragmentShader={fragment}
            uniforms={u}
          />
          {selected && !sim.study && (id === "sun" || id === "proxima") && (
            <group rotation-z={id === "sun" ? 0.24 : -0.37}>
              <Dust
                sim={sim}
                count={sim.low ? 3500 : 8800}
                trajectory={prominence}
              />
            </group>
          )}
          {earth && selected && !sim.fullLight && (
            <Dust
              sim={sim}
              sun={u.sunDirection.value}
              count={sim.low ? 4200 : 12000}
              trajectory={`
                float a=TAU*s.x;
                float wave=sin(6.*a+.47*time)+.28*sin(18.*a-time*.28);
                float lat=sign(s.y-.5)*(1.11+.028*wave+.05*(fract(s.y*2.)-.5));
                vec3 dir=vec3(cos(lat)*cos(a),sin(lat),cos(lat)*sin(a));
                float ribbon=.54+.46*cos(a*5.+time*.65+wave);
                p=dir*(1.005+s.z*(.026+.039*ribbon));
                vec3 light=normalize(transpose(normalMatrix)*sunDirection);
                float night=1.-smoothstep(-.36,.04,dot(dir,light));
                diameter=${sim.low ? ".05" : ".032"};
                vec3 color=mix(vec3(.03,1.,.55),vec3(.34,.31,1.),s.z*s.z);
                tint=vec4(color,.011*night*ribbon*ribbon*(1.-s.z));
              `}
            />
          )}
        </mesh>
        {(earth || (selected && planet && !moon && id !== "mercury")) && (
          <mesh scale={[1.055, 1.055 * (planet?.pole ?? 1), 1.055]}>
            <sphereGeometry args={[1, 192, 128]} />
            <shaderMaterial
              ref={atmosphereMaterial}
              uniforms={{
                scatter: {
                  value: earth
                    ? new T.Color(0.085, 0.44, 1.3)
                    : new T.Color(b.color),
                },
                strength: { value: earth ? 1 : id === "mars" ? 0.14 : 0.29 },
                sunDirection: u.sunDirection,
                fillLight: u.fillLight,
              }}
              side={T.BackSide}
              transparent
              depthWrite={false}
              blending={T.AdditiveBlending}
              vertexShader={surfaceVertex}
              fragmentShader={atmosphere}
            />
          </mesh>
        )}
        {(id === "saturn" || (id === "uranus" && selected)) && (
          <mesh rotation-x={Math.PI / 2}>
            <ringGeometry
              args={id === "saturn" ? [1.21, 2.29, 384] : [1.59, 2.07, 384]}
            />
            <shaderMaterial
              ref={ringMaterial}
              transparent
              depthWrite={false}
              side={T.DoubleSide}
              vertexShader={surfaceVertex}
              uniforms={{
                rings: { value: extra ?? noise },
                sunDirection: u.sunDirection,
                fillLight: u.fillLight,
              }}
              fragmentShader={id === "saturn" ? ringFragment : narrowRings}
            />
          </mesh>
        )}
        {id === "saturn" && sim.selected === id && !sim.fullLight && (
          <Dust
            sim={sim}
            texture={extra}
            sun={u.sunDirection.value}
            prelude={ringShadow}
            count={sim.low ? 4500 : 19500}
            trajectory={`
          float r=1.17+s.x*1.17;
          float a=TAU*s.y+time*.32/pow(r,1.5);
          p=vec3(r*cos(a),.009*(s.z-.5),r*sin(a));
          vec4 ice=texture2D(image,vec2(s.x,.5));
          float scale=length(modelViewMatrix[0].xyz);
          float dist=length(modelViewMatrix[3].xyz)/scale;
          diameter=.003+.014*pow(s.z,6.);
          vec3 light=transpose(normalMatrix)*sunDirection;
          float lit=ringLight(p.xzy,light.xzy);
          float glint=pow(max(0.,sin(127.*a+time*1.8)),18.);
          tint=vec4(ice.rgb*(.06+lit*(1.+1.5*glint)),ice.a*smoothstep(.034,.042,abs(r-1.986))*(1.-smoothstep(3.,10.,dist)));
        `}
          />
        )}
      </group>
      {sim.selected === id && id === "sirius" && (
        <group scale={r} ref={companion}>
          <mesh>
            <sphereGeometry args={[0.055, 32, 24]} />
            <meshBasicMaterial color="#eef8ff" />
          </mesh>
          <Halo color="#9fdcff" size={0.52} opacity={0.95} />
        </group>
      )}
      {isStar && (
        <Halo
          color={b.color}
          size={r * (sim.selected === id || sim.solar ? 5 : 11)}
          opacity={selected ? 0.21 : 0.8}
        />
      )}
      {isStar &&
        id !== "vega" &&
        !(selected && sim.study) &&
        (sim.solar || sim.selected === id) && (
          <Corona r={r} sim={sim} color={b.color} />
        )}
      {selected && !planet && (
        <Halo
          color={isStar ? b.color : "#51beff"}
          size={r * 4.6}
          opacity={isStar ? 0.24 : 0.08}
        />
      )}
    </group>
  );
}
