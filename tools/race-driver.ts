/** A second policy for the time trial: keep a lane, make a shoulder
 * check, change only to an open adjoining lane, and brake for leaders.
 * No changes to traffic, the simulation or the player's position. */
import {laneOffset} from '../src/city'
import type {Game} from '../src/game'
import {VEHICLES} from '../src/transit'
import {drive} from './driver'
import {clamp} from '../src/math'
import {run} from '../src/content'
export class RaceDriver{
 lane=2
 next=0
 switches=0
 best=0
 cap=32
 action(g:Game){
  const a=g.car,x=a.x,c=g.city,lat=a.z-c.center(x),s=Math.max(a.speed,0)
  const target=run[g.goal]||run.at(-1)!
  const athletes=g.traffic.all.filter(v=>v.x>x-21&&v.x<x+131&&Math.abs(v.z)<34&&(!v.idx?v.direction>0:true))
  const max=g.state.kind===2?28.7:this.cap
  const speed=(lane:number,current=false)=>{
   const y=laneOffset(lane)
   const profile={safe:max,flow:max,can:true}
   for(const v of athletes){
    const dx=v.x-x,h=(g.vehicle.l+VEHICLES[v.kind].l)/2
    const z=v.z-c.center(v.x),w=(g.vehicle.w+VEHICLES[v.kind].w)/2
    // Crossing street, projected into the five to six seconds needed
    // for an ordinary queue to have cleared.
    if(v.idx){
     const t=dx/Math.max(8,s)
     if(t>0&&t<2.4&&Math.abs(z+v.speed*t*v.direction-y)<4.6){
      profile.safe=Math.min(profile.safe,Math.sqrt(Math.max(0,dx-h-4)*12))
     }
     continue
    }
    const ahead=dx-h
    if(!current&&Math.abs(z-y)<w+.89&&dx<Math.max(9,s-v.speed+6)&&dx>-h-4-Math.max(0,v.speed-s)*1.3)profile.can=false
    const future=z+clamp((v.intent||0)-v.yield,-1.9,1.9)
    if(dx<=0)continue
    if(Math.min(Math.abs(z-y),Math.abs(future-y))<w+.32){
     const v0=v.stop?Math.max(0,v.speed-4):v.speed
     const available=Math.max(0,ahead-4)
     const following=clamp(v0+(ahead-4)*.7,0,Math.sqrt(v0*v0+available*12))
     profile.safe=Math.min(profile.safe,following)
     profile.flow=Math.min(profile.flow,v0+available*.19)
    }
    if(current&&Math.abs(z-lat)<w+.39){
     const clearance=clamp((Math.abs(z-y)-w)*7,0,10)
     const v0=v.stop?Math.max(0,v.speed-4):v.speed
     profile.safe=Math.min(profile.safe,Math.sqrt(v0*v0+Math.max(0,ahead-3.5)*12)+Math.min(clearance,Math.max(0,ahead-10)))
    }
   }
   return profile
  }
  const now=speed(this.lane,true)
  if(g.time>=this.next&&Math.abs(lat-laneOffset(this.lane))<.69&&now.flow<max-3.5){
   let choice=this.lane,best=now.flow+4
   for(const lane of [this.lane-1,this.lane+1]){
    if(lane<0||lane>3)continue
    const q=speed(lane)
    if(q.can&&q.safe>=now.safe-3&&q.flow>best){choice=lane;best=q.flow}
   }
   if(choice!==this.lane){
    this.next=g.time+2.3;this.lane=choice;this.switches++
   }else this.next=g.time+.21
  }
  const v=Math.min(speed(this.lane,true).safe,max)
  this.best=v
  const f=drive(g,{x:target.x,z:c.lane(target.x,this.lane,false)},v,false,false)
  if(s>v+.7)f.brake=clamp((s-v)*.59,.24,1)
  return f
 }
}
