import assert from 'node:assert/strict'
import test from 'node:test'
import * as T from 'three'
import {readRig} from '../tools/read-rig'
import {advanceStride} from '../src/stride'
import {ActorView} from '../src/view/assets'
import {alignHan,centreJoints} from '../src/view/han-alignment'
import {releaseYoke} from '../src/view/han-yoke'
import {shapeHan} from '../src/view/han-form'
import {DriverGrip} from '../src/view/grip'
import {bindDualSkin} from '../src/view/dual-skin'
import {Locomotion} from '../src/view/locomotion'
import {MotionStudy} from '../src/view/motion-study'

test('Dual quaternions follow the short arc across a sign flip, even far from the origin',()=>{
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute([0,.45,0,0,1.54,0],3))
 g.setAttribute('skinIndex',new T.Uint16BufferAttribute([0,1,0,0,0,1,0,0],4))
 g.setAttribute('skinWeight',new T.Float32BufferAttribute([.5,.5,0,0,.5,.5,0,0],4))
 const mesh=new T.SkinnedMesh(g,new T.MeshStandardMaterial())
 const bones=[new T.Bone(),new T.Bone()]
 mesh.add(...bones)
 mesh.bind(new T.Skeleton(bones))
 bindDualSkin(mesh,bones,mesh.skeleton.boneInverses)
 assert.equal(g.attributes.rigidWeight.getX(0),1)
 assert.equal(g.attributes.rigidWeight.getX(1),0)
 const delta=new T.Vector3(.018,-.026,.14)
 for(const [i,b] of bones.entries()){
  b.rotation.x=T.MathUtils.degToRad(-119-i*2)
  b.position.copy(delta)
 }
 const expected=new T.Vector3(0,.45,0).applyAxisAngle(new T.Vector3(1,0,0),-2*Math.PI/3).add(delta)
 for(const x of [0,-1179,1353]){
  mesh.position.set(x,35,62)
  mesh.rotation.y=x*.002
  mesh.updateMatrixWorld(true)
  mesh.skeleton.update()
  const a=mesh.getVertexPosition(0,new T.Vector3())
  assert(a.distanceTo(expected)<1e-6)
  const face=mesh.getVertexPosition(1,new T.Vector3())
  const raw=new T.Vector3().fromBufferAttribute(g.attributes.position,1)
  assert(face.distanceTo(T.SkinnedMesh.prototype.applyBoneTransform.call(mesh,1,raw))<1e-7)
 }
})

test('The four support rings retain their flexed radii better than linear skinning',async()=>{
 const {scene,animations}=await readRig('isol-han','Run')
 const mesh=scene.getObjectByName('Han_Isol_1') as T.SkinnedMesh
 mesh.geometry=centreJoints(releaseYoke(shapeHan(mesh.geometry)))
 const grip=new DriverGrip({skin:scene} as ActorView)
 const {skinIndex:ids,skinWeight:w,position:p,rigidWeight:mask}=mesh.geometry.attributes
 const mixer=new T.AnimationMixer(scene),v=new T.Vector3()
 const rings=['ForearmL','ForearmR','CalfL','CalfR'].map(name=>{
  const joint=scene.getObjectByName(name)!
  const centre=joint.getWorldPosition(new T.Vector3())
  const slot=mesh.skeleton.bones.findIndex(b=>b.name==='Support'+name)
  const samples=[]
  for(let i=0;i<p.count;i++){
   if(ids.getZ(i)!==slot||w.getZ(i)<.4||Math.abs(p.getY(i)-centre.y)>.007)continue
   assert(mask.getX(i)>.7)
   samples.push({i,r:v.fromBufferAttribute(p,i).distanceTo(centre)})
  }
  assert(samples.length>5)
  return {joint,samples,centre,before:1,after:1}
 })
 alignHan(animations[0])
 mixer.clipAction(animations[0]).play()
 for(let j=0;j<60;j++){
  mixer.setTime(j*animations[0].duration/60)
  grip.support!()
  scene.updateMatrixWorld(true)
  for(const obj of rings){
   const {samples,joint,centre}=obj
   joint.getWorldPosition(centre)
   for(const {i,r} of samples){
    v.fromBufferAttribute(p,i)
    T.SkinnedMesh.prototype.applyBoneTransform.call(mesh,i,v)
    obj.before=Math.min(obj.before,v.applyMatrix4(mesh.matrixWorld).distanceTo(centre)/r)
    mesh.getVertexPosition(i,v)
    const ratio=v.applyMatrix4(mesh.matrixWorld).distanceTo(centre)/r
    assert(ratio<1.025)
    obj.after=Math.min(obj.after,ratio)
   }
  }
 }
 for(const {joint,samples,before,after} of rings){
  console.log(joint.name,samples.length,'minimum radius ratio',before,after)
  assert(after>before+.02)
 }
})

