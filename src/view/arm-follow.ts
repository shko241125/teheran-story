import * as T from 'three'
import {clamp,ease,TAU} from '../math'
import type {StepCycle} from './locomotion'

const offset=new T.Quaternion(),local=new T.Quaternion(),angles=new T.Euler(0,0,0,'YXZ')

// A first-order response to a linearly moving rotation target. Sampling
// the previous and current targets keeps the delay similar at 30 and 120 Hz.
class Follow {
 private previous=new T.Quaternion()
 private result=new T.Quaternion()
 private saved=new T.Quaternion()
 constructor(readonly bone:T.Object3D,private rate:number){}
 save(){this.saved.copy(this.bone.quaternion)}
 restore(){this.bone.quaternion.copy(this.saved)}
 sample(dt:number){
  const q=this.bone.quaternion
  if(dt<0){
   this.result.copy(q)
   this.previous.copy(q)
  }else if(dt>1e-6){
   const x=this.rate*dt,k=-Math.expm1(-x)
   this.previous.slerp(q,1/k-1/x)
   this.result.slerp(this.previous,k).normalize()
   this.previous.copy(q)
  }
  q.copy(this.result)
 }
}

class Sleeve {
 private collar:Follow
 private arm:Follow
 private elbow:Follow
 private wrist:Follow
 constructor(root:T.Object3D,private side:number){
  const joint=(name:string,rate:number)=>new Follow(root.getObjectByName(name+(side<0?'L':'R'))!,rate)
  this.collar=joint('Clavicle',51)
  this.arm=joint('Arm',44)
  this.elbow=joint('Forearm',32)
  this.wrist=joint('Hand',27)
 }
 restore(){
  this.collar.restore();this.arm.restore();this.elbow.restore();this.wrist.restore()
 }
 apply(step:StepCycle,dt:number,corner:number,drive:number){
  const {side:s,collar,arm,elbow,wrist}=this
  collar.save();arm.save();elbow.save();wrist.save()
  const swing=-s*Math.cos(TAU*(step.phase+.036))*step.moving
  const outside=Math.max(0,s*corner)
  const reach=(.023+.045*step.running)*swing+.049*outside+.036*drive
  const lift=.022*step.running*Math.max(swing,0)+.032*outside+.029*drive
  // The collar is a child of the chest. Rotate around the sternum,
  // then express the upper arm's counter-swing in that same frame.
  const parent=collar.bone.quaternion
  parent.premultiply(offset.setFromEuler(angles.set(0,s*reach,s*lift)))
  collar.sample(dt)
  offset.setFromEuler(angles.set(-.035*drive,-.13*corner,s*(.083*outside+.02*drive)))
  local.copy(parent).invert().multiply(offset).multiply(parent)
  arm.bone.quaternion.premultiply(local)
  arm.sample(dt)
  elbow.bone.quaternion.multiply(offset.setFromEuler(angles.set(.067*drive+.049*outside,0,0)))
  elbow.sample(dt)
  wrist.sample(dt)
 }
}

// The root, contacts and stride phase belong to locomotion. These small
// additive rotations affect the upper limbs only, never a grip or a prop.
export class ArmFollow {
 private left:Sleeve
 private right:Sleeve
 private last=-1
 private corner=0
 private drive=0
 constructor(root:T.Object3D){
  this.left=new Sleeve(root,-1)
  this.right=new Sleeve(root,1)
 }
 restore(){this.left.restore();this.right.restore()}
 apply(step:StepCycle){
  let dt=step.dt
  if(this.last<0||Math.abs(step.time-this.last-dt)>1e-5)dt=-1
  this.last=step.time
  if(dt<0)this.corner=this.drive=0
  else if(dt>1e-6){
   const turn=clamp(step.turn/(dt*7.4),-1,1)*step.moving
   const push=clamp(-step.pitch*11,0,1)*step.moving
   this.corner+=(turn-this.corner)*ease(18,dt)
   this.drive+=(push-this.drive)*ease(14,dt)
  }
  this.left.apply(step,dt,this.corner,this.drive)
  this.right.apply(step,dt,this.corner,this.drive)
 }
}
