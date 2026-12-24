import test from 'node:test'
import assert from 'node:assert/strict'
import {freshGame,city} from '../tools/driver'
import {neutral} from '../src/controls'
import {wrap,dist} from '../src/math'
import {carOverlap} from '../src/traffic'
import {CARS} from '../src/drive'

test('Wasm suspension settles on grades, steering self-centres, and signed motion reverses only after braking',async()=>{
 const g=await freshGame({mode:'roam'})
 const v=g.car
 for(let kind=0;kind<3;kind++){
  const p=g.spawnAt(-823,1)
  v.place(kind,p)
  for(let i=0;i<180;i++)v.step(0,0)
  assert.ok(dist(v,p)<.22)
  assert.ok(v.snap[30]>.99)
  for(let i=0;i<164;i++)v.step(1,0)
  const k=v.kmh
  assert.ok(k>=24&&k<=66,CARS[kind].name+' '+k)
  v.step(-1,0)
  assert.ok(v.speed>3)
  for(let i=0;i<225;i++)v.step(-1,0)
  assert.ok(v.speed<-.3)
  for(let i=0;i<80;i++)v.step(0,0,1)
  assert.ok(v.kmh<1)
  v.place(kind,g.spawnAt(1420,2))
  for(let i=0;i<83;i++)v.step(1,i>53?.75:0)
  assert.ok(v.snap[25]<-.035)
  for(let i=0;i<60;i++)v.step(0,0,1)
  assert.ok(Math.abs(v.snap[25])<.01)
 }
})
test('a paused game does not advance the simulation',async()=>{
 const g=await freshGame()
 g.page='failed'
 const f=neutral();f.throttle=1;f.tap.add('enter')
 const p=g.player.x
 for(let i=0;i<180;i++)g.tick(f)
 assert.equal(g.player.x,p)
 assert.equal(g.time,0);assert.equal(g.move,null)
})
test('a detached, parked vehicle stays visible to following traffic',async()=>{
 const g=await freshGame({mode:'roam',kind:2})
 g.teleport(g.spawnAt(595,2))
 const f=neutral();f.tap.add('enter');g.tick(f)
 let overlaps=0
 for(let i=0;i<60*24;i++){
  g.tick(neutral())
  if(i%15===0)for(const v of g.traffic.all)if(carOverlap(g.car,g.state.kind,v,v.kind))overlaps++
 }
 assert.ok(g.walking)
 assert.equal(overlaps,0)
})
test('abandoning a chase, losing it and retrying preserve a safe recovery point',async()=>{
 const g=await freshGame({stage:5})
 g.teleport(g.spawnAt(91,2))
 g.tick(neutral())
 assert.ok(g.chase.active)
 for(let i=0;i<1800&&!g.page;i++)g.tick(neutral())
 assert.equal(g.page,'failed');assert.equal(g.state.attempts,1)
 g.reset()
 assert.equal(g.state.stage,5);assert.equal(g.chase.active,false)
 assert.ok(city.onRoad(g.player.x,g.player.z))
 assert.ok(Math.abs(wrap(g.car.yaw-city.avenueYaw(g.car.x)))<.002)
})

