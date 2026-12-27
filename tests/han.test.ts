import assert from 'node:assert/strict'
import test from 'node:test'
import * as T from 'three'
import {readRig} from '../tools/read-rig'
import {morningKit} from '../src/view/morning-kit'
import {HairMotion} from '../src/view/hair'
import {Attention} from '../src/view/attention'

test('The supplied hair follows the head with pinned roots and independent ends',async()=>{
 const {scene,animations}=await readRig('isol-han')
 const parts:T.SkinnedMesh[]=[]
 scene.traverse(o=>{if(o instanceof T.SkinnedMesh)parts.push(o)})
 assert.equal(parts.length,4)
 const locks=parts.find(m=>m.geometry.boundingBox!.min.y>1.2&&m.geometry.boundingBox!.max.y>1.64)!
 const head=scene.getObjectByName('Head')!
 const rest=locks.geometry.getAttribute('position')
 const hair=new HairMotion(locks,head,scene,false,true)
 const flex=locks.geometry.getAttribute('position')
 assert.equal(hair.count,48)
 const mixer=new T.AnimationMixer(scene)
 const attention=new Attention(scene)
 for(const name of ['Walk','Run','Idle']){
  mixer.stopAllAction()
  mixer.clipAction(animations.find(c=>c.name===name)!).play()
  hair.update(1/60,false,true)
  let tip=0,temple=0
  for(let i=0;i<66;i++){
   attention.restore()
   mixer.update(1/60)
   if(name==='Idle')attention.aim(1/60,{},i<30?1:-1,0)
   hair.update(1/60,false,false)
   for(let j=0;j<rest.count;j++){
    const d=Math.hypot(flex.getX(j)-rest.getX(j),flex.getY(j)-rest.getY(j),flex.getZ(j)-rest.getZ(j))
    if(rest.getY(j)>1.646)assert.equal(d,0)
    if(rest.getY(j)<1.36)tip=Math.max(tip,d)
    if(rest.getZ(j)<0)temple=Math.max(temple,d)
   }
  }
  assert(tip>.0004&&tip<.055,name+' ponytail '+tip)
  assert(temple>.00001&&temple<.005,name+' temple '+temple)
 }
 hair.update(1/60,false,true)
 assert.deepEqual(flex.array,rest.array)
})

test('Morning drinks follow the new hands through the handoff without moving the originals',async()=>{
 const morning=await readRig('isol-day')
 const {scene}=await readRig('isol-han')
 const cups=morningKit(scene,morning)
 const sourceCups=cups.map(m=>morning.scene.getObjectByName(m.name) as T.SkinnedMesh)
 const mixers=[scene,morning.scene].map(o=>new T.AnimationMixer(o))
 for(const name of ['Collect','Carry','Serve','Enjoy']){
  const clip=morning.animations.find(c=>c.name===name)!
  mixers.forEach(m=>{m.stopAllAction();m.clipAction(clip).play()})
  for(const t of [0,.3,.7,.99]){
   mixers.forEach(m=>m.setTime(clip.duration*t))
   scene.updateMatrixWorld();morning.scene.updateMatrixWorld()
   for(const [i,cup] of cups.entries()){
    const source=sourceCups[i]
    assert.notEqual(source.skeleton,cup.skeleton)
    assert(!cup.visible&&source.visible)
    for(let j=0;j<cup.geometry.attributes.position.count;j+=61){
     const pt=cup.getVertexPosition(j,new T.Vector3())
     assert(pt.distanceTo(source.getVertexPosition(j,new T.Vector3()))<.00001)
    }
   }
  }
 }
})

test('Both bare hands wrap the tilted steering rim without piercing its core',async()=>{
 const {scene,animations}=await readRig('isol-han')
 const mixer=new T.AnimationMixer(scene)
 mixer.clipAction(animations.find(c=>c.name==='Drive')!).play()
 mixer.setTime(.24)
 scene.updateMatrixWorld(true)
 // Match build_vehicles.py in seat-relative glTF metres.
 const hub=new T.Vector3(0,.932+.340,-.515),v=new T.Vector3()
 const contacts=new Map<string,number>()
 let minimum=Infinity
 scene.traverse(mesh=>{
  if(!(mesh instanceof T.SkinnedMesh))return
  const {skinIndex:joints,skinWeight:weights}=mesh.geometry.attributes
  for(let i=0;i<weights.count;i++){
   for(let j=0;j<4;j++){
    if(weights.getComponent(i,j)<.5)continue
    const name=mesh.skeleton.bones[joints.getComponent(i,j)].name
    if(!/^(Hand|Digits|Tips|Thumb)[LR]$/.test(name))continue
    mesh.getVertexPosition(i,v).applyMatrix4(mesh.matrixWorld).sub(hub)
    const depth=-v.y*Math.sin(Math.PI/9)-v.z*Math.cos(Math.PI/9)
    const height=v.y*Math.cos(Math.PI/9)-v.z*Math.sin(Math.PI/9)
    const gap=Math.hypot(Math.hypot(v.x,height)-.176,depth)-.0175
    minimum=Math.min(minimum,gap)
    if(Math.abs(gap)<.002)contacts.set(name,(contacts.get(name)||0)+1)
   }
  }
 })
 assert(minimum>-.001,'steering penetration '+minimum)
 for(const side of ['L','R'])for(const bone of ['Hand','Digits','Tips','Thumb'])
  assert((contacts.get(bone+side)||0)>15,bone+side+' has no grip')
})
