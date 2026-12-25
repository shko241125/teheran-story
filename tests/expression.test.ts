import assert from 'node:assert/strict'
import test from 'node:test'
import * as T from 'three'
import {clone} from 'three/addons/utils/SkeletonUtils.js'
import {readRig} from '../tools/read-rig'
import {createExpression} from '../src/view/expression'

const controls=['FaceJaw','FaceLip','FaceSmileR','FaceSmileL','FaceBrowR','FaceBrowL','FaceLids','FaceGaze']
const active={smile:1,speech:1,brow:1,squint:1,lookX:-1,lookY:.4}

function snapshot(root:T.Object3D){
 return controls.flatMap(name=>{
  const bone=root.getObjectByName(name)!
  return [...bone.position.toArray(),...bone.quaternion.toArray()]
 })
}

test('expression steering is frame-rate independent and uses the supplied speech clock',async()=>{
 const {scene}=await readRig('isol',undefined,false)
 const face=createExpression(scene)
 assert.ok(face.enabled)
 const rest=snapshot(scene)
 function sample(hz:number,time:number){
  face.reset()
  for(let tick=1;tick<=hz;tick++){
   face.update(1/hz,active,time+(tick-hz)/hz)
  }
  return snapshot(scene)
 }
 const high=sample(120,.039),low=sample(15,.039)
 for(let i=0;i<high.length;i++)assert(Math.abs(high[i]-low[i])<1e-10)
 const closed=sample(60,.18)
 assert(Math.abs(high[3]-closed[3])>.025,'jaw follows the speech phase')
 face.update(3)
 assert(snapshot(scene).every((v,i)=>Math.abs(v-rest[i])<1e-9))
 face.update(.2,{smile:NaN,lookX:Infinity,brow:-Infinity,speech:-3})
 assert(snapshot(scene).every(Number.isFinite))
 face.reset()
 assert.deepEqual(snapshot(scene),rest)
})

test('partial rigs and crowd actors stay untouched',async()=>{
 const {scene}=await readRig('citizen',undefined,false)
 const face=createExpression(scene)
 assert(!face.enabled)
 face.update(1,active);face.reset()
 const partial=new T.Group()
 partial.name='Head'
 const jaw=new T.Bone()
 jaw.name='FaceJaw';partial.add(jaw)
 const missing=createExpression(partial)
 missing.update(1,active)
 assert(!missing.enabled&&jaw.quaternion.equals(new T.Quaternion()))
})

for(const id of ['isol','isol-day','minseo']){
 test(id+' ships skinned facial controls independent of the clip mixer',async()=>{
  const {scene,animations}=await readRig(id)
  const root=clone(scene)
  const head=root.getObjectByName('Head')!
  const face=createExpression(root)
  assert(face.enabled)
  const rest=snapshot(root)
  for(const name of controls){
   assert.equal(root.getObjectByName(name)?.parent,head)
   assert(!animations.some(a=>a.tracks.some(t=>t.name.startsWith(name+'.'))))
  }
  const mixer=new T.AnimationMixer(root)
  mixer.clipAction(animations.find(c=>c.name==='Idle')!).play()
  mixer.update(.27)
  root.updateMatrixWorld(true)
  const blink=root.getObjectByName('Blink')!
  const before=blink.position.clone()
  // Measure the most strongly bound vertex of each control on the actual
  // packed primitives, including the cornea and the interior of the mouth.
  const probes=new Map<string,{mesh:T.SkinnedMesh,i:number,w:number,p:T.Vector3}>()
  let triangles=0,draws=0
  root.traverse(obj=>{
   if(!(obj instanceof T.SkinnedMesh))return
   triangles+=obj.geometry.index!.count/3
   draws++
   const joints=obj.geometry.getAttribute('skinIndex')
   const weights=obj.geometry.getAttribute('skinWeight')
   for(let i=0;i<weights.count;i++)for(let j=0;j<4;j++){
    const w=weights.getComponent(i,j)
    if(w<.8)continue
    const name=obj.skeleton.bones[joints.getComponent(i,j)].name
    if(!controls.includes(name)||w<=(probes.get(name)?.w||0))continue
    probes.set(name,{mesh:obj,i,w,p:obj.getVertexPosition(i,new T.Vector3())})
   }
  })
  assert(triangles>0&&triangles<45000&&draws<=10)
  assert.equal(probes.size,controls.length)
  face.update(.94,active,.039)
  root.updateMatrixWorld(true)
  assert.deepEqual(snapshot(scene),rest,'clone leaves original bind pose intact')
  assert(blink.position.equals(before),'blink remains mixer-owned')
  for(const [name,{mesh,i,p}] of probes){
   const move=mesh.getVertexPosition(i,new T.Vector3()).sub(p)
   assert(move.length()>.0005&&move.length()<.012,name+' bounded displacement')
   if(name==='FaceJaw')assert(move.y<-.004)
   if(name==='FaceGaze')assert(move.x<-.001)
   if(name==='FaceSmileR')assert(move.x>.002&&move.y>.002)
   if(name==='FaceSmileL')assert(move.x<-.002&&move.y>.002)
  }
  const posed=snapshot(root)
  mixer.update(1.3)
  assert.deepEqual(snapshot(root),posed)
  assert(blink.position.distanceTo(before)>.003,'authored blink still runs')
  face.reset()
  assert.deepEqual(snapshot(root),rest)
 })
}

if(process.env.EXPRESSION_STATS==='1')test('measure three performers on the packed rigs',async()=>{
 const actors=await Promise.all(['isol','isol-day','minseo'].map(async id=>{
  const {scene}=await readRig(id)
  const face=createExpression(scene)
  const skins=new Set<T.Skeleton>()
  scene.traverse(obj=>{ if(obj instanceof T.SkinnedMesh)skins.add(obj.skeleton) })
  assert(face.enabled&&skins.size)
  return {scene,face,skins}
 }))
 const cue={...active}
 function run(frames:number,matrices:boolean){
  const start=performance.now()
  for(let i=0;i<frames;i++){
   cue.lookX=Math.sin(i/18);cue.smile=(i%120)/120
   for(const {scene,face,skins} of actors){
    face.update(1/60,cue,i/60)
    if(matrices){
     scene.updateMatrixWorld(true)
     for(const skin of skins)skin.update()
    }
   }
  }
  return (performance.now()-start)/frames
 }
 for(const matrices of [false,true]){
  run(2000,matrices)
  const samples=Array.from({length:9},()=>run(2000,matrices)).sort((a,b)=>a-b)
  console.log(matrices?'Controls + skeleton matrices':'Controls only',
   'median',samples[4].toFixed(5),'ms per three actors, range',
   samples[0].toFixed(5),samples[8].toFixed(5))
 }
})
