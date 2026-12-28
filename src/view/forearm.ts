import {bindDualSkin} from './dual-skin'
import * as T from 'three'
import {smooth} from '../math'

// A weighted average of two rotation matrices shrinks the sleeve or
// trouser around a flexed hinge. Give the crease a third orientation,
// halfway around the bend, without changing either segment length.
const supports=new WeakMap<T.Object3D,()=>void>()
function hinges(bones:T.Bone[],bind:T.Matrix4[],ids:T.BufferAttribute,weights:T.BufferAttribute){
 const q=new T.Quaternion()
 const pairs=['ForearmL','ForearmR','CalfL','CalfR'].map(name=>{
  const child=bones.findIndex(b=>b.name===name)
  const lower=bones[child],upper=bones.indexOf(lower.parent as T.Bone)
  const sleeve=bones.findIndex(b=>b.name==='Elbow'+name.slice(-1))
  const elbow=name.startsWith('Forearm')
  const joint=new T.Bone()
  joint.name='Support'+name
  joint.position.copy(lower.position)
  // Inverse binds give the rest orientation even after changing outfits.
  const basis=bind[child].clone().invert().premultiply(bind[upper])
  const rest=new T.Quaternion().setFromRotationMatrix(basis).normalize()
  joint.quaternion.copy(rest)
  bones[upper].add(joint)
  const slot=bones.length
  bones.push(joint);bind.push(bind[child].clone())
  return {distal:elbow?sleeve:child,upper,slot,lower,joint,rest,counter:elbow?bones[sleeve]:undefined}
 })
 for(let i=0;i<ids.count;i++){
  if(weights.getY(i)===0||weights.getZ(i)>0)continue
  const a=ids.getX(i),b=ids.getY(i)
  for(const {upper,distal,slot} of pairs){
   if(!((a===upper&&b===distal)||(a===distal&&b===upper)))continue
   const x=weights.getX(i),y=weights.getY(i)
   const blend=1.48*Math.min(x,y)
   ids.setZ(i,slot)
   weights.setXYZ(i,x-.5*blend,y-.5*blend,blend)
   break
  }
 }
 return ()=>{
  for(const h of pairs){
   q.copy(h.lower.quaternion)
   if(h.counter)q.multiply(h.counter.quaternion)
   h.joint.quaternion.slerpQuaternions(h.rest,q,.5)
  }
 }
}

// The radius turns relative to the ulna along the forearm. Two extra
// transforms per sleeve roll the distal fabric with the hand while the
// proximal sleeve stays aligned with the elbow. No per-frame vertex edits.
export function fitForearms(root:T.Object3D){
 const mesh=root.getObjectByName('Han_Isol_1')
 if(!(mesh instanceof T.SkinnedMesh)||root.getObjectByName('ElbowL'))return supports.get(root)
 const rig=mesh.skeleton,g=mesh.geometry,attrs=g.attributes
 const bones=rig.bones.slice(),bind=rig.boneInverses.slice()
 const first=bones.length
 const forearms=['L','R'].map(side=>bones.findIndex(b=>b.name==='Forearm'+side))
 if(forearms.includes(-1))return
 for(const [j,i] of forearms.entries()){
  for(const prefix of ['Elbow','Radius']){
   const bone=new T.Bone()
   bone.name=prefix+(j?'R':'L')
   bones[i].add(bone)
   bones.push(bone);bind.push(bind[i].clone())
  }
 }
 const ids=attrs.skinIndex.clone(),weights=attrs.skinWeight.clone()
 for(let i=0;i<ids.count;i++){
  const h=attrs.position.getY(i)
  if(h<.865)continue
  for(let k=0;k<4;k++){
   const side=forearms.indexOf(ids.getComponent(i,k))
   const w=weights.getComponent(i,k)
   if(side<0||w===0)continue
   const t=2*smooth(1.084,.865,h),start=first+side*2
   const a=t<1?start:start+1,b=t<1?start+1:forearms[side]
   const mix=t<1?t:t-1
   let spare=0
   while(spare<4&&weights.getComponent(i,spare)>0)spare++
   if(spare===4||mix<.001||mix>.999)ids.setComponent(i,k,mix<.5?a:b)
   else{
    ids.setComponent(i,k,a);weights.setComponent(i,k,w*(1-mix))
    ids.setComponent(i,spare,b);weights.setComponent(i,spare,w*mix)
   }
   break
  }
 }
 const update=hinges(bones,bind,ids,weights)
 supports.set(root,update)
 const local=new T.BufferGeometry()
 local.attributes={...attrs,skinIndex:ids,skinWeight:weights}
 local.morphAttributes=g.morphAttributes
 local.morphTargetsRelative=g.morphTargetsRelative
 local.index=g.index;local.groups=g.groups.slice()
 local.boundingBox=g.boundingBox;local.boundingSphere=g.boundingSphere
 local.userData={...g.userData}
 mesh.geometry=local
 bindDualSkin(mesh,bones,bind)
 return update
}

