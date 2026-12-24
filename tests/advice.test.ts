import test from 'node:test'
import assert from 'node:assert/strict'
import {freshGame} from '../tools/driver'
import {brakingRange} from '../src/advice'
import {neutral} from '../src/controls'
import {alley} from '../src/content'

test('measured stop cue agrees with the actual loaded car and responds to the slope',async()=>{
 const g=await freshGame({mode:'roam'})
 for(const kind of [0,1,2])for(const v of [11,18,28,33]){
  const p=g.spawnAt(1458,2)
  g.car.place(kind,p,v)
  const pitch=g.city.grade(p.x,p.z,p.yaw).pitch
  const d=brakingRange(kind,v,pitch,0,0,0)
  for(let i=0;i<360&&g.car.speed>.5;i++)g.car.step(-1,0)
  assert.ok(Math.abs(p.x-g.car.x-d)<2.3)
  assert.ok(brakingRange(kind,v,.04,1)<brakingRange(kind,v,-.04,1))
 }
})
test('first-time driver receives a brake cue, can hold and then deliberately reverse',async()=>{
 const g=await freshGame(),f=neutral();f.throttle=1
 for(let i=0;i<600&&!g.approach?.brake;i++)g.tick(f)
 assert.ok(g.approach?.brake)
 for(let i=0;i<23;i++)g.tick(f)
 f.throttle=-1
 for(let i=0;i<270;i++)g.tick(f)
 assert.equal(g.state.stage,1)
 assert.equal(g.car.kmh,0)
 assert.equal(g.prompt?.key,'F')
 g.tick(neutral())
 for(let i=0;i<52;i++)g.tick(f)
 assert.ok(g.car.speed< -1)
})
test('corner guidance survives the early handoff of the map waypoint',async()=>{
 const g=await freshGame({stage:5,choice:'side'})
 g.driveStarted=true;g.state.stage=6;g.away=1
 g.teleport({x:alley[0].x+5,z:alley[0].z,yaw:Math.PI/2},5)
 assert.equal(g.approach?.turn,'right')
 g.teleport({x:alley[0].x,z:alley[0].z-6,yaw:0},7)
 assert.equal(g.approach?.turn,'left')
})
test('all route signals begin dark and the first two districts energize in travel order',async()=>{
 const g=await freshGame(),lights=g.city.junctions
 assert.ok(lights.every(j=>g.traffic.aspect(j,g.voltage,true)==='dark'))
 g.setStage(2)
 for(let i=0;i<136;i++)g.tick(neutral())
 assert.deepEqual(lights.filter(j=>g.traffic.aspect(j,g.voltage,true)!=='dark').map(j=>j.name),['삼성역','현대백화점무역센터'])
 g.teleport(g.spawnAt(140,2))
 g.setStage(5)
 for(let i=0;i<360;i++){
  g.tick(neutral())
  for(const j of lights){
   const a=g.traffic.aspect(j,g.voltage,true),b=g.traffic.aspect(j,g.voltage,false)
   assert.ok(a!=='go'||b==='stop')
   assert.ok(b!=='go'||a==='stop')
  }
 }
 assert.equal(g.traffic.aspect(lights[4],g.voltage,true),'go')
 assert.equal(g.traffic.aspect(lights[5],g.voltage,true),'dark')
})
test('selecting a new car after collecting the module continues the mission',async()=>{
 const g=await freshGame({stage:2,car:{x:1343,z:-19,yaw:1.571},walk:{x:1342,z:-21,yaw:1.571}})
 assert.equal(g.state.stage,2)
 assert.equal(g.change(0),false)
 assert.equal(g.walking,true)
 assert.equal(g.change(1),true)
 assert.equal(g.walking,false)
 assert.equal(g.state.stage,3)
})

import {followingAlert} from '../src/advice'
test('a closing-speed warning considers body lengths and ignores moving-away or adjacent traffic',async()=>{
 const g=await freshGame({mode:'roam'})
 g.driveStarted=true
 g.teleport(g.spawnAt(1215,3),19)
 const bus=g.traffic.all.find(v=>v.transit)!
 g.traffic.all=[bus]
 Object.assign(bus,g.spawnAt(1188,3),{coord:1188,speed:0,stop:true})
 const warn=followingAlert(g)
 assert.ok(warn&&warn.car===bus&&warn.gap<20&&warn.gap>18)
 const speed=g.car.speed
 assert.equal(followingAlert(g)?.braking,false)
 assert.equal(g.car.speed,speed)
 Object.assign(bus,g.spawnAt(1188,2))
 assert.equal(followingAlert(g),null)
 Object.assign(bus,g.spawnAt(1188,3),{speed:23})
 assert.equal(followingAlert(g),null)
})

test('closing to a few metres behind an eleven-metre bus still gives a warning after the first braking tap',async()=>{
 const g=await freshGame({mode:'roam'})
 const bus=g.traffic.all.find(v=>v.transit)!
 g.traffic.all=[bus];g.driveStarted=true
 g.teleport(g.spawnAt(-421,3),14.45)
 Object.assign(bus,g.spawnAt(-433,3),{coord:-433,speed:10.8,stop:false})
 const v=followingAlert(g)
 assert(v&&v.gap>4&&v.gap<5)
 bus.speed=14.5
 assert.equal(followingAlert(g),null)
})

import {busAhead} from '../src/advice'
test('an approaching bus warns before braking, withholds a merge cue for a fast car and shows the dwell countdown',async()=>{
 const g=await freshGame({mode:'roam'})
 g.teleport(g.spawnAt(-766,3),18)
 const bus=g.traffic.all.find(v=>v.transit&&v.direction===-1)!,s=bus.transit!
 s.stops=[{x:-876,shift:1,name:'Test'}];s.next=0;s.serving=false
 Object.assign(bus,g.spawnAt(-817,3),{speed:11.45,stop:false,coord:-817})
 const sedan=g.traffic.all.find(v=>v.kind===0&&!v.idx&&v.direction===-1)!
 g.traffic.all=[bus]
 const initial=busAhead(g)
 assert(initial?.merge&&initial.gap>40&&initial.wait===0)
 Object.assign(sedan,g.spawnAt(-733,2),{speed:31,stop:false,coord:-733})
 g.traffic.all.push(sedan)
 assert.equal(busAhead(g)?.merge,false)
 s.serving=true;s.dwell=3.41
 Object.assign(bus,g.spawnAt(-876,3),{speed:0,stop:true,coord:-876})
 g.teleport(g.spawnAt(-864,3),0)
 Object.assign(bus,g.spawnAt(-876,3),{speed:0,coord:-876})
 assert.equal(busAhead(g)?.wait,4)
 g.teleport(g.spawnAt(-857,2),13.4)
 assert.equal(busAhead(g),null)
})
test('low-speed closing warning remains until a stopped bus is approached at walking pace',async()=>{
 const g=await freshGame({mode:'roam'})
 g.teleport(g.spawnAt(-865,3),5.45)
 const bus=g.traffic.all.find(v=>v.transit&&v.direction===-1)!
 g.traffic.all=[bus]
 Object.assign(bus,g.spawnAt(-876,3),{speed:0,stop:true,coord:-876})
 assert.ok(followingAlert(g))
})
