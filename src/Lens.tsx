import { useFrame } from "@react-three/fiber";
import { useTexture } from "@react-three/drei";
import { useRef } from "react";
import * as T from "three";
import type { Sim } from "./sim";

// Along each null geodesic, integrate u = Schwarzschild radius / r via
// d²u/dφ² = 1.5u² − u. Only solve at crossings of the emitting equatorial plane.
// The finite step size, optical depth, temperature and velocities are illustrative.
const vertex = `
varying vec3 from, ray;
void main(){
 from=(inverse(modelMatrix)*vec4(cameraPosition,1.)).xyz;
 ray=position-from;
 gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}`;
const fragment = `
varying vec3 from, ray;
uniform sampler2D gas;
uniform float time;
const float PI=3.14159265;
const float rs=.314;
const float bCrit=2.5980762*rs;
const vec3 axis=vec3(-.135,.982,.132);
float advance(inout vec2 u,float angle){
 float h=angle/float(STEPS);
 for(int i=0;i<STEPS;i++){
  // Symplectic kick-drift-kick update.
  u.y+=.5*h*u.x*(1.5*u.x-1.);
  u.x+=h*u.y;
  u.y+=.5*h*u.x*(1.5*u.x-1.);
  if(u.x<=0.||u.x>=1.)break;
 }
 return u.x;
}
vec4 disk(vec3 p,vec3 rayDir){
 float r=length(p);
 float omega=1./(r*sqrt(r));
 float a=atan(p.z,p.x)+time*omega*.72-1.36*log(r);
 vec2 uv=vec2(cos(a),sin(a));
 // Sample closed rings, keeping the polar seam invisible.
 float swirl=texture2D(gas, .5+uv*.32).r;
 float y=fract(.105*r+.115+.019*swirl);
 float n=texture2D(gas,vec2(.5+.094*uv.x,y+.0009*uv.y)).r;
 float band=texture2D(gas,vec2(.5+.065*uv.y,.28+.18*r+.004*n)).r;
 // Attenuate unresolved bands at grazing angles to keep the disk
 // stable even while the camera moves towards the photon sphere.
 float grooves=.084*sin(92.*r+1.8*n+5.*swirl)*(1.-smoothstep(.8,3.1,92.*fwidth(r)));
 float fine=texture2D(gas,.5+uv*.38+vec2(.024*sin(43.*r),.023*swirl)).r;
 // Advect coherent hot knots with the disk, shearing faster near the inner edge.
 float wake=sin(3.*a+12.*log(r)+1.8*swirl);
 float stream=texture2D(gas,vec2(.5+.39*uv.y,.5+.42*sin(8.*r+.16*wake+.4*uv.x))).r;
 float knot=pow(.5+.5*cos(5.*a+7.*log(r)+1.45*stream),5.);
 float density=max(.035,n*.38+band*.25+grooves*1.22+fine*.27+stream*.18+.13*wake+.36*knot);
 float doppler=dot(normalize(cross(axis,p)),-rayDir);
 float hot=exp(-1.08*max(0.,r-.84));
 float core=smoothstep(.87,1.17,r+.085*n);
 float mask=core*(1.-smoothstep(1.72,3.76,r-.5*n));
 float energy=(.12+density*density*2.22)*hot*pow(1.-.32*doppler,-2.25);
 vec3 col=mix(vec3(.93,.18,.036),vec3(1.,.61,.19),min(1.,energy*1.18));
 col=mix(col,vec3(1.,.94,.74),smoothstep(.74,2.3,energy));
 col=mix(col,vec3(.76,.88,1.),smoothstep(1.55,3.4,energy)*max(0.,doppler));
 return vec4(col*(.15+1.57*(1.-exp(-energy))),mask*clamp(.25+density*1.2,0.,1.));
}
void main(){
 vec3 k=-normalize(ray);
 float z=dot(k,from);
 if(z<0.)discard;
 vec3 impact=from-k*z;
 float b=max(.0001,length(impact));
 vec3 e=impact/b;
 float start=atan(b,z);
 float phi=atan(-dot(axis,k),dot(axis,e));
 if(phi<start)phi+=PI;
 if(phi<start)phi+=PI;
 vec2 u=vec2(rs/length(from),rs/b*cos(start));
 vec3 col=vec3(0.);
 float transmit=1.;
 vec3 direction=cos(phi)*k+sin(phi)*e;
 float arc=phi-start;
 for(int i=0;i<IMAGES;i++){
  float invR=advance(u,arc);
  if(invR<=.0||invR>=1.)break;
  float r=rs/invR;
  if(r<4.5&&r>.81){
   vec4 emission=disk(direction*r,-k);
   col+=transmit*emission.a*emission.rgb;
   transmit*=1.-emission.a;
  }
  if(transmit<.002) break;
  direction=-direction;
  arc=PI;
 }
 float d=abs(b-bCrit);
 // Very narrow, higher-order images near the apparent photon ring.
 float glow=.046*exp(-d*3.45)+.18*exp(-d*27.)+.94*exp(-d*161.);
 col+=transmit*vec3(1.,.57,.22)*glow;
 // In the weak-field exterior, bend a background field towards the limb.
 if(b>bCrit){
   vec3 bg=normalize(-k*cos(2.*rs/b)-e*sin(2.*rs/b));
   vec2 star=bg.xy*88.;
   vec2 cell=floor(star);
   float seed=fract(sin(dot(cell,vec2(127.1,311.7)))*43758.5453);
   float halo=length(fract(star)-.5);
   float pin=exp(-halo*halo*190.)*smoothstep(.96,1.,seed);
   col+=transmit*vec3(.63,.8,1.)*pin*(1.-smoothstep(2.2,4.,b));
   glow+=pin*.36;
 }
 float shadow=1.-smoothstep(bCrit-.012,bCrit+.012,b);
 float alpha=1.-transmit*(1.-max(shadow,min(.8,glow*2.)));
 if(alpha<.0001) discard;
 gl_FragColor=vec4(col/max(alpha,.001),alpha);
}
`;
export function Lens({ sim }: { sim: Sim }) {
  const gas = useTexture("/cloud.webp");
  const mat = useRef<T.ShaderMaterial>(null!);
  useFrame(() => {
    mat.current.uniforms.time.value = sim.t;
  });
  return (
    <mesh renderOrder={3}>
      <sphereGeometry args={[4.5, 48, 36]} />
      <shaderMaterial
        key={sim.quality}
        ref={mat}
        defines={{
          STEPS: [7, 10, 14, 19][sim.quality],
          IMAGES: sim.low ? 2 : 3,
        }}
        uniforms={{ gas: { value: gas }, time: { value: sim.t } }}
        vertexShader={vertex}
        fragmentShader={fragment}
        transparent
        side={T.BackSide}
        depthWrite={false}
      />
    </mesh>
  );
}
