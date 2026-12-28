import {clamp,ease,lerp,smooth,wrap,type Pose} from './math'

/** The viewer and the street both use the same heading and speed response.
 * A fast cut needs a braking step before the foot can change direction.
 * Small corrections and slow stick movements retain the normal response. */
export function advanceStride(body:{person:Pose,footSpeed:number},pace:number,aim:number|undefined,dt:number){
 const {person:p,footSpeed:v}=body
 const angle=aim===undefined?0:wrap(aim-p.yaw)
 const cut=smooth(.38,1.86,Math.abs(angle))
 const fast=smooth(1.4,5.4,v)
 const target=pace*(1-cut*.79*smooth(.75,3,pace))
 // Bound the change of momentum on release, then ease through the last
 // centimetres. Never overshoot the requested pace.
 const limit=lerp(10,16,fast)
 body.footSpeed=Math.max(v-limit*dt,lerp(v,target,ease(14,dt)))
 if(!pace&&body.footSpeed<.025)body.footSpeed=0
 const arc=lerp(15,3.55,fast)*dt
 p.yaw+=clamp(angle*ease(19,dt),-arc,arc)
}
