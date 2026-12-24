import test from 'node:test'
import assert from 'node:assert/strict'
import {stat} from 'node:fs/promises'
import * as T from 'three'
import {cuts,lines,shot,departure,duration,cues,walkScale,curb,boarding} from '../src/coda'
import {readRig} from '../tools/read-rig'
import {freshGame,walk} from '../tools/driver'
import {neutral} from '../src/controls'
import {copyState} from '../src/state'
import {dist,toPoint} from '../src/math'

test('coda captions, sound files, cuts and bus departure run on one bounded clock',async()=>{
 let last=0
 for(const row of lines){
  const [a,b]=row
  assert(a>=last&&b>a&&b<=duration)
  assert.equal(shot(a).subtitle,row)
  assert.notEqual(shot(b).subtitle,row)
  last=b
 }
 for(const [i,t] of cuts.slice(0,-1).entries()){
  const moment=shot(t)
  assert.equal(moment.index,i)
  assert.equal(moment.u,0)
 }
 assert.equal(shot(-1).t,0)
 assert.equal(shot(duration+8).u,1)
 for(let i=0;i<=duration*60;i++){
  const t=i/60,dep=departure(t)
  assert(dep.doors>=0&&dep.doors<=1&&dep.meters>=0)
  if(dep.doors>0)assert.equal(dep.meters,0)
  if(dep.meters>0)assert(dep.open&&dep.doors===0)
  assert.ok(Number.isFinite(shot(t).u))
 }
 for(const [when,name,power] of cues){
  assert(when>=0&&when<duration)
  assert(power>0&&power<2)
  assert((await stat('public/audio/'+name+'.mp3')).size>2000)
 }
})

test('a complete boarding movement clears the sill and ends inside Haru 217',async()=>{
 const {scene,animations}=await readRig('minseo')
 const roll=scene.getObjectByName('Cane')!
 const meshes:T.SkinnedMesh[]=[]
 roll.traverse(o=>{if(o instanceof T.SkinnedMesh)meshes.push(o)})
 assert(meshes.length>=1)
 const mixer=new T.AnimationMixer(scene)
 const tip=new T.Vector3(),v=new T.Vector3()
 const joint=(name:string)=>scene.getObjectByName(name)!.getWorldPosition(new T.Vector3())
 for(const name of ['Walk','Answer','Idle','Board']){
  const clip=animations.find(a=>a.name===name)!
  const action=mixer.clipAction(clip).play().setLoop(T.LoopOnce,1)
  let lo=0,hi=0,prev=0
  for(let i=0;i<Math.round(clip.duration*60);i++){
   action.time=i/60;mixer.update(0)
   scene.updateMatrixWorld(true);tip.set(0,Infinity,0)
   for(const mesh of meshes)for(let j=0;j<mesh.geometry.attributes.position.count;j++){
    mesh.localToWorld(mesh.getVertexPosition(j,v))
    if(v.y<tip.y)tip.copy(v)
   }
   lo=Math.min(lo,tip.x);hi=Math.max(hi,tip.x)
   if(name!=='Board'){
    assert(Math.abs(tip.y)<.0012, name+' roller leaves pavement by '+tip.y)
    continue
   }
   const travel=-tip.z*walkScale
   assert(travel<2.76,'roller reaches inner partition')
   if(travel>1.77)assert(tip.y*walkScale>=.273,'roller contacts step face')
   if(i===Math.round(clip.duration*60)-1){
    for(const foot of ['FootL','FootR']){
     const a=joint(foot)
     assert(-a.z*walkScale>1.94)
     assert(Math.abs(a.y-.375)<.002)
    }
   }
   const hip=joint('Hips').y
   if(i)assert(Math.abs(hip-prev)<.021,'pelvis travels too far in 1/60 second')
   prev=hip
  }
  if(name==='Walk')assert(lo<-.312&&hi>.312)
  action.stop()
 }
})

test('the west crossing and temporary pickup are on the surveyed kerbs',async()=>{
 const {city}=await freshGame()
 for(const end of [-1,1]){
  const z=city.center(curb)+end*17.61
  assert(!city.onRoad(curb,z))
  assert(!city.blocked(curb,z,.3))
 }
 const bx=boarding-4.48,bz=city.lane(bx,3,false)+1.38
 const dz=bz+1.24
 const start=dz+1.83*walkScale
 assert(!city.onRoad(boarding,start))
 assert(!city.blocked(boarding,start,.32))
 const ground=city.surface(boarding,start)
 const step=city.height(boarding,dz)+.375+.009
 assert(Math.abs(step-ground-.284*walkScale)<.008)
})


test('the field recording is optional, reachable on foot and assists only this run',async()=>{
 for(const kind of [0,1,2]){
  const g=await freshGame({stage:8,kind})
  const pulse=g.tolerance,start=neutral()
  start.tap.add('enter');g.tick(start)
  for(let i=0;i<100;i++)g.tick(neutral())
  assert(g.walking)
  const path=g.footpaths!.route(g.person,g.passenger,[{x:g.car.x,z:g.car.z,yaw:g.car.yaw,kind}],1.64)!
  assert(path?.length)
  let at=1
  for(let n=0;n<900&&!g.canTalk;n++){
   while(at<path.length-1&&dist(g.person,toPoint(path[at]))<.6)at++
   g.tick(walk(g,toPoint(path[at]),.14))
  }
  assert(g.canTalk,'must reach the recorder from car '+kind+' '+JSON.stringify(g.person))
  assert.equal(g.prompt?.key,'E')
  const use=neutral();use.tap.add('use')
  g.tick(use)
  assert(!g.canTalk)
  assert(g.sampled&&g.tolerance>pulse)
  assert(g.state.badges.includes('sample'))
  const state=copyState(g.state)
  assert(state.received.includes('sample')&&state.badges.includes('sample'))
  for(let i=0;i<1000&&g.state.stage===8;i++){
   const p=g.route.find(([x,z])=>Math.hypot(x-g.person.x,z-g.person.z)>.53)
   g.tick(g.prompt?.key==='E'?use:walk(g,p?toPoint(p):g.target!,.14))
  }
  assert.equal(g.state.stage,9)
  for(let i=0;i<500&&g.state.stage===9;i++)g.tick(g.pulse>=.338&&g.flash<=0?use:neutral())
  assert.equal(g.state.stage,10)
  assert.equal(g.errors,0)
  g.mode(true)
  assert(g.state.badges.includes('sample'))
  assert(!g.sampled)
  assert.equal(g.tolerance,pulse)
 }
})
