import {Euler,Quaternion,type Object3D} from 'three'
import {clamp} from '../math'
import type {ExpressionParams} from './expression'

// Critically damped angular displacement for a constant target over dt.
// A change of direction keeps the previous velocity. No fixed frame delay.
class Axis {
 value=0
 velocity=0
 step(target:number,dt:number){
  const offset=this.value-target,w=13
  const c=this.velocity+w*offset,decay=Math.exp(-w*dt)
  this.velocity=(this.velocity-w*c*dt)*decay
  this.value=target+(offset+c*dt)*decay
  return this.value
 }
 clear(){this.velocity=this.value=0}
}

/** Target coordinates in the frontal view, positive right and up.
 * Layer after the authored pose and restore before the next mixer sample.
 * Eye smoothing is already handled by createExpression. */
export class Attention {
 private joints:Object3D[]
 private base=[new Quaternion(),new Quaternion()]
 private offset=new Quaternion()
 private angles=new Euler(0,0,0,'YXZ')
 private horizontal=new Axis()
 private vertical=new Axis()
 private active=false
 constructor(skin:Object3D){
  this.joints=['Neck','Head'].map(name=>skin.getObjectByName(name)!)
 }
 restore(){
  if(!this.active)return
  this.joints.forEach((joint,i)=>joint.quaternion.copy(this.base[i]))
  this.active=false
 }
 clear(){
  this.restore()
  this.horizontal.clear()
  this.vertical.clear()
 }
 // The gaze anticipates steering, with an occasional short check toward
 // the instrument cluster. Keep the head envelope below the roof lining.
 drive(dt:number,pose:ExpressionParams,angle:number,clock:number,still:boolean){
  if(still){this.clear();return}
  // A brief tightening around the eyes as the driver loads the wheel.
  pose.effort=clamp(Math.abs(angle)*.75,0,1)
  const glance=Math.max(0,Math.sin(clock*.96)-.956)/.044
  // Positive steering turns the front wheels toward local +X. Our
  // face-on aim target uses the opposite horizontal convention.
  // Brief shifts between fixations precede the slower head response.
  const fixation=Math.floor(clock*1.18+.29*Math.sin(clock*1.43))
  const eyes=.069*Math.sin(fixation*5.48)
  this.aim(dt,pose,eyes+.052*Math.sin(clock*1.37)-.51*angle,
   .026*Math.cos(clock*2)+.031*Math.sin(fixation*2.31)-.48*glance)
 }
 // Ease back into the current radio gesture without overriding its eyes.
 release(dt:number){
  const {horizontal:x,vertical:y}=this
  if(Math.max(Math.abs(x.value),Math.abs(y.value),Math.abs(x.velocity),Math.abs(y.velocity))<.001){
   this.clear()
   return
  }
  this.aim(dt,{},0,0)
 }
 aim(dt:number,pose:ExpressionParams,x:number,y:number,still=false){
  this.restore()
  x=clamp(x,-1,1);y=clamp(y,-1,1)
  if(still){
   this.clear()
   pose.lookX=-x;pose.lookY=y
   return
  }
  const yaw=this.horizontal.step(x,dt),lift=this.vertical.step(y,dt)
  pose.lookX=clamp(-x*1.26+.77*yaw,-1,1)
  pose.lookY=clamp(y*1.17-.61*lift,-1,1)
  this.joints.forEach((joint,i)=>{
   this.base[i].copy(joint.quaternion)
   const share=i===0?.36:.64
   this.angles.set(lift*.123*share,yaw*.222*share,-yaw*.029*share)
   joint.quaternion.premultiply(this.offset.setFromEuler(this.angles)).normalize()
  })
  this.active=true
 }
}
