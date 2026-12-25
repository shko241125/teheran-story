import assert from 'node:assert/strict'
import test from 'node:test'
import {freshGame,city} from '../tools/driver'
import {neutral} from '../src/controls'
import {copyState,defaults,Save} from '../src/state'
import {counter,centre,orderSets,readMorning,serving} from '../src/daybreak'
import {dist} from '../src/math'
import {platforms,type Ticket} from '../src/ride'
const end=platforms(city)[7]
const dawn={phase:'coffee' as const,elapsed:0,clock:99,walkTime:0,cursor:3,scores:[2,3,2],take:0,index:2,order:0,balance:1,manual:false}
const state={...defaults(),mode:'roam' as const,stage:10,dawn}
test('First morning uses its own local save and never grants a story clear to the main slot',async()=>{
 const kv=new Map<string,string>()
 const before=Object.getOwnPropertyDescriptor(globalThis,'localStorage')
 const storage={getItem:(k:string)=>kv.get(k)||null,setItem:(k:string,v:string)=>kv.set(k,v),removeItem:(k:string)=>kv.delete(k)}
 try{
  Object.defineProperty(globalThis,'localStorage',{value:storage,configurable:true})
  new Save().write({...defaults(),stage:3})
  new Save(true).write(state)
  assert.equal((await new Save().read()).stage,3)
  assert.deepEqual((await new Save(true).read()).dawn,dawn)
 }finally{
  if(before)Object.defineProperty(globalThis,'localStorage',before)
  else Reflect.deleteProperty(globalThis,'localStorage')
 }
})
test('Damaged, unrelated and locked morning snapshots stay out of the simulation',async()=>{
 assert.equal(copyState({...state,stage:5}).dawn,undefined)
 assert.equal(copyState({...state,activity:'chips'}).dawn,undefined)
 for(const v of [{index:-1},{order:9},{elapsed:NaN},{phase:'bus'},{phase:'constructor'},{scores:[3,0,2]},{balance:1.001},{cursor:5}])assert.equal(readMorning({...dawn,...v}),undefined)
 const g=await freshGame()
 assert.equal(g.dawn.start(g),false)
 assert(!g.ride.active)
})
test('Scene handoff preserves the walking target and can swap back into the main game',async()=>{
 const g=await freshGame({...state,walk:{...counter},car:{x:-1196,z:city.lane(-1196,2,true),yaw:Math.PI/2}})
 assert(g.dawn.close(g))
 const f=neutral()
 f.tap.add('use');g.tick(f);f.tap.clear()
 assert.equal(g.dawn.phase,'collect')
 for(let i=0;i<137;i++)g.tick(f)
 assert.equal(g.dawn.phase,'carry')
 assert(g.target&&dist(g.target,serving(g))<.01)
 g.save()
 const h=await freshGame(copyState(g.state))
 assert(h.dawn.carrying)
 h.mode(false);assert.equal(h.dawn.active,false)
 assert(!h.walking&&!h.ride.active)
 assert(!h.state.dawn&&!h.state.ticket)
})
test('Window input captures in motion, survives a reload and cannot ring the stop bell',async()=>{
 const g=await freshGame(state)
 assert(g.dawn.start(g))
 const t:Ticket={next:5,from:4,here:4,coord:-65+centre+1.433,dwell:0,speed:11,curb:0,request:-1,wait:false,view:0}
 assert(g.ride.restore(g,t))
 const f=neutral()
 f.tap.add('use');g.tick(f);f.tap.clear()
 assert.equal(g.ride.request,-1)
 assert.equal(g.dawn.take,3)
 for(let i=0;i<52;i++)g.tick(f)
 g.save()
 const h=await freshGame(copyState(g.state))
 assert(h.dawn.recording)
 assert(dist(h.person,g.person)<.004)
 for(let i=0;i<190;i++)h.tick(f)
 assert.equal(h.dawn.cursor,1)
 assert.deepEqual(h.dawn.scores,[3,0,0])
})
test('Missed clips can be recovered and replayed in six different orders',async()=>{
 const g=await freshGame({...state,dawn:{...dawn,phase:'buffer',scores:[0,0,0]},walk:{...end.exit,yaw:0}})
 const f=neutral()
 for(let i=0;i<700&&g.dawn.buffer;i++){
  f.tap.clear()
  if(Math.abs(g.dawn.marker-g.dawn.aim)<.02)f.tap.add('use')
  g.tick(f)
 }
 assert.equal(g.dawn.phase,'coffee')
 assert.deepEqual(g.dawn.scores,[1,1,1])
 assert.equal(new Set(orderSets.map(k=>k.join())).size,6)
 g.dawn.phase='edit'
 for(let i=0;i<6;i++){
  f.tap.clear();f.tap.add('route');g.tick(f)
  assert.equal(g.dawn.order,(i+1)%6)
 }
 f.tap.clear();f.tap.add('use');g.tick(f)
 assert.equal(g.dawn.phase,'play')
 f.tap.clear()
 for(let i=0;i<725;i++)g.tick(f)
 assert.equal(g.dawn.phase,'post')
 assert(g.state.badges.includes('morning'))
 assert(!g.state.badges.includes('clearTape'))
})
test('Carrying smoothly keeps both drinks stable and hard reversals unsettle the tray',async()=>{
 const g=await freshGame({...state,dawn:{...dawn,phase:'carry'}})
 const p=g.person
 for(let i=0;i<120;i++){
  const a={...p}
  p.x+=.031
  g.dawn.afterStep(g,a,1/60)
 }
 assert.equal(g.dawn.balance,1)
 for(let i=0;i<180;i++){
  const a={...p}
  p.x+=Math.sin(i/10)>0?.056:-.056
  g.dawn.afterStep(g,a,1/60)
 }
 assert(g.dawn.balance<.94,g.dawn.balance.toString())
})


test('each order earns its own message once, and the album survives a save and return to free drive',async()=>{
 const g=await freshGame({...state,dawn:{...dawn,phase:'edit'}})
 const cards=new Set<string>()
 const d=g.dawn,f=neutral()
 for(let n=0;n<7;n++){
  f.tap.clear()
  if(n){f.tap.add('route');d.step(g,f,1/60)}
  f.tap.clear();f.tap.add('use');d.step(g,f,1/60)
  assert.equal(d.phase,'play')
  f.tap.clear()
  for(let i=0;i<722;i++)d.step(g,f,1/60)
  assert.equal(d.phase,'post')
  assert.match(d.caption,/민서/)
  cards.add(d.caption)
 }
 assert.equal(cards.size,6)
 f.tap.add('enter');d.step(g,f,1/60)
 assert.equal(d.active,false)
 const saved=copyState(g.state)
 assert.deepEqual(saved.postcards,[0,1,2,3,4,5])
 assert.deepEqual(copyState({...saved,postcards:[3,3,7,-1,99]}).postcards,[3,0])
})
