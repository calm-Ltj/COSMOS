import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { useTexture } from "@react-three/drei";
import * as T from "three";
import type { Sim } from "./sim";
import { Aura, Dust } from "./SkyDust";

// The measured Hubble colours come from a single direction. The depth is an
// artistic reconstruction, shared by the filaments, gas volume and stars.
function volume(orion: boolean) {
  return `
 const vec2 extent=${orion ? "vec2(7.8,3.74)" : "vec2(4.04)"};
 float feather(vec2 st){
  vec2 a=abs(st*2.-1.);
  float ellipse=length(a)+.034*sin(a.y*14.+a.x*7.)+.026*cos(a.x*20.);
  float wisps=.043*sin(25.*st.x+8.*st.y)+.019*cos(57.*st.y-42.*st.x);
  return (1.-smoothstep(.54,1.,max(a.x,a.y)))*(1.-smoothstep(.52,1.02,ellipse+wisps));
 }
 float depth(vec2 st){
  vec2 q=st*2.-1.;
  float bulge=.5+.5*cos(q.y*4.+q.x*3.);
  float folds=.16*sin(q.x*6.+q.y*5.)+.065*cos(q.y*13.-q.x*7.)+.03*sin(q.x*21.);
  return (bulge*.38+folds-.21)*feather(st);
 }
 vec3 locationInCloud(vec2 st,float dz){
  vec2 p=(st-.5)*extent;
  return vec3(p+vec2(${orion ? ".285,-.14" : "0.,0."}),depth(st)+dz);
 }
 float opacityFacing(vec3 front,vec3 eye){
  return smoothstep(.185,.72,abs(dot(normalize(eye),normalize(front))));
 }
 `;
}

function filamentVertex(orion: boolean) {
  return (
    volume(orion) +
    `
 varying vec2 st;
 varying float facing;
 void main(){
  st=uv;
  vec3 p=locationInCloud(uv,0.);
  vec4 eye=modelViewMatrix*vec4(p,1.);
  facing=opacityFacing(modelViewMatrix[2].xyz,modelViewMatrix[3].xyz);
  gl_Position=projectionMatrix*eye;
 }`
  );
}
function filamentFragment(orion: boolean) {
  return (
    volume(orion) +
    `
 uniform sampler2D image,noiseMap;
 uniform float time;
 // Intersect the cloud along the fixed viewing axis. Different depths
 // advect independently, leaving the measured stellar positions intact.
 vec3 gasLight(vec2 xy,vec3 color,float luminosity){
   vec3 lo=vec3(0.);
   float through=1.;
   float r=length(xy);
   vec2 radial=xy/max(.01,r);
   float t=time*.16;
   for(int i=0;i<LAYERS;i++){
     float z=(float(i)+.5)/float(LAYERS)-.5;
     float depthFalloff=max(0.,1.-3.7*z*z-r*r*.48);
     vec2 flow=${orion ? "vec2(sin(2.7*z+t+xy.y*3.),cos(t*.7+xy.x*4.-z))*.055" : "radial*(.10*sin(t+z*3.-r*4.)+.04*cos(t*.8-r*21.))"};
     vec2 v=xy*(.39+.21*z)+vec2(z*.45,-z*.62)+flow;
     float broad=texture2D(noiseMap,.5+.46*sin(v*3.1)).r;
     float fine=texture2D(noiseMap,.5+.47*sin(v.yx*8.2+broad*.85+z)).r;
     float ridge=pow(max(0.,1.-abs(broad+.24*fine-.62)*3.2),3.);
     float dust=depthFalloff*(.26*broad+.45*fine+.8*ridge);
     float optical=1.-exp(-dust*2.25/float(LAYERS));
     vec3 glow=mix(color,${orion ? "vec3(1.,.46,.36)" : "vec3(.19,.57,.98)"},.32+.35*z);
     lo+=through*optical*glow*(.48+ridge+.55*luminosity);
     through*=1.-optical;
   }
   return lo+through*color;
 }
 varying vec2 st;
 varying float facing;
 void main(){
  vec3 rgb=texture2D(image,st).rgb;
  float light=max(rgb.r,max(rgb.g,rgb.b));
  vec3 low=textureLod(image,st,3.).rgb;
  vec3 col=mix(vec3(light),rgb,1.36)+.73*(rgb-low);
  vec2 q=st*2.-1.;
  vec3 volumeColor=gasLight(q,max(col,vec3(0.)),light);
  // Cold foreground material obscures the bright background. Preserve
  // sharp stars and dark lanes instead of raising every pixel equally.
  float filament=texture2D(noiseMap,st*.73+.12+.013*vec2(sin(time*.18),cos(time*.13))).r;
  float knots=texture2D(noiseMap,.5+.4*sin(5.*q+filament)).r;
  float darkLane=smoothstep(.39,.74,filament*.8+knots*.43)*(1.-smoothstep(.3,.95,light));
  col=mix(col,volumeColor,.86)*(.68+.15*light);
  col*=1.-.65*darkLane;
  col+=.4*max(rgb-low,vec3(0.));
  float fringe=smoothstep(.3,.9,length(q));
  float coverage=mix(1.,smoothstep(.13,.67,filament*.63+knots*.48),fringe);
  ${orion ? "" : "float wave=length(q*vec2(1.,1.45)); col+=vec3(.12,.29,.5)*exp(-wave*4.)*pow(.5+.5*cos(42.*wave-time*2.2),4.);"}
  gl_FragColor=vec4(max(col-.027,0.),coverage*feather(st)*facing*(.91-.21*smoothstep(.74,1.,light)));
 }`
  );
}

