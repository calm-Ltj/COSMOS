import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { useTexture } from "@react-three/drei";
import * as T from "three";
import type { Sim } from "./sim";

const vertex = `varying vec2 p;
void main(){ p=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`;
const disk = `
varying vec2 p;
uniform sampler2D density,cloud,lanes;
uniform float time, mist, layer, variant,fade;
void main(){
 vec2 v=(p-.5)*2.;
 float r=length(v);
 if(r>1.) discard;
 float phi=.049*sin(time*.08)/(r+.32)+layer*.014;
 if(variant==1.) phi+=.36*log(.2+r);
 if(variant==2.) phi-=.62*log(.2+r);
 v=mat2(cos(phi),-sin(phi),sin(phi),cos(phi))*v;
 vec2 uv=v*.5+.5;
 if(variant==2.)uv.x=1.-uv.x;
 vec3 f=texture2D(density,uv).rgb;
 float grain=texture2D(cloud,uv+.02*sin(time*.04)).r;
 float outer=smoothstep(.1,.54,r+.18*(grain-.45));
 vec3 col=pow(f,vec3(2.42))*mix(vec3(1.22,.99,.93),vec3(.68,1.09,2.06),outer);
 col+=vec3(.033,.048,.143)*outer*grain*f.b;
 vec3 map=texture2D(lanes,uv).rgb;
 float dust=smoothstep(.23,.79,map.g)*(.65+.35*grain);
 float knots=smoothstep(.44,.94,map.r)*smoothstep(.34,.71,grain)*smoothstep(.27,.83,f.b);
 if(variant==1.){
   float ring=.5+.5*cos(64.*r+3.8*grain+map.g*2.);
   col=mix(col,vec3(1.25,1.,.8)*dot(col,vec3(.33)),.61);
   col+=vec3(.88,.53,.25)*exp(-7.2*r);
   col*=1.-outer*(.43*dust+.44*ring);
 }else if(variant==2.){
   col*=mix(vec3(.12,.32,.53),vec3(.65,1.,1.21),outer)*(.36+1.13*grain);
   col+=vec3(.57,.095,.23)*knots*outer;
 }else{
   // Resolve cool, luminous arms against the dark inter-arm dust.
   float ribbon=smoothstep(.15,.71,r+.24*(grain-.5));
   col*=mix(vec3(1.05,.9,1.04),vec3(.94,.89,1.38),ribbon);
   col*=1.-.69*dust;
   col+=vec3(.28,.08,.48)*outer*pow(f.b,2.8)*grain;
   col+=vec3(.11,.29,.6)*smoothstep(.48,.94,map.r)*outer*f.b*f.b;
   float pulse=.8+.2*sin(time*.52+24.*map.r+8.*r);
   col+=vec3(1.05,.1,.42)*outer*knots*pulse;
   col+=vec3(.075,.13,.48)*outer*pow(f.b,3.)*(1.-dust);
 }
 float bar=length(mat2(.92,-.392,.392,.92)*v*vec2(.64,1.65));
 float center=mix(r,bar,variant==0.?.76:0.);
 col+=vec3(1.,.53,.34)*exp(-center*15.)*(variant==0.?.76:.28);
 col+=vec3(1.,.89,.78)*exp(-r*62.)*2.2;
 col*=1.-smoothstep(.78,1.,r);
 if(layer!=0.)col*=.13*mist*smoothstep(.18,.64,grain);
 gl_FragColor=vec4(col*(.65+.35*mist),fade);
 #include <colorspace_fragment>
}`;
const sky = `
varying vec2 p;
uniform sampler2D cloud;
uniform float time,mist;
void main(){
 // Two mirrored layers slip past each other as the observer turns.
 vec3 forward=-vec3(viewMatrix[0].z,viewMatrix[1].z,viewMatrix[2].z);
 vec2 offset=forward.xy*.21+vec2(.18,-.05)*(1.+forward.z);
 vec2 uv=p*.976+.012+.013*sin(time*.04)+offset;
 vec3 dust=texture2D(cloud,1.-abs(mod(uv,2.)-1.)).rgb;
 vec2 farUV=.94-.87*p+.06*offset+vec2(.016*cos(time*.035),.012*sin(time*.031));
 vec3 haze=texture2D(cloud,farUV).rgb;
 vec3 c=vec3(.0012,.0022,.007)+mist*(pow(dust,vec3(1.84))+vec3(.32,.19,.52)*pow(haze,vec3(1.8)));
 gl_FragColor=vec4(c,1.);
 #include <colorspace_fragment>
}`;
const pointVertex = `
attribute vec4 seed;
uniform float time,scale,flight;
uniform bool background;
varying vec3 tint;
varying float lum, flare;
varying vec2 trail;
void main(){
 vec3 pos=position;
 float r=length(pos.xy);
 if(!background){
  float a=time*(.006/(.35+r*.2));
  pos.xy=mat2(cos(a),sin(a),-sin(a),cos(a))*pos.xy;
 }
 vec4 mv=modelViewMatrix*vec4(pos,1.);
 gl_Position=projectionMatrix*mv;
 flare=seed.x>6.?1.:0.;
 float s=seed.x;
 gl_PointSize=max(1.,s*scale*clamp((background?100.:26.)/(-mv.z),.4,6.));
 tint=mix(vec3(.41,.66,1.),vec3(.96,.98,1.),seed.y);
 if(seed.y>.84||(!background&&r<2.4))tint=vec3(1.,.64,.37);
 lum=seed.z*(.83+.17*sin(seed.w+time*(.48+seed.y)));
 trail=vec2(0.);
 if(background && flight>0. && flare<.5 && seed.z>.58){
   trail=flight*mv.xy/max(.01,-mv.z)*vec2(1.,-1.)*17.;
   gl_PointSize*=1.+length(trail);
 }
}`;
const pointFragment = `
varying vec3 tint;
varying float lum, flare;
varying vec2 trail;
uniform float fade;
void main(){
 vec2 p=gl_PointCoord*2.-1.;
 float stretch=length(trail);
 if(stretch>.001){
   vec2 axis=trail/stretch;
   p=vec2(dot(p,axis),dot(p,vec2(-axis.y,axis.x))*(1.+stretch));
 }
 p=abs(p);
 float d=length(p);
 if(d>1.)discard;
 float l=exp(-5.*d*d)+max(0.,1.-d)*.14;
 if(flare>.5){
  float rays=exp(-min(p.x,p.y)*74.)*pow(1.-d,2.);
  float spikes=exp(-abs(p.x-p.y)*77.)*exp(-6.*d);
  l=exp(-500.*d*d)*2.+.28*exp(-8.*d)+rays*.53+.3*spikes;
 }
 gl_FragColor=vec4(tint,l*lum*fade);
}`;
const add = {
  transparent: true,
  blending: T.AdditiveBlending,
  depthWrite: false,
};
function field(count: number, bg: boolean) {
  const pos = new Float32Array(count * 3),
    seed = new Float32Array(count * 4);
  let state = 33;
  const rnd = () =>
    (state = (Math.imul(1664525, state) + 1013904223) >>> 0) / 4294967296;
  const normal = () => rnd() + rnd() + rnd() - 1.5;
  for (let i = 0; i < count; i++) {
    const r = bg ? 65 + rnd() * 112 : Math.pow(rnd(), 0.96) * 10.5;
    const theta = bg
      ? rnd() * 6.28
      : (Math.floor(rnd() * 4) * Math.PI) / 2 +
        3.95 * Math.log(0.11 + r * 0.1) +
        normal() * (i % 3 === 0 ? 3 : 0.285);
    const z = bg ? rnd() * 2 - 1 : 0;
    const w = r * Math.sqrt(1 - z * z);
    pos.set(
      [
        w * Math.cos(theta),
        w * Math.sin(theta),
        bg ? r * z : normal() * (0.46 + 1.25 * Math.exp(-r * 0.64) + 0.05 * r),
      ],
      i * 3,
    );
    const bright = rnd() ** 6;
    seed.set(
      [
        bright > (bg ? 0.926 : 0.994)
          ? 17 + 31 * rnd()
          : (1.02 + bright * 2.6) * (bg ? 1.16 : 1),
        rnd(),
        (0.26 + rnd() * 0.66 + bright * 0.35) *
          (bg ? 1 : Math.min(0.235, 0.48 - r * 0.043)),
        rnd() * 100,
      ],
      i * 4,
    );
  }
  return { pos, seed };
}
function Stars({ sim, bg = false }: { sim: Sim; bg?: boolean }) {
  const { pos, seed } = useMemo(
    () =>
      field(
        Math.round((bg ? 57000 : 96000) * [0.23, 0.52, 1, 1.62][sim.quality]),
        bg,
      ),
    [sim.quality, bg],
  );
  const mat = useRef<T.ShaderMaterial>(null!);
  const u = useMemo(
    () => ({
      time: { value: 0 },
      scale: { value: 1 },
      flight: { value: 0 },
      background: { value: bg },
      fade: { value: 1 },
    }),
    [bg],
  );
  useFrame(({ gl, size }) => {
    const u = mat.current.uniforms;
    u.time.value = sim.t;
    u.scale.value = gl.getPixelRatio() * Math.max(0.83, size.height / 940);
    u.flight.value = sim.low ? 0 : sim.flight;
    u.fade.value = bg ? 1 : sim.fade;
  });
  return (
    <points frustumCulled={false}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[pos, 3]} />
        <bufferAttribute attach="attributes-seed" args={[seed, 4]} />
      </bufferGeometry>
      <shaderMaterial
        {...add}
        ref={mat}
        uniforms={u}
        vertexShader={pointVertex}
        fragmentShader={pointFragment}
      />
    </points>
  );
}
function Layer({ sim, layer }: { sim: Sim; layer: number }) {
  const [density, cloud, lanes] = useTexture([
    "/assets/galaxies/arms.webp",
    "/cloud.webp",
    "/assets/textures/lanes.webp",
  ]);
  const mat = useRef<T.ShaderMaterial>(null!);
  const u = useMemo(
    () => ({
      density: { value: density },
      lanes: { value: lanes },
      cloud: { value: cloud },
      time: { value: 0 },
      mist: { value: 1 },
      layer: { value: layer },
      variant: { value: 0 },
      fade: { value: 1 },
    }),
    [density, cloud, lanes, layer],
  );
  useFrame(() => {
    const u = mat.current.uniforms;
    u.time.value = sim.t;
    u.mist.value = +sim.nebula;
    u.variant.value = sim.variant;
    u.fade.value = sim.fade;
  });
  return (
    <mesh position-z={layer * 0.19}>
      <planeGeometry args={[23.6, 23.6]} />
      <shaderMaterial
        {...add}
        side={T.DoubleSide}
        forceSinglePass
        ref={mat}
        uniforms={u}
        vertexShader={vertex}
        fragmentShader={disk}
      />
    </mesh>
  );
}
export function Halo({
  color,
  size,
  opacity = 1,
}: {
  color: string;
  size: number;
  opacity?: number;
}) {
  const map = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = c.height = 256;
    const ctx = c.getContext("2d")!,
      g = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
    for (const [p, v] of [
      [0, 1],
      [0.05, 0.89],
      [0.13, 0.6],
      [0.25, 0.28],
      [0.5, 0.09],
      [0.8, 0.02],
      [1, 0],
    ])
      g.addColorStop(p, "rgba(255,255,255," + v + ")");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 256);
    return new T.CanvasTexture(c);
  }, []);
  useEffect(() => () => map.dispose(), [map]);
  return (
    <sprite scale={[size, size, 1]}>
      <spriteMaterial {...add} color={color} map={map} opacity={opacity} />
    </sprite>
  );
}
export function prepareGalaxy() {
  useTexture.preload([
    "/assets/galaxies/arms.webp",
    "/cloud.webp",
    "/assets/textures/lanes.webp",
  ]);
}
export function Galaxy({ sim }: { sim: Sim }) {
  const group = useRef<T.Group>(null!);
  useFrame(() => {
    group.current.rotation.z = sim.t * 0.008 - 0.48;
  });
  return (
    <group ref={group}>
      <Stars sim={sim} />
      <Layer sim={sim} layer={0} />
      {!sim.low && [-1, 1].map((i) => <Layer key={i} sim={sim} layer={i} />)}
      <Halo color="#ffbf7a" size={4.5} opacity={0.23} />
    </group>
  );
}
export function Space({ sim }: { sim: Sim }) {
  const cloud = useTexture("/assets/environments/dust.webp");

  const mat = useRef<T.ShaderMaterial>(null!);
  const u = useMemo(
    () => ({ time: { value: 0 }, mist: { value: 1 }, cloud: { value: cloud } }),
    [cloud],
  );
  useFrame(() => {
    const u = mat.current.uniforms;
    u.time.value = sim.t;
    u.mist.value = +sim.nebula;
  });
  return (
    <>
      <mesh renderOrder={-10} frustumCulled={false}>
        <planeGeometry args={[2, 2]} />
        <shaderMaterial
          depthWrite={false}
          depthTest={false}
          vertexShader="varying vec2 p;void main(){p=uv; gl_Position=vec4(position.xy,1.,1.);}"
          fragmentShader={sky}
          ref={mat}
          uniforms={u}
        />
      </mesh>
      <Stars bg sim={sim} />
    </>
  );
}
