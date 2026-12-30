import test from 'node:test'
import assert from 'node:assert/strict'
import {city,freshGame} from '../tools/driver'
import {neutral} from '../src/controls'
import {avenueState,fittingView} from '../src/fitting'
import {defaults,Save} from '../src/state'
import {assignments,crowdBudget,face,plazas,streetLooks} from '../src/residents'
import {FootTraffic} from '../src/traffic'
import {dist} from '../src/math'

test('Plaza pairs and service crews stand on accessible pavement and cover the new cast',()=>{
 const {people}=new FootTraffic(city)
 const friends=people.filter(p=>p.pair!==undefined)
 assert.equal(friends.length,plazas.length*2)
 for(const p of [...friends,...assignments]){
  assert.equal(city.blocked(p.x,p.z,.39),false)
  assert.equal(city.onRoad(p.x,p.z,.3),false)
 }
 for(let i=0;i<friends.length;i+=2){
  assert.notEqual(face(friends[i].look),face(friends[i+1].look))
  const pair=[friends[i],friends[i+1]]
  for(const p of people)if(p.pair===undefined&&dist(friends[i],p)<12)
   assert.ok(pair.every(q=>face(p.look)!==face(q.look)))
  assert.ok(dist(friends[i],friends[i+1])>1.3)
 }
 const used=new Set([...people,...assignments].map(p=>p.look))
 for(const look of streetLooks)assert.ok(used.has(look),look)
})
test('Route identity survives a turn and slowing near the player',()=>{
 const traffic=new FootTraffic(city),p=traffic.people.find(p=>p.free)!
 const {look,serial,dir}=p
 const hero={x:p.x+1.01*dir,z:p.z}
 traffic.step(1/60,hero)
 assert.ok(p.pause>0)
 assert.equal(p.dir,-dir)
 for(let i=0;i<50;i++)traffic.step(1/60,hero)
 assert.equal(p.look,look)
 assert.equal(p.serial,serial)
 assert.ok(p.pace<.6)
})
test('Touch screens limit the near pool, reduced quality also caps total actors',()=>{
 const pc=crowdBudget(false,2),touch=crowdBudget(true,2),low=crowdBudget(true,0)
 assert.ok(pc.detail>touch.detail&&touch.detail>low.detail)
 assert.ok(pc.cap>touch.cap&&touch.cap>low.cap)
 assert.equal(touch.detail,2)
 assert.equal(low.detail,1)
})
test('Walk-up demos start at the real terminals and can advance with one interaction',async()=>{
 for(const [view,start] of [['street',10],['center-team',7],['yeoksam-team',8]] as const){
  assert.equal(fittingView(view),view)
  const g=await freshGame(avenueState(defaults().settings,view))
  g.firstMotion()
  assert.ok(g.walking&&!city.blocked(g.person.x,g.person.z,.32))
  assert.equal(g.state.stage,start)
  if(view==='street'){
   assert.equal(g.story,false)
   assert.ok(dist(g.player,plazas[0])<4)
   const portrait=avenueState(defaults().settings,view,true).walk!
   assert.notEqual(portrait.yaw,g.person.yaw)
   for(const p of g.people.people.filter(v=>v.pair===0||v.pair===1)){
    const x=p.x-portrait.x,z=p.z-portrait.z
    const depth=4.07-x*Math.sin(portrait.yaw)-z*Math.cos(portrait.yaw)
    const lateral=x*Math.cos(portrait.yaw)-z*Math.sin(portrait.yaw)+.22
    const ratio=Math.abs(lateral)/(depth*Math.tan(34*Math.PI/180)*(390/844))
    assert.ok(Math.abs(lateral/depth-.22/4.07)>.085,'Keep faces clear of Isol')
    assert.ok(ratio<.82,'Keep both listeners clear of the portrait edges')
   }
   continue
  }
  assert.equal(g.prompt?.key,'E')
  const input=neutral()
  input.tap.add('use')
  g.tick(input)
  for(let i=0;i<300&&g.state.stage===start;i++)g.tick(neutral())
  assert.equal(g.state.stage,start+1)
 }
})
test('Street links cannot overwrite story or mechanic demo saves',async()=>{
 const data=new Map<string,string>()
 const before=Object.getOwnPropertyDescriptor(globalThis,'localStorage')
 const storage={getItem:(k:string)=>data.get(k)||null,setItem:(k:string,v:string)=>data.set(k,v),removeItem:(k:string)=>data.delete(k)}
 try{
  Object.defineProperty(globalThis,'localStorage',{value:storage,configurable:true})
  new Save().write({...defaults(),stage:3})
  new Save('ss05').write({...defaults(),stage:1})
  new Save('avenue').write(avenueState(defaults().settings,'center-team'))
  assert.equal((await new Save().read()).stage,3)
  assert.equal((await new Save('ss05').read()).stage,1)
  assert.equal((await new Save('avenue').read()).stage,7)
 }finally{
  if(before)Object.defineProperty(globalThis,'localStorage',before)
  else Reflect.deleteProperty(globalThis,'localStorage')
 }
})
