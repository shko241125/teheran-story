// Long-running traffic replay, kept out of the quick unit tests.
// Place an observer on the pavement at each junction and keep normal
// buses and traffic running until every seeded lane has cleared once.
import assert from 'node:assert/strict'
import {city} from './driver'
import {dist} from '../src/math'
import {Traffic,FootTraffic} from '../src/traffic'

const dt=1/30,power=-9999
let swept=0,paths=0,nearest=Infinity
for(const j of city.junctions){
 const traffic=new Traffic(city),crowd=new FootTraffic(city)
 const observer={x:j.x,z:j.z+27}
 const walkers=crowd.people.filter(w=>w.journey?.road.j===j)
 const done=new Set<number>()
 let last=0,ticks=0
 for(;ticks<210/dt&&done.size<walkers.length;ticks++){
  traffic.advance(dt,power)
  crowd.step(dt,observer,traffic,power)
  const light=traffic.pedestrian(j,power,false)
  if(last>0)assert.ok(light<=last,'Countdown increased at '+j.x)
  last=light
  for(const w of walkers){
   const {leg}=w.journey!
   if(leg==='exit')done.add(w.serial)
   if(leg!=='cross')continue
   assert.ok(light>0&&traffic.aspect(j,power,true)==='stop','Conflicting signals at '+j.x)
   for(const q of crowd.people){
    if(q===w||Math.abs(w.x-q.x)>3)continue
    nearest=Math.min(nearest,dist(w,q))
   }
   for(const car of traffic.all){
    if(Math.abs(w.z-car.z)>(car.idx?2.6:1.4))continue
    const gap=Math.abs(car.x-w.x)-(car.idx?1.3:car.transit?5.7:2.5)
    assert.ok(gap>0,'Vehicle overlap at '+w.x)
   }
  }
 }
 assert.ok(walkers.length)
 assert.equal(done.size,walkers.length,'Unfinished crossing at '+j.x)
 swept+=new Set(walkers.map(w=>w.journey!.road)).size
 paths+=done.size
 console.log(j.x,done.size,'arrivals by',Math.ceil(ticks*dt),'s')
}
assert.ok(nearest>.72&&Number.isFinite(nearest))
console.log({junctions:city.junctions.length,crosswalks:swept,paths,nearest})
