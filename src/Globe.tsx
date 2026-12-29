import { useMemo, useRef } from "react";
import * as T from "three";
import { useFrame } from "@react-three/fiber";
import { useTexture } from "@react-three/drei";
import { placeLabel } from "./labels";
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

const styles = [
  "sun",
  "sirius",
  "vega",
  "betel",
  "polaris",
  "proxima",
  "mercury",
  "venus",
  "mars",
  "saturn",
  "uranus",
  "neptune",
];
const vert = `
varying vec3 n,local,eye,localLight;
varying vec2 coord;
void main(){
 local=position; n=normalMatrix*normal; coord=uv;
 localLight=normalize((inverse(modelMatrix)*vec4(-.84,.49,.47,0.)).xyz);
 vec4 view=modelViewMatrix*vec4(position,1.);
 eye=-view.xyz;
 gl_Position=projectionMatrix*view;
}`;
const frag = `
uniform sampler2D base,cloud,night,relief,sea,rings;
varying vec3 localLight;
uniform vec3 tint;
uniform float kind,time,sunrise;
uniform int style;
uniform vec3 sunDirection;
varying vec3 n,local,eye;
varying vec2 coord;
// Triplanar sampling keeps convective features continuous at the poles.
float plasma(vec3 p,float k){
 vec3 w=pow(abs(p),vec3(4.));
 w/=dot(w,vec3(1.));
 vec3 q=p*k+vec3(.5)+.014*sin(p.zxy*9.+time*.26);
 q=abs(fract(q*.5)*2.-1.);
 return dot(w,vec3(texture2D(cloud,q.yz).r,texture2D(cloud,q.xz).r,texture2D(cloud,q.xy).r));
}
void main(){
 vec3 N=normalize(n), V=normalize(eye);
 float edge=clamp(1.-dot(V,N),0.,1.);
 vec3 f=texture2D(base,coord).rgb;
 vec3 L=normalize(mix(sunDirection,vec3(-.35,.88,-.84),sunrise));
 float facing=dot(N,L);
 vec3 c;
 if(kind==0.){
  vec3 p=normalize(local);
  float cells=plasma(p,style==3?.27:1.1);
  float fine=plasma(p,3.7);
  float heat=.42+.82*cells+.52*fine;
  c=tint*heat;
  if(style==0){
   float spots=length(p-vec3(-.32,-.24,.916))-.12*cells;
   float granules=.08+.73*f.r*f.r+.39*fine+.85*(f.r-textureLod(base,coord,3.).r);
   c=vec3(1.37,.34,.038)*granules*granules+vec3(.08,.047,.011)*f.g;
   c*=.22+.78*smoothstep(.0,.055,spots);
  }else if(style==1){
   c=vec3(.5,.73,1.07)*(.16+.65*heat*heat);
  }else if(style==2){
   c=mix(vec3(.26,.48,.93),vec3(1.,1.14,1.32),abs(p.y))*(.65+.45*heat);
  }else if(style==3){
   float convection=.68+.27*sin(7.*p.x+cells*6.+time*.19)*cos(6.*p.y+time*.13)+.51*cells;
   float dust=smoothstep(.0,.65,-p.y+.5*p.x+cells-.53);
   c=vec3(1.22,.235,.042)*heat*convection*convection*(1.-.79*dust);
  }else if(style==4){
   c=vec3(1.05,.74,.39)*heat*(.78+.2*sin(time*1.4));
  }else{
   float flare=exp(-21.*length(p-normalize(vec3(.47,.16,.86))))*(.4+2.*pow(.5+.5*cos(.94*time),6.));
   c=vec3(.92,.084,.032)*heat*heat+vec3(2.,1.2,.8)*flare;
  }
  c*=1.-.62*edge;
  c+=tint*.3*pow(edge,12.);
 } else {
  if (kind==2.||style==6||style==8){
   // Surface gradient in view space. The Moon uses LOLA elevation; other relief is illustrative.
   float h=kind==2.?texture2D(relief,coord).r:dot(f,vec3(.3,.55,.15));
   vec3 dx=dFdx(-eye),dy=dFdy(-eye);
   vec3 tx=cross(dy,N),ty=cross(N,dx);
   vec3 slope=(tx*dFdx(h)+ty*dFdy(h))/max(1.e-9,abs(dot(dx,tx)));
   facing=dot(L,normalize(N-slope*length(eye)*(kind==2.?.0018:.00067)));
   f+=.48*(f-textureLod(base,coord,2.7).rgb);
   f=max(f,vec3(.01));
   if(kind==2.) f*=vec3(.86,.88,.91);
  }
  if(style==7||style>=9){
   float lat=coord.y;
   float flow=time*(style==7?-.004:.002)*(.8+.2*sin(lat*29.));
   vec2 uv=vec2(fract(coord.x-flow),lat);
   float haze=texture2D(cloud,vec2(uv.x,lat*1.8-.4)).r;
   float stripe=sin(290.*lat+2.*haze)*.026+sin(93.*lat+.7*haze)*.05;
   if(style==7){
     uv.y+=.013*sin(16.*lat+uv.x*12.566+time*.16);
     f=texture2D(base,uv).rgb*(.94+.21*haze);
   }else if(style==9) f*=.88+stripe*.84;
   else if(style==10) f*=vec3(.78,.98,1.01)*(1.+stripe*.45+.1*smoothstep(.68,.85,lat));
   else{
     vec2 d=vec2(fract(uv.x-.22+.5)-.5,lat-.49)*vec2(29.,28.);
     float storm=length(d);
     f=texture2D(base,uv).rgb*(1.+stripe);
     f*=1.-.5*(1.-smoothstep(.35,1.1,storm+.13*haze));
     float plume=exp(-6.*abs(d.y-.93-.24*sin(d.x*1.7)-.34*haze)-.3*d.x*d.x);
     f+=vec3(.48,.53,.55)*plume*(.46+.78*haze);
   }
  }
  float day=smoothstep(-.14,.19,facing);
  float light=day*(.12+.94*pow(max(facing,0.),.65));
  c=pow(f,vec3(2.1))*(vec3(.014,.022,.041)+light*1.35);
  if(style==9){
    float t=-local.y/localLight.y;
    float r=length(local.xz+t*localLight.xz);
    if(t>0.&&r>1.27&&r<2.24)c*=1.-.81*texture2D(rings,vec2((r-1.27)/.97,.5)).a;
  }
  if(style==8){
    float dust=texture2D(cloud,vec2(fract(coord.x-time*.0018),coord.y)).r;
    c=mix(c,vec3(.71,.31,.125)*light,.34*smoothstep(.43,.86,dust));
    c+=vec3(.56,.18,.06)*pow(edge,3.)*day;
  }
  if(kind==1.){
   vec2 at=vec2(fract(coord.x+time*.001),coord.y);
   float clouds=texture2D(cloud,at).r;
   vec2 bump=texture2D(relief,coord).rg-.5;
   float ocean=texture2D(sea,coord).r;
   float spec=pow(max(0.,dot(normalize(V+L),normalize(N+vec3(bump,0.)))),46.)*ocean;
   c=c*vec3(.86,1.,1.19)+vec3(.005,.042,.13)*ocean*light+vec3(1.,.88,.76)*spec*.5;
   c*=1.-.5*texture2D(cloud,at+vec2(.002,-.002)).r;
   c=mix(c,vec3(.004,.009,.022)+vec3(1.,.99,.98)*light,clamp(pow(clouds,1.32)*1.3,0.,1.));
   float oval=abs(local.y)-.9+.022*sin(local.x*18.+time*.3);
   c+=vec3(.03,.68,.43)*exp(-abs(oval)*61.)*(.24+.68*texture2D(cloud,coord*vec2(1.,.5)+vec2(0.,.32)).r)*(1.-day);
   vec3 city=texture2D(night,coord).rgb;
   c+=city*city*vec3(2.,1.42,.67)*(1.-day)*(1.-.65*clouds);
   c+=vec3(.04,.3,1.)*pow(edge,3.)*(.14+1.86*day);
   c+=vec3(.79,.96,1.)*pow(edge,10.)*day;
   c+=vec3(1.,.25,.042)*pow(edge,4.)*exp(-abs(facing)*12.)*sunrise;
  }else if(style==7||style>=9)c+=(style==7?vec3(1.,.63,.27):vec3(.14,.38,.71))*pow(edge,3.)*(.023+.52*day);
 }
 gl_FragColor=vec4(c,1.);
 #include <colorspace_fragment>
}`;
const atmosphere = `
varying vec3 n,eye;
uniform float sunrise;
uniform vec3 sunDirection;
void main(){
 vec3 L=normalize(mix(sunDirection,vec3(-.35,.88,-.84),sunrise));
 float phase=clamp(1.+dot(normalize(n),normalize(eye))/.324,0.,1.);
 float light=smoothstep(-.3,.52,dot(normalize(n),L));
 gl_FragColor=vec4(vec3(.085,.44,1.3)*(.13+light*2.),pow(1.-phase,5.));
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
  const res = sim.selected === id ? [1024, 1024, 2048, 4096][sim.quality] : 512;
  const jupiter = id === "jupiter" && sim.selected === id;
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
      : moon
        ? [path("elevation")]
        : id === "saturn"
          ? ["/assets/planets/rings-2048.webp"]
          : []),
  ]);
  const cloud = earth ? extra : noise,
    night = lights ?? noise,
    relief = moon ? extra : (height ?? noise),
    sea = water ?? noise;
  const u = useMemo(
    () => ({
      tint: { value: new T.Color(b.color) },
      kind: { value: isStar ? 0 : earth ? 1 : moon ? 2 : 3 },
      style: { value: styles.indexOf(id) },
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
    [b, id, earth, moon, isStar, base, extra, cloud, night, relief, sea],
  );
  const air = useRef<T.ShaderMaterial>(null);
  const companion = useRef<T.Group>(null);
  const project = useMemo(() => new T.Vector3(), []);
  const normal = useMemo(() => new T.Vector3(), []);
  useFrame(({ camera, size }) => {
    const obj = root.current;
    location(id, sim, obj.position);
    // Keep the camera path clear while the opening shot pulls back.
    obj.visible =
      !sim.intro || !sim.solar || earth || moon || sim.introTime > 3.35;
    if (!obj.visible) return;
    const uniforms = (surface.current.material as T.ShaderMaterial).uniforms;
    uniforms.sunDirection.value
      .set(-0.84, 0.49, 0.47)
      .transformDirection(camera.matrixWorldInverse);
    if (companion.current) {
      const phase = sim.t * 0.042;
      companion.current.position.set(
        r * 1.48 * Math.cos(phase),
        r * 0.43 * Math.sin(phase + 0.45),
        r * 1.46 * Math.sin(phase),
      );
    }
    if (id === "polaris")
      obj.scale.setScalar(1 + 0.065 * Math.sin(sim.t * 1.4));
    uniforms.time.value = sim.t;
    uniforms.sunrise.value = sim.intro
      ? 1 - T.MathUtils.smoothstep(sim.introTime, 0, 2.5)
      : sim.tour && sim.chapter === 0
        ? 1 - T.MathUtils.smoothstep(sim.tourTime, 0.2, 5.4)
        : 0;
    if (air.current) {
      air.current.uniforms.sunDirection.value.copy(uniforms.sunDirection.value);
      air.current.uniforms.sunrise.value = uniforms.sunrise.value;
    }
    if (jupiter) {
      uniforms.time.value =
        sim.t -
        sim.jupiterStart +
        sim.cloudOffset +
        (sim.later ? cloudStep : 0);
      uniforms.sunDirection.value
        .set(-0.76, 0.45, 0.6)
        .transformDirection(camera.matrixWorldInverse);
    }
    surface.current.rotation.y = jupiter
      ? spin(sim)
      : id === "venus"
        ? -sim.t * 0.032
        : id === "vega"
          ? sim.t * 0.23
          : id === "earth"
            ? sim.t * 0.041 - 1.87
            : sim.t * (id === "moon" ? 0.048 : 0.032 + 0.005 * id.length);
    obj.getWorldPosition(project);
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
          if (!sim.intro && !sim.tour && e.delta < 6)
            select(id, e.nativeEvent.detail > 1);
        }}
        onDoubleClick={(e) => {
          e.stopPropagation();
          if (!sim.intro && !sim.tour) select(id, true);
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
            : [
                id === "vega" ? 0.9 : id === "uranus" ? 0.36 : 0.66,
                0,
                id === "uranus" ? 1.69 : id === "saturn" ? 0.09 : 0.07,
              ]
        }
      >
        <mesh
          ref={surface}
          scale-y={id === "vega" ? 0.79 : id === "saturn" ? 0.91 : 1}
        >
          <sphereGeometry
            args={[
              1,
              sim.selected === id ? 192 : 48,
              sim.selected === id ? 128 : 32,
            ]}
          />
          <shaderMaterial
            key={jupiter ? "opal" : "standard"}
            vertexShader={vert}
            fragmentShader={jupiter ? jupiterFragment : frag}
            uniforms={u}
          />
        </mesh>
        {earth && (
          <mesh scale={1.055}>
            <sphereGeometry args={[1, 192, 128]} />
            <shaderMaterial
              ref={air}
              uniforms={{
                sunrise: { value: 0 },
                sunDirection: { value: new T.Vector3() },
              }}
              side={T.BackSide}
              transparent
              depthWrite={false}
              blending={T.AdditiveBlending}
              vertexShader={vert}
              fragmentShader={atmosphere}
            />
          </mesh>
        )}
        {id === "saturn" && (
          <mesh rotation-x={Math.PI / 2}>
            <ringGeometry args={[1.27, 2.24, 128]} />
            <shaderMaterial
              transparent
              side={T.DoubleSide}
              vertexShader={vert}
              uniforms={{ rings: { value: extra } }}
              fragmentShader={`varying vec3 local,localLight;
 uniform sampler2D rings;
 void main(){
 float r=length(local);vec4 ring=texture2D(rings,vec2((r-1.27)/.97,.5));
 float t=max(0.,-dot(local,localLight));
 float shadow=smoothstep(.93,1.,length(local+t*localLight));
 float gap=smoothstep(.009,.019,abs(r-1.95));
 float veins=1.+.08*sin(r*474.)+.045*sin(r*139.);
 gl_FragColor=vec4(ring.rgb*vec3(1.,.94,.86)*veins*mix(.115,1.,shadow),ring.a*gap);
 #include <colorspace_fragment>
 }`}
            />
          </mesh>
        )}
        {id === "saturn" && sim.selected === id && (
          <Dust
            sim={sim}
            texture={extra}
            count={sim.low ? 4500 : 19500}
            trajectory={`
          float r=1.27+s.x*.97;
          float a=TAU*s.y+time*.32/pow(r,1.5);
          p=vec3(r*cos(a),.009*(s.z-.5),r*sin(a));
          vec4 ice=texture2D(image,vec2(s.x,.5));
          float scale=length(modelViewMatrix[0].xyz);
          float dist=length(modelViewMatrix[3].xyz)/scale;
          diameter=.003+.014*pow(s.z,6.);
          tint=vec4(ice.rgb,ice.a*smoothstep(.015,.03,abs(r-1.95))*(1.-smoothstep(3.,8.,dist)));
        `}
          />
        )}
        {id === "uranus" && sim.selected === id && (
          <group rotation-x={Math.PI / 2}>
            {[1.49, 1.63, 1.69, 1.78].map((radius, i) => (
              <mesh key={radius}>
                <ringGeometry
                  args={[radius, radius + 0.007 + i * 0.0015, 224]}
                />
                <meshBasicMaterial
                  color="#a3cfe4"
                  transparent
                  opacity={0.23 + i * 0.07}
                  side={T.DoubleSide}
                  depthWrite={false}
                />
              </mesh>
            ))}
          </group>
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
      {sim.selected === id && (id === "sun" || id === "proxima") && (
        <group scale={r} rotation-z={id === "sun" ? 0.47 : -0.5}>
          <Dust
            sim={sim}
            count={sim.low ? 1700 : 4200}
            trajectory={`
        float strand=floor(s.z*16.);
        float a=3.14159*fract(s.x+time*.09);
        float reach=.19+.009*strand+.016*sin(time*.9+strand);
        p=vec3(.965+reach*sin(a),reach*.78*cos(a),.11*sin(strand*1.8));
        p.xy+=.008*vec2(sin(a*11.+time),s.y);
        diameter=.018+.014*s.y;
        tint=vec4(1.,.26,.035,.25*(.65+.35*cos(4.*a-time)));
        `}
          />
        </group>
      )}
      {isStar && (
        <Halo
          color={b.color}
          size={r * (sim.selected === id || sim.solar ? 5 : 11)}
          opacity={sim.selected === id ? 0.28 : 0.8}
        />
      )}
      {isStar && id !== "vega" && (sim.solar || sim.selected === id) && (
        <Corona r={r} sim={sim} color={b.color} />
      )}
      {sim.selected === id && (
        <Halo
          color={isStar ? b.color : "#51beff"}
          size={r * 4.6}
          opacity={isStar ? 0.24 : 0.08}
        />
      )}
    </group>
  );
}
