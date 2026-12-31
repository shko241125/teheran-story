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
`
const contact=`
#include <skinning_vertex>
if(gripMode>0.5){
 vec3 h=(handToGrip*vec4(transformed,1.)).xyz;
 bool bar=gripMode>1.5;
 float x=abs(h.x)-.296;
 vec2 axis=bar?vec2(0.,1.):h.xy/max(length(h.xy),.001);
 // The GLB's leather is approximately 31 mm thick. The scooter's
 // rubber cylinder slopes back and down towards the metal end cap.
 vec2 d=bar?vec2(h.y-.006+.066*x,h.z-.070-.445*x):vec2(length(h.xy)-.179,h.z);
 float radius=bar?.0205:.0156;
 float gap=length(d);
 if(gap<radius+.002 && (!bar||abs(x)<.062)){
  vec2 n=d+gripGuide*max(0.,radius-gap)*.86;
  n=length(n)<.0001?vec2(1.,0.):normalize(n);
  // Quadratic transition with matching slope at both endpoints.
  float t=clamp((gap-radius+.002)/.004,0.,1.);
  vec2 delta=(radius+.002*t*t)*n-d;
  h+=vec3(axis*delta.x,delta.y);
  transformed=(gripToHand*vec4(h,1.)).xyz;
 }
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
 const handToGrip={value:new T.Matrix4()},gripToHand={value:new T.Matrix4()},gripMode={value:0}
 const hook=(material:T.Material)=>{
  material.customProgramCacheKey=()=>'ro-hand-contact-1'
  material.onBeforeCompile=shader=>{
   Object.assign(shader.uniforms,{handToGrip,gripToHand,gripMode})
   shader.vertexShader=uniforms+shader.vertexShader.replace('#include <skinning_vertex>',contact)
  }
 }
 // The passenger, pedestrians and game driver may share the GLB.
 mesh.material=(mesh.material as T.Material).clone()
 mesh.customDepthMaterial=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking})
 hook(mesh.material);hook(mesh.customDepthMaterial)
 return {
  clear(){gripMode.value=0},
  seat(toGrip:T.Matrix4,bar=false){
   handToGrip.value.multiplyMatrices(toGrip,mesh.matrixWorld)
   gripToHand.value.copy(handToGrip.value).invert()
   gripMode.value=bar?2:1
  }
 }
}
