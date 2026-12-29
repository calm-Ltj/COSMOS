import { useFrame } from "@react-three/fiber";
import { useLayoutEffect, useRef } from "react";
import * as T from "three";
import type { Sim } from "./sim";
import { Aura, Dust, sequence } from "./SkyDust";

const rockVertex = `
uniform float time;
varying vec3 world, local, sun;
varying float shade;
void main(){
 float id=float(gl_InstanceID);
 #ifdef NEIGHBOURS
 id+=1.;
 #endif
 float phase=fract((id+1.)*.618033989);
 shade=.58+.52*fract(phase*32.7);
 float a=time*(.057+phase*.24);
 mat2 spin=mat2(cos(a),sin(a),-sin(a),cos(a));
 vec3 dir=normalize(position);
 vec3 uv=dir+phase*4.;
 float displacement=sin(uv.x*5.)*cos(uv.z*4.6)
  +.51*sin(uv.z*6.+uv.y*4.)+.31*cos(uv.y*9.-uv.x*6.)+.21*sin(uv.x*13.-uv.z*12.);
 local=dir;
 vec3 p=dir*(.97+.12*displacement);
 #ifdef DETAIL
 // A few resolved basins break the silhouette. Vary their locations
 // with the instance so the smaller bodies aren't replicas.
 for(int i=0;i<6;i++){
  float seed=phase*15.+float(i)*2.4;
  vec3 centre=normalize(vec3(sin(seed+.35),cos(seed*1.7+.86),cos(seed)));
  float radius=.16+.19*fract(seed*.73+.87);
  #ifdef HERO
  if(i==0){centre=normalize(vec3(-.54,-.58,.60));radius=.29;}
  if(i==1){centre=normalize(vec3(-.88,-.44,.18));radius=.15;}
  if(i==2){centre=normalize(vec3(-.36,-.20,.91));radius=.12;}
  #endif
  float crater=length(dir-centre)/radius;
  p*=1.+radius*(.096*exp(-10.*abs(crater-.92))-.5*(1.-smoothstep(.12,1.,crater)));
 }
 #ifdef NUCLEUS
 p.x*=1.56;
 p.yz*=.68+.55*smoothstep(.02,.62,abs(p.x));
 p.y+=.13*sin(3.*p.x);
 #endif
 p.yz=mat2(cos(a*.57),sin(a*.57),-sin(a*.57),cos(a*.57))*p.yz;
 #endif
 p.xz=spin*p.xz;
 vec4 pos=instanceMatrix*vec4(p,1.);
 #ifdef ORBIT
 float orbit=time*.36/pow(length(instanceMatrix[3].xy),1.42);
 pos.xy=mat2(cos(orbit),sin(orbit),-sin(orbit),cos(orbit))*pos.xy;
 sun=normalize(-mat3(modelMatrix)*pos.xyz);
 #else
 #ifdef DRIFT
 if(id>.5){
  // Follow the largest asteroid as its neighbours overtake it.
  float x=mod(instanceMatrix[3].x+4.5+time*(.19-.092*instanceMatrix[3].z),9.)-4.5;
  float y=instanceMatrix[3].y+x*x*.032;
  float avoid=1.-smoothstep(.67,.97,length(vec2(x+.3,y)));
  vec3 centre=vec3(x,y,instanceMatrix[3].z-avoid*2.8);
  pos.xyz=centre+(pos.xyz-instanceMatrix[3].xyz)*(1.-smoothstep(3.75,4.5,abs(x)));
 }
 #endif
 sun=normalize(vec3(-.95,.72,.38));
 #endif
 world=(modelMatrix*pos).xyz;
 gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
}`;
const rockFragment = `
varying vec3 world, local, sun;
varying float shade;
float hash(vec3 v){
 v=fract(v*.1031);
 v+=dot(v,v.zxy+31.32);
 return fract((v.x+v.y)*v.z);
}
float noise3d(vec3 p){
 vec3 i=floor(p);
 vec3 f=fract(p);
 f=f*f*(3.-2.*f);
 vec4 s=vec4(0.,1.,0.,1.);
 vec4 h=mix(
  vec4(hash(i),hash(i+s.yxx),hash(i+s.xyx),hash(i+s.yyx)),
  vec4(hash(i+s.xxy),hash(i+s.yxy),hash(i+s.xyy),hash(i+s.yyy)),f.z);
 return mix(mix(h.x,h.y,f.x),mix(h.z,h.w,f.x),f.y);
}
void main(){
 vec3 n=normalize(cross(dFdx(world),dFdy(world)));
 vec3 eye=normalize(cameraPosition-world);
 float value=1.;
 #ifdef DETAIL
 vec3 q=local+shade*3.7;
 float rough=noise3d(q*11.);
 float dust=noise3d(q*55.+rough);
 float ridges=abs(.5-noise3d(q*25.+rough*.8));
 float grain=noise3d(q*157.);
 float h=.56*rough+.19*dust-.49*ridges;
 // Perturb each facet in its own tangent plane for pitted regolith.
 vec3 dx=dFdx(world),dy=dFdy(world);
 vec3 slope=cross(dy,n)*dFdx(h)+cross(n,dx)*dFdy(h);
 n=normalize(n-.014*slope/max(1.e-8,length(cross(dx,dy))));
 value=.25+.94*h+.40*grain;
 #elif defined(DRIFT)
 value=.37+.68*noise3d(local*9.+shade)+.29*noise3d(local*37.);
 #endif
 float lambert=max(0.,dot(n,sun));
 float edge=1.-max(0.,dot(n,eye));
 vec3 col=vec3(.87,.79,.7)*pow(lambert,.78);
 col+=vec3(.034,.047,.079)*(.42+max(0.,n.z));
 col+=vec3(.12,.19,.28)*pow(edge,3.)*max(0.,n.x);
 #ifdef ORBIT
 col+=vec3(.22,.23,.25);
 #endif
 col*=mix(vec3(.72,.8,.95),vec3(1.,.83,.69),smoothstep(.57,1.09,shade));
 gl_FragColor=vec4(col*value*shade,1.);
}`;
type RockMode = "outer" | "detail" | "hero" | "comet" | "orbit";
function Rocks({
  sim,
  count,
  mode,
}: {
  sim: Sim;
  count: number;
  mode: RockMode;
}) {
  const mesh = useRef<T.InstancedMesh>(null!);
  const mat = useRef<T.ShaderMaterial>(null!);
  const orbit = mode === "orbit",
    nucleus = mode === "comet",
    hero = mode === "hero",
    detail = nucleus || hero || mode === "detail";
  useFrame(() => {
    mat.current.uniforms.time.value = sim.t;
  });
  useLayoutEffect(() => {
    const rnd = sequence(hero ? 89 : detail ? 113 : 207);
    const obj = new T.Object3D();
    for (let i = 0; i < count; i++) {
      let radius;
      if (orbit) {
        const r = 4.95 + 0.65 * (rnd() - 0.5);
        const a = rnd() * Math.PI * 2;
        obj.position.set(
          Math.cos(a) * r,
          Math.sin(a) * r,
          (rnd() - 0.5) * 0.18,
        );
        radius = 0.007 + 0.019 * rnd() ** 4;
      } else if (nucleus) {
        obj.position.set(0, 0, 0);
        radius = 0.16;
      } else {
        const x = (rnd() - 0.5) * 9;
        obj.position.set(x, (rnd() + rnd() - 1) * 1.5, -1.5 + rnd() * 3.5);
        radius = detail ? 0.05 + 0.12 * rnd() : 0.006 + 0.043 * rnd() ** 3;
        if (hero) {
          obj.position.set(-0.3, 0.04, 0.26);
          radius = 0.52;
        }
      }
      obj.scale
        .set(1.07 + 0.32 * rnd(), 0.7 + 0.25 * rnd(), 0.81 + 0.28 * rnd())
        .multiplyScalar(radius);
      obj.rotation.set(rnd() * 5, rnd() * 5, rnd() * 5);
      obj.updateMatrix();
      mesh.current.setMatrixAt(i, obj.matrix);
    }
    mesh.current.instanceMatrix.needsUpdate = true;
    mesh.current.computeBoundingSphere();
  }, [count, hero, detail, orbit, nucleus]);
  const subdivisions = {
    hero: sim.low ? 40 : 72,
    comet: 32,
    detail: sim.low ? 5 : 8,
    orbit: 0,
    outer: 1,
  };
  return (
    <instancedMesh args={[undefined, undefined, count]} ref={mesh}>
      <icosahedronGeometry args={[1, subdivisions[mode]]} />
      <shaderMaterial
        ref={mat}
        uniforms={{ time: { value: sim.t } }}
        defines={
          orbit
            ? { ORBIT: 1 }
            : nucleus
              ? { DETAIL: 1, NUCLEUS: 1 }
              : hero
                ? { DETAIL: 1, HERO: 1 }
                : detail
                  ? { DETAIL: 1, DRIFT: 1, NEIGHBOURS: 1 }
                  : { DRIFT: 1 }
        }
        vertexShader={rockVertex}
        fragmentShader={rockFragment}
      />
    </instancedMesh>
  );
}

