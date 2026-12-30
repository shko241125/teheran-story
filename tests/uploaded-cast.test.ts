import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {readRig} from '../tools/read-rig'
import {DriverGrip} from '../src/view/grip'
import type {ActorView,CarView} from '../src/view/assets'
import {STEERING_LIMIT} from '../src/drive'
import {episodeActor} from '../src/view/performance'
import {columnAxis,prepareRoadAsset,rimTilt,roadAsset} from '../src/view/road-pack'
import {castList,outfits,equip,equipped} from '../src/view/wardrobe'
import {face,commuters,streetLooks} from '../src/residents'

const read=async (id:string)=>prepareRoadAsset(await readRig('ro/'+id),id)
test('All uploaded models have compatible joint order, bounded weights and facial controls',async()=>{
 const people=[...outfits,...castList].map(([id])=>id)
 assert.equal(new Set(people).size,15)
 for(const look of [...commuters,...streetLooks])assert.ok(people.includes(face(look) as typeof people[number]),look)
 let rest:string[]|undefined
 for(const id of people){
  assert.equal(roadAsset(id),id)
  const g=await read(id)
  assert.equal(g.scene.userData.sourceId,id)
  assert.equal(g.animations.length,32) // 30 originals plus two bus poses
  let faces=0,points=0
  g.scene.traverse(m=>{
   if(!(m instanceof T.SkinnedMesh))return
   if(m.morphTargetDictionary?.blink!==undefined){
    for(const key of ['up','smile','open','knit','round','press','sad','pain'])assert.ok(key in m.morphTargetDictionary,id)
    faces++
   }
   const joints=m.skeleton.bones.map((b,i)=>i>=22?b.name:[b.name,...b.position,...b.quaternion].join(' '))
   rest??=joints
   assert.equal(joints.length,52)
   assert.deepEqual(joints,rest,id)
   const weight=m.geometry.getAttribute('skinWeight'),indices=m.geometry.getAttribute('skinIndex')
   let invalid=0
   for(let i=0;i<weight.count;i++){
    const sum=weight.getX(i)+weight.getY(i)+weight.getZ(i)+weight.getW(i)
    if(!(Math.abs(1-sum)<=1/255+1e-6)||Math.max(indices.getX(i),indices.getY(i),indices.getZ(i),indices.getW(i))>=52)invalid++
   }
   assert.equal(invalid,0,id+' '+m.name)
   points+=weight.count
  })
  assert.ok(faces>0&&points>10000,id)
 }
})

test('An outfit is independent of progress and studio-only subjects cannot override Isol',()=>{
 const data=new Map([['thr:blackout:1','protected']])
 const previous=Object.getOwnPropertyDescriptor(globalThis,'localStorage')
 try{
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:(k:string)=>data.get(k),setItem:(k:string,v:string)=>data.set(k,v)}})
  assert.equal(equipped(),'han_isol')
  for(const [id] of outfits){assert.ok(equip(id));assert.equal(equipped(),id)}
  for(const [id] of castList)assert.ok(!equip(id))
  assert.equal(equipped(),'han_isol_tee_skirt')
  assert.equal(data.get('thr:blackout:1'),'protected')
  data.set('teheran-ro.outfit.1','../unknown')
  assert.equal(equipped(),'han_isol')
 }finally{
  if(previous)Object.defineProperty(globalThis,'localStorage',previous)
  else Reflect.deleteProperty(globalThis,'localStorage')
 }
})

test('Episode roles retain hand props, mounting and pedalling on the uploaded bodies',async()=>{
 for(const [id,name,poses] of [
  ['isol-day','han_isol_tee',['Collect','Serve','Enjoy','Carry']],
  ['minseo','ian',['Answer','Accept','Board','Enjoying']],
  ['dawn-rider','npc_hoodie',['Pedal']]
 ] as const){
  const original=await read(name)
  const actor=episodeActor(id,await readRig(id),original)
  const mixer=new T.AnimationMixer(actor.scene)
  const node=(key:string)=>actor.scene.getObjectByName(key)!
  for(const pose of poses){
   const clip=actor.animations.find(c=>c.name===pose)!
   mixer.clipAction(clip).play()
   for(const t of [.05,.43,.93]){
    mixer.setTime(clip.duration*t)
    actor.scene.updateMatrixWorld(true)
    const hips=node('Hips').getWorldPosition(new T.Vector3())
    assert.ok(hips.toArray().every(Number.isFinite))
    if(pose==='Board'&&t>.9)assert.ok(hips.z< -1.6)
    if(pose==='Pedal')continue
    const cup=node('CoffeeL') as T.SkinnedMesh
    cup.computeBoundingBox()
    const palm=node('HandL').getWorldPosition(new T.Vector3())
    assert.ok(cup.boundingBox!.getCenter(new T.Vector3()).distanceTo(palm)<.15)
   }
   mixer.stopAllAction()
  }
  if(id==='minseo')assert.ok(node('Cane_1'))
  assert.equal(original.scene.getObjectByName('CoffeeL'),undefined)
 }
})

test('Both hands follow the tilted wheel, with reversible corrections and fixed limb lengths',async()=>{
 for(const [id] of outfits){
  const {scene:skin,animations}=await read(id),mixer=new T.AnimationMixer(skin)
  const actions=new Map(animations.map(c=>[c.name,mixer.clipAction(c)]))
  const grip=new DriverGrip({skin,actions,mixer} as ActorView)
  const root=new T.Group(),steering=new T.Group()
  root.position.set(235,1.2,-14)
  root.rotation.set(.05,.68,.02)
  root.add(skin,steering)
  steering.position.set(0,.86,-.44)
  const car={root,steering,angle:0} as CarView
  actions.get('Drive')!.play()
  const node=(key:string)=>skin.getObjectByName(key)!
  const pos=(key:string)=>root.worldToLocal(node(key).getWorldPosition(new T.Vector3()))
  for(const f of [0,-.25,-.5,-.75,-1,1,.75,.5,.25,0]){
   mixer.update(.033)
   const rest=node('finger4_2_L').quaternion.clone()
   car.angle=f*STEERING_LIMIT
   steering.quaternion.setFromAxisAngle(columnAxis,car.angle)
   grip.pose(car)
   for(const side of ['L','R']){
    const p=pos('Digits'+side).sub(steering.position).applyAxisAngle(new T.Vector3(1,0,0),rimTilt)
    assert.ok(Math.abs(Math.hypot(p.x,p.y)-.205)<.002,id+' '+side+' '+f+' '+p.toArray())
    assert.ok(Math.abs(p.z+.008)<.002)
    const wrist=pos('Hand'+side),elbow=pos('Forearm'+side)
    assert.ok(Math.abs(wrist.distanceTo(elbow)-node('Hand'+side).position.length())<1e-6)
    assert.ok(Math.abs(elbow.distanceTo(pos('Arm'+side))-node('Forearm'+side).position.length())<1e-6)
   }
   grip.restore()
   assert.ok(node('finger4_2_L').quaternion.equals(rest))
  }
 }
})
