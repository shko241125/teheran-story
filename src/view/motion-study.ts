import {advanceStride} from '../stride'
import {smooth,TAU} from '../math'
import type {ActorView} from './assets'
import {Locomotion,type StreetFrame} from './locomotion'

const floor={surface:()=>0,height:()=>0}

// Advance a virtual path under the turntable. This uses the same step
// cycle and arm response as the street without moving the camera.
export class MotionStudy {
 private motion=new Locomotion()
 get brake(){return this.motion.step.brake}
 private state:StreetFrame={person:{x:0,z:0,yaw:0},time:0,camYaw:0,camPitch:0,footSpeed:1.94}
 private active=false
 stop(actor:ActorView){
  if(!this.active)return
  this.motion.release()
  this.active=false
  actor.root.rotation.y=0
  const g=this.state
  g.time=g.person.x=g.person.z=g.person.yaw=0
  g.footSpeed=1.94
 }
 sample(actor:ActorView,dt:number,stopping=false){
  this.active=true
  const {position}=actor.root
  const x=position.x,z=position.z
  // Subdivide slow preview frames so they cannot skip an entire contact.
  const count=Math.max(1,Math.ceil(dt*60))
  for(let i=0;i<count;i++)this.advance(actor,dt/count,stopping)
  position.x=x;position.z=z
 }
 private advance(actor:ActorView,dt:number,stopping:boolean){
  this.motion.restore()
  const g=this.state,p=g.person
  g.time+=dt
  const t=g.time%(stopping?5.6:4.6)
  const speed=stopping?(t<.8?1.94:t<1.47?0:t<2.65?5.5:t<3.48?0:t<4.8?5.5:0)
    :1.94+3.56*(smooth(.72,.95,t)-smooth(3.38,3.77,t))
  const aim=stopping?(t<3.48?0:t<4.21?1.03:-.58)
    :.71*smooth(1.45,1.62,t)-1.42*smooth(2.26,2.48,t)+.71*smooth(3.13,3.34,t)
  advanceStride(g,speed,speed?aim:undefined,dt)
  g.camYaw=aim
  p.x-=dt*g.footSpeed*Math.sin(p.yaw)
  p.z-=dt*g.footSpeed*Math.cos(p.yaw)
  this.motion.prepare(actor,g)
  actor.root.position.x=p.x;actor.root.position.z=p.z
  actor.root.rotation.y=p.yaw
  actor.mixer.update(dt)
  this.motion.apply(floor)
 }
}

// Hold each stop for a moment before changing hands. The viewer's
// steering interpolation and pressure response still apply.
export const steeringStudy=(time:number)=>Math.tanh(3.5*Math.sin(time*TAU/1.52))/Math.tanh(3.5)
