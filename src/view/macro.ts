import {eyeField} from './eye-field'

// Independent of Three, the character model, and the game loop.
export const macroVertex=/* glsl */ `#version 300 es
void main(){
 vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);
 gl_Position=vec4(p,0.,1.);
}`
export const macroFragment=/* glsl */ `#version 300 es
precision highp float;
uniform vec2 viewport;
uniform vec2 angles;
uniform bool section;
uniform float pupil,key,brightness;
out vec4 result;
${eyeField}
float line(float d,float width,float aa){
 return hanDisc(abs(d)-width,aa);
}
float segment(vec2 p,vec2 a,vec2 b){
 vec2 ab=b-a;
 return length(p-a-ab*clamp(dot(p-a,ab)/max(.00001,dot(ab,ab)),0.,1.));
}
// Horizontal projection of a fan of parallel rays through the central
// meridian. Both panels use the very same surface-to-pigment transform.
vec3 profile(vec2 p,vec3 view,float mm){
 vec3 col=vec3(.013,.023,.034);
 float x=abs(p.x);
 float arc=length(p+vec2(0.,5.88))-8.35;
 float cut=hanDisc(x-5.72,mm);
 float film=cut*hanDisc(arc,mm)*smoothstep(-mm,mm,p.y);
 col+=vec3(.035,.123,.165)*film*(1.+.22*p.y);
 col+=vec3(.47,.79,.99)*cut*line(arc,.031,mm);
 float tissue=line(p.y+.129,.129,mm)*cut* smoothstep(pupil-mm,pupil+mm,x);
 col+=vec3(.79,.49,.27)*tissue*(.81+.15*sin(p.x*14.)+.12*sin(p.x*28.7));
 col+=vec3(.43,.59,.64)*line(p.y-.002,.007,mm)*cut*hanDisc(x-pupil,mm);
 for(int i=-2;i<=2;i++){
  float u=float(i)*2.19;
  vec2 origin=vec2(u,sqrt(8.35*8.35-u*u)-5.88);
  vec2 start=origin+view.xz*((3.81-origin.y)/view.z);
  vec2 end=vec2(hanTrace(vec2(u,0.),view).x,0.);
  col+=vec3(1.,.65,.29)*hanDisc(segment(p,start,origin)-.021,mm);
  col+=vec3(.24,.93,.82)*hanDisc(segment(p,origin,end)-.022,mm);
  col+=vec3(.77,.95,1.)*(hanDisc(length(p-origin)-.074,mm)+hanDisc(length(p-end)-.066,mm));
 }
 return col;
}
void main(){
 float mm=14.7/min(viewport.x,viewport.y);
 vec2 p=(gl_FragCoord.xy-viewport*.5)*mm;
 vec2 s=sin(angles),c=cos(angles);
 vec3 view=vec3(s.x*c.y,s.y,c.x*c.y);
 if(section){
  if(p.y< -2.35){
   result=vec4(profile(p+vec2(0.,6.49),view,mm),1.);
   return;
  }
  p=(p-vec2(0.,2.5))*1.53;
  mm*=1.53;
 }
 float r=length(p);
 // Orthographic ray through the front hemisphere, rotated into iris space.
 vec3 origin=vec3(0.,0.,6.09)+p.x*vec3(c.x,0.,-s.x)+p.y*vec3(-s.x*s.y,c.y,-c.x*s.y);
 float along=dot(origin,view);
 float delta=along*along-dot(origin,origin)+8.35*8.35;
 vec3 hit=origin+view*(sqrt(max(0.,delta))-along);
 vec2 xy=hit.xy;
 vec3 col=mix(vec3(.026,.045,.059),vec3(.013,.023,.034),smoothstep(4.,7.4,r));
 if(r<6.18&&delta>0.&&hit.z>5.86){
  HanOptics f=hanOptics(xy,view,xy,vec2(8.,-8.),1.,pupil,key,mm);
  float mask=hanDisc(length(xy)-5.57,.14);
  vec3 dye=max(f.pigment-vec3(.0053,.0031,.004),vec3(0.));
  vec3 layer=dye*vec3(2.88,2.72,2.51)+f.reflection;
  vec3 glass=pow(layer,vec3(.4545));
  glass+=vec3(.05,.08,.1)*pow(min(1.,r/5.65),4.);
  col=mix(col,glass*brightness,mask);
 }
 float turn=atan(p.y,p.x+.00001)*.159154943+.5;
 float major=abs(fract(turn*12.+.5)-.5);
 float minor=abs(fract(turn*120.+.5)-.5);
 float tick=line(minor*.34,.009,mm)*line(r-6.57,.071,mm);
 float mark=line(major*3.45,.012,mm)*line(r-6.69,.19,mm);
 float ring=.38*line(r-6.27,.009,mm)+.22*line(r-7.1,.008,mm);
 float pointer=line(r-6.7,.23,mm)*line((turn-.75)*42.+angles.x*6.7,.038,mm);
 col+=vec3(.42,.54,.58)*(.55*tick+.62*mark+ring);
 col=mix(col,vec3(1.,.68,.33),pointer);
 result=vec4(col,1.);
}`
