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
class Arm {
 private bones:T.Object3D[]
 private base=[new T.Quaternion(),new T.Quaternion(),new T.Quaternion(),new T.Quaternion()]
 constructor(person:ActorView,side:string){
  this.bones=['Clavicle','Arm','Forearm','Hand'].map(key=>person.skin.getObjectByName(key+side)!)
 }
 reset(){
  this.bones.forEach((b,i)=>b.quaternion.copy(this.base[i]))
 }
 pose(){
  const [joint,arm,forearm,hand]=this.bones
  this.bones.forEach((b,i)=>this.base[i].copy(b.quaternion))
  position(arm,shoulder);position(forearm,elbow);position(hand,wrist)
  hand.getWorldQuaternion(orientation).premultiply(motion)
  target.copy(wrist).sub(hub).applyQuaternion(motion).add(hub)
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
  pole.copy(humerus).addScaledVector(aim,-humerus.dot(aim)).normalize()
  pole.multiplyScalar(Math.sqrt(Math.max(0,a*a-q*q))).addScaledVector(aim,q)
  swing(arm,humerus,pole)
  position(forearm,elbow);position(hand,wrist)
  swing(forearm,lower.subVectors(wrist,elbow),aim.subVectors(target,elbow))
  forearm.getWorldQuaternion(inverse)
  hand.quaternion.copy(inverse.invert()).multiply(orientation).normalize()
  hand.updateWorldMatrix(false,true)
 }
}

export class DriverGrip {
 private adjusted=false
 private arms:Arm[]
 constructor(p:ActorView){this.arms=[new Arm(p,'L'),new Arm(p,'R')]}
 // Restore before mixer.update even if the clip did not key the channel
 // this frame. That also keeps a dismount from inheriting the last pose.
 restore(){
  if(!this.adjusted)return
  for(const arm of this.arms)arm.reset()
  this.adjusted=false
 }
 pose(car:CarView){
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
