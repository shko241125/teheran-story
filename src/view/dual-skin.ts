import {JacketContact,splitJacket} from './jacket-contact'
import * as T from 'three'
import {ShoulderField,fields} from './shoulder-shell'
import {smooth} from '../math'
import {bindMuscles,channels} from './muscle'

// Local-space dual quaternion blending, following Kavan et al.
// https://users.cs.utah.edu/~ladislav/dq/
// Keep the ordinary palette for cloth strain, the face and the pin zones.
// The sleeve and leg share a private skeleton, updated once by Three.
const matrix=new T.Matrix4(),rot=new T.Quaternion(),shift=new T.Quaternion()
function pair(mesh:T.SkinnedMesh,i:number,out:Float32Array){
 const {bones,boneInverses}=mesh.skeleton
 // Subtract the world origin before converting to floats. World coordinates
 // on the avenue are more than a kilometre from the scene origin.
 matrix.multiplyMatrices(mesh.bindMatrixInverse,bones[i].matrixWorld)
       .multiply(boneInverses[i]).multiply(mesh.bindMatrix)
 const m=matrix.elements
 rot.setFromRotationMatrix(matrix).normalize().toArray(out,i*8)
 shift.set(.5*m[12],.5*m[13],.5*m[14],0).multiply(rot).toArray(out,i*8+4)
}
class SleeveRig extends T.Skeleton {
 readonly pairs=new Float32Array(this.bones.length*8)
 readonly field:ShoulderField
 constructor(private mesh:T.SkinnedMesh,bones:T.Bone[],bind:T.Matrix4[],fitted=false){
  super(bones,bind)
  this.field=new ShoulderField(mesh.geometry,fitted)
  fields.set(mesh,this.field)
 }
 override update(){
  super.update()
  for(let i=0;i<this.bones.length;i++)pair(this.mesh,i,this.pairs)
 }
}

// Skin pressure remains linear at the cuff seam and facial landmarks.
// Preserve hinge volume, but avoid inflating the groin and underarm.
function envelope(x:number,y:number,z:number){
 if(y<.825)return smooth(.024,.086,y)*(1-.74*smooth(.62,.82,y))
 const arm=smooth(.13,.185,Math.abs(x))*smooth(.858,.917,y)*smooth(1.425,1.213,y)
 const cap=smooth(.105,.187,Math.abs(x))*smooth(.036,-.012,z)*smooth(1.178,1.266,y)*smooth(1.414,1.367,y)
 return Math.max(arm,.93*cap,.26*smooth(1.035,.932,y))
}

const blend=/* glsl */`
attribute vec3 shellOffset;
attribute vec3 shellSlope;
attribute float rigidWeight;
uniform float effort[${channels}];
attribute vec4 muscleField;
attribute vec4 muscleAxis;
vec3 rotateRigid(vec4 r,vec3 p){
 return p+2.*cross(r.xyz,cross(r.xyz,p)+r.w*p);
}
void addLink(float id,float weight,vec4 refQ,inout vec4 r,inout vec4 d){
 if(weight<=0.)return;
 int base=2*int(id);
 vec4 realQ=jointDQ[base];
 // q and -q describe the same orientation. Flip both parts together.
 float w=dot(refQ,realQ)<0.?-weight:weight;
 r+=realQ*w;
 d+=jointDQ[base+1]*w;
}
`
const prepare=/* glsl */`
#include <skinbase_vertex>
vec2 tension=vec2(effort[int(muscleField.x)],effort[int(muscleField.y)]);
vec4 swingQ=vec4(0.,0.,0.,1.);
vec3 travelQ=vec3(0.);
if(rigidWeight>0.){
 vec4 refQ=jointDQ[2*int(skinIndex.x)];
 vec4 r=refQ*skinWeight.x;
 vec4 d=jointDQ[2*int(skinIndex.x)+1]*skinWeight.x;
 addLink(skinIndex.y,skinWeight.y,refQ,r,d);
 addLink(skinIndex.z,skinWeight.z,refQ,r,d);
 addLink(skinIndex.w,skinWeight.w,refQ,r,d);
 float scaleDQ=inversesqrt(max(1.e-10,dot(r,r)));
 swingQ=r*scaleDQ;
 // Only the imaginary part of dual * conjugate(real) contributes.
 // Projecting out the parallel part would change only the scalar.
 travelQ=2.*(r.w*d.xyz-d.w*r.xyz+cross(r.xyz,d.xyz))*scaleDQ*scaleDQ;
}
`
function install(mat:T.Material,rig:SleeveRig,values:Float32Array){
 const before=mat.onBeforeCompile.bind(mat)
 const key=mat.customProgramCacheKey()+'|HanDQ'+rig.pairs.length
 mat.customProgramCacheKey=()=>key
 mat.onBeforeCompile=(shader,renderer)=>{
  before(shader,renderer)
  shader.uniforms.effort={value:values}
  shader.uniforms.uDrape={value:rig.field.tension}
  shader.uniforms.jointDQ={value:rig.pairs}
  shader.vertexShader='uniform highp vec4 jointDQ['+rig.pairs.length/4+'];\n'+blend+shader.vertexShader
   .replace('#include <skinbase_vertex>',prepare)
   .replace('#include <skinnormal_vertex>',`
    // Apply the axial slope to both the linear and rigid normal paths.
    objectNormal=normalize(objectNormal+shellSlope/30000.);
    objectNormal.y-=dot(tension,muscleAxis.zw)*dot(objectNormal.xz,muscleAxis.xy);
    vec3 normalDQ=objectNormal;
    #ifdef USE_TANGENT
     vec3 tangentDQ=objectTangent;
    #endif
    #include <skinnormal_vertex>
    if(rigidWeight>0.){
     objectNormal=mix(objectNormal,rotateRigid(swingQ,normalDQ),rigidWeight);
     #ifdef USE_TANGENT
      objectTangent=mix(objectTangent,rotateRigid(swingQ,tangentDQ),rigidWeight);
     #endif
    }`)
   .replace('#include <skinning_vertex>',`
    transformed+=shellOffset*1.e-6;
    transformed.xz+=muscleAxis.xy*dot(tension,muscleField.zw);
    vec3 pointDQ=transformed;
    #include <skinning_vertex>
    if(rigidWeight>0.)transformed=mix(transformed,rotateRigid(swingQ,pointDQ)+travelQ,rigidWeight);`)
 }
}

