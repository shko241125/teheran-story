/** Global headway, body overlap and door interlock audit for the bus line. */
import {city} from './driver'
import {Traffic,carOverlap} from '../src/traffic'
import {BUS} from '../src/transit'
import {dist} from '../src/math'
import assert from 'node:assert/strict'
const t=new Traffic(city)
const buses=t.all.filter(v=>v.kind===BUS)
const stops=new Map<string,number>()
const mileage=buses.map(()=>0)
console.log('buses',buses.length,buses.map(b=>[~~b.x,b.direction]))
const duration=+(process.argv[2]||360)
let oldBoundary=0,boundary=0,overlaps=0,visits=0,unsafe=0,bumps=0,maximumError=0,checks=0
for(let i=0;i<duration*60;i++){
 const power=i<60*duration*.46?1578:-2500
 t.advance(1/60,power)
 for(let k=0;k<buses.length;k++){
  const b=buses[k],s=b.transit!
  mileage[k]+=b.speed/60
  if(s.doors>.01){
   if(b.speed>.01)unsafe++
   maximumError=Math.max(maximumError,Math.abs(b.coord-s.stops[s.next].x))
  }
  if(s.dwell===6.9){
   visits++
   const dest=s.stops[s.next].name
   stops.set(dest,(stops.get(dest)||0)+1)
  }
  if(i%15)continue
  // Only the player collides with the invisible edge. Audit all five
  // longitudinal sections against actual scenery, including outside it.
  if(city.blocked(b.x,b.z,1.2)&&!city.blocked(b.x,b.z,1.2,false)){
   boundary++
   if(Math.abs(b.x-140)<=1560)oldBoundary++
  }
  if([-4.78,-2.4,0,2.4,4.78].some(d=>city.blocked(b.x-d*Math.sin(b.yaw),b.z-d*Math.cos(b.yaw),1.27,false))){
   if(bumps<8)console.log('blocked',b.coord,b.z,b.direction,b.transit?.curb)
   bumps++
  }
  for(const v of t.all){
   if(b===v||Math.abs(v.x-b.x)>12||dist(v,b)>11.65)continue
   checks++
   const hit=carOverlap(b,b.kind,v,v.kind)
   if(hit&&hit.gap>.08){
    if(overlaps<8)console.log('overlap at',i/60,b.coord,b.direction,b.speed,'other',v.kind,v.idx,v.lane,v.x,v.z,v.speed,hit.gap)
    overlaps++
   }
  }
 }
}
console.log({duration,checks,visits,unsafe,maximumError,overlaps,bumps,oldBoundary,boundary,m:mileage.map(k=>Math.round(k)),stops:Object.fromEntries(stops)})
assert.ok(!unsafe&&visits>=buses.length&&maximumError<.04&&!overlaps&&!bumps)