const v=new T.Vector3(),d=new T.Vector3(),axis=new T.Vector3(),cross=new T.Vector3()
const inv=new T.Quaternion(),roll=new T.Quaternion()
export class WristFrame {
 private armBack:T.Vector3
 private handBack:T.Vector3
 private elbow:T.Object3D
 private radius:T.Object3D
 constructor(root:T.Object3D,side:string){
  const rig=(root.getObjectByName('Han_Isol_2') as T.SkinnedMesh).skeleton
  const back=(name:string)=>new T.Vector3(side==='L'?-1:1,0,0)
   .transformDirection(rig.boneInverses[rig.bones.findIndex(b=>b.name===name+side)])
  this.armBack=back('Forearm')
  this.handBack=back('Hand')
  this.elbow=root.getObjectByName('Elbow'+side)!
  this.radius=root.getObjectByName('Radius'+side)!
 }
 reset(){
  this.elbow.quaternion.identity()
  this.radius.quaternion.identity()
 }
 // Limit bending in the dorsal and radial planes independently. The middle finger base
 // is slightly radial to the wrist centre in the authored bind pose.
 bend(target:T.Vector3,orientation:T.Quaternion,direction:T.Vector3,grasp:T.Vector3){
  inv.setFromUnitVectors(v.copy(grasp).normalize(),direction)
  d.copy(this.handBack).applyQuaternion(orientation).applyQuaternion(inv)
  cross.crossVectors(direction,d).normalize()
  const flex=Math.tanh(3.6*v.dot(d))
  const deviation=Math.tanh(4*v.dot(cross))
  target.copy(d).multiplyScalar(.169*flex).addScaledVector(cross,.076*deviation)
  return target.length()
 }
 align(arm:T.Object3D,hand:T.Object3D,orientation:T.Quaternion){
  // Compare dorsal directions in the plane perpendicular to the forearm.
  // Rotate about the elbow-wrist line so neither endpoint moves.
  axis.copy(hand.position).normalize()
  arm.getWorldQuaternion(inv).invert()
  v.copy(this.armBack).projectOnPlane(axis).normalize()
  d.copy(this.handBack).applyQuaternion(orientation).applyQuaternion(inv).projectOnPlane(axis).normalize()
  const angle=Math.atan2(cross.crossVectors(v,d).dot(axis),v.dot(d))
  arm.quaternion.multiply(roll.setFromAxisAngle(axis,angle))
  this.elbow.quaternion.setFromAxisAngle(axis,-angle)
  this.radius.quaternion.setFromAxisAngle(axis,-angle*.5)
  arm.updateWorldMatrix(false,true)
 }
 fade(amount:number){
  this.elbow.quaternion.slerp(identity,amount)
  this.radius.quaternion.slerp(identity,amount)
 }
}
const identity=new T.Quaternion()
