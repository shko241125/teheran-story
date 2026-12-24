import type {Game} from './game'
import type {Objective} from './content'
import {kit,posco,center,yeoksam,alley} from './content'
import {clamp,dist} from './math'
import {drivingLimit} from './limits'

/** Measured deceleration (m/s²) on flat asphalt at 60 Hz, from 36–162 km/h.
 * Include continued throttle during a short human response interval. This
 * predicts a useful action window without modifying the vehicle's speed. */
const braking=[9.57,10.17,8.45]
const acceleration=[4.9,6.3,3.45]
const maximum=[40,49,32]
export function brakingRange(kind:number,speed:number,pitch:number,pedal:number,exit=0,delay=.385){
 const grade=clamp(Math.sin(pitch)*9.81,-1.8,1.8)
 const rolling=acceleration[kind]*pedal*clamp(1-(speed/maximum[kind])**2,0,1)-grade
 const v1=Math.max(0,speed+rolling*delay)
 const coast=(speed+v1)*.5*delay
 return coast+Math.max(0,(v1*v1-exit*exit)/(2*(braking[kind]+grade)))
}

export type Approach={
 boundary?:boolean
 point:Objective
 distance:number
 /** Path distance ahead of the front seat, before the turn-in point. */
 ahead:number
 brake:boolean
 pressing:boolean
 turn:'left'|'right'|''
 past:boolean
 range:number
}
// All four turns are the right/left prompt seen *from the incoming road*.
const turns=['right','left','left','right'] as const
const incoming=[[-1,0],[0,-1],[-1,0],[0,1]]
export function approach(g:Game):Approach|null{
 if(g.move||g.fixing||g.walking||!g.driveStarted||g.page)return null
 const c=g.car,task=objectiveApproach(g)
 const speed=c.speed
 if(speed<-.6)return task
 const length=drivingLimit(c,Math.min(222,Math.max(68,speed*4.3)))
 if(!Number.isFinite(length)||task&&!task.past&&task.distance<length-4)return task
 const distance=Math.max(0,length-g.vehicle.l*.5)
 const ahead=distance-3.2
 const range=brakingRange(c.kind,Math.max(0,speed),g.city.grade(c.x,c.z,c.yaw).pitch,c.snap[15],0,.54)
 const point={x:c.x-Math.sin(c.yaw)*length,z:c.z-Math.cos(c.yaw)*length,name:'복구 구역 경계'}
 return {point,boundary:true,distance,ahead,brake:speed>1.9&&range>=ahead,turn:'',past:false,range,pressing:c.snap[27]===1&&speed>1}
}
function objectiveApproach(g:Game):Approach|null{
 const s=g.state,k=s.stage,c=g.car
 let point:Objective|undefined,turn:Approach['turn']=''
 let n=g.away
 // The next route segment can appear early on the map. Keep the
 // foreground cue for this turn until the driver actually steers.
 if(n&&dist(c,alley[n-1])<14){
  const [vx,vz]=incoming[n-1]
  if(-Math.sin(c.yaw)*vx-Math.cos(c.yaw)*vz>.6)n--
 }
 const throughAlley=g.story&&(k===6||k===7&&s.routeWin==='corner'&&(c.z< -31||n<g.away))
 const corner=g.escapeChoice==='side'&&(g.training?g.chase.active:throughAlley)&&n<alley.length
 if(g.training){
  if(corner){point=alley[n];turn=turns[n]}
 }else if(g.story){
  if(corner){point=alley[n];turn=turns[n]}
  else if(k<2)point=kit
  else if(k===3||k===4)point=posco
  else if(k===7)point=center
  else if(k===8)point=yeoksam
 }else if(g.challenge==='chips'||g.challenge==='survey'||g.marker)point=g.target||undefined
 if(!point)return null
 const distance=dist(c,point)
 if(distance>202)return null
 const dx=point.x-c.x,dz=point.z-c.z
 const axis=turn?incoming[n]:g.story?[-1,0]:[-Math.sin(c.yaw),-Math.cos(c.yaw)]
 const along=dx*axis[0]+dz*axis[1]
 const side=Math.abs(dx*axis[1]-dz*axis[0])
 const past=along<-(turn?9:11)
 if(side>(turn?17:g.story?32:48)||distance>74&&past)return null
 const v=Math.max(0,c.speed)
 const pitch=g.city.grade(c.x,c.z,c.yaw).pitch
 const range=brakingRange(c.kind,v,pitch,c.snap[15],turn?5.8:0)
 const ahead=along-(turn?6.2:g.story?1:1.5)
 const facing=-Math.sin(c.yaw)*axis[0]-Math.cos(c.yaw)*axis[1]
 const brake=!past&&ahead<=range&&facing>.53&&v>(turn?6.5:1.85)
 const pressing=c.snap[27]===1&&v>1
 return {point,distance,ahead,brake,turn,pressing,past,range}
}

import {VEHICLES} from './transit'
import type {TrafficCar} from './traffic'

export type FollowingAlert={car:TrafficCar;gap:number;threshold:number;braking:boolean}
/** Anticipate the bumper-to-bumper closing distance along the car's
 * heading. Ignore faster traffic, adjacent lanes and crossing traffic.
 * This function only informs the HUD. The driver always operates the brakes. */
