import type {Game} from './game'
import type {Pose} from './math'
import {clamp,wrap} from './math'
import {VEHICLES} from './transit'

export type SensorTarget=Pose&{kind:number;speed?:number}
export type Side=-1|1
export type Light=Side|0|2
export const LEFT=1,RIGHT=2
const period=.744

/** Return a mask in the driver's own frame. Extend the blind area for
 * long vehicles and for traffic with a closing speed. A car overtaking
 * from behind has more warning time than one visible through the glass. */
export function flankMask(hero:SensorTarget,target:SensorTarget){
 const dx=target.x-hero.x,dz=target.z-hero.z
 if(Math.abs(dx)>48||Math.abs(dz)>48||Math.cos(target.yaw-hero.yaw)<.77)return 0
 const own=VEHICLES[hero.kind],other=VEHICLES[target.kind]
 const si=Math.sin(hero.yaw),co=Math.cos(hero.yaw)
 const right=dx*co-dz*si
 const side=Math.abs(right),edge=(own.w+other.w)*.5
 if(side<edge-.66||side>edge+3.38)return 0
 const lead=-dx*si-dz*co
 const length=(own.l+other.l)*.5
 const delta=(target.speed||0)*Math.cos(target.yaw-hero.yaw)-(hero.speed||0)
 if(lead>length+1.36+Math.max(0,-delta)*.81||lead< -length-3.7-Math.max(0,delta)*1.22)return 0
 return right<0?LEFT:RIGHT
}
export function blindSpots(g:Game){
 if(g.walking||g.move||g.car.speed<0||g.page)return 0
 const a=g.car
 let mask=g.service?flankMask(a,g.service):0
 for(const o of g.parked)mask|=flankMask(a,o)
 for(const o of g.traffic.all){
  mask|=flankMask(a,o)
  if(mask===3)break
 }
 return mask
}

export class Indicators{
 signal:Light=0
 private start=0
 private until=0
 private heading=0
 private held=0
 private wait=0
 private lock=0
 private automatic:Light=0
 private began=0
 private swept=false
 manual=false
 clear(){
  this.signal=0;this.start=this.until=this.heading=this.held=this.wait=this.lock=this.began=0
  this.swept=false;this.automatic=0;this.manual=false
 }
 private select(now:number,yaw:number,side:Light,duration:number){
  this.signal=side;this.start=now;this.until=now+duration;this.heading=yaw;this.swept=false
 }
 choose(now:number,yaw:number,side:Light){
  this.held=0
  if(this.signal===side){
   this.signal=0;this.manual=false;this.lock=now+1.48
  }else{
   this.select(now,yaw,side,side===2?Infinity:12)
   this.manual=true
  }
 }
 phase(now:number,side:Side){
  if(!this.signal||this.signal!==2&&this.signal!==side)return 0
  const unit=((now-this.start)%period)/period
  return unit<.54?clamp(.17+unit*4.2,0,1):0
 }
 update(g:Game,dt:number,auto=true){
  const car=g.car,t=g.time
  const steering=car.snap[13]
  if(this.manual){
   if(this.signal===2)return
   if(Math.abs(wrap(car.yaw-this.heading))>.56)this.swept=true
   if(t<this.until&&!(this.swept&&Math.abs(steering)<.094))return
   this.signal=0;this.manual=false;this.lock=t+.6
  }
  if(t<this.lock)return
  const hazard=!!g.move||g.shake>.235||g.walking&&t<this.wait
  if(g.move)this.wait=t+2.12
  if(hazard){
   if(this.signal!==2)this.select(t,car.yaw,2,2.2)
   else this.until=t+1.5
   return
  }
  if(this.signal===2&&this.until>t)return
  let plan:Light=0
  if(!g.walking&&auto&&car.speed>1.5){
   const target=g.receiver
   if(target&&Math.abs(car.z-target.z)>2.1)plan=car.z>target.z?1:-1
   else if(g.chase.active&&g.escapeChoice==='side'||g.story&&g.state.routeWin==='corner'&&g.state.stage===7){
    const a=g.approach
    if(a?.turn&&!a.past&&a.ahead<Math.max(32,car.speed*4.6))plan=a.turn==='right'?1:-1
   }
   if(!plan&&Math.abs(steering)>.24){
    const dir=steering<0?-1:1
    this.held=dir*this.held<0?0:this.held+dir*dt
    if(Math.abs(this.held)>.135&&(!this.signal||this.signal===dir))plan=dir
   }else this.held=0
  }
  if(plan){
   if(this.automatic!==plan){this.began=t;this.automatic=plan}
   // Suppress a brief countersteer when returning to the lane centre.
   if(!this.signal||plan!==this.signal&&t-this.began>.37)this.select(t,car.yaw,plan,period*3)
   else if(plan===this.signal)this.until=Math.max(this.until,t+.66)
  }else this.automatic=0
  if(this.signal&&t>=this.until)this.signal=0
 }
}