async function hero(){
 const {scene,animations}=await readRig('isol-han',undefined,false)
 const actor=Object.create(ActorView.prototype) as ActorView
 actor.root=new T.Group()
 actor.skin=scene
 actor.root.add(scene)
 actor.mixer=new T.AnimationMixer(scene)
 actor.actions=new Map(animations.map(clip=>{
  alignHan(clip)
  return [clip.name,actor.mixer.clipAction(clip)]
 }))
 actor.shadow=new T.Mesh()
 return actor
}

test('Walk and sprint releases transfer load, settle and leave the leg lengths unchanged',async()=>{
 const a=await hero()
 const node=(name:string)=>a.skin.getObjectByName(name)!
 const feet=['FootL','FootR'].map(node)
 const legs=['CalfL','CalfR',...feet.map(f=>f.name)].map(node)
 const lengths=legs.map(b=>b.position.length())
 const flat={height:()=>0,surface:()=>0}
 for(const speed of [1.94,5.5])for(const angle of [0,-Math.PI/2,Math.PI/2,Math.PI]){
  const m=new Locomotion(),p={x:0,z:0,yaw:0}
  const g={person:p,time:0,footSpeed:speed,camYaw:0,camPitch:0}
  let back=0,drop=0,gap=1,stop=0,peak=0,turn=0,load=0
  const point=new T.Vector3(),parent=new T.Vector3()
  for(let j=0;j<180;j++){
   g.time=j/60
   const braking=j>=60&&(!angle||j>=108)
   const heading=j<60?0:angle
   const before=p.yaw
   advanceStride(g,braking?0:speed,braking?undefined:heading,1/60)
   if(j===60)turn=Math.abs(p.yaw-before)
   const d=g.footSpeed/60
   if(braking)stop+=d
   p.x-=Math.sin(p.yaw)*d;p.z-=Math.cos(p.yaw)*d
   a.root.position.set(p.x,.014,p.z)
   a.root.rotation.y=p.yaw
   m.restore();m.prepare(a,g);a.mixer.update(1/60)
   const hips=node('Hips').position,pose=hips.clone()
   m.apply(flat)
   gap=Math.min(gap,feet[0].getWorldPosition(point).distanceTo(feet[1].getWorldPosition(parent)))
   for(const [k,b] of legs.entries()){
    const len=b.getWorldPosition(point).distanceTo(b.parent!.getWorldPosition(parent))
    assert(Math.abs(lengths[k]-len)<1e-6)
   }
   peak=Math.max(peak,Math.abs(m.step.cut))
   if(braking){
    drop=Math.max(drop,pose.y-hips.y)
    back=Math.max(back,hips.z-pose.z)
    load=Math.max(load,Math.abs(hips.x-pose.x))
   }
   if(j===179){
    assert.equal(g.footSpeed,0)
    assert(hips.distanceTo(pose)<.003)
    assert(feet.every(f=>Math.abs(f.getWorldPosition(point).y-.105)<.004))
   }
  }
  console.log('pace, turn, first yaw, gap, runout, drop, back, lateral',speed,angle,turn,gap,stop,drop,back,load)
  assert(gap>.095&&back>.005&&drop>.012&&load>.002)
  if(angle)assert(peak>.4&&turn<(speed>5?.065:.26))
  assert(speed>5?stop>.68&&stop<1.3:stop>.12&&stop<.27)
  m.release()
 }
})

test('Pausing the braking replay preserves ground contact and exits without moving the viewer',async()=>{
 const a=await hero(),study=new MotionStudy()
 const ankle=a.skin.getObjectByName('FootL')!
 a.root.position.y=.012
 for(let i=0;i<58;i++)study.sample(a,.05,true)
 const held=ankle.getWorldPosition(new T.Vector3())
 for(let i=0;i<6;i++)study.sample(a,0,true)
 assert(held.distanceTo(ankle.getWorldPosition(new T.Vector3()))<1e-6)
 assert(a.root.position.equals(new T.Vector3(0,.012,0)))
 study.stop(a)
 assert.equal(a.root.rotation.y,0)
})
