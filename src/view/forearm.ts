import transfers from './sleeve-fit.json'
import {fairArmhole} from './armhole'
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

// Linear distribution with tangent-continuous caps.
function easeEnds(t:number,ease:number){
 if(t<=0||t>=1)return t<=0?0:1
 const tail=Math.min(t,1-t)
 const share=(tail<ease?tail*tail/(2*ease):tail-.5*ease)/(1-ease)
 return t<.5?share:1-share
}

// Bind the shafts to their own bones. Interpolating over the full
// triceps pulled it towards the chest as the elbow swung backwards.
function sleeveWeights(p:T.BufferAttribute|T.InterleavedBufferAttribute,bones:T.Bone[],ids:T.BufferAttribute,weights:T.BufferAttribute){
 const sides=['L','R'].map(side=>['Arm','Forearm','Clavicle'].map(k=>bones.findIndex(b=>b.name===k+side)))
 const chest=bones.findIndex(b=>b.name==='Chest')
 for(let i=0;i<p.count;i++){
  const h=p.getY(i)*1000,x=p.getX(i)*1000,z=p.getZ(i)*1000,u=Math.abs(x)
  if(h<1000||h>1410||u<90)continue
  const [arm,elbow,clavicle]=sides[x<0?0:1]
  if(h<1185){
   if(u<158)continue
   // Reserve some additional length on the concave side of the elbow
   // so adjacent rings do not invert at full flexion.
   // Ease only the ends of the ramp. A cubic across the entire
   // hinge concentrated most of the rotation on the middle ring.
   const half=59+5*smooth(42,-14,z)
   const upper=easeEnds(.5+(h-1093+.065*(u-220))/(2*half),.138)
   if(upper===0)ids.setXYZW(i,elbow,0,0,0)
   else ids.setXYZW(i,arm,elbow,0,0)
   weights.setXYZW(i,upper||1,upper?1-upper:0,0,0)
   continue
  }
  // Roll the sleeve over the ball of the shoulder. Keep the posterior
  // rim anchored to the shoulder girdle and avoid lifting the collar.
  // Below the fold, the two surfaces approach within 10 mm but
  // need opposite weights. Keep each side on its own joint until
  // they actually meet, then fan the transition across the yoke.
  const wall=smooth(48,-36,z)
  const hollow=smooth(1240,1314,h+35*wall)
  const reach=smooth(138-30*hollow,154+58*hollow,u)
  const rear=smooth(1415,1246,h+15*smooth(26,69,z))
  const front=wall*smooth(126,194,u)
  const anchor=rear+front*(smooth(1430,1287,h)-rear)
  const blend=smooth(1185,1220,h)*smooth(1410,1370,h)
  if(!blend)continue
  let a=0,c=0
  for(let k=0;k<4;k++){
   const j=ids.getComponent(i,k),w=weights.getComponent(i,k)
   if(j===arm)a+=w
   else if(j===clavicle)c+=w
  }
  a+=(reach*anchor-a)*blend
  c+=(reach*(1-anchor)-c)*blend
  ids.setXYZW(i,arm,clavicle,chest,0)
  weights.setXYZW(i,a,c,Math.max(0,1-a-c),0)
 }
}

// The radius turns relative to the ulna along the forearm. Two extra
// transforms per sleeve roll the distal fabric with the hand while the
// proximal sleeve stays aligned with the elbow. No per-frame vertex edits.
export function fitForearms(root:T.Object3D,calibrating=false){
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
 // Read the real shaft axes from inverse bind transforms once. The
 // wrists do not sit vertically below the elbows in the fitted pose.
 const centre=(i:number)=>new T.Vector3().setFromMatrixPosition(bind[i].clone().invert())
 const shafts=forearms.map((i,j)=>{
  const base=centre(i)
  const wrist=centre(bones.findIndex(b=>b.name===('Hand'+(j?'R':'L'))))
  return {base,axis:wrist.sub(base).normalize()}
 })
 const ids=attrs.skinIndex.clone(),weights=attrs.skinWeight.clone()
 sleeveWeights(attrs.position,bones,ids,weights)
 fairArmhole(g,weights)
 for(let i=0;i<ids.count;i++){
  const h=attrs.position.getY(i),x=attrs.position.getX(i)
  if(h<.865)continue
  // Keep the triceps coupled to the humerus. Higher up, split
  // the load at the socket, progressively handing the medial seam
  // to the clavicle. The front and back folds follow different arcs.
  if(h>1.2&&h<1.4&&Math.abs(x)>.104){
   const a=weights.getX(i),c=weights.getY(i),u=Math.abs(x),z=attrs.position.getZ(i)
   const span=u+.005*smooth(0,.043,z)
   const outer=smooth(.14,.18,span)*.75*smooth(.104,.149,u)
   const anchor=smooth(.75,.934,a)
   const t=(outer+(1-outer)*anchor)*smooth(1.38,1.245,h)*smooth(1.2,1.225,h)
   const socket=.6*smooth(1.2,1.25,h)*smooth(1.39,1.31,h)*smooth(.104,.147,u)
   const chest=Math.max(0,1-a-c)*(1-t)
   // A narrow medial transition keeps the lowest seam free to
   // slide around the socket. Pin the rigid shaft on its outer side.
   const seam=.036*smooth(144,158,u)*smooth(163,159,u)*smooth(1208,1240,h)*smooth(1300,1250,h)
   const arm=a+t*(1-a)
   weights.setXYZ(i,arm*(1-seam),c*(1-t)+socket*chest+seam*arm,(1-socket)*chest)
  }
  for(let k=0;k<4;k++){
   const side=forearms.indexOf(ids.getComponent(i,k))
   const w=weights.getComponent(i,k)
   if(side<0||w===0)continue
   // Distance along the ulna, so all vertices on one transverse
   // section receive the same roll. Nearly constant angular speed
   // through the shaft limits diagonal shear at the radius midpoint.
   const {base,axis}=shafts[side]
   const along=(x-base.x)*axis.x+(h-base.y)*axis.y+(attrs.position.getZ(i)-base.z)*axis.z
   const fraction=easeEnds((along-.005)/.224,.070)
   const t=2*fraction*(.79+.21*fraction),start=first+side*2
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
 // The sparse fit uses original atlas indices, including both copies
 // of UV seams. Redistribute only within each vertex's existing joints.
 const fitted=!calibrating&&attrs.position.count===34376
 if(fitted){
  const fit=transfers
  for(let k=0;k<fit.length;k+=2){
   const i=fit[k],a=weights.getX(i)
   const next=a+fit[k+1]*.0001
   if(a>=1||next<=0||next>=1)continue
   const scale=(1-next)/(1-a)
   weights.setXYZW(i,next,weights.getY(i)*scale,weights.getZ(i)*scale,weights.getW(i)*scale)
  }
 }
 supports.set(root,update)
 const local=new T.BufferGeometry()
 local.attributes={...attrs,skinIndex:ids,skinWeight:weights}
 local.morphAttributes=g.morphAttributes
 local.morphTargetsRelative=g.morphTargetsRelative
 local.index=g.index;local.groups=g.groups.slice()
 local.boundingBox=g.boundingBox;local.boundingSphere=g.boundingSphere
 local.userData={...g.userData}
 mesh.geometry=local
 bindDualSkin(mesh,bones,bind,fitted)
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
