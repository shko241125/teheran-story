import test from 'node:test'
import assert from 'node:assert/strict'
import {freshGame,city,walk} from '../tools/driver'
import {platforms,perSide,readTicket,type Ticket} from '../src/ride'
import {copyState,defaults} from '../src/state'
import {neutral} from '../src/controls'
import {dist} from '../src/math'
import {nearBody} from '../src/traffic'
import {line} from '../src/ui/panels'
import type {Game} from '../src/game'

const stops=platforms(city)
function halt(id:number,depart=false):Ticket{
 const p=stops[id]
 return {here:id,from:depart?id:id-1,next:p.index,coord:p.bay,curb:p.shift,speed:0,dwell:5.42,request:-1,wait:false,view:0}
}
const restore=async(g:Game)=>{
 g.save()
 return freshGame(copyState(JSON.parse(JSON.stringify(g.state))))
}
function tap(g:Game,key:'enter'|'route'|'use'|'camera'|'reset'|'mode'){
 const f=neutral()
 f.tap.add(key)
 g.tick(f)
}
function run(g:Game,steps:number){
 const f=neutral()
 for(let i=0;i<steps;i++)g.tick(f)
}
test('217 has two directions, accessible doors and a distinct alighting space',async()=>{
 const g=await freshGame({mode:'roam',stage:3})
 assert.equal(stops.length,2*perSide)
 for(const p of stops){
  assert.equal(p.dir,p.id<perSide?-1:1)
  assert.equal(p.terminal,p.index===perSide-1)
  for(const q of [p,p.exit]){
   assert(!city.onRoad(q.x,q.z,.18))
   assert(!city.blocked(q.x,q.z,.48))
  }
  assert(!g.ride.nearby(p.exit))
  g.ride.place(g,p)
  if(p.terminal)assert(!g.takeBus(p.id))
  else{
   assert.equal(g.nearPlatform?.id,p.id)
   assert.match(g.prompt!.msg,/217/)
  }
 }
 assert(!g.takeBus(-1)&&!g.takeBus(1.1)&&!g.takeBus(stops.length))
 const html=line(g)
 assert.match(html,/삼성역 방면/)
 assert.match(html,/역삼역 방면/)
 assert.equal((html.match(/data-act="ride-\d+" disabled/g)||[]).length,2)
})
test('waiting on foot, cancelling and restoring a trip respect the story checkpoint',async()=>{
 const g=await freshGame({mode:'roam',stage:7})
 g.ride.place(g,stops[1])
 tap(g,'use')
 assert(g.ride.active&&g.walking&&g.garageLocked)
 assert.equal(g.ride.phase,'wait')
 assert(g.ride.bus?.transit)
 assert.equal(g.target,null)
 assert(!g.change(1))
 const restored=await restore(g)
 assert.equal(restored.ride.phase,'wait')
 assert.equal(restored.ride.here,1)
 assert.equal(restored.ride.bus?.direction,-1)
 tap(restored,'use')
 assert(!restored.ride.active&&restored.walking)
 assert.deepEqual(restored.state.stamps,[])
 assert(!restored.state.ticket)
 assert(restored.target&&dist(restored.target,restored.car)<.1)
 assert(restored.takeBus(4))
 tap(restored,'mode')
 assert(restored.story&&!restored.ride.active&&!restored.walking)
 assert.equal(restored.state.stage,7)
})
test('invalid tickets, routes and duplicate stamps are discarded',async()=>{
 const saved=halt(2),g=await freshGame({mode:'roam',stage:10})
 assert.deepEqual(readTicket(saved),saved)
 for(const bad of [
  {view:4},{from:7},{from:14},{from:-1},{next:6},{curb:9},{coord:NaN},{speed:1},
  {dwell:-.1},{request:6},{request:0},{request:2,dwell:1.17},{wait:true},{here:1.1},
 ]){
  assert.equal(readTicket({...saved,...bad}),undefined,JSON.stringify(bad))
 }
 for(const bad of [{coord:-987},{curb:.01},{coord:-800,dwell:0,next:3}]){
  assert(!g.ride.restore(g,{...saved,...bad}))
  assert(!g.ride.active)
 }
 const s={...defaults(),stamps:[0,2,2,7,8,13,16,-1],ticket:saved}
 assert.deepEqual(copyState(s).stamps,[2,7,13])
 assert(!copyState(s).ticket)
 assert(!copyState({...s,mode:'roam',activity:'park'}).ticket)
 assert.deepEqual(copyState({...s,mode:'roam'}).ticket,saved)
})

