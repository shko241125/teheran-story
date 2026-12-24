import test from 'node:test'
import assert from 'node:assert/strict'
import {freshGame} from '../tools/driver'
import {copyState,defaults} from '../src/state'
import {neutral} from '../src/controls'
import {radio} from '../src/radio'
import {chips} from '../src/content'
import {summary,finale,collection} from '../src/ui/panels'

test('only known dispatches can appear in the saved log, in order of reception',async()=>{
 const state=copyState({...defaults(),received:['blackout','constructor','__proto__','waiting','locker','<img>','waiting',6]})
 assert.deepEqual(state.received,['blackout','waiting','locker'])
 const log=summary(await freshGame(state))
 assert.ok(log.includes(radio.waiting[1]))
 assert.ok(log.indexOf(radio.locker[1])<log.indexOf(radio.blackout[1]))
 assert.ok(!log.includes('<img>'))
})
test('the same pursuit with perfect sync delays capture once but cannot be parked indefinitely',async()=>{
 const times:number[]=[]
 for(const perfect of [2,3]){
  const g=await freshGame({stage:5,sync:3,perfect})
  g.teleport(g.spawnAt(91,2))
  const f=neutral();f.brake=1
  let delay=0
  for(let i=0;i<1800&&!g.page;i++){
   g.tick(f)
   if(g.chase.authorization>0)delay++
  }
  assert.equal(g.page,'failed')
  assert.equal(g.chase.backup,false)
  assert.equal(g.state.received.includes('blocked'),perfect===3)
  assert.ok(perfect===3?delay>=250&&delay<=254:delay===0)
  times.push(g.time)
 }
 assert.ok(times[1]-times[0]>6)
})
test('the recovered signal comes from the actual escape route and distinguishes a clean repair',async()=>{
 for(const routeWin of ['corner','speed']){
  const g=await freshGame({routeWin})
  g.setStage(7)
  assert.equal(g.state.received.at(-1),routeWin==='corner'?'branchCorner':'branchSpeed')
  g.errors=routeWin==='speed'?1:0
  g.setStage(10)
  assert.ok(finale(g).includes(routeWin==='corner'?'셔터':'초록불'))
  assert.equal(finale(g).includes('단번에'),!g.errors)
  assert.ok(!collection(g).includes('두 잔의 커피'))
 }
})
test('the seventh district record unlocks the same epilogue before or after finishing',async()=>{
 for(const early of [true,false]){
  const g=await freshGame({stage:8,collected:[0,1,2,3,4,5]})
  if(!early){g.setStage(10);g.page=''}
  g.walking=true;Object.assign(g.person,chips[6])
  const f=neutral();f.tap.add('use');g.tick(f)
  assert.ok(g.state.badges.includes('all'))
  if(early)g.setStage(10)
  assert.ok(g.state.received.includes('echo'))
  assert.ok(collection(g).includes('두 잔의 커피'))
  g.mode(true)
  assert.ok(collection(g).includes('두 잔의 커피'))
 }
})
