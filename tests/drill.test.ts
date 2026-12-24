import test from 'node:test'
import assert from 'node:assert/strict'
import {freshGame,missionDriver} from '../tools/driver'
import {neutral} from '../src/controls'
import {copyState,defaults} from '../src/state'
import {finale,jobs} from '../src/ui/panels'
import {carOverlap} from '../src/traffic'
import {Pursuit} from '../src/pursuit'

test('both practice routes can be replayed without replacing a live story or its backup charge',async()=>{
 const g=await freshGame({stage:5,choice:'avenue',attempts:2,elapsed:113,perfect:3,received:['waiting']})
 for(const side of [false,true]){
  g.sideJob('drill',Number(side))
  assert(!g.story&&g.training)
  assert.equal(g.target?.name,'선릉역')
  const snapshot=copyState(g.state)
  const reloaded=await freshGame(snapshot)
  assert.equal(reloaded.escapeChoice,side?'side':'avenue')
  assert(!reloaded.chase.active)
  assert(Math.abs(reloaded.car.x-194)<1)
  let close=false,hot=false
  for(let i=0;i<60*50&&!g.page;i++){
   g.tick(missionDriver(g,side))
   if(!g.chase.active)continue
   assert(!g.chase.backup)
   assert(!carOverlap(g.car,g.state.kind,g.chase,2))
   if(g.readProgress>.6)close=true
   if(g.chase.cooling>0)hot=true
  }
  assert.equal(g.page,'ending')
  assert.equal(g.drillOutcome,side?'corner':'speed')
  assert.ok(g.drillBest&&g.drillTotal>7)
  assert.equal(g.state.practiceBest[Number(side)],g.drillTotal)
  assert.ok(finale(g).includes('최고 기록'))
  assert.ok(side?close:hot)
  g.mode(false)
 }
 assert(g.state.badges.includes('escape'))
 assert(jobs(g).includes('골목 훈련'))
 const saved=copyState(g.state)
 assert.deepEqual(saved.practiceBest,g.state.practiceBest)
 assert.equal(saved.stage,5)
 assert.equal(saved.attempts,2)
 assert.equal(saved.choice,'avenue')
 assert.equal(saved.perfect,3)
 assert.equal(saved.elapsed,113)
 assert.deepEqual(saved.received,['waiting'])
 g.mode(true)
 assert(g.story&&g.state.stage===5)
})
test('practice failure is local, the exit button cancels a live scan and stale record values are ignored',async()=>{
 const s=copyState({...defaults(),mode:'roam',practice:17,practiceBest:['7.7',Infinity]})
 assert.deepEqual(s.practiceBest,[0,0])
 assert.equal(s.practice,'avenue')
 const g=await freshGame(s)
 g.sideJob('drill',0)
 for(let i=0;i<60*26&&!g.page;i++){
  const f=g.chase.active?neutral():missionDriver(g)
  if(g.chase.active)f.brake=1
  g.tick(f)
 }
 assert.equal(g.page,'failed')
 assert.equal(g.drillOutcome,'caught')
 assert.ok(finale(g).includes('다시 도전'))
 assert.equal(g.state.attempts,0)
 assert.deepEqual(g.state.practiceBest,[0,0])
 g.reset()
 assert.equal(g.page,'')
 assert(!g.chase.active&&g.training)
 for(let i=0;i<660&&!g.chase.active;i++)g.tick(missionDriver(g))
 assert(g.chase.active)
 g.setMarker({x:0,z:-14,name:'선릉역'})
 assert(!g.chase.active&&!g.training)
 assert.equal(g.target?.name,'선릉역')
})
test('the scanner respects each bumper and spends only one backup even at rest',async()=>{
 const {city}=await freshGame()
 for(const kind of [0,1,2]){
  const q=new Pursuit()
  const hero={kind,x:91,z:city.lane(91,2),yaw:city.avenueYaw(91),speed:0}
  q.start(hero,city,[],true)
  let outcome='running',frames=0
  for(let i=0;i<60*28&&outcome==='running';i++){
   outcome=q.step(hero,city,1/60,0)
   assert(!carOverlap(hero,kind,q,2))
   frames+=Number(q.authorization>0)
  }
  assert.equal(outcome,'caught')
  assert.ok(q.spent&&!q.backup&&frames>=250&&frames<=254)
  assert.equal(q.peak,1)
  assert.equal(q.cooling,0)
 }
})
