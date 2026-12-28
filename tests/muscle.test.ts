import assert from 'node:assert/strict'
import test from 'node:test'
import * as T from 'three'
import {readRig} from '../tools/read-rig'
import {ActorView} from '../src/view/assets'
import {alignHan,centreJoints} from '../src/view/han-alignment'
import {releaseYoke} from '../src/view/han-yoke'
import {shapeHan} from '../src/view/han-form'
import {DriverGrip} from '../src/view/grip'

async function fixture(){
 const {scene,animations}=await readRig('isol-han')
 const mesh=scene.getObjectByName('Han_Isol_1') as T.SkinnedMesh
 mesh.geometry=centreJoints(releaseYoke(shapeHan(mesh.geometry)))
 const actor=Object.create(ActorView.prototype) as ActorView
 Object.assign(actor,{skin:scene,shadow:new T.Mesh(),gripLoad:new T.Vector4()})
 actor.mixer=new T.AnimationMixer(scene)
 actor.actions=new Map(animations.map(clip=>{
  alignHan(clip)
  return [clip.name,actor.mixer.clipAction(clip)]
 }))
 const grip=new DriverGrip(actor)
 const effort=grip.effort!
 function sample(name:string,t:number,dt=1/60){
  actor.play(name,1,0)
  actor.mixer.setTime(actor.actions.get(name)!.getClip().duration*t)
  grip.support!()
  scene.updateMatrixWorld(true)
  effort.update(dt)
  assert(effort.values.every(x=>x>=0&&x<=1))
  return effort.values.slice()
 }
 return {mesh,actor,effort,sample}
}

test('Foot loading precedes propulsion, switches sides, and occurs earlier in a sprint',async()=>{
 const {sample,effort}=await fixture()
 for(const name of ['Walk','Run']){
  const steps=Array.from({length:120},(_,i)=>sample(name,i%60/60,name==='Walk'?1/60:1/90))
  const peaks=[5,7,14,16].map(id=>{
   const values=steps.slice(60).map(s=>s[id])
   const peak=Math.max(...values)
   assert(peak>(name==='Walk'?.38:.76))
   return values.indexOf(peak)
  })
  console.log(name,'L/R thigh and calf peaks per 60 samples',peaks)
  const [lq,lc,rq,rc]=peaks
  assert(lq<lc&&rq<rc)
  assert(Math.abs(lq-rq-30)<=1&&Math.abs(lc-rc-30)<=1)
  assert(name==='Walk'?rc>=21&&rc<29:rc>=9&&rc<16)
 }
 const saved=effort.values.slice()
 effort.update(0,false)
 assert(effort.values.every(x=>!x))
 effort.update(0)
 assert.deepEqual(effort.values,saved)
 for(let i=0;i<45;i++)sample('Idle',0)
 assert(effort.values.every(x=>!x))
})

test('Pulling and pushing the wheel load opposing arms, with no leg pulse',async()=>{
 const {actor,sample}=await fixture()
 actor.gripLoad.set(1,0,.5,0)
 const left=sample('Drive',0)
 actor.gripLoad.set(0,1,0,-.5)
 let right=sample('Drive',0)
 assert(right[1]>right[10])
 for(let i=0;i<15;i++)right=sample('Drive',0)
 assert(left[1]>left[10]&&left[2]<left[11]&&left[3]>left[12])
 assert(right[1]<right[10]&&right[2]>right[11]&&right[3]<right[12])
 for(const v of [left,right])assert(v.every((x,i)=>i%9<4||x===0))
})

test('Posed surface offsets remain local and leave face, cuffs and feet untouched',async()=>{
 const {mesh,sample,effort}=await fixture()
 const {position:p,muscleField:field}=mesh.geometry.attributes
 const a=new T.Vector3(),b=new T.Vector3()
 const moved=new Set<number>()
 let max=0
 for(const t of [.05,.17,.55,.67]){
  const weights=sample('Run',t,.25)
  for(let i=0;i<p.count;i++){
   const h=p.getY(i),x=Math.abs(p.getX(i))
   const fixed=h<.174||h>1.41||x>.19&&h<.88
   if(!fixed&&field.getZ(i)===0&&field.getW(i)===0)continue
   mesh.getVertexPosition(i,a)
   effort.values.fill(0)
   mesh.getVertexPosition(i,b)
   effort.values.set(weights)
   const mm=1000*a.distanceTo(b)
   if(fixed)assert.equal(mm,0)
   assert(mm<2.4)
   max=Math.max(max,mm)
   if(mm>.15)moved.add(i)
  }
 }
 console.log('Max offset (mm), affected vertices',max,moved.size)
 assert(max>1.7&&moved.size>900)
})
