/** Passengers travel in a member of the real 217 traffic stream. Distances
 * and the route display come from the doors and service state of that bus. */
import type {City} from './city'
import type {Game} from './game'
import type {Frame} from './controls'
import {stops} from './transit'
import type {Traffic,TrafficCar} from './traffic'
import {clamp,dist,lerp,offset,smooth,wrap,yawTo,type Point,type Pose} from './math'

export const perSide=8
export const lastStop=2*perSide-1
export const cabinViews=['창가','차내','앞자리','버스 뒤']
export const boardingDistance=3.38
export type Platform=Point&{
 id:number;dir:number;index:number;name:string;short:string;terminal:boolean
 bay:number;shift:number;exit:Point
}
export type RidePhase='wait'|'enter'|'travel'|'alight'|''
export type Ticket={
 from:number;here:number;wait:boolean;next:number;coord:number;speed:number
 curb:number;dwell:number;request:number;view:number
 crossing?:'enter'|'alight';clock?:number
}

export function platforms(city:City){
 const list:Platform[]=[]
 for(const dir of [-1,1]){
  const line=stops(city,dir)
  for(const [i,p] of line.entries()){
   const pose={x:p.x,z:city.lane(p.x,3,dir<0)+dir*p.shift,yaw:city.avenueYaw(p.x,dir<0)}
   const station=offset(pose,3.11,4.48)
   const exit=offset(pose,3.23,.2185)
   const short=p.name.split('.')[0]
   list.push({...station,id:list.length,dir,index:i,name:p.name,short,terminal:i===line.length-1,
    bay:p.x,shift:p.shift,exit})
  }
 }
 return list
}
export const bound=(p:Platform)=>p.dir<0?'역삼역 방면':'삼성역 방면'
export function readTicket(value:unknown):Ticket|undefined{
 if(!value||typeof value!=='object')return
 const raw=value as Ticket
 const int=(n:number,l:number,h:number)=>Number.isInteger(n)&&n>=l&&n<=h
 const num=(n:number,l:number,h:number)=>Number.isFinite(n)&&n>=l&&n<=h
 const {from,here,wait,next,coord,speed,curb,dwell,request,view}=raw
 if(!int(from,0,lastStop)||from%perSide===perSide-1)return
 const end=from-from%perSide+perSide-1
 if(!int(here,from,end)||typeof wait!=='boolean'||!int(next,0,perSide-1))return
 if(!num(coord,-1450,1725)||!num(speed,0,13.8)||!num(curb,0,1.4)||!num(dwell,0,6.9))return
 if(!int(view,0,cabinViews.length-1)||!(request===-1||int(request,Math.max(here,from+1),Math.min(end,here+1))))return
 if(request===here&&(!dwell||dwell<=1.31))return
 if(wait&&(here!==from||next!==from%perSide||dwell||speed||request!==-1))return
 if(!wait&&((here%perSide+(dwell?0:1))!==next||dwell&&speed>0))return
 const ticket:Ticket={from,here,wait,next,coord,speed,curb,dwell,request,view}
 if(raw.crossing!==undefined){
  const enter=raw.crossing==='enter'
  if(!enter&&raw.crossing!=='alight'||dwell<1.47||dwell>5.95||wait)return
  if(enter?from!==here||request!==-1:request!==here||here===from)return
  if(!num(raw.clock!,0,enter?sitAt+1:exitAt))return
  ticket.crossing=raw.crossing;ticket.clock=raw.clock
 }
 return ticket
}

type Waypoint=[second:number,right:number,forward:number,height:number]
// Walk through the open leaves at the actual sill, then sit down. The
// coordinates are measured from the bus pivot, with +Z in the file aft.
const boardPath:Waypoint[]=[
 [0,3.11,4.48,.13],[.57,1.88,4.48,.075],[.92,1.28,4.48,.377],
 [1.52,.15,4.46,.377],[1.7,.035,4.24,.377],[2.91,.043,1.834,.377],
 [3.43,.897,1.80,.377],[3.71,.897,1.80,.377]]
