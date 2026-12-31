import {hingeX,hingeZ,travel} from './scooter-brake'
import * as T from 'three'

// When the skin crosses the centre of the grip its nearest surface can
// suddenly switch sides. Blend a direction from the finger weights into
// the distance gradient near the centreline. X is radial (up for a bar),
// Y is depth towards the driver. No changes to the source skin weights.
function guide(name:string){
 if(name.startsWith('finger1_'))return [.15,1]
 if(name.startsWith('Tips')||name.includes('_3_'))return [-1,-.3]
 if(name.includes('_2_'))return [-.16,-1]
 if(name.startsWith('Digits')||name.includes('_1_'))return [.66,-.76]
 return [1,.05]
}

function directions(mesh:T.SkinnedMesh){
 const g=mesh.geometry
 if(g.hasAttribute('gripGuide'))return
 const id=g.getAttribute('skinIndex'),weight=g.getAttribute('skinWeight')
 const vectors=mesh.skeleton.bones.map(b=>guide(b.name))
 const data=new Float32Array(id.count*2)
 for(let i=0;i<id.count;i++)for(let j=0;j<4;j++){
  const [x,y]=vectors[id.getComponent(i,j)],w=weight.getComponent(i,j)
  data[i*2]+=w*x;data[i*2+1]+=w*y
 }
 g.setAttribute('gripGuide',new T.BufferAttribute(data,2))
}

const uniforms=`
attribute vec2 gripGuide;
uniform mat4 handToGrip;
uniform mat4 gripToHand;
uniform float gripMode;
uniform float leverAngle;

vec2 contactOffset(vec2 d,vec2 guide,float radius){
 float gap=length(d);
 if(gap>=radius+.001) return vec2(0.);
 vec2 n=d+guide*max(0.,radius-gap)*.9;
 n=length(n)<.0001?vec2(1.,0.):normalize(n);
 float t=clamp((gap-radius+.001)*500.,0.,1.);
 return (radius+.001*t*t)*n-d;
}

// The nine uploaded columns share one 44-section rim. Its thickness
// changes at the thumb rests, and the tube itself has nine flat sides.
const float tube[9]=float[9](.014509,.014576,.014883,.015656,.016585,.016746,.015946,.015056,.014628);
vec3 wheelContact(vec3 h,vec2 guide){
 float r=length(h.xy);
 if(r<.105||r>.218||abs(h.z)>.05)return h;
 float sector=clamp(atan(abs(h.y),abs(h.x))*7.0028175,0.,7.999);
 int i=int(sector);
 float f=fract(sector);
 float chord=.9974521/cos((f-.5)*.14279967);
 vec2 d=vec2(r/chord-.178,h.z);
 float thickness=mix(tube[i],tube[i+1],f);
 // A deep contact can swing around a corner of the nine-sided tube.
 // Sample the face normal in the final projection direction.
 vec2 finalDir=d+guide*max(0.,thickness-length(d))*.9;
 float a=atan(finalDir.y,finalDir.x+.0000001);
 float face=.939693/cos((fract(a*1.4323945)-.5)*.6981317);
 // Long spans on the thumb and middle phalanx have a larger sagitta.
 float span=max(smoothstep(.38,.81,guide.y),smoothstep(.65,.98,-guide.y));
 float radius=thickness*face+mix(.00168,.0022,max(span,smoothstep(.55,.92,guide.x)));
 vec2 offset=contactOffset(d,guide,radius);
 h+=vec3(h.xy*(chord*offset.x/r),offset.y);
 // Hands arrive above the spoke. Preserve that side even for a vertex
 // deep in the bevel, then clear the angled paddle behind the leather.
 vec2 p=vec2(abs(h.x),h.y);
 if(p.x<.169 && h.z>-.017 && h.z<.003)h.y=max(h.y,.0226);
 vec2 v=p-vec2(.125,.040);
 vec2 paddle=abs(vec2(dot(v,vec2(.964,.266)),dot(v,vec2(-.266,.964))));
 float edge=max(paddle.x-.038,paddle.y-.0255);
 if(edge<.002&&h.z>-.046)h.z=max(h.z,-.0328-min(.014,max(0.,edge)*7.));
 return h;
}

// Piecewise curve through the original blade's metal cross sections.
// Transform the hand into the resting lever frame before projecting it.
vec3 segmentDelta(vec3 p,vec3 a,vec3 b){
 vec3 v=b-a;
 return p-a-v*clamp(dot(p-a,v)/dot(v,v),0.,1.);
}
vec3 barContact(vec3 h,vec2 guide){
 float side=sign(h.x);
 h.x=abs(h.x);
 if(h.x>.228&&h.x<.360){
  vec2 d=h.yz-vec2(.00507,.0701)-vec2(-.0667,.4667)*(h.x-.296);
  h.yz+=contactOffset(d*vec2(1.,.906),guide,.0196+smoothstep(.45,.9,guide.x)*.00145)*vec2(1.,1.104);
  vec3 hub=vec3(${hingeX},.003,${hingeZ});
  float c=cos(leverAngle),s=sin(leverAngle);
  mat2 turn=mat2(c,s,-s,c);
  vec3 p=h-hub;
  p.xz=transpose(turn)*p.xz;
  p+=hub;
  vec3 a=vec3(.23815,.00285,-.00434),b=vec3(.26824,.00033,.00029);
  vec3 m=vec3(.29677,-.00270,.01562),e=vec3(.33387,-.00483,.04547);
  vec3 v=segmentDelta(p,a,b);
  vec3 halfWay=vec3(.28290,-.00125,.00692);
  vec3 w=segmentDelta(p,b,halfWay);
  if(dot(w,w)<dot(v,v))v=w;
  w=segmentDelta(p,halfWay,m);
  if(dot(w,w)<dot(v,v))v=w;
  w=segmentDelta(p,m,e);
  if(dot(w,w)<dot(v,v))v=w;
  w=segmentDelta(p,e,vec3(.362,-.005,.056));
  if(dot(w,w)<dot(v,v))v=w;
  // The blade has a flattened cross section (7.75 by 5 mm radii).
  // Leave space for the long triangles between the index pad vertices.
  vec3 scaled=v*vec3(1.,1.27,1.);
  float len=length(scaled);
  float clearance=.00925+.00125*(1.-smoothstep(.278,.292,p.x));
  if(len<clearance){
   vec3 n=normalize(scaled+vec3(0.,.00015,-.0003));
   vec3 delta=n*(clearance-len)*vec3(1.,.7874,1.);
   delta.xz=turn*delta.xz;
   h+=delta;
  }
 }
 h.x*=side;
 return h;
}
`
const contact=`
#include <skinning_vertex>
if(gripMode>0.5){
 vec3 h=(handToGrip*vec4(transformed,1.)).xyz;
 h=gripMode>1.5?barContact(h,gripGuide):wheelContact(h,gripGuide);
 transformed=(gripToHand*vec4(h,1.)).xyz;
}
`

