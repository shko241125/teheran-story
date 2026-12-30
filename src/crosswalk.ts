import type {City,Junction} from './city'
import {type XZ, type Point,blendAngle,clamp,ease} from './math'
import type {Walker,Traffic} from './traffic'

// Road paint, pedestrian lights and routes all use the surveyed stop bars.
export function stopBars(j:Junction):XZ{
 const x=j.approaches.filter(a=>a.side==='E'||a.side==='W').map(a=>(a.stop[0][0]+a.stop[1][0])*.5)
 return [Math.min(...x),Math.max(...x)]
}
export function zebraCentres([a,b]:XZ){
 return b-a>22?[a+5.4,b-5.4]:[(a+b)/2]
}
export type Walkway=Point & {j:Junction;lanes:number[]}
export type Journey={road:Walkway;lane:number;leg:'wait'|'cross'|'exit'|'return';since:number;turn:number;offset:number}
const curb=17.85
export function walkways(city:City){
 const roads:Walkway[]=[]
 for(const j of city.junctions)for(const x of zebraCentres(stopBars(j))){
  const z=city.center(x),lanes:number[]=[]
  // Reject street furniture at either end and any solid median.
  for(const side of [-1,1]){
   for(const u of [.68,1.09,1.52,1.96]){
    const a=x+u*side
    if(city.onRoad(a,z-curb,.26)||city.onRoad(a,z+curb,.26))continue
    let free=true
    for(let k=-36;k<=36;k++)if(city.blocked(a,z+k*.5,.36)){free=false;break}
    if(free){lanes.push(a);break}
   }
  }
  if(lanes.length)roads.push({x,z,j,lanes})
 }
 return roads
}

export function crossStep(v:Walker,dt:number,clock:Traffic,voltage:number,hero:Point,allow:boolean,city:City){
 const trip=v.journey!,{road:r,lane}=trip
 const ox=v.x,oz=v.z
 trip.since+=dt
 if(trip.leg==='wait'){
  v.pace=0;v.pause=1
  v.yaw=blendAngle(v.yaw,v.side>0?0:Math.PI,ease(5,dt))
  if(!allow||trip.since<1||Math.abs(hero.x-lane)<1.15&&Math.abs(hero.z-r.z)<curb+1)return
  if(!clock.beginWalk(r.j,voltage,lane,r.z))return
  trip.leg='cross';trip.since=0
 }
 if(trip.leg==='cross'){
  // Commit to the far pavement. A late change in the signal cannot
  // strand a walker in a live lane or turn them around in front of a bus.
  const left=(v.z-r.z)*v.side+curb
  const pace=clamp((trip.since-(v.serial%4)*.13)*2.4,0,1)
  const close=(v.z-hero.z)*v.side
  const give=close>-.35&&close<3&&Math.abs(hero.x-lane)<.8
  const sign=lane<r.x?-1:1
  trip.offset+=((give?sign*Math.min(1,2.28-Math.abs(lane-r.x)):0)-trip.offset)*ease(5,dt)
  const x=lane+trip.offset*clamp(left/2,0,1)
  if(!city.blocked(x,v.z,.32))v.x=x
  v.z-=v.side*Math.min(left,v.speed*dt*pace)
  if(left<=.01){
   v.side=-v.side;trip.leg='exit';trip.since=0
  }
 }else{
  // Walk away from the curb before returning on a later cycle.
  const out=trip.leg==='exit'
  const x=v.x+trip.turn*(out?1:-1)*v.speed*dt
  const z=city.center(x)+v.side*curb
  if(!out&&(lane-x)*trip.turn>=0){
   v.x=lane;v.z=r.z+v.side*curb;trip.leg='wait';trip.since=0
  }else if(out&&(Math.abs(x-lane)>5+v.serial%6||city.blocked(x,z,.38)||city.onRoad(x,z,.34))){
   trip.leg='return';trip.since=0
  }else if(out||trip.since>2.2){
   v.x=x;v.z=z
  }
 }
 const dx=v.x-ox,dz=v.z-oz,ds=Math.hypot(dx,dz)
 v.pause=0;v.pace=dt?ds/(dt*v.speed):0
 if(ds>.00001){
  v.stride+=ds/1.44
  v.yaw=blendAngle(v.yaw,Math.atan2(-dx,-dz),ease(7,dt))
 }
}