function gas(orion: boolean, amount: number) {
  return `
 vec2 st=s.xy;
 vec2 q=st*2.-1.;
 float a=s.z*2.-1.;
 float dist=a*sqrt(max(.01,1.-dot(q,q)*.86));
 p=locationInCloud(st,dist*1.05);
 p.xy+=.046*dist*vec2(sin(q.y*6.+time*.12),cos(q.x*5.+time*.16));
 vec3 col=texture2D(image,st).rgb;
 float facing=opacityFacing(modelViewMatrix[2].xyz,modelViewMatrix[3].xyz);
 vec2 side=vec2(.5+dist*.42,s.y)+.054*q.x;
 vec3 depthColor=texture2D(image,side).rgb;
 col=mix(.45*col+.55*depthColor,col,facing);
 float light=max(col.r,max(col.g,col.b));
 float star=step(.9978,s.z);
 col=max(mix(vec3(light),col,1.3)-.029,vec3(0.));
 float blur=mix(1.72,1.,facing);
 float weight=feather(st)*mix(.42,.096,facing)*(.44+.52*light)*(1.-a*a)/(blur*blur);
 diameter=${Math.sqrt(((orion ? 28 : 16) * 13) / amount).toFixed(5)}*(.75+abs(a)*.7)*blur;
 if(star>.5){
  p.z=cos(s.x*40.)*1.4;
  diameter=.024+pow(s.y,4.)*.06;
  col=mix(vec3(.48,.75,1.),vec3(1.,.72,.46),s.x)+light;
  weight=feather(st)*(.73+.15*sin(70.*s.x+time*1.2));
 }
 tint=vec4(col,weight);
 `;
}

export function Nebula({ sim, orion }: { sim: Sim; orion: boolean }) {
  const mat = useRef<T.ShaderMaterial>(null!);
  const noiseMap = useTexture("/cloud.webp");
  useFrame(() => {
    mat.current.uniforms.time.value = sim.t - sim.focusStart;
  });
  const map = useTexture(
    orion ? "/assets/nebulae/orion.webp" : "/assets/nebulae/crab.webp",
  );
  const amount = [34000, 65000, 115000, 175000][sim.quality];
  return (
    <>
      {orion ? (
        <group position={[-0.22, 0.28, 0.25]}>
          {[
            [-0.049, 0.025],
            [0.032, 0.043],
            [0.05, -0.019],
            [-0.024, -0.046],
          ].map(([x, y], i) => (
            <group key={i} position={[x, y, i * 0.022]}>
              <Aura
                diameter={0.13 + i * 0.018}
                intensity={2.1}
                color="#d9eaff"
              />
            </group>
          ))}
        </group>
      ) : (
        <group rotation-z={0.53}>
          <Aura diameter={0.48} color="#a3daff" intensity={1.24} />
          <Dust
            sim={sim}
            count={sim.low ? 1300 : 3500}
            trajectory={`
          float a=TAU*s.y;
          float r=.085+.27*fract(s.x+.09*time);
          p=vec3(cos(a)*r,.46*sin(a)*r,.5+.035*s.z+.35*r*sin(a));
          diameter=.018;
          tint=vec4(.38,.72,1.,.19*(1.-smoothstep(.08,.35,r)));
        `}
          />
        </group>
      )}
      <mesh renderOrder={2} frustumCulled={false}>
        <planeGeometry args={[1, 1, sim.low ? 70 : 128, sim.low ? 52 : 96]} />
        <shaderMaterial
          key={sim.quality}
          ref={mat}
          defines={{ LAYERS: [4, 6, 9, 13][sim.quality] }}
          vertexShader={filamentVertex(orion)}
          fragmentShader={filamentFragment(orion)}
          uniforms={{
            image: { value: map },
            noiseMap: { value: noiseMap },
            time: { value: 0 },
          }}
          transparent
          depthWrite={false}
          side={T.DoubleSide}
          forceSinglePass
          blending={T.AdditiveBlending}
        />
      </mesh>
      <Dust
        sim={sim}
        count={amount}
        prelude={volume(orion)}
        trajectory={gas(orion, amount)}
        texture={map}
      />
    </>
  );
}
