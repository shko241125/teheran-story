import test from 'node:test'
import assert from 'node:assert/strict'
import {polygonCenter} from '../src/city'
import {city} from '../tools/driver'
import {along,extent,lineLength,dist} from '../src/math'
import {Navigation} from '../src/navigation'
import {yeoksam,kit,alley,center,run,chips,parks,posco,sync} from '../src/content'
import {carOverlap,signal} from '../src/traffic'

test('the route spans all stations and has a fine-grained local road network',()=>{
 const nav=new Navigation(city)
 assert.equal(city.junctions.length,9)
 assert.equal(city.data.buildings.length,4136)
 const local=city.data.buildings.filter(b=>extent(...polygonCenter(b.xy))<300)
 assert.equal(local.length,1617)
 assert.equal(city.data.stairs.length,26)
 assert.equal(city.data.buses.length,36)
 assert.ok(city.data.trees.length>2800)
 assert.ok(city.places.length>2800)
 assert.ok(nav.coverage.connected/nav.coverage.all>.94)
 const start={x:1420.78,z:city.center(1420.78)},end={x:-1064.6,z:city.center(-1064.6)}
 const path=nav.route(start,end)
 assert.ok(dist(start,end)>2480&&dist(start,end)<2492)
 assert.ok(lineLength(path)>2450&&lineLength(path)<2580)
 for(const p of [...alley,kit,center,yeoksam,...run,...chips,...parks,posco,...sync]){
  const route=nav.route(start,p)
  assert.ok(lineLength(route)>=dist(start,p)-.1&&lineLength(route)<4200,p.name)
 }
})
test('solid utility cabinets have an accessible service face and all pickups are walkable',()=>{
 for(const {x,z} of [kit,center,yeoksam]){
  assert.ok(city.blocked(x,z,.36))
  assert.ok(!city.blocked(x,z+1.03,.36))
  for(let t=1.1;t<5;t+=.3)assert.ok(!city.blocked(x,z+t,.35))
 }
 for(const p of [...chips,...parks,...run,...sync,...alley,posco]){
  assert.ok(!city.blocked(p.x,p.z,1.15),p.name)
 }
 for(const [i,p] of city.data.buses.entries())for(const q of city.data.buses.slice(i+1)){
  assert.ok(Math.hypot(p[0]-q[0],p[1]-q[1])>=5||p[2]*q[2]+p[3]*q[3]<.9)
 }
})
test('no added scenery blocks the centre of any playable road at 1.5 m samples',()=>{
 let checked=0
 for(const rd of city.data.roads){
  const l=lineLength(rd.xy)
  for(let m=0;m<l;m+=1.5){
   const [x,z]=along(rd.xy,m)
   if(extent(x,z)>296)continue
   checked++
   assert.ok(!city.blocked(x,z,1.17),rd.name+' '+x+' '+z)
  }
 }
 assert.ok(checked>25000)
})
test('terrain, sidewalk heights, solid facades and visibility share local metre coordinates',()=>{
 assert.ok(Math.max(...city.terrain)-Math.min(...city.terrain)>48)
 for(const x of [-1064,80.1,802.5,1420]){
  const z=city.lane(x,1)
  assert.equal(city.height(x,z),city.surface(x,z))
  assert.ok(Math.abs(city.grade(x,z,city.avenueYaw(x)).pitch)<.14)
 }
 assert.ok(city.ray(kit.x,kit.z+3,kit.x,kit.z-3)<.58)
 assert.ok(city.ray(kit.x,kit.z+3,kit.x,kit.z-3,city.height(kit.x,kit.z)+4)===1)
})
test('opposing signal phases never have a green conflict',()=>{
 for(const j of city.junctions){
  assert.equal(signal(j,12,9999,true),'dark')
  for(let t=0;t<60;t+=.125){
   if(signal(j,t,-9999,true)==='go')assert.equal(signal(j,t,-9999,false),'stop')
   if(signal(j,t,-9999,false)==='go')assert.equal(signal(j,t,-9999,true),'stop')
  }
 }
})
test('oriented car collision respects rotated vehicle dimensions',()=>{
 const a={x:0,z:0,yaw:Math.PI/2}
 assert.equal(carOverlap(a,0,{x:0,z:3,yaw:Math.PI/2},0),null)
 const touch=carOverlap(a,1,{x:2,z:2,yaw:0},2)
 assert.ok(touch&&touch.gap>0)
 const reverse=carOverlap({x:2,z:2,yaw:0},2,a,1)
 assert.ok(reverse&&Math.abs(touch.gap-reverse.gap)<1e-6)
})

