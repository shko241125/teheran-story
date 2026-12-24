// A vertex belongs to a material region and at most one wheel pivot.
// The four wheels can turn and rotate without a scene object per wheel.
attribute vec2 partID;
attribute vec4 ride;
attribute vec4 option;
uniform vec4 wheelCenters; // half track, radius, front axle Z, rear axle Z
uniform float atlasScale;
varying vec4 fleetInfo;    // coating, roughness, metallic, mode
varying vec3 fleetGlow;
varying vec2 fleetUv;
varying vec3 factory;
varying vec3 localBody;
mat3 spin(){
 if(partID.y<.5)return mat3(1.);
 float c=ride.x,s=ride.y;
 mat3 axle=mat3(1.,0.,0.,0.,c,s,0.,-s,c);
 if(partID.y>2.5)return axle;
 float a=option.z;
 float u=cos(a),v=sin(a);
 return mat3(u,0.,-v, 0.,1.,0., v,0.,u)*axle;
}
vec3 pivot(){
 float side=mod(partID.y,2.)>.5?-1.:1.;
 return vec3(wheelCenters.x*side,wheelCenters.y,partID.y<2.5?wheelCenters.z:wheelCenters.w);
}
void applyTraffic(){
 float tag=partID.x;
 vec3 base=color*color;
 fleetInfo=vec4(0.,.54,.095,0.);
 fleetGlow=vec3(0.);
 fleetUv=uv;
 localBody=position;
 factory=vec3(option.xy,option.w);
 if(tag<.5){
  base=instanceColor.rgb;
  fleetInfo=vec4(1.,.278,.31,0.);
 }else if(tag>1.5&&tag<2.5){
  fleetInfo=vec4(0.,.286,.69,0.);
 }else if(tag>2.5&&tag<3.5){
  fleetInfo=vec4(0.,.748,.04,0.);
 }else if(tag>3.5&&tag<5.5){
  fleetInfo=vec4(tag<4.5?2.:3.,.214,.34,0.);
  if(tag<4.5)base*=.43;
 }else if(tag>5.5&&tag<7.5){
  bool rear=tag<6.5;
  fleetInfo=vec4(0.,.245,.19,0.);
  fleetGlow=rear?vec3(.69,.005,.008)*(.42+ride.z*2.74):vec3(.19,.34,.53);
  if(ride.w*position.x>.568){
   base=vec3(.93,.34,.017);
   fleetGlow=vec3(3.17,.64,.009);
  }
 }else if(tag>7.5){
  float top=uv.y*atlasScale;
  bool plate=top<.44;
  if(plate){
   float x=mod(option.x,16.);
   float y=floor(option.x/16.);
   fleetUv=vec2((x+uv.x)/16.,(y+.074+top*1.93)/32.);
  }
  fleetInfo=vec4(0.,.44,.083,plate?1.:2.);
 }
 vColor=vec4(base,1.);
}
