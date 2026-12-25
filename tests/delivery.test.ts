import test from 'node:test'
import assert from 'node:assert/strict'
import {city,freshGame} from '../tools/driver'
import {Cup,Delivery,readReceipt,tastings} from '../src/delivery'
import {neutral,type Tap} from '../src/controls'
import {readMorning} from '../src/daybreak'
import {copyState,defaults,Save} from '../src/state'
import {pronounce} from '../src/view/syllables'
import {steelTower} from '../src/view/steel'
import type {Game} from '../src/game'

const tick=(g:Game,key?:Tap)=>{
 const f=neutral()
 if(key)f.tap.add(key)
 g.tick(f)
}
const next=(g:Game,n:number)=>{for(let i=0;i<n;i++)tick(g)}
const start=async()=>{
 const g=await freshGame({mode:'roam',stage:10})
 g.dawn.beginDelivery(g)
 return g
}
const reload=async(g:Game)=>{
 g.save()
 return freshGame(copyState(JSON.parse(JSON.stringify(g.state))))
}

test('Coffee follows acceleration, reverses under braking and settles without a phantom impulse on load',()=>{
 const cup=new Cup()
 assert.equal(cup.move(8,0,0,1/60),0)
 for(let i=1;i<=42;i++)cup.move(8-i*.143,0,Math.PI/2,1/60)
 assert(cup.fore<-.68&&Math.abs(cup.lateral)<.00001)
 for(let i=1;i<=42;i++)cup.move(2+i*.143,0,Math.PI/2,1/60)
 assert(cup.fore>.68)
 for(let i=0;i<175;i++)cup.move(8,0,Math.PI/2,1/60)
 assert(cup.slope<.00001)
})

test('Only the first crossing counts, respawning preserves progress and handover requires a full stop near Yeoksam',async()=>{
 const g=await start(),d=g.dawn
 tick(g,'use')
 tick(g,'enter')
 assert(!g.move)
 tick(g,'route')
 const job=d.delivery!
 assert(!job.assisted)
 const cross=(i:number,speed:number)=>{
  g.teleport(g.spawnAt(tastings[i].x+.057,2),speed)
  next(g,3)
 }
 cross(0,12);assert.deepEqual(job.stamps,[1])
 cross(0,12);assert.deepEqual(job.stamps,[1])
 cross(1,18);assert.deepEqual(job.stamps,[1,0])
 const h=await reload(g)
 assert(h.dawn.road&&!h.walking&&!h.dawn.delivery?.assisted)
 assert.deepEqual(h.dawn.delivery?.stamps,[1,0])
 h.reset();assert.deepEqual(h.dawn.delivery?.stamps,[1,0])
 assert(h.car.x>tastings[2].x)
 cross(2,12)
 g.teleport(g.spawnAt(g.passenger.x+2,3),9)
 tick(g,'enter');assert(!g.move)
 g.teleport(g.spawnAt(g.passenger.x+2,3))
 assert(g.prompt?.key==='F')
 tick(g,'enter');next(g,90)
 assert(g.walking&&d.carrying)
 const walk=await reload(g)
 assert(walk.dawn.carrying&&walk.walking)
 assert.deepEqual(walk.dawn.delivery?.stamps,[1,0,1])
})

test('The day-after route can start from a signal reply or during an unfinished story without changing story progress',async()=>{
 const g=await freshGame({mode:'story',stage:3})
 g.dawn.beginDelivery(g)
 const h=await reload(g)
 assert(h.dawn.road)
 h.mode(true)
 assert(h.story&&h.state.stage===3&&!h.dawn.active&&!h.dawn.delivery)
 const j=await start()
 j.mode(false)
 j.dawn.beginSignal(j,true,42)
 const e=j.dawn.signal!
 e.stage='done';e.round=2;e.filled=5
 tick(j,'use')
 assert(j.dawn.road&&!j.dawn.signal&&j.dawn.delivery)
})

test('All breakfast choices earn a saved entry, with a separate no-impact award',async()=>{
 for(const [i,key] of (['wing','shop','bell'] as const).entries()){
  const g=await start(),j=g.dawn.delivery!
  j.begun=true;j.stamps=[1,1,1]
  if(i===1){j.hit(g);j.hit(g);assert.equal(j.hits,1)}
  g.dawn.phase='toast';g.dawn.elapsed=7
  const ready=await reload(g)
  assert.equal(ready.dawn.phase,'toast')
  tick(ready,key)
  const done=await reload(ready)
  assert.equal(done.dawn.delivery?.choice,i)
  assert.deepEqual(done.state.outings,[i])
  assert.equal(done.state.badges.includes('crema'),i!==1)
  assert.equal(done.state.coffeeBest,i===1?957:1000)
  tick(done,'route')
  assert(done.dawn.road&&!done.walking)
  assert.deepEqual(done.dawn.delivery?.stamps,[])
  assert.deepEqual(done.state.outings,[i])
 }
})

test('Reject invalid receipts, missing visits and story slots with unrelated snapshots',async()=>{
 const r=new Delivery().snapshot()
 for(const v of [{begun:1},{choice:3},{stamps:[1]},{hits:Infinity},{seconds:-1},{stamps:[1,2]},{assisted:2}])
  assert.equal(readReceipt({...r,...v}),undefined)
 const g=await start(),s=g.dawn.snapshot()!
 assert(!readMorning({...s,phase:'toast'}))
 assert(!readMorning({...s,delivery:undefined}))
 assert(!readMorning({...s,phase:'signal'}))
 assert(!readMorning({...s,delivery:{...r,choice:1,begun:true}}))
 assert(!readMorning({...s,scores:[2,2,2]}))
})

test('The delivery link keeps three earlier local slots intact',async()=>{
 const store=new Map<string,string>()
 const before=Object.getOwnPropertyDescriptor(globalThis,'localStorage')
 try{
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
   getItem:(k:string)=>store.get(k)??null,setItem:(k:string,v:string)=>store.set(k,v)
  }})
  const slots=[new Save(),new Save(true),new Save('signal'),new Save('delivery')]
  const g=await start()
  g.save()
  slots.forEach((s,i)=>s.write(i===3?g.state:{...defaults(),stage:i+1}))
  assert.equal(store.size,4)
  for(let i=0;i<3;i++)assert.equal((await slots[i].read()).stage,i+1)
  assert.equal((await slots[3].read()).dawn?.phase,'road')
 }finally{
  if(before)Object.defineProperty(globalThis,'localStorage',before)
  else Reflect.deleteProperty(globalThis,'localStorage')
 }
})

test('Subtitle articulation distinguishes open/rounded vowels, lip closures and pauses',()=>{
 const shape=(s:string,t:number)=>pronounce(s,t,1)
 assert(shape('아',.5).aperture>shape('이',.5).aperture)
 assert(shape('우',.5).rounding>shape('아',.5).rounding)
 assert.equal(shape('마',.11).aperture,0)
 assert.equal(shape('밥',.94).aperture,0)
 assert.equal(shape('아, 아',.5).aperture,0)
 assert.equal(shape('아',2).aperture,0)
 assert.equal(shape('',.2).aperture,0)
})

test('The mapped towers keep their sources and have distinct silhouettes',()=>{
 const a=city.data.buildings.find(b=>b.id==='466291216')!,b=city.data.buildings.find(b=>b.id==='840263996')!
 assert.equal(steelTower(a)?.levels,20)
 assert.equal(steelTower(b)?.levels,30)
 assert(steelTower(a)!.height<steelTower(b)!.height-40)
 assert.equal(a.h,135.6);assert.equal(b.h,136)
})