const sitAt=boardPath[boardPath.length-1][0]
const offPath:Waypoint[]=[
 [0,.897,1.80,.377],[.12,.897,1.80,.377],[.6,.049,1.791,.377],[1.44,.047,.273,.377],
 [1.61,.325,.218,.377],[2.12,1.32,.218,.377],[2.53,2.032,.218,.09],[3.16,3.23,.218,.13]]
const exitAt=1+offPath[offPath.length-1][0]
const period=3410
export class Ride{
 readonly line:Platform[]
 readonly fleet:TrafficCar[]
 phase:RidePhase=''
 from=-1
 here=-1
 request=-1
 bus:TrafficCar|null=null
 fast=false
 view=0
 cabinReady=true
 pan=0
 tilt=0
 elapsed=0
 seconds=0
 height=0
 approach=0
 travelTime=0
 private savedAt=-1
 private stride=0
 constructor(readonly city:City,t:Traffic){
  this.line=platforms(city);this.fleet=t.all.filter(v=>v.transit)
 }
 get active(){return this.phase!==''}
 get seated(){return this.phase==='travel'}
 get cardTime(){return this.elapsed-(this.phase==='enter'?.99:2.81)}
 get scanning(){
  return (this.phase==='enter'||this.phase==='alight')&&this.cardTime>=0&&this.cardTime<.63
 }
 get reach(){
  if(this.phase!=='enter'&&this.phase!=='alight')return 0
  return 1-smooth(.034,.309,Math.abs(this.cardTime))
 }
 get settling(){
  if(this.phase==='enter'&&this.elapsed>=sitAt)return Math.min(1,this.elapsed-sitAt)
  if(this.phase==='alight'&&this.elapsed<=1)return 1-this.elapsed
  return null
 }
 get riding(){return this.phase==='enter'||this.phase==='travel'||this.phase==='alight'}
 get platform(){return this.line[this.here]}
 get destination(){return this.line[this.from-this.from%perSide+perSide-1]}
 get atStop(){
  const s=this.bus?.transit
  return !!s&&s.serving&&this.seated&&this.from!==this.here&&s.dwell>1.31
 }
 get halt(){return this.atStop&&this.bus!.transit!.doors>.82}
 get target(){
  if(!this.active)return undefined
  if(this.phase!=='travel'||this.atStop||this.platform.terminal)return this.platform
  return this.line[this.here+1]
 }
 get distance(){
  if(this.phase==='wait')return this.approach
  const next=this.target
  return next&&this.bus?Math.max(0,(next.bay-this.bus.coord)*next.dir):0
 }
 nearby(p:Point,r=boardingDistance){
  return this.line.find(h=>!h.terminal&&dist(p,h)<r)
 }
 closest(p:Point,dir=0){
  return this.line.filter(h=>!h.terminal&&(!dir||dir===h.dir)).sort((a,b)=>dist(p,a)-dist(p,b))[0]
 }
 private change(phase:RidePhase){
  this.phase=phase;this.elapsed=0;this.stride=0
 }
 clear(){
  this.change('');this.request=-1;this.here=this.from=-1;this.bus=null
  this.fast=false;this.view=0;this.pan=this.tilt=0;this.approach=0;this.travelTime=this.seconds=0;this.savedAt=-1
 }
 begin(p:Platform){
  if(p.terminal)return false
  this.clear()
  this.from=this.here=p.id;this.change('wait');this.fast=true
  this.locate()
  return true
 }
 private locate(){
  const to=this.platform
  let selected:TrafficCar|null=null,remain=period+1
  for(const b of this.fleet){
   if(b.direction!==to.dir)continue
   const s=b.transit!
   const d=(to.bay-b.coord)*to.dir
   const serving=s.serving&&s.next===to.index
   const leaving=serving&&s.dwell<1.55
   const passed=leaving||d<-.04||d<28&&s.next!==to.index
   const gap=passed?period+d:Math.max(0,d)
   if(gap<remain){selected=b;remain=gap}
  }
  this.bus=selected;this.approach=remain
 }