export function Belt({ sim }: { sim: Sim }) {
  return (
    <Rocks
      sim={sim}
      count={[750, 1350, 2500, 4200][sim.quality]}
      mode="orbit"
    />
  );
}

export function Asteroids({ sim }: { sim: Sim }) {
  const field = useRef<T.Group>(null!);
  useFrame(() => {
    field.current.rotation.y = 0.2 * Math.sin(sim.t * 0.13);
  });
  return (
    <group rotation-z={0.36}>
      <group ref={field}>
        <Rocks
          sim={sim}
          mode="outer"
          count={[570, 900, 1650, 2250][sim.quality]}
        />
        <Rocks sim={sim} mode="detail" count={[23, 34, 47, 65][sim.quality]} />
        <Rocks sim={sim} mode="hero" count={1} />
      </group>
    </group>
  );
}

function trail(density: number) {
  return `
 float ion=step(.58,s.z);
 float speed=mix(.115,.22,ion);
 float age=fract(s.x+speed*time);
 float a=s.y*TAU;
 float lane=floor(s.z*48.);
 float strand=cos(2.4*lane);
 float len=age*mix(3.6,4.7,ion);
 float radius=mix(.023+.59*age,.014+.07*age,ion)*fract(s.z*71.);
 p=vec3(len,radius*sin(a),radius*cos(a));
 p.y+=mix(-1.55*age*age+.21*age*strand,age*(.145*strand+.038*sin(22.*age-time*1.15+strand)),ion);
 p.z+=.11*age*strand;
 vec3 col=mix(vec3(.99,.8,.53),vec3(.14,.48,1.),ion);
 col=mix(col,vec3(.23,1.,.94),exp(-age*14.));
 diameter=(.041+.075*age)*${Math.sqrt(30000 / density).toFixed(4)};
 tint=vec4(col,(.087+.035*strand)*(1.-smoothstep(.01,1.,age))*(.9-.57*age));
 `;
}

export function Comet({ sim }: { sim: Sim }) {
  const density = [6500, 12500, 23500, 35500][sim.quality];
  return (
    <group position={[-1.36, -0.66, 0]} rotation-z={0.45}>
      <Rocks sim={sim} count={1} mode="comet" />
      <Aura diameter={3.4} color="#39d8fa" intensity={0.87} />
      <Aura diameter={1.25} color="#bafbf7" intensity={1.35} />
      <Dust sim={sim} trajectory={trail(density)} count={density} />
    </group>
  );
}
