import {ease,lerp,smooth,TAU} from '../math'
import type {ActorView} from './assets'
import {Locomotion,type StreetFrame} from './locomotion'

// Advance a virtual path under the turntable. This uses the same step
// cycle and arm response as the street without moving the camera.
export class MotionStudy {
 private motion=new Locomotion()
 private state:StreetFrame={person:{x:0,z:0,yaw:0},time:0,camYaw:0,camPitch:0,footSpeed:1.94}
 private active=false
 stop(actor:ActorView){
  if(!this.active)return
  this.motion.release()
  this.active=false
  actor.root.rotation.y=0
  const g=this.state
  g.time=g.person.z=g.person.yaw=0
  g.footSpeed=1.94
 }
 sample(actor:ActorView,dt:number){
  this.active=true
  this.motion.restore()
  const g=this.state
  g.time+=dt
  const t=g.time%4.6
  const speed=1.94+3.56*(smooth(.72,.95,t)-smooth(3.38,3.77,t))
  const aim=.71*smooth(1.45,1.62,t)-1.42*smooth(2.26,2.48,t)+.71*smooth(3.13,3.34,t)
  g.person.yaw=lerp(g.person.yaw,aim,ease(19,dt))
  g.camYaw=aim
  g.footSpeed=lerp(g.footSpeed,speed,ease(14,dt))
  g.person.z-=dt*g.footSpeed
  this.motion.prepare(actor,g)
  actor.root.rotation.y=this.motion.step.yaw
  actor.mixer.update(dt)
  this.motion.apply(undefined,true)
 }
}

// Hold each stop for a moment before changing hands. The viewer's
// steering interpolation and pressure response still apply.
export const steeringStudy=(time:number)=>Math.tanh(3.5*Math.sin(time*TAU/1.52))/Math.tanh(3.5)