test('the actual traffic bus stays parked through a complete walk-in and sit',async()=>{
 const g=await freshGame({mode:'roam',stage:10})
 const p=stops[1]
 g.takeBus(p.id)
 const bus=g.traffic.resumeBus(p.dir,p.bay,p.index,p.shift,4,0)!
 const sounds:string[]=[]
 g.sound=fx=>sounds.push(fx)
 run(g,1)
 assert.equal(g.ride.bus,bus)
 assert.equal(g.ride.phase,'enter')
 assert(g.traffic.all.includes(bus))
 run(g,247)
 assert(g.ride.settling!>.3&&g.ride.settling!<.52)
 const restored=await restore(g)
 assert.equal(restored.ride.phase,'enter')
 assert.equal(restored.ride.settling,g.ride.settling)
 assert(dist(g.person,restored.person)<.003)
 assert(Math.abs(g.person.yaw-restored.person.yaw)<.008)
 assert.equal(sounds.filter(fx=>fx==='passcard').length,1)
 restored.sound=g.sound
 for(let i=0;i<42&&!restored.ride.seated;i++){
  const v=restored.ride.bus!
  assert(v.transit!.doors>.9&&v.speed<.01)
  run(restored,1)
 }
 assert(restored.ride.seated)
 assert.equal(sounds.filter(fx=>fx==='passcard').length,1)
 for(let i=1;i<=4;i++){
  tap(restored,'camera')
  assert.equal(restored.ride.view,i%4)
 }
 const before=restored.traffic.time
 tap(restored,'route')
 assert(restored.ride.fast&&restored.traffic.time-before>.09)
 assert.equal(restored.ride.target?.id,p.id+1)
 tap(restored,'use')
 tap(restored,'use')
 assert.equal(restored.ride.request,p.id+1)
 assert.equal(sounds.filter(fx=>fx==='busbell').length,1)
 assert(!restored.ride.fast)
 const saved=await restore(restored)
 assert.equal(saved.ride.request,p.id+1)
 assert.equal(saved.ride.bus!.coord,restored.ride.bus!.coord)
 tap(saved,'reset')
 assert(!saved.ride.active&&saved.walking)
 assert.deepEqual(saved.state.stamps,[])
})
test('a late request stays valid through the rear doors and a reload never replays the card tap',async()=>{
 const at=stops[10],g=await freshGame({mode:'roam',stage:10,ticket:{...halt(at.id),dwell:1.71}})
 const sounds:string[]=[]
 g.sound=fx=>sounds.push(fx)
 assert(g.ride.halt)
 tap(g,'use')
 assert.equal(g.ride.phase,'alight')
 assert.equal(g.ride.settling,1)
 run(g,192)
 const h=await restore(g)
 assert.equal(h.ride.phase,'alight')
 assert(dist(g.person,h.person)<.002)
 assert.equal(sounds.filter(fx=>fx==='passcard').length,1)
 h.sound=g.sound
 for(let i=0;i<80&&h.ride.active;i++){
  assert(h.ride.bus!.transit!.doors>.83&&h.ride.bus!.speed<.001)
  run(h,1)
 }
 assert.equal(sounds.filter(fx=>fx==='passcard').length,1)
 assert(!h.ride.active&&!h.nearPlatform&&h.walking)
 assert.equal(h.target?.name,'지원 차량')
 assert(dist(h.person,at.exit)<.001)
 assert.deepEqual(h.state.stamps,[at.id])
 assert(h.state.badges.includes('passenger'))
 for(let i=0;i<450&&dist(h.person,h.car)>3.82;i++){
  h.tick(walk(h,h.car,1))
  assert(!h.traffic.all.some(v=>nearBody(h.person,v,v.kind,.28)))
 }
 assert.equal(h.prompt?.key,'F')
 tap(h,'enter')
 run(h,76)
 assert(!h.walking&&!h.move&&!h.ride.active)
})
test('each terminal opens automatically, awards unique stops and unlocks the regular badge',async()=>{
 const g=await freshGame({mode:'roam',stage:10,stamps:[2,10]})
 for(const id of [7,7,15]){
  assert(g.ride.restore(g,halt(id)))
  assert.equal(g.ride.target?.id,id)
  assert(!g.ride.canSkip)
  run(g,1)
  assert.equal(g.ride.phase,'alight')
  run(g,250)
  assert(!g.ride.active&&g.walking)
  assert.equal(g.state.badges.includes('regular'),id===15)
 }
 assert.deepEqual(g.state.stamps,[2,10,7,15])
 const saved=await restore(g)
 assert(!saved.ride.active)
 assert(dist(saved.player,g.player)<.005)
 assert(dist(saved.car,g.car)<.005)
})
