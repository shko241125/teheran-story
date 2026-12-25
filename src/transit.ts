import type {City} from './city'
import {CARS} from './drive'
import {clamp,smooth} from './math'

export const BUS=3
export const HARU={id:'haru',name:'하루 217',l:11.02,w:2.526,h:3.24,r:.496}
export const VEHICLES=[...CARS,HARU] as const

export type Stop={x:number;name:string;shift:number}
export interface Service {
 stops:Stop[]
 next:number
 dwell:number
 doors:number
 curb:number
 serving:boolean
}
/** A fictional local service using a subset of surveyed roadside stops.
 * There are adjacent platforms at several stations. Stop at the first
 * platform in the direction of travel, never twice in the same cluster. */
export function stops(city:City,dir:number){
 const result:Stop[]=[]
 const entries=city.data.buses.filter(([x,z,nx,nz])=>nz*dir>.8&&
   Math.abs(z-city.center(x))<26&&x>=-1405&&x<=1750)
 entries.sort(([a],[b])=>(a-b)*dir)
 for(const [x,z,,,name] of entries){
  if(result.some(t=>Math.abs(t.x-x)<103))continue
  const gap=(z-city.center(x))*dir
  if(gap<16.52)continue
  const shift=clamp(gap-17.42,.38,1.38)
  // Front door centre is 4.48 metres ahead of the chassis pivot.
  result.push({x:x-4.48*dir,shift,name})
 }
 return result
}
export function service(platforms:Stop[],x:number,direction:number):Service{
 const next=platforms.findIndex(t=>(t.x-x)*direction>39)
 return {stops:platforms,next:Math.max(0,next),dwell:0,curb:0,doors:0,serving:false}
}
export const doorPosition=(remaining:number)=>smooth(.62,1.49,remaining)*smooth(0,.86,6.5-remaining)
export function busLimit(s:Service,x:number,dir:number,dt:number,period:number){
 const stop=s.stops[s.next]
 if(!stop)return Infinity
 let distance=(stop.x-x)*dir
 if(distance<-.01)distance+=period
 if(s.serving){
  s.dwell-=dt
  if(s.dwell<=0){
   s.serving=false;s.dwell=0;s.next=(s.next+1)%s.stops.length
   s.doors=0
   return Infinity
  }
  s.doors=doorPosition(s.dwell)
  return 0
 }
 const desired=stop.shift*smooth(0,23,33-distance)
 s.curb+=clamp(desired-s.curb,-dt*.43,dt*.72)
 if(distance<.026){
  s.dwell=6.9;s.serving=true
  return 0
 }
 return distance>53?Infinity:distance
}