export function gripSurface(skin:T.Object3D){
 let hands:T.SkinnedMesh|undefined
 skin.traverse(o=>{
  if(o instanceof T.SkinnedMesh&&o.material.name==='hands')hands=o
 })
 if(!hands)return
 const mesh=hands
 directions(mesh)
 const handToGrip={value:new T.Matrix4()},gripToHand={value:new T.Matrix4()},gripMode={value:0},leverAngle={value:0}
 const hook=(material:T.Material)=>{
  material.customProgramCacheKey=()=>'ro-hand-contact-2'
  material.onBeforeCompile=shader=>{
   Object.assign(shader.uniforms,{handToGrip,gripToHand,gripMode,leverAngle})
   shader.vertexShader=uniforms+shader.vertexShader.replace('#include <skinning_vertex>',contact)
  }
 }
 // The passenger, pedestrians and game driver may share the GLB.
 mesh.material=(mesh.material as T.Material).clone()
 mesh.customDepthMaterial=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking})
 hook(mesh.material);hook(mesh.customDepthMaterial)
 return {
  clear(){gripMode.value=0},
  seat(toGrip:T.Matrix4,bar=false,pull=0){
   leverAngle.value=pull*travel
   handToGrip.value.multiplyMatrices(toGrip,mesh.matrixWorld)
   gripToHand.value.copy(handToGrip.value).invert()
   gripMode.value=bar?2:1
  }
 }
}
