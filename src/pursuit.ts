import type {City} from './city'
import {type Pose,type Point,clamp,dist,lerp,wrap,yawTo} from './math'

export type ChaseResult='running'|'speed'|'corner'|'caught'
/** The automated recovery vehicle follows the last observed road trajectory.
 * It has its own acceleration and turning limit, and can lose visual contact. */
export class Pursuit implements Pose{
 x=0;z=0;yaw=0;speed=0
 active=false
 time=0;gap=0;alert=0;escape=0;hidden=0;breaks=0
 inSight=true
 lastBreak=-100;location:Point={x:0,z:0}
 lastYaw=0;lastCorner=0;wait=0
 sensorYaw=0;reacquire=0
 trail:Pose[]=[]
 start(hero:Pose & {speed:number},city:City){
  this.active=true;this.time=0;this.alert=0;this.escape=0;this.breaks=0;this.hidden=0
  this.lastBreak=-100;this.inSight=true;this.lastCorner=0;this.wait=0
  this.x=hero.x+32;this.z=city.lane(this.x,2);this.yaw=city.avenueYaw(this.x)
  this.speed=clamp(hero.speed*.94,6,24)
  this.gap=dist(this,hero)
  this.trail=[{x:hero.x,z:hero.z,yaw:hero.yaw}]
  this.lastYaw=hero.yaw;this.sensorYaw=this.yaw;this.reacquire=0
 }
 step(hero:Pose & {speed:number},city:City,dt:number,attempts:number):ChaseResult{
  if(!this.active)return 'running'
  this.time+=dt
  const p=this.trail[this.trail.length-1]
  if(!p||dist(p,hero)>1.1)this.trail.push({x:hero.x,z:hero.z,yaw:hero.yaw})
  if(this.trail.length>380)this.trail.shift()
  const difficulty=clamp(attempts,0,3)
  const range=65-6*difficulty
  this.gap=dist(this,hero)
  // A forward-looking sensor takes time to pan. Once the target is
  // behind a wall or outside the cone, it must be tracked continuously
  // before the van can identify it again.
  this.sensorYaw+=clamp(wrap(this.yaw-this.sensorYaw),-1.14*dt,1.14*dt)
  const bearing=Math.abs(wrap(yawTo(this,hero)-this.sensorYaw))
  const clear=city.ray(this.x,this.z,hero.x,hero.z)>.99
  const visible=clear && (bearing<.49 || this.gap<5.95)
  if(!visible){
   this.reacquire=1.76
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
  if(this.gap>range && (Math.abs(hero.z-city.center(hero.x))<31||this.time>36))this.escape+=dt
  else this.escape=Math.max(0,this.escape-2*dt)
  if(this.escape>=3)return 'speed'
  if(this.gap<7.1&&this.inSight&&this.time>3.3)this.alert+=dt
  else this.alert=Math.max(0,this.alert-dt*1.7)
  if(this.alert>2.35+.3*difficulty)return 'caught'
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
  const maxTurn=clamp(17.1/Math.max(5,this.speed),.82,2.3)
  this.yaw=wrap(this.yaw+clamp(delta,-maxTurn*dt,maxTurn*dt))
  const top=side?10.8:24.65
  // Let both cars clear Seolleung before the pursuer commits.
  const merging=this.time<16 && hero.x>-110 && hero.z>-32
  const threshold=merging?Math.max(5.5,Math.abs(hero.speed)+.64):top
  let target=Math.min(top,threshold)-difficulty*(side?.8:1.6)
  if(!this.inSight)target=Math.min(target,8.3)
  target*=clamp(1-Math.abs(delta)*.43,.25,1)
  if(this.inSight&&this.gap<11)target=Math.min(target,Math.max(0,hero.speed)+(this.gap-4.65)*.71)
  if(this.wait>0)target=0
  this.speed+=clamp(target-this.speed,-11.5*dt,4.7*dt)
  const travel=Math.min(this.speed*dt,Math.max(.0,this.gap-4.35))
  const x=this.x-Math.sin(this.yaw)*travel,z=this.z-Math.cos(this.yaw)*travel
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
