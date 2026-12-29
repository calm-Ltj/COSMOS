import { useFrame } from "@react-three/fiber";
import { useTexture } from "@react-three/drei";
import { useRef } from "react";
import * as T from "three";
import type { Sim } from "./sim";
import { Aura, Dust } from "./SkyDust";

const coreVertex = `
varying vec3 local,normalV,eye;
void main(){
 local=position;
 vec4 mv=modelViewMatrix*vec4(position,1.);
 eye=-mv.xyz;
 normalV=normalMatrix*normal;
 gl_Position=projectionMatrix*mv;
}`;
const coreFragment = `
varying vec3 local,normalV,eye;
uniform sampler2D gas;
uniform float time;
uniform vec3 light;
void main(){
 vec3 n=normalize(local);
 float rim=pow(1.-max(dot(normalize(normalV),normalize(eye)),0.),.83);
 float c=texture2D(gas,n.xy*.23+vec2(.52,.49)+n.z*.027).r;
 vec2 uv=n.zy*.29+vec2(.52,.49)+n.x*.17+c*.062;
 float r=texture2D(gas,uv+sin(n.y*28.+time*.56)*.002).r;
 float m=texture2D(gas,uv*.75+.12+c*.048).r;
 float layer=.13+.6*c+.57*r+.3*m;
 float cap=pow(abs(n.y),26.);
 float fracture=pow(max(0.,1.-abs(m-r-.036)*21.),3.);
 vec3 albedo=light*(.13+layer*layer*.73);
 albedo+=vec3(.84,.94,1.)*(.033+.76*rim*rim+cap*.68+layer*layer*.105);
 albedo+=vec3(.28,.66,.95)*fracture*.29;
 gl_FragColor=vec4(albedo,1.);
}`;

// Dipole field lines follow r = L sin²(θ). A small number of repeating
// longitudes keeps the plasma streams legible as the inclined axis turns.
function field(pulsar: boolean, count: number, radius: number) {
  return `
 float lane=floor(s.x*42.);
 float L=mix(${radius + 0.2},2.08,fract(lane*.56274));
 float a=lane*2.39996+.013*(s.x-.5)+.008*sin(time*1.55+lane);
 float phi=.5*TAU*fract(s.y+time*.072);
 float r=L*sin(phi)*sin(phi);
 r+=.013*(s.z-.5);
 p=vec3(cos(a)*sin(phi),cos(phi),sin(a)*sin(phi))*r;
 diameter=${(0.029 * Math.sqrt(30000 / count)).toFixed(4)}*(.72+s.z*.73);
 vec3 glow=${pulsar ? "vec3(.48,.36,1.)" : "vec3(.18,.62,1.)"};
 float flow=.64+.36*sin(12.*phi+lane-1.98*time);
 tint=vec4(glow*mix(1.,1.72,flow),.52*flow*(1.-smoothstep(1.26,2.05,r)));
 `;
}

function jets(count: number, radius: number) {
  return `
 float t=fract(s.x+time*.54);
 float a=s.y*TAU;
 float r=(.028+.26*t)*sqrt(fract(s.z*2.));
 float y=${radius - 0.05}+t*2.34;
 p=vec3(r*cos(a),y*sign(s.z-.5),r*sin(a));
 float ripple=.68+.27*cos(18.*y-time*6.)+.18*cos(a*4.+time*2.);
 diameter=${(0.073 * Math.sqrt(12000 / count)).toFixed(4)}*(.87+t);
 tint=vec4(mix(vec3(.91,.97,1.),vec3(.26,.48,1.),smoothstep(.015,.69,t)),.135*ripple*pow(1.-t,1.24));
 `;
}

export function CompactStar({ sim, pulsar }: { sim: Sim; pulsar: boolean }) {
  const gas = useTexture("/cloud.webp");
  const spin = useRef<T.Group>(null!);
  const mat = useRef<T.ShaderMaterial>(null!);
  const radius = pulsar ? 0.49 : 0.79;
  const amount = [11000, 18000, 27000, 42000][sim.quality];
  useFrame(() => {
    spin.current.rotation.y = sim.t * (pulsar ? 1.26 : 0.32);
    mat.current.uniforms.time.value = sim.t;
  });
  return (
    <group rotation={[0.23, 0, -0.32]}>
      <group ref={spin}>
        <group rotation-z={pulsar ? -0.47 : -0.16}>
          <mesh>
            <sphereGeometry args={[radius, 80, 48]} />
            <shaderMaterial
              ref={mat}
              uniforms={{
                gas: { value: gas },
                light: { value: new T.Color(pulsar ? "#9778ff" : "#339bfd") },
                time: { value: sim.t },
              }}
              vertexShader={coreVertex}
              fragmentShader={coreFragment}
            />
          </mesh>
          <Aura
            diameter={5.4}
            color={pulsar ? "#9564f7" : "#259bff"}
            intensity={1.08}
          />
          <Dust
            sim={sim}
            count={amount}
            trajectory={field(pulsar, amount, radius)}
          />
          {pulsar && (
            <Dust
              sim={sim}
              count={amount / 2}
              trajectory={jets(amount / 2, radius)}
            />
          )}
          {[-1, 1].map((side) => (
            <group key={side} position-y={side * radius}>
              <Aura diameter={1.62} color="#94daff" intensity={0.83} />
              <Aura diameter={0.62} color="#fbffff" intensity={1.6} />
            </group>
          ))}
        </group>
      </group>
    </group>
  );
}
