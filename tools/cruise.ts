import type {Game} from '../src/game'
import {VEHICLES} from '../src/transit'
import {signalAhead} from '../src/advice'

/** Use the approach display plus moving bumper clearance to obey lights.
 * The original route-only controller remains available for comparison. */
export function limit(g:Game){
 let target=16.2
 const cue=signalAhead(g)
 if(cue?.stop)target=Math.min(target,Math.sqrt(8.8*Math.max(0,cue.meters-1.2)))
 const a=g.car,si=-Math.sin(a.yaw),co=-Math.cos(a.yaw)
 for(const b of g.traffic.all){
  const x=b.x-a.x,z=b.z-a.z,d=x*si+z*co
  if(d<=0||d>55||Math.cos(a.yaw-b.yaw)<.65)continue
  const body=VEHICLES[b.kind]
  if(Math.abs(x*co-z*si)>(g.vehicle.w+body.w)*.5+.36)continue
  const free=d-(g.vehicle.l+body.l)*.5-2.25
  target=Math.min(target,Math.sqrt(Math.max(0,b.speed*b.speed*.81+7*free)),Math.max(0,b.speed+.72*free))
 }
 return target
}
