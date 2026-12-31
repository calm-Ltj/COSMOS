import { Euler, Vector3 } from "three";
import type { Sim } from "./sim";
import type { Camera, Mesh } from "three";

// Hubble OPAL 2019, 3600 x 1800, north up. Sphere UV starts at bottom left.
export const stormU = 723 / 3600;
export const stormV = 1 - 1125 / 1800;
export const initialSpin = (0.25 - stormU) * 2 * Math.PI - 0.36;
export const tilt = new Euler(0.87, 0, 0.07);
export function spin(sim: Sim) {
  return initialSpin + (sim.t - sim.focusStart) * 0.003;
}
export function stormNormal(out: Vector3) {
  return out.setFromSphericalCoords(
    1,
    Math.PI * (1 - stormV),
    2 * Math.PI * (stormU - 0.25),
  );
}
const streams = [1, -1, 0].map((side) =>
  Array.from({ length: 25 }, (_, i) => {
    const t = i / 24,
      angle = 4.95 * t + 0.35;
    const u =
      stormU + (side ? (0.029 - 0.058 * t) * side : 0.015 * Math.cos(angle));
    const v = stormV + (side ? 0.046 * side : 0.019 * Math.sin(angle));
    return new Vector3().setFromSphericalCoords(
      1,
      Math.PI * (1 - v),
      2 * Math.PI * (u - 0.25),
    );
  }),
);
const localCamera = new Vector3(),
  point = new Vector3();
export function projectWinds(
  surface: Mesh,
  camera: Camera,
  size: { width: number; height: number },
) {
  const svg = document.getElementById("jet-arrows");
  if (!svg) return;
  surface.worldToLocal(localCamera.copy(camera.position));
  streams.forEach((line, i) => {
    let path = "";
    for (const p of line) {
      if (p.dot(localCamera) <= 1) {
        path = "";
        break;
      }
      point.copy(p).applyMatrix4(surface.matrixWorld).project(camera);
      path +=
        (path ? "L" : "M") +
        (((point.x + 1) * size.width) / 2).toFixed(1) +
        " " +
        (((1 - point.y) * size.height) / 2).toFixed(1);
    }
    svg.children[i + 1].setAttribute("d", path);
  });
}
export const jupiterFragment = `
varying vec3 n,eye;
varying vec2 coord;
uniform sampler2D base;
uniform vec3 sunDirection;
uniform float time,fillLight;
const vec2 center = vec2(${stormU}, ${stormV});
void main(){
 vec3 N=normalize(n),V=normalize(eye);
 vec2 span=vec2(.023,.031);
 vec2 storm=(coord-center)/span;
 float radius=length(storm);
 // Each jet travels around its whole latitude. Feather its edges, never rewind the clouds.
 float latitude=coord.y-center.y;
 float band=smoothstep(.027,.042,abs(latitude))*(1.-smoothstep(.067,.092,abs(latitude)));
 vec2 flow=vec2(fract(coord.x+sign(latitude)*time*.0027),coord.y);
 vec3 moving=textureGrad(base,flow,dFdx(coord),dFdy(coord)).rgb;
 vec3 f=mix(texture2D(base,coord).rgb,moving,band);
 // Finer cloud structure outside the storm, without moving the OPAL anchor.
 float detailWeight=smoothstep(.092,.16,abs(latitude))*(1.-smoothstep(.39,.49,abs(coord.y-.5)));
 vec2 upper=vec2(fract(coord.x+.001*time*sign(sin(coord.y*60.))),coord.y);
 vec3 wisps=textureGrad(base,upper,dFdx(coord),dFdy(coord)).rgb-textureLod(base,upper,3.).rgb;
 f=clamp(f+wisps*detailWeight*.52,0.,1.);
 if(radius<1.24){
   float angle=-time*.19*(1.28-.34*smoothstep(.22,1.,radius));
   vec2 p=mat2(cos(angle),sin(angle),-sin(angle),cos(angle))*storm;
   vec2 uv=center+p*span;
   vec3 spot=texture2D(base,uv).rgb;
   // Local contrast from the same OPAL exposure. Fade it out on the distant disk.
   float closeUp=1.-smoothstep(.00045,.0012,length(fwidth(coord)));
   float detail=dot(spot-textureLod(base,uv,3.).rgb,vec3(.3,.6,.1));
   spot+=closeUp*clamp(detail*2.6,-.13,.13);
   spot=vec3(spot.r*1.23,spot.g,mix(spot.b,spot.r,.32));
   f=mix(clamp(spot,0.,1.),f,smoothstep(.66,1.22,radius));
 }
 float mu = dot(N, sunDirection);
 float rim = 1. - clamp(dot(N,V),0.,1.);
 vec3 linear = pow(f,vec3(2.2));
 float light = mix(pow(max(mu,0.),.72),.86-.28*rim*rim,fillLight);
 vec3 c = linear * (vec3(.035,.043,.062) + light*1.26);
 c += vec3(.22,.28,.38) * pow(rim,4.) * mix(smoothstep(-.24,.65,mu),.7,fillLight);
 gl_FragColor=vec4(c,1.);
 #include <colorspace_fragment>
}`;
