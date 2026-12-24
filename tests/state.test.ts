import test from 'node:test'
import assert from 'node:assert/strict'
import {defaults,copyState,Save} from '../src/state'
import {neutral} from '../src/controls'
import {freshGame,walk,city} from '../tools/driver'
import {dist} from '../src/math'
import {kit,center,yeoksam,parks} from '../src/content'
import type {Game} from '../src/game'

function advance(g:Game,n:number){
 for(let i=0;i<n;i++)g.tick(neutral())
}
function tap(g:Game,key:'use'|'enter'|'reset'|'mode'){
 const frame=neutral();frame.tap.add(key);g.tick(frame)
}
async function resume(g:Game){
 g.save()
 return freshGame(copyState(JSON.parse(JSON.stringify(g.state))))
}
test('untrusted or stale local records cannot introduce bad indices, text or nonfinite poses',()=>{
 assert.deepEqual(copyState({version:-1,stage:9}),defaults())
 const g=copyState({version:1,stage:99,car:{x:45,z:14,yaw:NaN},kind:5,routeWin:'<b>',
  collected:[null,'a',0,0,12,5],parked:[0,4,9,7,0],badges:['perfect','perfect','constructor','x'],
  settings:{sound:'1',music:false,steer:22,paints:[6,-1,null],quality:19,view:9}})
 assert.equal(g.stage,0)
 assert.equal(g.car,undefined)
 assert.equal(g.routeWin,'')
 assert.deepEqual(g.collected,[0,5])
 assert.deepEqual(g.parked,[0])
 assert.deepEqual(g.badges,['perfect'])
 assert.deepEqual(g.settings.paints,[6,0,0])
 assert.equal(g.settings.steer,1)
 assert.equal(g.settings.quality,2)
 assert.equal(g.settings.music,false)
 assert.equal(g.settings.sound,true)
})
test('local storage mirror loads a game without IndexedDB and reports a blocked store',async()=>{
 const db=new Save()
 const v=await db.read()
 assert.equal(db.available,false)
 assert.equal(v.stage,0)
 const m=new Map<string,string>()
 Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
  getItem:(k:string)=>m.get(k)||null,setItem:(k:string,s:string)=>m.set(k,s),removeItem:(k:string)=>m.delete(k)
 }})
 try{
  const saved=new Save()
  await saved.read()
  saved.write({...defaults(),stage:4,kind:2,choice:'side',badges:['field']})
  const record=await new Save().read()
  assert.equal(record.stage,4);assert.equal(record.kind,2);assert.equal(record.choice,'side')
  assert.deepEqual(record.badges,['field'])
 }finally{Reflect.deleteProperty(globalThis,'localStorage')}
})
test('reload immediately after taking the module keeps the character, car and goal',async()=>{
 const g=await freshGame({stage:1})
 tap(g,'enter');advance(g,82)
 assert.ok(g.walking)
 for(let i=0;i<720&&dist(g.person,kit)>2.05;i++)g.tick(walk(g,kit,1.6))
 assert.equal(g.prompt?.key,'E')
 tap(g,'use');advance(g,146)
 assert.equal(g.state.stage,2)
 const resumed=await resume(g)
 assert.equal(resumed.state.stage,2);assert.equal(resumed.walking,true)
 assert.ok(dist(resumed.person,g.person)<.04)
 assert.equal(resumed.target?.name,'내 차')
 for(let i=0;i<750&&dist(resumed.player,resumed.car)>3.76;i++)resumed.tick(walk(resumed,resumed.car,3.2))
 tap(resumed,'enter');advance(resumed,84)
 assert.equal(resumed.walking,false);assert.equal(resumed.state.stage,3)
 const legacy=await freshGame({stage:2,car:g.spawnAt(1342,3)})
 assert.equal(legacy.state.stage,3)
})
test('reload during a pursuit or pulse restarts immediately before it',async()=>{
 for(const [from,to,target] of [[6,5,'선릉역'],[9,8,yeoksam.name]] as const){
  const g=await freshGame({stage:from,car:{x:1171,z:-8,yaw:1.55},walk:{x:1169,z:-19,yaw:1.53}})
  assert.equal(g.state.stage,to);assert.equal(g.walking,false)
  assert.equal(g.target?.name,target)
  assert.ok(dist(g.car,g.homePose)<.1)
 }
})
test('road checkpoints preserve collection, partial sync, parking and marker data',async()=>{
 const g=await freshGame({stage:3,perfect:2,sync:2,parked:[1],collected:[4,0]})
 assert.equal(g.perfectGates,2)
 g.mode(false);g.sideJob('park',2)
 const h=await resume(g)
 assert.equal(h.challenge,'park');assert.equal(h.taskPark,2)
 assert.equal(h.target?.name,parks[2].name)
 h.setMarker(center)
 const k=await resume(h)
 assert.ok(k.marker&&dist(k.marker,center)<.1)
 assert.equal(k.challenge,'');assert.deepEqual(k.state.parked,[1])
 assert.deepEqual(k.state.collected,[4,0])
 assert.equal(k.story,false)
 k.mode(true)
 assert.equal(k.state.stage,3)
 assert.ok(!city.blocked(k.car.x,k.car.z,1))
})
test('repair timing, adaptive retry and a genuine ending survive a subsequent restart',async()=>{
 const g=await freshGame({stage:8})
 g.walking=true;Object.assign(g.person,yeoksam,{z:yeoksam.z+1.47,yaw:0})
 tap(g,'use');advance(g,129);assert.equal(g.state.stage,9)
 const initial=g.tolerance
 tap(g,'use');assert.ok(g.tolerance>initial);assert.equal(g.errors,1)
 for(let i=0;i<3;i++){
  for(let f=0;f<130&&g.pulseDistance>.017;f++)g.tick(neutral())
  tap(g,'use')
 }
 assert.equal(g.page,'ending')
 assert.ok(g.state.badges.includes('clear'))
 assert.ok(!g.state.badges.includes('perfect'))
 const e=await resume(g)
 assert.equal(e.state.stage,10);assert.equal(e.story,false)
 e.mode(true);assert.equal(e.state.stage,0)
 assert.ok(e.state.badges.includes('clear'))
})

