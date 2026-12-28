import assert from 'node:assert/strict'
import test from 'node:test'
import * as T from 'three'
import {readRig} from '../tools/read-rig'
import {alignHan,centreJoints} from '../src/view/han-alignment'
import {releaseYoke} from '../src/view/han-yoke'
import {shapeHan} from '../src/view/han-form'
import {DriverGrip} from '../src/view/grip'
import type {ActorView} from '../src/view/assets'

test('The head follows the trunk without extending a link or changing the foot path',async()=>{
 const {scene,animations}=await readRig('isol-han')
 const mixer=new T.AnimationMixer(scene)
 const node=(name:string)=>scene.getObjectByName(name)!
 const point=(name:string)=>node(name).getWorldPosition(new T.Vector3())
 const chain=['Waist','Chest','Neck','Head',...['Arm','Forearm','Hand','Thigh','Calf','Foot'].flatMap(n=>[n+'L',n+'R'])]
 const lengths=chain.map(key=>node(key).position.length())
 const sample=(clip:T.AnimationClip)=>{
  const action=mixer.clipAction(clip).reset().play()
  const frames=Array.from({length:40},(_,i)=>{
   mixer.setTime(i/40*clip.duration)
   scene.updateMatrixWorld(true)
   for(const [k,name] of chain.entries()){
    const parent=node(name).parent!.getWorldPosition(new T.Vector3())
    assert.ok(Math.abs(parent.distanceTo(point(name))-lengths[k])<1e-5,name)
   }
   return {
    offset:point('Neck').z-point('Head').z,
    gaze:new T.Vector3(0,0,-1).transformDirection(node('Head').matrixWorld),
    chest:point('Chest').x,hips:point('Hips').x,
    feet:[point('FootL'),point('FootR')]
   }
  })
  action.stop()
  return frames
 }
 for(const a of animations){
  const original=sample(a),posed=a.clone()
  alignHan(posed)
  const updated=sample(posed)
  let before=0,after=0,shift=0
  for(const [i,p] of updated.entries()){
   const old=original[i]
   before+=old.offset*25;after+=p.offset*25
   shift+=(p.chest-old.chest)*Math.sign(p.hips)*25
   assert(p.feet.every((foot,j)=>foot.distanceTo(old.feet[j])<1e-6))
   assert(p.gaze.angleTo(old.gaze)<.055)
  }
  console.log(a.name,'mean forward head link (mm)',before.toFixed(2),after.toFixed(2),'loaded side shift',shift.toFixed(2))
  assert(before-after>1&&before-after<12)
  if(['Walk','Run'].includes(a.name))assert(shift>1)
  if(a.name==='Run')assert(after>10)
  if(a.name==='Idle')assert(Math.abs(after)<6)
 }
})

test('Both sleeves and knees are centred around the bone and retain a supported crease',async()=>{
 const {scene,animations}=await readRig('isol-han','Run')
 const mesh=scene.getObjectByName('Han_Isol_1') as T.SkinnedMesh
 const raw=releaseYoke(shapeHan(mesh.geometry))
 mesh.geometry=centreJoints(raw)
 const grip=new DriverGrip({skin:scene} as ActorView)
 const {skinIndex:ids,skinWeight:w,position:p}=mesh.geometry.attributes
 const rig=mesh.skeleton
 const joints=['ForearmL','ForearmR','CalfL','CalfR'].map(key=>{
  const pivot=scene.getObjectByName(key)!.getWorldPosition(new T.Vector3())
  const index=rig.bones.findIndex(b=>b.name==='Support'+key)
  assert(index>0)
  const ring:number[]=[]
  for(let i=0;i<p.count;i++){
   if(ids.getZ(i)!==index||w.getZ(i)<.4||Math.abs(p.getY(i)-pivot.y)>.007)continue
   assert(Math.abs(w.getX(i)+w.getY(i)+w.getZ(i)+w.getW(i)-1)<.0001)
   ring.push(i)
  }
  assert(ring.length>5,key)
  const offset=(g:T.BufferGeometry)=>{
   const samples=ring.map(i=>g.attributes.position.getZ(i))
   return 1000*Math.abs((Math.min(...samples)+Math.max(...samples))*.5-pivot.z)
  }
  console.log(key,'bind section depth mismatch (mm)',offset(raw),offset(mesh.geometry))
  assert(offset(mesh.geometry)<12&&offset(mesh.geometry)<offset(raw)*.5)
  const v=new T.Vector3()
  const radius=ring.map(i=>v.fromBufferAttribute(p,i).distanceTo(pivot))
  return {key,ring,radius}
 })
 const mixer=new T.AnimationMixer(scene)
 alignHan(animations[0])
 mixer.clipAction(animations[0]).play()
 const v=new T.Vector3()
 for(let frame=0;frame<40;frame++){
  mixer.setTime(animations[0].duration*frame/40)
  grip.support!()
  scene.updateMatrixWorld(true)
  for(const {key,ring,radius} of joints){
   const pivot=scene.getObjectByName(key)!.getWorldPosition(new T.Vector3())
   const ratio=ring.map((i,j)=>mesh.getVertexPosition(i,v).applyMatrix4(mesh.matrixWorld).distanceTo(pivot)/radius[j])
   assert(Math.min(...ratio)>.70&&Math.max(...ratio)<1.02,key+' '+Math.min(...ratio)+' '+Math.max(...ratio))
  }
 }
})

test('A stale startup frame cannot reverse neck damping or delay the first steering tick',async()=>{
 const {Attention}=await import('../src/view/attention')
 const {frameSeconds}=await import('../src/math')
 const {scene,animations}=await readRig('isol-han','Drive')
 alignHan(animations[0])
 const mixer=new T.AnimationMixer(scene)
 mixer.clipAction(animations[0]).play()
 const attention=new Attention(scene),head=scene.getObjectByName('Head')!
 let last=6500,budget=0
 const gaze=new T.Vector3()
 for(const now of [133,6472,6500,6520,6537,9630]){
  const dt=frameSeconds(now,last)
  last=Math.max(last,now)
  assert(dt>=0&&dt<=.12)
  budget+=dt
  if(now<=6500)assert.equal(budget,0)
  if(now===6520)assert(budget>=1/60)
  attention.restore()
  mixer.update(dt)
  attention.drive(dt,{},.93,budget,false)
  scene.updateMatrixWorld(true)
  assert(gaze.set(0,0,-1).transformDirection(head.matrixWorld).z<-.95)
 }
 assert.equal(frameSeconds(9500,5000,.05),.05)
})