// Match Three's CPU queries (raycasts, surface measurements) even before
// the first draw. Use current matrices, not last frame's GPU palette.
function surface(mesh:T.SkinnedMesh,mask:T.BufferAttribute,values:Float32Array){
 const linear=mesh.applyBoneTransform.bind(mesh)
 const {skinIndex:ids,skinWeight:weights,muscleField:f,muscleAxis:axis,shellOffset:offset}=mesh.geometry.attributes
 const r=new T.Vector4(),d=new T.Vector4(),q=new T.Vector4(),ref=new T.Vector4()
 const a=new T.Vector3(),b=new T.Vector3(),t=new T.Vector3(),turn=new T.Quaternion()
 const data=new Float32Array(mesh.skeleton.bones.length*8)
 mesh.applyBoneTransform=function<V extends T.Vector3|T.Vector4>(index:number,v:V):V{
  const amount=values[f.getX(index)]*f.getZ(index)+values[f.getY(index)]*f.getW(index)
  if(!('w' in v)||v.w!==0){
   v.x+=amount*axis.getX(index)+1e-6*offset.getX(index)
   v.y+=1e-6*offset.getY(index)
   v.z+=amount*axis.getY(index)+1e-6*offset.getZ(index)
  }
  const mix=mask.getX(index)
  if(!mix)return linear(index,v) as V
  a.set(v.x,v.y,v.z)
  const w='w' in v?v.w:1
  r.setScalar(0);d.setScalar(0)
  for(let k=0;k<4;k++){
   const weight=weights.getComponent(index,k)
   if(!weight)continue
   const i=ids.getComponent(index,k)
   pair(mesh,i,data)
   q.fromArray(data,8*i)
   if(!k)ref.copy(q)
   const share=ref.dot(q)<0?-weight:weight
   r.addScaledVector(q,share)
   d.addScaledVector(q.fromArray(data,8*i+4),share)
  }
  b.set(r.x,r.y,r.z);t.set(d.x,d.y,d.z)
  const n=r.lengthSq()
  a.applyQuaternion(turn.set(r.x,r.y,r.z,r.w).normalize())
   .addScaledVector(t,2*w*r.w/n).addScaledVector(b,-2*w*d.w/n)
   .addScaledVector(t.crossVectors(b,t),2*w/n)
  linear(index,v)
  v.x+=(a.x-v.x)*mix;v.y+=(a.y-v.y)*mix;v.z+=(a.z-v.z)*mix
  return v
 }
}

export function bindDualSkin(mesh:T.SkinnedMesh,bones:T.Bone[],bind:T.Matrix4[],fitted=false){
 const rig=mesh.skeleton=new SleeveRig(mesh,bones,bind,fitted)
 const {position:p,skinWeight:w}=mesh.geometry.attributes
 const mask=new T.BufferAttribute(new Float32Array(p.count),1)
 for(let i=0;i<p.count;i++){
  if(w.getX(i)>0&&w.getX(i)<.99999)mask.setX(i,envelope(p.getX(i),p.getY(i),p.getZ(i)))
 }
 mesh.geometry.setAttribute('rigidWeight',mask)
 const values=bindMuscles(mesh)
 // The actor already owns its portrait material. No global shader patches.
 if(!Array.isArray(mesh.material))install(mesh.material,rig,values)
 install(mesh.customDepthMaterial=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking}),rig,values)
 install(mesh.customDistanceMaterial=new T.MeshDistanceMaterial(),rig,values)
 surface(mesh,mask,values)
 if(mesh.name==='Han_Isol_1'&&mesh.geometry.index)
  rig.field.contact=new JacketContact(splitJacket(mesh))
}
