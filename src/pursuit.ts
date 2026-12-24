import type {City} from './city'
import {readTime} from './reply'
import {CARS} from './drive'
import {carOverlap,type TrafficCar} from './traffic'
import {type Pose,type Point,clamp,dist,lerp,wrap,yawTo,smooth} from './math'

export const SCAN_HALF_ANGLE=.445
export type ChaseResult='running'|'speed'|'corner'|'reply'|'caught'
/** The automated recovery vehicle follows the last observed road trajectory.
 * It has its own acceleration and turning limit, and can lose visual contact. */
export class Pursuit implements Pose{
 readonly kind=2
 x=0;z=0;yaw=0;speed=0
 active=false
 time=0;gap=0;alert=0;escape=0;hidden=0;breaks=0
 inSight=true
 lastBreak=-100;location:Point={x:0,z:0}
 lastYaw=0;lastCorner=0;wait=0
 sensorYaw=0;reacquire=0
 backup=false;authorization=0;acknowledge=0
 heat=0;cooling=0
 peak=0;spent=false
 get remaining(){return this.breaks===1?Math.max(0,22-(this.time-this.lastBreak)):0}
 trail:Pose[]=[]
 start(hero:Pose & {speed:number},city:City,others:readonly TrafficCar[]=[],backup=false){
  this.backup=backup;this.authorization=0;this.acknowledge=0;this.heat=0;this.cooling=0;this.peak=0;this.spent=false
  this.active=true;this.time=0;this.alert=0;this.escape=0;this.breaks=0;this.hidden=0
  this.lastBreak=-100;this.inSight=true;this.lastCorner=0;this.wait=0
  // Look for a usable merge slot in the traffic stream. A car that is
  // moving beside the recovery van need not be moved or removed.
  const candidates=others.filter(v=>Math.abs(v.x-hero.x-35)<54&&Math.abs(v.z)<33)
  enter:for(const gap of [26,30,35,39,46,23,53,58])for(const lane of [2,3,1,0]){
   this.x=hero.x+gap;this.z=city.lane(this.x,lane);this.yaw=city.avenueYaw(this.x)
   const margin=gap>50?7.9:13.3
   if(candidates.every(v=>Math.abs(v.x-this.x)>margin+(v.transit?3.3:0)||Math.abs(v.z-this.z)>2.55))break enter
  }
  this.speed=clamp(hero.speed*1.02+.8,6,28.5)
  this.gap=dist(this,hero)
  this.trail=[{x:hero.x,z:hero.z,yaw:hero.yaw}]
  this.lastYaw=hero.yaw;this.sensorYaw=this.yaw;this.reacquire=0
  this.location={x:hero.x,z:hero.z}
 }
 step(hero:Pose & {speed:number;kind?:number},city:City,dt:number,attempts:number,others:readonly TrafficCar[]=[],preferCorners=false):ChaseResult{
  if(!this.active)return 'running'
  this.acknowledge=Math.max(0,this.acknowledge-dt)
  this.time+=dt;this.authorization=Math.max(0,this.authorization-dt)
  const p=this.trail[this.trail.length-1]
  if(!p||dist(p,hero)>1.1)this.trail.push({x:hero.x,z:hero.z,yaw:hero.yaw})
  if(this.trail.length>380)this.trail.shift()
  const difficulty=clamp(attempts,0,3)
  const range=65-6*difficulty
  this.gap=dist(this,hero)
  // A forward-looking sensor takes time to pan. Once the target is
  // behind a wall or outside the cone, it must be tracked continuously
  // before the van can identify it again.
  this.sensorYaw=wrap(this.sensorYaw+clamp(wrap(this.yaw-this.sensorYaw)*4.2,-1.14,1.14)*dt)
  const sightLine=yawTo(this,hero)
  const bearing=Math.abs(wrap(sightLine-this.sensorYaw))
  // The scanning head reads the rear tag. A sufficiently sharp turn
  // foreshortens it, even if the van can see the side of the vehicle.
  // At a crawl, the near sensor still acquires a stationary target.
  const incidence=Math.abs(wrap(sightLine-hero.yaw))
  const still=this.gap<6.25&&Math.abs(hero.speed)<2.25
  const clear=city.ray(this.x,this.z,hero.x,hero.z)>.99
  const visible=clear&&(still||bearing<SCAN_HALF_ANGLE&&incidence<.706)
  if(!visible){
   this.reacquire=1.92
   this.inSight=false
  }else{
   this.reacquire=Math.max(0,this.reacquire-dt)
   this.inSight=this.reacquire<=0
  }
  if(!this.inSight){
   this.hidden+=dt
   if(this.hidden>=2 && this.time-this.lastBreak>=3.9&&dist(this.location,hero)>22 && Math.abs(wrap(hero.yaw-this.lastYaw))>.55){
    if(this.lastBreak<0||this.time-this.lastBreak>22)this.breaks=0
    this.breaks++;this.lastBreak=this.time;this.location={x:hero.x,z:hero.z}
    this.lastYaw=hero.yaw;this.hidden=0
    this.wait=1.18+.28*difficulty
    if(this.breaks===2)return 'corner'
   }
  }else this.hidden=0
  if(this.time-this.lastBreak>22)this.breaks=0
  // A queue can delay the van even at ordinary speeds. Leave time to
  // reach a chosen alley. Full throttle or passing its entry still permits
  // a change of plan and a genuine distance escape.
  const onBoulevard=Math.abs(hero.z-city.center(hero.x))<31
  const pullingAway=!preferCorners||hero.speed>23.5||hero.x< -124&&onBoulevard||this.time>36
  if(this.gap>range&&pullingAway&&(onBoulevard||this.time>36))this.escape+=dt
  else this.escape=Math.max(0,this.escape-2*dt)
  if(this.escape>=3)return 'speed'
  // Optical range falls off gradually. A clean view at 12 m is useful
  // to the scanner but takes longer than a stopped bumper-to-bumper read.
  const scan=smooth(16.5,7.35,this.gap)
  if(!this.authorization&&!this.acknowledge&&scan>0&&this.inSight&&this.time>3.3)this.alert+=dt*scan
  else this.alert=Math.max(0,this.alert-dt*1.7)
  this.peak=Math.max(this.peak,Math.min(1,this.alert/readTime(difficulty)))
  if(this.alert>readTime(difficulty)){
   if(!this.backup)return 'caught'
   // A complete set of authenticated transmissions buys a single delay.
   // The pursuer has to stop and re-read its stale recovery order.
   this.backup=false;this.spent=true;this.alert=0;this.authorization=4.2;this.wait=3.5
  }
  if(this.time<1.6&&hero.speed<6)this.wait=.19
  this.wait-=dt
  // Drop samples already passed even when a curved segment was cut short.
  let closest=0,best=dist(this,this.trail[0])
  for(let i=1;i<Math.min(22,this.trail.length);i++){
   const d=dist(this,this.trail[i])
   if(d<best&&city.ray(this.x,this.z,this.trail[i].x,this.trail[i].z)>.99){closest=i;best=d}
  }
  if(closest)this.trail.splice(0,closest)
  while(this.trail.length>1&&dist(this,this.trail[0])<Math.max(2.6,this.speed*.34))this.trail.shift()
  let aim=this.trail[0]||hero
  if(this.inSight&&this.gap<19&&Math.abs(wrap(hero.yaw-this.yaw))<.24){
   aim=hero
   if(this.trail.length>1)this.trail.splice(0,this.trail.length-1)
  }else if(this.trail.length>4&&dist(this,aim)<11){
   for(let i=Math.min(4,this.trail.length-1);i>0;i--){
    const q=this.trail[i]
    if(city.ray(this.x,this.z,q.x,q.z)>.995){aim=q;break}
   }
  }
  const delta=wrap(yawTo(this,aim)-this.yaw)
  const side=Math.abs(this.z-city.center(this.x))>18.6
  const previousYaw=this.yaw
  const maxTurn=clamp(17.1/Math.max(5,this.speed),.82,2.3)
  this.yaw=wrap(this.yaw+clamp(delta,-maxTurn*dt,maxTurn*dt))
  // A brief charge closes the starting gap. A power-limited scanner
  // cannot sustain that speed, leaving a straight escape even for the van.
  const surge=1-smooth(6.5,11,this.time)
  // Integrate high-speed load, not wall-clock chase time. Sustaining
  // motorway speed forces a short motor cooldown. A slow tail stays cool.
  this.cooling=Math.max(0,this.cooling-dt)
  this.heat=clamp(this.heat+(this.cooling?-1:clamp((this.speed-18)/11,-.85,1.18))*dt,0,6.2)
  if(this.heat>=6.2&&!this.cooling)this.cooling=9
  const top=side?11.6:this.cooling?18.5:25.2+surge*6.35
  const merging=this.time<15.9&&hero.x>-103&&hero.z>-31
  const excess=clamp((this.gap-12.8)*.253,.22,2.23)
  const threshold=merging?Math.max(5.55,Math.abs(hero.speed)+excess):top
  let target=Math.min(top,threshold)-difficulty*(side?.8:1.6)
  if(!this.inSight)target=Math.min(target,8.3)
  if(this.acknowledge)target=Math.min(target,13.75)
  target*=clamp(1-Math.abs(delta)*.43,.25,1)
  const spacing=.5*(CARS[hero.kind??0].l+CARS[this.kind].l)+.46
  if(this.inSight&&this.gap<11)target=Math.min(target,Math.max(0,hero.speed)+(this.gap-spacing)*.71)
  if(this.wait>0)target=0
  this.speed+=clamp(target-this.speed,-11.5*dt,4.7*dt)
  const travel=Math.min(this.speed*dt,Math.max(.0,this.gap-spacing+.075))
  const x=this.x-Math.sin(this.yaw)*travel,z=this.z-Math.cos(this.yaw)*travel
  // A clearing lane still has to be physically open. Follow a slower
  // moving vehicle instead of cutting through its tail.
  for(const v of others){
   if(Math.abs(x-v.x)>9.1||Math.abs(z-v.z)>9.1)continue
   const margin=carOverlap({x,z,yaw:this.yaw},this.kind,v,v.kind,.19)
   if(margin&&margin.gap>(carOverlap(this,this.kind,v,v.kind,.19)?.gap??0)){
    // Changing yaw can push a corner into the next lane even if the
    // centre stays put. Reject both components of a blocked step.
    this.yaw=previousYaw
    this.speed=Math.min(this.speed,Math.max(0,v.speed*.82))
    return 'running'
   }
  }
  if(city.blocked(x,z,.97)){
   // Recover the last unobstructed trail segment instead of driving
   // through a corner. The extra time is the reward for taking an alley.
   const mark=this.trail.find(q=>!city.blocked(q.x,q.z,.94)&&city.ray(this.x,this.z,q.x,q.z)>.995)
   if(mark){
    this.yaw=yawTo(this,mark)
    this.trail.splice(0,this.trail.indexOf(mark))
    const f=clamp(4*dt/(dist(this,mark)||1),0,1)
    this.x=lerp(this.x,mark.x,f);this.z=lerp(this.z,mark.z,f)
   }
   this.speed=Math.min(3,this.speed)
  }else{this.x=x;this.z=z}
  return 'running'
 }
}
