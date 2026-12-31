// One unit is one equatorial radius. Offsets are measured from the
// sphere's front meridian (u = .25) at the start of an observation.
export const planets: Record<
  string,
  {
    tilt: [number, number, number];
    pole: number;
    phase: number;
    speed: number;
  }
> = {
  mercury: { tilt: [1.24, 0, -0.08], pole: 1, phase: -2.93, speed: 0.019 },
  moon: { tilt: [1.12, 0, -0.12], pole: 1, phase: -1.5, speed: 0.023 },
  mars: { tilt: [1.22, 0, 0.12], pole: 0.994, phase: -0.47, speed: 0.036 },
  venus: { tilt: [1.09, 0, 0.015], pole: 1, phase: 0.07, speed: -0.046 },
  saturn: { tilt: [1.5, 0, -0.53], pole: 0.902, phase: -0.47, speed: 0.064 },
  uranus: { tilt: [0.28, 0, 2.1], pole: 0.977, phase: -0.12, speed: 0.045 },
  neptune: { tilt: [0.87, 0, 0.052], pole: 0.983, phase: -2.04, speed: 0.057 },
};

export const surfaceVertex = `
varying vec3 n,local,eye,localLight;
varying vec2 coord;
uniform vec3 sunDirection;
#ifdef TERRAIN
uniform sampler2D relief;
uniform float reliefScale;
#endif
void main(){
 local=position;
 #ifdef TERRAIN
   // Displace the silhouette using the same DEM as the horizon test.
   float h=textureLod(relief,vec2(fract(uv.x),uv.y),1.).r;
   local*=1.+(h-.5)*reliefScale*.55*smoothstep(.0,.04,length(position.xz));
 #endif
 n=normalMatrix*normal;
 coord=uv;
 localLight=normalize(transpose(normalMatrix)*sunDirection);
 vec4 view=modelViewMatrix*vec4(local,1.);
 eye=-view.xyz;
 gl_Position=projectionMatrix*view;
}`;

const ringProfile = `
// Map texture landmarks to the inner edge of C, the Cassini Division
// and the outer edge of A. Use the same transmission for the shadow.
uniform sampler2D rings;
vec4 ice(float r) {
 float x=(r-1.17)/1.17;
 vec4 sampleIce=texture2D(rings,vec2(clamp(x,0.,1.),.5));
 float width=max(.002,fwidth(r)*.48);
 float gap=1.-smoothstep(.034-width,.034+width,abs(r-1.986));
 float encke=1.-smoothstep(.004-width,.004+width,abs(r-2.214));
 float opacity=sampleIce.a*(1.-.92*gap)*(1.-.85*encke);
 opacity*=smoothstep(1.22,1.26,r)*(1.-smoothstep(2.26,2.28,r));
 return vec4(sampleIce.rgb,opacity);
}
`;

export const ringShadow = `
// Intersect the ray to the Sun with Saturn's oblate globe (pole along Z).
float ringLight(vec3 point,vec3 sun){
 vec3 p=point*vec3(1.,1.,1./.902);
 vec3 l=normalize(sun*vec3(1.,1.,1./.902));
 float t=max(0.,-dot(p,l));
 return smoothstep(.981,1.017,length(p+t*l));
}
`;

export const ringFragment = `
varying vec3 local,localLight;
uniform float fillLight;
${ringProfile}
${ringShadow}
void main(){
 float r=length(local.xy);
 vec4 band=ice(r);
 float light=mix(ringLight(local,localLight),1.,fillLight);
 float a=band.a;
 vec3 albedo=band.rgb*vec3(1.31,1.30,1.23)+vec3(.10,.105,.109);
 albedo*=mix(.90,1.,smoothstep(1.47,1.75,r));
 vec3 c=albedo*albedo*mix(vec3(.034,.042,.061),vec3(1.13),light);
 gl_FragColor=vec4(c,a);
 #include <colorspace_fragment>
}`;