 snapshot():Ticket|undefined{
  if(!this.active)return
  const v=this.bus,s=v?.transit
  const wait=this.phase==='wait'
  const p=this.platform
  // Store the phase and fraction of a doorway crossing. The card
  // reader and footfalls must not replay when the app resumes.
  return {from:this.from,here:this.here,wait,next:wait?p.index:s!.next,view:this.view,
   coord:wait?p.bay:v!.coord,speed:wait||s!.serving?0:v!.speed,curb:wait?p.shift:s!.curb,
   dwell:wait?0:s!.dwell,request:this.phase==='alight'?this.here:this.request,
   ...(this.phase==='enter'||this.phase==='alight'?{crossing:this.phase,clock:this.elapsed}:{})}
 }
 restore(g:Game,raw:Ticket){
  const t=readTicket(raw)
  if(!t)return false
  const p=this.line[t.here],origin=this.line[t.from]
  if(!p||!origin)return false
  if(t.wait){
   this.begin(origin)
   this.place(g,origin)
   return true
  }
  const following=this.line[t.here+1]
  if(t.dwell){
   if(Math.abs(t.coord-p.bay)>.04||Math.abs(t.curb-p.shift)>.08)return false
  }else if(!following||p.dir!==following.dir||(t.coord-p.bay)*p.dir<-.05||(following.bay-t.coord)*p.dir<-.01)return false
  const b=g.traffic.resumeBus(p.dir,t.coord,t.next,t.curb,t.dwell,t.speed)
  if(!b)return false
  this.clear();this.bus=b
  this.from=t.from;this.here=t.here;this.request=t.request;this.view=t.view
  this.change('travel')
  if(p.terminal&&b.transit){
   this.request=this.here
   b.transit.dwell=Math.max(b.transit.dwell,3.47)
  }
  this.place(g,p)
  if(t.crossing){
   this.change(t.crossing)
   this.elapsed=t.clock!
   const enter=this.phase==='enter'
   const s=b.transit!
   s.dwell=Math.max(s.dwell,enter?1.64:exitAt-this.elapsed+1.6)
   // Reconstruct the joint path and heading from the saved clock.
   // Replaying vehicle physics or audio would change the city state.
   const clock=this.elapsed,ticks=Math.round(clock*60)
   if(enter)g.person.yaw=wrap(b.yaw+Math.PI/2)
   else this.ridePose(g)
   for(let i=0;i<=ticks;i++){
    this.elapsed=i===ticks?clock:i/60
    this.walkPose(g,enter?boardPath:offPath,true)
   }
  }else this.ridePose(g)
  return true
 }
 place(g:Game,p:Platform){
  g.walking=true;g.footSpeed=0;g.focus=0;g.move=null;g.fixing=null;g.door=0
  g.camPitch=0;g.camLook=0;g.behind=false
  const yaw=g.camYaw=p.dir<0?Math.PI:0
  Object.assign(g.person,{x:p.x,z:p.z,yaw})
  g.route=[]
 }
 private ridePose(g:Game){
  const b=this.bus!
  const pos=offset(b,.897,1.427)
  Object.assign(g.person,pos,{yaw:b.yaw})
  g.camYaw=wrap(b.yaw+this.pan)
  g.footSpeed=0
 }
 private walkPose(g:Game,path:Waypoint[],silent=false){
  const b=this.bus!,t=Math.max(0,this.elapsed-(this.phase==='alight'?1:0))
  let i=1
  while(i<path.length-1&&t>path[i][0])i++
  const [ta,ax,az,h1]=path[i-1],[tb,bx,bz,h2]=path[i]
  const u=clamp((t-ta)/(tb-ta),0,1)
  const q=offset(b,lerp(ax,bx,u),lerp(az,bz,u))
  const standing=ax===bx&&az===bz
  const yaw=standing?b.yaw:yawTo(offset(b,ax,az),offset(b,bx,bz))
  const d=dist(g.person,q)
  this.height=lerp(h1,h2,smooth(.11,.76,u))
  this.stride+=d
  if(this.stride>.76){this.stride-=.76;if(!silent)g.sound('foot',.47)}
  g.person.yaw=wrap(g.person.yaw+clamp(wrap(yaw-g.person.yaw),-.182,.182))
  g.footSpeed=standing?0:clamp(Math.hypot(ax-bx,az-bz)/(tb-ta),1.11,2.28)
  Object.assign(g.person,q)
  return t>=path[path.length-1][0]
 }
 private requestStop(g:Game){
  const p=this.target
  if(!p||!this.seated||p.id===this.from||this.request===p.id)return
  this.request=p.id
  g.sound('busbell')
  this.fast=false;g.save()
 }
 private startExit(g:Game){
  this.change('alight')
  this.fast=false;this.request=this.here
  const s=this.bus!.transit!
  s.dwell=Math.max(s.dwell,5.84)
  this.height=.377
  g.save()
 }
 get canSkip(){return this.phase==='wait'||this.seated&&!this.halt&&!this.platform.terminal}
 get multiplier(){
  if(!this.fast)return 1
  const d=this.distance
  if(this.phase==='wait')return d>95?16:d>34?6:d>19?3:1
  if(!this.canSkip||d<13)return 1
  return d<35?3:6
 }
 private board(g:Game){
  const s=this.bus!.transit!
  this.change('enter');this.fast=false
  // Keep the existing door open until the last foot clears the threshold.
  s.dwell=Math.max(5.51,s.dwell)
  this.height=.13
  g.person.yaw=wrap(this.bus!.yaw+Math.PI/2)
 }
 step(g:Game,input:Frame,dt:number){
  this.elapsed+=dt;this.seconds+=dt
  const day=g.dawn.line
  if(day)g.dawn.busInput(g,input,dt)
  else if(input.tap.has('route')&&this.canSkip)this.fast=!this.fast
  if(!day&&this.phase==='wait'&&(input.tap.has('enter')||input.tap.has('use'))){
   g.endTrip(false);return
  }
  if(this.seated&&!day){
   if(this.cabinReady&&input.tap.has('camera')){
    this.view=(this.view+1)%cabinViews.length
    this.pan=this.tilt=0
   }
   this.pan=wrap(this.pan-input.lookX*.004-input.turn*dt*1.92)
   this.tilt=clamp(this.tilt+input.lookY*.003-input.throttle*dt*.77,-.88,.93)
   if(input.tap.has('use')||input.tap.has('enter'))this.requestStop(g)
  }
  const count=day?g.dawn.laps(this):this.multiplier
  const worldStep=day?dt*g.dawn.rate(this):dt
  // A faster clock keeps 60 Hz contact, braking and door timing. It
  // neither jumps the passenger bus ahead nor bypasses other vehicles.
  for(let k=0;k<count;k++){
   g.traffic.advance(worldStep,g.voltage,undefined,false,undefined,0,g.parked)
   g.people.step(worldStep,g.player,g.traffic,g.voltage,false)
   if(this.phase==='wait'){
    this.locate()
    const v=this.bus
    if(!v){g.endTrip(false);return}
    const s=v.transit!
    if(s.serving&&s.next===this.platform.index&&s.doors>.91&&s.dwell>1.55){
     this.board(g)
     break
    }
    if(this.approach<18)this.fast=false
    continue
   }
   if(!this.seated)break
   this.travelTime+=worldStep
   const s=this.bus!.transit!
   const current=this.platform
   if(s.serving&&s.next===current.index+1){
    this.here++
    this.fast=false
    if(this.platform.terminal)this.request=this.here
   }
   if(this.halt&&this.request===this.here){
    this.startExit(g);break
   }
   if(day?count!==g.dawn.laps(this):this.halt||count!==this.multiplier)break
  }
  if(this.phase==='enter'){
   const s=this.bus!.transit!
   s.dwell=Math.max(s.dwell,1.64)
   if(this.cardTime>=0&&this.cardTime<dt)g.sound('passcard')
   if(this.walkPose(g,boardPath)&&this.elapsed>=sitAt+1){
    this.change('travel');this.ridePose(g);g.save()
   }
  }else if(this.phase==='alight'){
   if(this.cardTime>=0&&this.cardTime<dt)g.sound('passcard',.93)
   if(this.walkPose(g,offPath))g.endTrip(true)
  }else if(this.seated){
   this.ridePose(g)
   if(this.savedAt<0||this.travelTime-this.savedAt>6.5){
    this.savedAt=this.travelTime;g.save()
   }
  }
 }
}
