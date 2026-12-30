import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as T from "three";
import type { Sim } from "./sim";

export function sequence(seed: number) {
  return () =>
    (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
}

const pointFragment = `
varying vec4 tint;
void main(){
 vec2 d=gl_PointCoord*2.-1.;
 float rr=dot(d,d);
 if(rr>=1.) discard;
 float halo=exp(-rr*4.)*(1.-rr);
 gl_FragColor=vec4(tint.rgb,halo*tint.a);
}`;

// Stable samples for every frame. All motion is evaluated on the GPU using the
// timeline clock so pausing the scene also freezes particle trajectories.
export function Dust({
  sim,
  count,
  trajectory,
  texture,
  sun,
  prelude = "",
}: {
  sim: Sim;
  count: number;
  trajectory: string;
  texture?: T.Texture;
  sun?: T.Vector3;
  prelude?: string;
}) {
  const points = useMemo(() => {
    const r = sequence(3072);
    return Float32Array.from({ length: count * 3 }, r);
  }, [count]);
  const mat = useRef<T.ShaderMaterial>(null!);
  useFrame(({ gl, size }) => {
    mat.current.uniforms.time.value = sim.t;
    mat.current.uniforms.pixelScale.value =
      size.height * gl.getPixelRatio() * 0.5;
  });
  const vs = `
 varying vec4 tint;
 uniform float pixelScale,time;
 uniform sampler2D image;
 uniform vec3 sunDirection;
 const float TAU=6.283185307;
 ${prelude}
 void main(){
  vec3 p;
  float diameter;
  vec3 s=position;
  ${trajectory}
  vec4 mv=modelViewMatrix*vec4(p,1.);
  gl_Position=projectionMatrix*mv;
  float px=diameter*pixelScale*projectionMatrix[1][1]*length(modelViewMatrix[0].xyz)/max(.001,-mv.z);
  gl_PointSize=clamp(px,1.3,128.);
  tint.a*=min(1.,px*px*.592);
 }`;
  return (
    <points frustumCulled={false} renderOrder={4}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[points, 3]} />
      </bufferGeometry>
      <shaderMaterial
        key={count}
        ref={mat}
        transparent
        blending={T.AdditiveBlending}
        depthWrite={false}
        uniforms={{
          time: { value: sim.t },
          pixelScale: { value: 500 },
          image: { value: texture ?? null },
          sunDirection: { value: sun },
        }}
        vertexShader={vs}
        fragmentShader={pointFragment}
      />
    </points>
  );
}

const haloVertex = `
varying vec2 coords;
void main(){
 coords=position.xy*2.;
 vec4 eye=modelViewMatrix*vec4(0.,0.,0.,1.);
 eye.xy+=position.xy*length(modelViewMatrix[0].xyz);
 gl_Position=projectionMatrix*eye;
}`;
const haloFragment = `
varying vec2 coords;
uniform vec3 color;
uniform float intensity;
void main(){
 float d=length(coords);
 float glare=exp(-d*4.)*(1.-smoothstep(.55,1.,d));
 gl_FragColor=vec4(color,glare*intensity);
}`;

export function Aura({
  diameter,
  color,
  intensity,
}: {
  diameter: number;
  color: string;
  intensity: number;
}) {
  return (
    <mesh scale={diameter} renderOrder={2}>
      <planeGeometry />
      <shaderMaterial
        transparent
        depthWrite={false}
        blending={T.AdditiveBlending}
        uniforms={{
          color: { value: new T.Color(color) },
          intensity: { value: intensity },
        }}
        vertexShader={haloVertex}
        fragmentShader={haloFragment}
      />
    </mesh>
  );
}