// One annulus with screen-space filtered radial profiles avoids broken
// lines when a narrow Uranian ring falls between two pixel centres.
export const narrowRings = `
varying vec3 local,localLight;
uniform float fillLight;
float lineAt(float r,float center,float feather){
 float u=abs(r-center)/feather;
 return 1.-smoothstep(.06,1.,u);
}
void main(){
 float r=length(local.xy);
 float w=max(.002,fwidth(r)*.75);
 float a=.36*lineAt(r,1.64,w+.003)+.42*lineAt(r,1.67,w+.003)
        +.25*lineAt(r,1.74,w+.003)+.45*lineAt(r,1.80,w+.003)
        +.23*lineAt(r,1.86,w+.003)+.82*lineAt(r,2.,w+.005);
 float t=max(0.,-dot(local,localLight));
 float light=mix(smoothstep(.97,1.016,length(local+t*localLight)),1.,fillLight);
 gl_FragColor=vec4(vec3(.32,.42,.44),a*(.08+.52*light)*min(1.,.018/w));
 #include <colorspace_fragment>
}`;

const common = `
varying vec3 n,local,eye,localLight;
varying vec2 coord;
uniform vec3 sunDirection;
uniform sampler2D base,cloud,relief;
uniform float time,study,fillLight;
const float pi=3.14159265;
const float tau=2.*pi;
`;

// Keep the orbit view inexpensive and readable even at crescent phase.
export const distantFragment =
  common +
  `
void main(){
 vec3 f=texture2D(base,coord).rgb;
 float mu=max(0.,dot(normalize(n),sunDirection));
 gl_FragColor=vec4(pow(f,vec3(2.2))*(vec3(.069,.081,.12)+1.31*sqrt(mu)),1.);
 #include <colorspace_fragment>
}`;

export const rockFragment =
  common +
  `
uniform float reliefScale;
uniform bool mars,moon;
float heightAt(vec2 uv){
 return texture2D(relief,vec2(fract(uv.x),clamp(uv.y,0.,1.))).r;
}
void main(){
 vec3 p=normalize(local),l=normalize(localLight);
 vec3 east=normalize(vec3(p.z,0.,-p.x)),north=cross(p,east);
 float cosLat=max(.09,length(p.xz));
 float texel=1./float(textureSize(relief,0).x);
 // Central differences in the local tangent plane. The east-west
 // distance of a pixel decreases with latitude.
 float stepU=max(texel,.58*length(fwidth(coord)*vec2(cosLat,.5)));
 vec2 du=vec2(stepU/cosLat,0.),dv=vec2(0.,2.*stepU);
 float h=heightAt(coord);
 vec2 slope=vec2(heightAt(coord+du)-heightAt(coord-du),
                 heightAt(coord+dv)-heightAt(coord-dv))*(reliefScale/(2.*tau*stepU));
 float mu=dot(p,l);
 vec2 sun=vec2(dot(east,l),dot(north,l));
 float lit=dot(normalize(vec3(-slope,1.)),vec3(sun,mu));
 // Short horizon test along the surface towards the light. A raised
 // rim can cast a shadow on a lower crater floor at grazing angles.
 float horizon=0.;
 for(int i=1;i<=7;i++){
   float d=stepU*float(i*i);
   vec2 uv=coord+sun*vec2(1./cosLat,2.)*d;
   float elevation=textureLod(relief,vec2(fract(uv.x),uv.y),log2(stepU/texel)+.34*float(i-1)).r;
   horizon=max(horizon,(elevation-h)*reliefScale/(tau*d)-.5*tau*d);
 }
 float day=mix(smoothstep(-.032,.045,mu),1.,fillLight);
 float shadow=mix(.24,1.,smoothstep(-.16,.08,mu-horizon));
 float light=(pow(max(lit,0.),.71)*shadow+.035*max(mu,0.))*day;
 vec3 f=texture2D(base,coord).rgb;
 vec3 detail=f-textureLod(base,coord,3.).rgb;
 f=clamp(f+detail*.49,0.,1.);
 float edge=1.-clamp(dot(normalize(n),normalize(eye)),0.,1.);
 // Diffuse inspection lighting retains relief without a dark hemisphere.
 float cavity=clamp(4.*h-heightAt(coord+du)-heightAt(coord-du)-heightAt(coord+dv)-heightAt(coord-dv),-.25,.25);
 light=mix(light,.90-.24*edge*edge+.55*cavity-.13*min(length(slope),1.),fillLight);
 vec3 c;
 if(mars){
   float polar=smoothstep(.58,.94,f.b);
   vec3 rust=mix(f,vec3(dot(f,vec3(.48,.42,.10))),.19);
   vec3 albedo=mix(rust*vec3(1.07,1.06,1.),f,polar);
   c=pow(albedo,vec3(2.12))*(vec3(.046,.052,.062)+1.17*light);
   float haze=texture2D(cloud,p.xy*.34+.5+p.z*.1+sin(.08*time)*.017).r;
   c+=vec3(.69,.39,.23)*day*(.021+.09*pow(haze,4.)+.26*pow(edge,3.));
   c+=vec3(.51,.64,.82)*day*pow(edge,12.)*.38;
 }else{
   // Airless surfaces retain contrast right up to the limb.
   float dust=dot(f,vec3(.3,.58,.12));
   vec3 albedo=moon ? mix(f,vec3(dust),.45)*vec3(.91,.92,.94)
                    : mix(vec3(.96,.92,.90),vec3(1.06,1.04,1.02),dust)*dust;
   float scatter=(1.+.20*edge)*(moon?1.06:1.30);
   c=pow(albedo,vec3(2.25))*(vec3(.043,.047,.056)+light*scatter);
 }
 gl_FragColor=vec4(c,1.);
 #include <colorspace_fragment>
}`;

