import type {City} from './city'
import type {TrafficCar} from './traffic'
import {VEHICLES} from './transit'
import type {Point} from './math'
import {clamp,lerp} from './math'
import {type Objective,repeaterSites as stations} from './content'
export {stations}
import type {Pursuit} from './pursuit'

export const routes=['avenue','side','reply'] as const
export type RouteChoice=typeof routes[number]
export const names=['대로 돌파','골목 잠행','명령 반송']
export const routeNames=['대로','골목','반송']
export const routeIndex=(v:RouteChoice)=>routes.indexOf(v)
export const nextRoute=(v:RouteChoice)=>routes[(routeIndex(v)+1)%routes.length]
export const parseRoute=(v:unknown):RouteChoice=>v==='reply'||v==='side'?v:'avenue'
export const readTime=(attempts:number)=>2.35+.3*clamp(attempts,0,3)
export const threshold=.50
export const validity=14
export const width=2.52
export const low=30,high=78
export type Receiver=Objective & {index:number;lane:number}
export type Miss='speed'|'slow'|'lane'|'expired'|''
export type ReplyEvent=Miss|'done'
const causes={expired:'시간 초과',speed:'속도 초과',slow:'속도 미달',lane:'차선 이탈'}
export function receiver(city:City,index:number,lane:number=stations[index].lane):Receiver{
 const {x}=stations[index]
 return {x,z:city.lane(x,lane),index,lane,name:'반송 중계기 0'+(index+1)}
}
/** Look far enough ahead to give the driver at least two seconds to
 * set up a lane change, even right at the receiving speed limit. */
export function nextReceiver(x:number,speed:number){
 return stations.findIndex(p=>x-p.x>=Math.max(46,speed*2.5))
}
/** Select one of the actual aerial loops at this gantry. Never move the
 * active one after showing it to the player. Cost is measured against
 * existing and projected occupants, including a bus's full footprint. */
export function bestReceiver(city:City,index:number,car:Point&{speed:number},others:readonly TrafficCar[]){
 const {x,lane:preferred}=stations[index]
 if(!others.length)return receiver(city,index)
 const speed=clamp(car.speed,11,21),time=Math.min(5,(car.x-x)/speed)
 const candidates=others.filter(v=>!v.idx&&v.direction<0&&v.x<car.x+25&&v.x>x-30)
 const y=car.z-city.center(car.x)
 let best=receiver(city,index),cost=Infinity
 for(const lane of [preferred,4-preferred,2]){
  const p=receiver(city,index,lane)
  const finish=p.z-city.center(x)
  // Prefer an actual lane change when it can be made with room to spare.
  let risk=(lane===preferred?0:lane===2?2.1:.35)+Math.max(0,Math.abs(finish-y)-3.9)*1.8
  for(const v of candidates){
   const lateral=v.z-city.center(v.x)
   const half=(VEHICLES[v.kind].l+5.2)*.5
   // Look beyond the aerial loop too. At 60 km/h the driver still
   // covers another 23 m before completing a comfortable lane change.
   for(let t=.25;t<time+1.46;t+=.25){
    const side=Math.abs(lateral-lerp(y,finish,clamp((t-.24)/1.38,0,1)))
    if(side>3.15)continue
    const gap=Math.abs(v.x-car.x+(speed-v.speed)*t)
    const near=t>time?.76:1
    risk+=near*clamp(1.5-side*.42,0,1)*Math.max(0,half+3.4-gap)/(1+t*.77)
   }
  }
  if(risk<cost){cost=risk;best=p}
 }
 return best
}
export function channel(speed:number){
 return speed>high?'speed':speed<low?'slow':''
}
/** A copy of the vehicle's running order is valid for one transmission.
 * A missed portal is recoverable at the next one without refreshing the
 * timestamp. Selection, delay and the expired copy are local to the chase. */
export class Reply {
 target:Receiver|null=null
 spent=false
 captured=0
 remaining=0
 miss:Miss=''
 missedAt=-100
 get cause(){return this.miss?causes[this.miss]:''}
 feedback(now:number){
  if(!this.miss||now<this.missedAt||now>=this.missedAt+2.35)return ''
  return this.cause+(this.target?' · 다음 지점':' · 반송 종료')
 }
 ready(q:Pursuit,progress:number,c:Point&{speed:number},city:City){
  return !this.spent&&q.active&&q.inSight&&progress>=threshold&&!q.authorization&&
   Math.abs(c.z-city.center(c.x))<17&&nextReceiver(c.x,c.speed)>=0
 }
 reset(){
  this.target=null;this.spent=false;this.captured=0;this.remaining=0;this.miss='';this.missedAt=-100
 }
 copy(q:Pursuit,progress:number,c:Point&{speed:number},city:City,others:readonly TrafficCar[]=[]){
  if(!this.ready(q,progress,c,city))return false
  this.spent=true
  this.target=bestReceiver(city,nextReceiver(c.x,c.speed),c,others)
  this.captured=q.time;this.remaining=validity
  // The van keeps rolling and returns to reading after a short handshake.
  // Stopping for the duration of the challenge is still a losing strategy.
  q.alert=0;q.acknowledge=4.45
  return true
 }
 step(city:City,now:number,from:Point,to:Point&{speed:number},others:readonly TrafficCar[]=[]):ReplyEvent{
  const t=this.target
  if(!t)return ''
  this.remaining=Math.max(0,this.captured+validity-now)
  if(!this.remaining){
   this.miss='expired';this.missedAt=now;this.target=null
   return this.miss
  }
  // Directional line crossing at the axle midpoint. Interpolate the
  // lateral coordinate on the exact step rather than using a radius.
  if(from.x<t.x||to.x>=t.x)return ''
  const z=lerp(from.z,to.z,(from.x-t.x)/(from.x-to.x))
  const reason=Math.abs(z-t.z)>width?'lane':channel(to.speed*3.6)
  if(!reason){this.target=null;this.remaining=0;return 'done'}
  this.miss=reason;this.missedAt=now
  this.target=t.index+1<stations.length?bestReceiver(city,t.index+1,to,others):null
  return reason
 }
}
