import * as T from 'three'
import type {CarView,ActorView} from './assets'
import {clamp} from '../math'

const position=(n:T.Object3D,out:T.Vector3)=>out.setFromMatrixPosition(n.matrixWorld)
const before=new T.Vector3(),after=new T.Vector3()
const rotation=new T.Quaternion(),inverse=new T.Quaternion()
// Blend an additional world-space swing into a bone, leaving its
// authored twist intact. Parent transforms may include the road grade.
function swing(bone:T.Object3D,from:T.Vector3,to:T.Vector3){
 rotation.setFromUnitVectors(before.copy(from).normalize(),after.copy(to).normalize())
 bone.parent!.getWorldQuaternion(inverse)
 rotation.multiply(inverse).premultiply(inverse.invert())
 bone.quaternion.premultiply(rotation).normalize()
 bone.updateWorldMatrix(false,true)
}

const shoulder=new T.Vector3(),elbow=new T.Vector3(),wrist=new T.Vector3()
const target=new T.Vector3(),aim=new T.Vector3(),pole=new T.Vector3()
const humerus=new T.Vector3(),lower=new T.Vector3(),collar=new T.Vector3()
const orientation=new T.Quaternion(),motion=new T.Quaternion(),hub=new T.Vector3()
const wristAim=new T.Vector3(),palmAim=new T.Vector3(),hint=new T.Vector3()
class Arm {
 private adjusted=false
 private bones:T.Object3D[]
 private base=[new T.Quaternion(),new T.Quaternion(),new T.Quaternion(),new T.Quaternion()]
 constructor(person:ActorView,side:string){
  this.bones=['Clavicle','Arm','Forearm','Hand'].map(key=>person.skin.getObjectByName(key+side)!)
 }
 reset(){
  if(!this.adjusted)return
  this.adjusted=false
  this.bones.forEach((b,i)=>b.quaternion.copy(this.base[i]))
 }
 private begin(){
  this.adjusted=true
  const [,arm,forearm,hand]=this.bones
  this.bones.forEach((b,i)=>this.base[i].copy(b.quaternion))
  position(arm,shoulder);position(forearm,elbow);position(hand,wrist)
  hand.getWorldQuaternion(orientation)
 }
 pose(){
  this.begin()
  orientation.premultiply(motion)
  target.copy(wrist).sub(hub).applyQuaternion(motion).add(hub)
  this.solve()
 }
 reach(point:T.Vector3,direction:T.Vector3,elbowHint:T.Vector3,amount:number){
  this.begin()
  const hand=this.bones[3]
  target.copy(wrist).lerp(point,amount)
  position(hand.children[0],before).sub(wrist).normalize()
  rotation.setFromUnitVectors(before,direction)
  motion.identity().slerp(rotation,amount)
  orientation.premultiply(motion)
  this.solve(elbowHint,amount)
 }
 private solve(elbowHint?:T.Vector3,amount=0){
  const [joint,arm,forearm,hand]=this.bones
  const a=shoulder.distanceTo(elbow),b=elbow.distanceTo(wrist)
  // At full lock the outside wrist moves past the resting reach.
  // Let the clavicle protract only as much as the arm needs.
  if(target.distanceTo(shoulder)>a+b-.009){
   position(joint,collar)
   const long=aim.subVectors(target,collar).length()
   const short=humerus.subVectors(shoulder,collar).length()
   aim.normalize()
   const along=clamp((long*long+short*short-(a+b-.009)**2)/(2*long),-short,short)
   pole.copy(humerus).addScaledVector(aim,-humerus.dot(aim)).normalize()
   pole.multiplyScalar(Math.sqrt(Math.max(0,short*short-along*along))).addScaledVector(aim,along)
   swing(joint,humerus,pole)
   position(arm,shoulder);position(forearm,elbow)
  }
  const d=clamp(aim.subVectors(target,shoulder).length(),Math.abs(a-b)+.0001,a+b-.0001)
  aim.normalize()
  const q=(a*a-b*b+d*d)/(2*d)
  humerus.subVectors(elbow,shoulder)
  if(elbowHint){
   pole.copy(elbowHint).normalize().multiplyScalar(a)
   pole.lerpVectors(humerus,pole,amount)
  }else pole.copy(humerus)
  pole.addScaledVector(aim,-pole.dot(aim)).normalize()
  pole.multiplyScalar(Math.sqrt(Math.max(0,a*a-q*q))).addScaledVector(aim,q)
  swing(arm,humerus,pole)
  position(forearm,elbow);position(hand,wrist)
  swing(forearm,lower.subVectors(wrist,elbow),aim.subVectors(target,elbow))
  forearm.getWorldQuaternion(inverse)
  hand.quaternion.copy(inverse.invert()).multiply(orientation).normalize()
  hand.updateWorldMatrix(false,true)
 }
}

