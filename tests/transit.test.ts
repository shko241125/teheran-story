import test from 'node:test'
import assert from 'node:assert/strict'
import {city,freshGame} from '../tools/driver'
import {Traffic,nearBody} from '../src/traffic'
import {busLimit,service,stops,BUS,HARU} from '../src/transit'
import {neutral} from '../src/controls'
import {dist,offset} from '../src/math'

test('a bus stops once per cluster, opens after stopping and closes before pullout',()=>{
 for(const sign of [-1,1]){
  const line=stops(city,sign)
  assert.ok(line.length>=7)
  for(const [i,a] of line.entries()){
   if(i)assert.ok((a.x-line[i-1].x)*sign>=103)
   assert.ok(a.name.length>0)
  }
  const origin=line[0].x
  const s=service(line,origin-110*sign,sign)
  let door=false,departed=false
  for(let i=0;i<60*8;i++){
   const distance=busLimit(s,origin,sign,1/60,3410)
   if(s.doors>.96)door=true
   if(distance>0)departed=true
   if(s.doors>0)assert.equal(distance,0)
  }
  assert.equal(s.doors,0)
  assert.ok(door&&departed)
  assert.equal(s.next,1)
 }
})
test('the long bus footprint clears its side and obstructs its bumper, even when rotated',()=>{
 const bus={x:100,z:2,yaw:1.783}
 const a=offset(bus,0,5.1)
 assert.equal(nearBody(a,bus,BUS,.3,true),true)
 assert.ok(Math.abs(dist(a,bus)-HARU.l*.5-.3)<1e-6)
 assert.equal(nearBody(offset(bus,2,0),bus,BUS),false)
})
test('a pedestrian in the carriageway is seen before moving traffic reaches them',()=>{
 const t=new Traffic(city)
 const car=t.all.find(v=>!v.idx&&v.direction===-1&&v.lane===2&&v.speed>7&&Math.abs(v.x)<980)!
 assert.ok(car)
 const p=offset(car,0,17)
 const observer={...p,z:city.lane(p.x,2),yaw:Math.PI*.5}
 let minimum=50
 for(let i=0;i<60*6;i++){
  t.advance(1/60,1550,undefined,false,observer)
  if(i%3)continue
  minimum=Math.min(minimum,dist(car,observer))
  for(const v of t.all)assert.ok(!nearBody(observer,v,v.kind,.16))
 }
 assert.ok(minimum>=2.6&&minimum<15)
})
test('transferring from car to foot leaves room for the person throughout the transition',async()=>{
 const g=await freshGame({stage:1})
 const key=neutral()
 key.tap.add('enter')
 g.tick(key)
 assert(g.move)
 for(let i=0;i<100;i++)g.tick(neutral())
 assert(g.walking)
 for(const v of g.traffic.all)assert(!nearBody(g.person,v,v.kind,.2))
})
