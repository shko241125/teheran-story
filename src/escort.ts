import type {Game} from './game'
import type {City} from './city'
import {center} from './content'
import {carOverlap} from './traffic'
import {VEHICLES} from './transit'
import {type Pose,clamp,dist,wrap} from './math'
export const range=72,tolerance=6
export type ConvoySave=Pose & {separation:number}
export type Connection='off'|'linked'|'ready'|'lost'|'done'
export const rendezvousX=center.x+17
const half=VEHICLES[2].l/2
export function readConvoy(value:unknown):ConvoySave|undefined{
 if(!value||typeof value!=='object')return
 const {x,z,yaw,separation}=value as ConvoySave
 if(![x,z,yaw,separation].every(Number.isFinite))return
 if(x<rendezvousX-.2||x>52||z>-.63||z< -17.05||Math.sin(yaw)<.6||separation<0||separation>=tolerance)return
 return {x,z,yaw:wrap(yaw),separation}
}

/** After the returned dispatch is accepted the van already exists, in
 * motion, among the same traffic as the player. Guide it to the service
 * stop on this carriageway. Never relocate it to force a successful link. */
export class Escort implements Pose{
 readonly kind=2
 status:Connection='off'
 x=0;z=0;yaw=0;speed=0;lane=0
 separation=0;gap=0;braking=false
 get visible(){return this.status!=='off'}
 get linked(){return this.status==='linked'||this.status==='ready'}
 clear(){this.status='off';this.separation=this.speed=this.gap=0;this.braking=false}
 begin(g:Game,from:Pose,speed:number,separation=0){
  this.clear()
  this.x=from.x;this.z=from.z;this.yaw=from.yaw;this.speed=speed
  this.separation=separation;this.gap=dist(g.car,this)
  this.lane=this.nearest(g.city)
  this.status='linked'
 }
 private nearest(c:City){
  let lane=0,best=Infinity
  for(let i=0;i<4;i++){
   const d=Math.abs(this.z-c.lane(this.x,i))
   if(d<best){best=d;lane=i}
  }
  return lane
 }
 snapshot():ConvoySave|undefined{
  if(!this.linked)return
  return {x:this.x,z:this.z,yaw:this.yaw,separation:this.separation}
 }
 restore(g:Game,p:ConvoySave){
  const point=readConvoy(p)
  if(!point||!g.story||g.state.stage!==7||g.state.routeWin!=='reply')return
  if(dist(point,g.car)>456||g.city.blocked(point.x,point.z,1.14)||carOverlap(point,2,g.car,g.state.kind)||
     g.parked.some(v=>carOverlap(point,2,v,v.kind))||g.walking&&dist(g.person,p)<3.25)return
  this.begin(g,point,0,point.separation)
  g.traffic.clear(this.x,this.z,8.4)
  this.connect(g,0)
 }
 private connect(g:Game,dt:number){
  const gap=this.gap=dist(g.car,this)
  if(!this.linked){
   // The end stop remains a physical vehicle while it is in view.
   if(gap>160&&dist(g.player,this)>160)this.clear()
   return
  }
  if(gap>range)this.separation+=dt
  else this.separation=Math.max(0,this.separation-dt*1.85)
  if(this.separation>=tolerance){
   this.status='lost'
   return
  }
  this.status=dist(g.car,center)<30&&dist(this,center)<40?'ready':'linked'
 }
 step(g:Game,dt:number){
  if(!this.visible)return
  this.connect(g,dt)
  if(!this.visible)return
  const city=g.city,hero=g.car,others=g.traffic.all
  const heading=city.avenueYaw(this.x)
  const forward=this.x-hero.x
  let free=Math.max(0,this.x-rendezvousX)
  const cruise=clamp(hero.speed+(forward-17.5)*.82,0,20.5)
  let target=this.linked?Math.min(cruise,Math.sqrt(8.9*free)):0
  if(this.linked&&Math.abs(hero.z-this.z)>8.1)target=Math.min(target,11.1)
  const z0=city.center(this.x)
  const dz=this.z-z0
  const sx=Math.sin(this.yaw),sz=Math.cos(this.yaw)
  const self=VEHICLES[2]
  const clearance=(p:Pose,kind:number,speed:number)=>{
   const ahead=this.x-p.x
   if(ahead<0||ahead>72)return
   const shape=VEHICLES[kind]
   const dot=Math.cos(this.yaw-p.yaw)
   const extent=Math.abs(Math.sin(this.yaw-p.yaw))
   const side=Math.abs(p.z-city.center(p.x)-dz)
   if(side>(self.w+shape.w*Math.abs(dot)+shape.l*extent)*.5+.49)return
   const d=ahead-half-(shape.l*Math.abs(dot)+shape.w*extent)*.5-.93
   const v=Math.max(0,speed*dot)
   target=Math.min(target,Math.sqrt(Math.max(0,v*v+9.8*(d-3.2))),Math.max(0,v+(d-2.7)*.9))
   free=Math.min(free,Math.max(0,d))
  }
  clearance(hero,hero.kind,hero.speed)
  for(const p of g.parked)clearance(p,p.kind,0)
  for(const o of others)if(Math.abs(o.z-this.z)<8.25)clearance(o,o.kind,o.stop?Math.max(0,o.speed-2.1):o.speed)
  if(g.walking||g.move){
   const v=g.move?g.move.to:g.player
   if(this.x>v.x&&Math.abs(v.z-this.z)<3.2){
    free=Math.min(free,Math.max(0,this.x-v.x-half-2))
    target=Math.min(target,Math.sqrt(8.4*free))
   }
  }
  const desired=heading+clamp((city.lane(this.x,this.lane)-this.z)*.115,-.21,.21)
  this.braking=target<this.speed-.44||target<1.2
  this.speed=clamp(this.speed+clamp(target-this.speed,-6.78*dt,3.43*dt),0,free/dt)
  if(this.speed<.023){this.speed=0;return}
  const turn=clamp(this.speed*.069,.035,.71)
  const yaw=this.yaw+clamp(wrap(desired-this.yaw),-turn*dt,turn*dt)
  const pose={x:this.x-sx*this.speed*dt,z:this.z-sz*this.speed*dt,yaw}
  const conflict=(p:Pose,kind:number)=>{
   if(Math.abs(p.x-pose.x)>10||Math.abs(p.z-pose.z)>10)return false
   const hit=carOverlap(pose,this.kind,p,kind,.26)
   return hit&&hit.gap>(carOverlap(this,this.kind,p,kind,.26)?.gap??0)+.00003
  }
  if(conflict(hero,hero.kind)||others.some(o=>conflict(o,o.kind))||
     g.parked.some(p=>conflict(p,p.kind))||city.blocked(pose.x,pose.z,1.06)){
   this.braking=true;this.speed=0;return
  }
  this.x=pose.x;this.z=pose.z;this.yaw=yaw
 }
}