export function followingAlert(g:Game):FollowingAlert|null{
 const a=g.car
 if(g.walking||g.move||g.fixing||g.page||a.speed<1.16||g.behind||Math.abs(g.camLook)>.42)return null
 const si=-Math.sin(a.yaw),co=-Math.cos(a.yaw)
 const pitch=g.city.grade(a.x,a.z,a.yaw).pitch
 const accel=braking[a.kind]+clamp(9.81*Math.sin(pitch),-1.8,1.8)
 const hero=VEHICLES[a.kind]
 let nearest:FollowingAlert|null=null
 for(const v of g.traffic.all){
  const dx=v.x-a.x,dz=v.z-a.z
  if(Math.abs(dx)>114||Math.abs(dz)>114)continue
  const along=dx*si+dz*co
  if(along<=0||along>114||Math.cos(a.yaw-v.yaw)<.88)continue
  const shape=VEHICLES[v.kind]
  const lateral=Math.abs(dx*co-dz*si)
  if(lateral>(hero.w+shape.w)*.5-.11)continue
  const gap=along-(hero.l+shape.l)*.5
  if(gap<-.12||nearest&&nearest.gap<=gap)continue
  const delta=a.speed-v.speed
  // At low relative speeds a long vehicle still fills most of the
  // lane. Suppressing this final part of the warning encouraged drivers
  // to accelerate into the back of a bus after an initial brake tap.
  if(delta<.46)continue
  const lead=v.stop?Math.max(0,v.speed-4):v.speed
  const closing=a.speed-lead
  const cushion=clamp(lead*.39+(v.transit?2.2:1.66),3.4,8.3)
  const threshold=Math.min(105,closing*.54+closing*closing/(2*accel)+cushion)
  if(gap>threshold)continue
  nearest={car:v,gap:Math.max(0,gap),threshold,braking:a.snap[27]===1}
 }
 return nearest
}

/** Match the survey stop line for the direction of travel on Teheran-ro.
 * Distance is measured from the driver's front bumper. This is a display
 * and a test-driver input. No change to a player's controls is made here. */
export function signalAhead(g:Game){
 const car=g.car
 if(g.walking||g.move||g.fixing||g.page||car.speed<-.35||Math.abs(Math.sin(car.yaw))<.89)return null
 const dir=Math.sin(car.yaw)>0?-1:1
 const side=dir*(car.z-g.city.center(car.x))
 if(side<1||side>17.8)return null
 const stops=g.traffic.lanes.find(l=>l.idx===0&&l.dir===dir)?.stops
 if(!stops)return null
 let target,meters=154
 for(const st of stops){
  const d=(st.at-car.x)*dir-g.vehicle.l*.5
  if(d<-.7||d>=meters)continue
  target=st;meters=d
 }
 if(!target)return null
 const state=g.traffic.aspect(target.j,g.voltage,true)
 const v=Math.max(0,car.speed),pitch=g.city.grade(car.x,car.z,car.yaw).pitch
 const min=brakingRange(car.kind,v,pitch,0,0,.13)
 const range=brakingRange(car.kind,v,pitch,car.snap[15],0,.53)+1.25
 const cross=!!target.zone?.side
 const red=state==='stop'||state==='amber'&&meters>min||state==='dark'&&cross
 return {state,name:target.j.name,meters:Math.max(0,meters),stop:red,cross,
   brake:red&&v>1.1&&meters<=range,pressing:car.snap[27]===1}
}

/** Look for the bus physically serving (or braking for) a platform
 * ahead in our kerb lane. A second check predicts a safe left merge for
 * a driver looking into the mirror. The player still has to steer. */
export function busAhead(g:Game){
 const a=g.car
 if(g.walking||g.move||g.fixing||g.page||a.speed<-.1||g.behind||Math.abs(g.camLook)>.42||g.chase.active)return null
 const dir=Math.sin(a.yaw)>0?-1:1
 const offset=(a.z-g.city.center(a.x))*dir
 if(Math.abs(Math.sin(a.yaw))<.95||offset<12.03||offset>17.29)return null
 let car:TrafficCar|undefined,gap=clamp(a.speed*4.2+12,23,100)
 for(const o of g.traffic.all){
  const s=o.transit
  if(!s||o.direction!==dir)continue
  const ahead=(o.x-a.x)*dir-(VEHICLES[o.kind].l+g.vehicle.l)*.5
  if(ahead<-.35||ahead>gap)continue
  const stop=s.stops[s.next]
  // A bus decelerates progressively. Waiting for its hard stop flag
  // leaves no time to move over when it slows by only 2.5 m/s².
  const arrival=stop?(stop.x-o.x)*dir:Infinity
  if(!s.serving&&(arrival>Math.max(37,o.speed*5.76)||arrival<-.05))continue
  car=o;gap=ahead
 }
 if(!car)return null
 let merge=!(g.blind&1)
 const lane=(g.city.lane(a.x,2,dir<0)-g.city.center(a.x))*dir
 // Include vehicles about to enter the gap, even if currently behind
 // the mirror warning area, and a slow leader in the new lane.
 for(const other of g.traffic.all){
  if(!merge)break
  const forward=(other.x-a.x)*dir
  if(other===car||Math.abs(forward)>82||other.direction!==dir||other.idx)continue
  const side=(other.z-g.city.center(other.x))*dir-lane
  if(Math.abs(side)>2.55)continue
  const projected=forward+(other.speed-Math.max(7.5,a.speed))*2.4
  const space=(VEHICLES[other.kind].l+g.vehicle.l)*.5+4.25
  if(forward*projected<=0||Math.min(Math.abs(forward),Math.abs(projected))<space)merge=false
 }
 const wait=car.transit!.serving?Math.ceil(car.transit!.dwell):0
 return {car,gap:Math.max(0,gap),merge,wait}
}