// Both fingers and thumb work against the tilted rim. Curl loads the
// pulling hand. Roll shifts the thumb pad before the other fingers ease.
// Keep the response in time, independently from the Drive animation loop.
class Pressure {
 private previous=0
 private rate=0
 private load=0
 private active=false
 constructor(private values:number[],private slots:number[]){}
 clear(){
  for(const i of this.slots)this.values[i]=0
 }
 release(){
  this.clear()
  this.previous=this.rate=this.load=0
  this.active=false
 }
 step(angle:number,dt:number,quiet:boolean){
  const snap=!this.active||dt>.12||quiet
  const speed=snap||dt<=0?0:clamp((angle-this.previous)/dt,-3.5,3.5)
  this.previous=angle
  this.active=true
  this.rate=snap?0:this.rate+(speed-this.rate)*(1-Math.exp(-24*dt))
  const target=clamp(angle/.93+.13*this.rate,-1,1)
  this.load=snap?target:this.load+(target-this.load)*(1-Math.exp(-14*dt))
  for(let j=0;j<2;j++){
   const side=j===0?-1:1
   const pull=side*this.load
   const curl=.94*Math.max(0,pull)+.09*Math.max(0,-pull)
   const slide=.72*Math.max(0,-pull)+.052*Math.abs(this.rate)
   this.values[this.slots[2*j]]=curl
   this.values[this.slots[2*j+1]]=Math.min(1-curl,slide)
  }
 }
}

export class DriverGrip {
 private adjusted=false
 private arms:Arm[]
 private pressure?:Pressure
 constructor(p:ActorView){
  this.arms=[new Arm(p,'L'),new Arm(p,'R')]
  p.skin.traverse(m=>{
   if(!(m instanceof T.SkinnedMesh)||!m.morphTargetInfluences||!m.morphTargetDictionary)return
   if(!m.geometry.morphAttributes.normal?.length)return
   const indices=['CurlL','RollL','CurlR','RollR'].map(name=>m.morphTargetDictionary![name])
   if(indices.every(Number.isInteger))this.pressure=new Pressure(m.morphTargetInfluences,indices)
  })
 }
 release(){this.pressure?.release()}
 // Restore before mixer.update even if the clip did not key the channel
 // this frame. That also keeps a dismount from inheriting the last pose.
 restore(){
  this.pressure?.clear()
  if(!this.adjusted)return
  for(const arm of this.arms)arm.reset()
  this.adjusted=false
 }
 // The NFC pad is on the rider's left at both doors. Its inward and
 // outward faces are in bus coordinates, including the local camber.
 tapReader(actor:T.Object3D,bus:T.Object3D,front:boolean,amount:number){
  if(amount<=0)return
  actor.updateWorldMatrix(true,true)
  bus.updateWorldMatrix(true,false)
  const s=front?1:-1
  wristAim.set(.912+s*.146,1.437,(front?1.527:4.63)-5.47).applyMatrix4(bus.matrixWorld)
  palmAim.set(-s*.085,1,-s*.12).transformDirection(bus.matrixWorld)
  hint.set(s*.76,-1,s*.694).transformDirection(bus.matrixWorld)
  this.arms[0].reach(wristAim,palmAim,hint,amount)
  this.adjusted=true
 }
 pose(car:CarView,dt=1/60,quiet=false){
  this.pressure?.step(car.angle,dt,quiet)
  if(Math.abs(car.angle)<.00001)return
  car.root.updateWorldMatrix(true,true)
  const wheel=car.steering
  position(wheel,hub)
  wheel.parent!.getWorldQuaternion(inverse)
  motion.copy(inverse).multiply(wheel.quaternion).multiply(inverse.invert())
  for(const arm of this.arms)arm.pose()
  this.adjusted=true
 }
}
