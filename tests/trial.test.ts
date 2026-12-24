import test from 'node:test'
import assert from 'node:assert/strict'
import {Trial,readPace,playback} from '../src/trial'
import {copyState,defaults} from '../src/state'
import {freshGame,city} from '../tools/driver'
import {neutral} from '../src/controls'
import {CARS} from '../src/drive'
import {carOverlap} from '../src/traffic'
import {BUS,HARU} from '../src/transit'
import {dist} from '../src/math'

function example(){
 const t=new Trial()
 const p={x:-1031,z:10,yaw:3.13}
 t.gate(p)
 for(let i=1;i<=156;i++){
  p.x+=.5;p.yaw=-3.13
  t.step(p)
  if(!(i%26))t.gate(p)
 }
 return t.finish(p,1)!
}
test('pace samples keep the final partial frame and cross the ±π boundary by the short arc',()=>{
 const p=example()
 assert.equal(p.data.length,51)
 assert.deepEqual(readPace(p,2.6),p)
 assert.ok(Math.abs(playback(p,5/60)!.yaw)>3.14)
 assert.equal(playback(p,2.6)!.x,-953)
 assert.equal(playback(p,2.7),null)
 const t=new Trial();t.gate({x:0,z:0,yaw:0},p)
 for(let i=0;i<23;i++)t.step({x:i,z:2,yaw:1.2})
 assert.equal(t.gate({x:23,z:2,yaw:1.2},p),-.05)
})
test('an edited or unbounded local replay is discarded without discarding achievements',()=>{
 const state={...defaults(),pace:example(),challengeBest:2.6,badges:['trip']}
 const stable=copyState(JSON.parse(JSON.stringify(state)))
 assert.deepEqual(stable.pace,state.pace)
 for(const p of [{ticks:999999999},{kind:4},{data:[1]},{splits:[0,1,1,2,3,4,156]},
  {data:[-1e7,...state.pace.data.slice(1)]},{data:[null,...state.pace.data.slice(1)]}]){
  const kept=copyState({...state,pace:{...state.pace,...p}})
  assert.ok(!kept.pace)
  assert.deepEqual(kept.badges,['trip'])
 }
 assert.equal(copyState({version:1,settings:{}}).settings.ghost,true)
})
test('replay is purely visual, and the active timed vehicle cannot be swapped',async()=>{
 const g=await freshGame({mode:'roam',pace:example(),challengeBest:2.6})
 g.sideJob('sprint')
 g.teleport(g.spawnAt(-1031,2,false))
 g.tick(neutral())
 assert.equal(g.goal,1)
 assert.ok(g.ghost)
 assert.equal(g.change(2),false)
 g.state.settings.ghost=false
 assert.equal(g.ghost,null)
 g.reset()
 assert.equal(g.trial.impacts,0)
 assert.equal(g.change(2),true)
})
test('a moving car cannot pass through the rear of a stationary bus during feedback cooldown',async()=>{
 for(let kind=0;kind<3;kind++){
  const g=await freshGame({mode:'roam',kind})
  const obstacle={...g.spawnAt(1136,2),kind:BUS,speed:0,idx:0}
  const v=g.traffic.all.find(v=>v.transit)!
  Object.assign(v,obstacle)
  g.traffic.all=[v]
  const p=g.spawnAt(1136+(HARU.l+CARS[kind].l)*.5+4,2)
  g.car.place(kind,p,31)
  let signals=0,min=1e4
  for(let i=0;i<90;i++){
   g.car.step(1,0)
   if(g.traffic.contact(g.car,kind)>2)signals++
   assert.ok(!carOverlap(g.car,kind,obstacle,BUS))
   min=Math.min(min,dist(g.car,v))
  }
  assert.ok(min<(HARU.l+CARS[kind].l)*.5+.14)
  assert.equal(signals,1);assert.ok(Math.abs(g.car.speed)<1)
  assert.ok(city.onRoad(g.car.x,g.car.z))
 }
})
