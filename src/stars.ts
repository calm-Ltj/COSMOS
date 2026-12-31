// Illustrative stellar surfaces. Sample in the rotating frame, with no
// cylindrical pinch at the poles. The photosphere and halo are separate.
export const starFragment = `
varying vec3 n,local,eye;
varying vec2 coord;
uniform sampler2D base,cloud,granules;
uniform int style;
uniform float time,study;
vec3 weight;
float layer(sampler2D field,vec3 p){
 vec3 q=abs(fract((p+.51)*.5)*2.-1.);
 return dot(weight,vec3(texture2D(field,q.yz).r,texture2D(field,q.xz).r,texture2D(field,q.xy).r));
}
float spot(vec3 p,vec3 center,float radius,float corrugation){
 float d=length(p-normalize(center))/radius+corrugation;
 float core=1.-smoothstep(.32,.61,d);
 float penumbra=1.-smoothstep(.72,1.08,d);
 return .54*core+.39*penumbra;
}
void main(){
 vec3 p=normalize(local);
 weight=pow(abs(p),vec3(5.));
 weight/=dot(weight,vec3(1.));
 float mu=clamp(dot(normalize(n),normalize(eye)),0.,1.);
 float darkening=.27+.73*pow(mu,.68);
 float eddy=layer(cloud,p*.41+.013*sin(p.zxy*7.+time*.18))-.5;
 vec3 q=p+(.009+.006*sin(time*.16))*eddy;
 float fine=layer(cloud,q*2.3+time*.004)-.5;
 float scale=style==3?.59:style==4?.87:style==5?1.32:1.91;
 float grains=layer(granules,(q+.003*fine)*scale)-.53;
 float textureHeat=.35*eddy+.26*fine+.88*grains;
 vec3 c;
 if(style==0){
   vec3 field=texture2D(base,coord).rgb;
   // Two evolving convection scales and faculae around active regions.
   float convection=layer(granules,3.8*q+fine*.016+.007*sin(time*.42+p.zxy*17.))-.5;
   float heat=field.g-.48+.71*textureHeat+.31*convection;
   float rough=.59*fine+.23*grains;
   float spots=spot(p,vec3(-.29,-.08,.96),.047,rough)
     +spot(p,vec3(-.22,-.115,.97),.022,rough)
     +spot(p,vec3(-.187,-.105,.97),.012,rough)
     +spot(p,vec3(.5,.24,.8),.024,rough)
     +spot(p,vec3(.55,.257,.81),.014,rough)
     +spot(p,vec3(-.3,.19,-.8),.036,rough);
   c=mix(vec3(.58,.103,.009),vec3(1.48,.748,.176),smoothstep(-.42,.59,heat));
   c+=vec3(.28,.224,.12)*grains+vec3(.4,.41,.16)*pow(field.b,2.);
   float faculae=layer(cloud,p*1.37+.026*eddy+time*.001)-.5;
   c+=vec3(.46,.3,.1)*smoothstep(.12,.30,faculae)*(.85-mu*.65);
   c*=1.-min(.96,spots);
   // A lower-contrast continuum-like view, with the spot group preserved.
   c=mix(c,vec3(1.,.956,.84)*(.93+.5*textureHeat)*(1.-min(.93,spots)),study);
 }else if(style==1){
   c=vec3(.584,.776,1.12)*(.92+.93*textureHeat);
 }else if(style==2){
   // Gravity darkening on Vega: cooler, dimmer equator.
   float heat=smoothstep(0.,.9,abs(p.y));
   c=mix(vec3(.21,.39,.79),vec3(.87,1.02,1.15),heat)*(.87+.77*textureHeat);
 }else if(style==3){
   float convection=layer(cloud,p*.18+.048*eddy+.017*sin(p.yzx*6.+time*.12));
   float opacity=smoothstep(.08,.63,-p.y+.52*p.x+eddy*.99);
   float heat=clamp(convection+.51*eddy+.18*textureHeat+.27*fine+.076,0.,1.);
   c=mix(vec3(.19,.009,.002),vec3(1.49,.463,.086),heat*heat);
   c*=1.-.81*opacity;
 }else if(style==4){
   c=vec3(1.12,.787,.46)*(1.+.81*textureHeat+.27*eddy)*(.82+.145*sin(time*1.4));
 }else{
   float flare=length(p-normalize(vec3(.53,.217,.86)));
   float burst=pow(.5+.5*cos(.94*time),6.);
   float flash=(.12+burst)*exp(-21.*flare)*max(.1,1.+1.9*fine);
   float spots=spot(p,vec3(-.34,-.02,.9),.19,1.04*eddy+.84*fine)
     +spot(p,vec3(-.54,-.11,.81),.101,.99*eddy+fine);
   c=vec3(1.08,.119,.047)*pow(max(.1,.91+textureHeat),2.)*(1.-.82*spots);
   c+=vec3(5.1,2.84,1.65)*flash;
 }
 c*=darkening;
 gl_FragColor=vec4(max(c,vec3(0.)),1.);
 #include <colorspace_fragment>
}`;

// Loops of plasma with multiple braided strands and diffuse envelopes.
export const prominence = `
 float strand=floor(s.z*37.);
 float phase=fract(s.x+.042*time);
 float a=3.14159*phase;
 float arch=sin(a);
 float wave=sin(strand*2.41+time*.29);
 float width=.007+.014*s.z;
 float reach=.097+s.z*.136+.013*wave;
 float curl=sin(8.*a+.62*strand+.33*time);
 p=vec3(.965+reach*arch,(.09+.072*s.z)*cos(a)+.026*arch*wave,.084*wave+.076*cos(a));
 p.xy+=vec2(.007*curl+.016*sin(5.*a+time*.21),.008*sin(4.*a+time*.29+strand))+.017*(s.y-.5)*vec2(arch,cos(a));
 diameter=width*(.49+1.32*s.y);
 float flow=.68+.23*cos(6.*a-time+strand);
 tint=vec4(1.,.155+.195*s.z,.039,.155*flow*(1.35-.68*s.y)*(.78+.44*wave));
`;