export const cloudFragment =
  common +
  ringProfile +
  `
uniform bool venus,saturn,uranus;
float noiseAt(vec2 v){
 // Mirrored repeat in the interior of the noise field.
 return texture2D(cloud,abs(fract(v*.5)*2.-1.)).r-.5;
}
void main(){
 vec3 N=normalize(n),V=normalize(eye),p=normalize(local);
 float mu=dot(N,sunDirection);
 float edge=1.-clamp(dot(N,V),0.,1.);
 float lat=(coord.y-.5)*pi;
 float pole=smoothstep(.02,.46,length(p.xz));
 // Work in a periodic longitude for the cloud layers, without a seam
 // when the planet rotates past the texture boundary.
 vec2 wind=p.xz;
 float phase=.048*time*(.4+.65*sin(lat*6.));
 wind=mat2(cos(phase),sin(phase),-sin(phase),cos(phase))*wind;
 vec2 at=vec2(wind.x+.36*wind.y,lat);
 float roll=noiseAt(.48*at+.4);
 float sweep=lat+(venus?.27:.011)*roll;
 vec2 trail=vec2(wind.x*.17+wind.y*.11+.51,sweep);
 float mist=noiseAt(trail+.047*roll);
 float streak=noiseAt(trail*vec2(2.7,4.8)+.06*mist);
 float curls=(mist*.72+streak*.4)*pole;
 vec2 uv=coord;
 // Each latitude advects at its own rate. The oscillation bounds long-term shear.
 float jets=sin(lat*(saturn ? 31. : 13.)+.45*roll);
 uv.x=fract(uv.x+pole*(venus?.009:.004)*jets*sin(.46*time));
 uv.y+=pole*(venus?.038:.003)*(roll+.30*curls);
 vec3 f=textureGrad(base,uv,dFdx(coord),dFdy(coord)).rgb;
 vec3 rim;
 if(venus){
   float hood=smoothstep(.76,1.46,abs(lat));
   float wisps=noiseAt(at*vec2(.72,1.63)+vec2(.11*roll,.084*mist));
   float billow=(f.g-.778)*1.46+.14*curls+.076*wisps;
   vec3 enhanced=vec3(.916,.749,.507)+vec3(.73,.99,1.18)*billow;
   enhanced=mix(enhanced,vec3(.99,.895,.694),hood*.68);
   f=mix(enhanced,vec3(.947,.908,.797)+billow*.22,study);
   rim=vec3(1.,.79,.52);
 }else if(saturn){
   float ribbons=noiseAt(vec2(.44+wind.x*.072,sweep*2.4+curls*.017));
   f=(f-vec3(.77,.699,.58))*1.21+vec3(.725,.65,.546);
   f+=pole*(.086*ribbons+.063*curls);
   // Six-sided northern jet with a small, darker polar vortex.
   if(lat>1.08){
     float a=mod(tau*coord.x,pi/3.)-pi/6.;
     float hex=length(p.xz)*cos(a)+.013*mist;
     f=mix(f,vec3(.33,.407,.419)+mist*.11,.70*(1.-smoothstep(.201,.248,hex)));
     f+=.081*exp(-99.*abs(hex-.23));
     f*=.55+.45*smoothstep(.016,.061,length(p.xz));
   }
   rim=vec3(.86,.77,.62);
 }else if(uranus){
   // A pale polar hood and a narrow collar over a low-contrast disk.
   float cap=smoothstep(.64,.85,lat+curls*.072);
   float collar=exp(-53.*abs(sweep-.66+.021*curls));
   float belts=noiseAt(vec2(.33+.037*wind.x,sweep*1.83));
   vec3 blue=f*vec3(.65,.871,.94)+pole*(belts*.092+.048*curls);
   blue+=vec3(.11,.138,.14)*collar;
   float high=smoothstep(.14,.34,curls)*exp(-15.*abs(lat-.566));
   blue+=high*vec3(.48,.33,.27);
   f=mix(blue,vec3(.817,.916,.883)+.08*mist,cap*.95);
   f=mix(f,vec3(.615,.809,.839)+.39*(f-vec3(.5,.768,.81)),study);
   rim=vec3(.41,.84,.92);
 }else{
   // The vortex and its companion clouds are in the original map.
   // Enhance their local contrast rather than adding another dark spot.
   vec3 detail=f-textureLod(base,uv,4.1).rgb;
   float threads=noiseAt(trail*vec2(1.15,2.28)+.033*roll);
   vec3 blue=vec3(.09,.207,.223)+f*vec3(.865,.91,.925);
   blue+=detail*1.16+pole*(.062*curls+.05*threads);
   float wisps=smoothstep(.14,.35,.75*threads+.52*curls);
   float jet=exp(-15.*abs(sweep-.39))+exp(-22.*abs(sweep+.50));
   blue+=vec3(.49,.42,.32)*jet*wisps;
   f=mix(blue,vec3(.535,.732,.819)+.42*(blue-vec3(.266,.475,.791)),study);
   rim=vec3(.315,.65,1.);
 }
 float day=mix(smoothstep(-.085,.14,mu),1.,fillLight);
 float light=mix(day*(.081+1.01*pow(max(0.,mu),.66)),.98-.31*edge*edge,fillLight);
 vec3 c=pow(clamp(f,.0,1.),vec3(2.2))*(vec3(.032,.039,.054)+light);
 c+=rim*pow(edge,3.6)*(.012+.31*day);
 c+=rim*pow(edge,12.)*day*(.18+.65*pow(max(0.,dot(-V,sunDirection)),4.));
 if(saturn){
   float t=-p.y*sign(localLight.y)/max(.0001,abs(localLight.y));
   float r=length(p.xz+t*localLight.xz);
   vec4 band=ice(r);
   if(t>0.)c*=1.-.86*band.a*(1.-fillLight);
 }
 gl_FragColor=vec4(c,1.);
 #include <colorspace_fragment>
}`;
