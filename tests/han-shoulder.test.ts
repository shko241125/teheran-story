import assert from 'node:assert/strict'
import test from 'node:test'
import * as T from 'three'
import {readRig} from '../tools/read-rig'
import {shapeHan} from '../src/view/han-form'
import {DriverGrip} from '../src/view/grip'
import type {ActorView,CarView} from '../src/view/assets'
import {STEERING_LIMIT} from '../src/drive'

test('Both jacket caps descend from the inner shoulder through the full sprint cycle',async()=>{
 const {scene,animations}=await readRig('isol-han','Run')
 const mesh=scene.getObjectByName('Han_Isol_1') as T.SkinnedMesh
 mesh.geometry=shapeHan(mesh.geometry)
 const {position:p}=mesh.geometry.attributes
 const mixer=new T.AnimationMixer(scene)
 mixer.clipAction(animations[0]).play()
 const chest=scene.getObjectByName('Chest')!
 const bind=mesh.skeleton.boneInverses[mesh.skeleton.bones.indexOf(chest)].clone().invert()
 const ids:number[]=[]
 for(let i=0;i<p.count;i++){
  if(Math.abs(p.getX(i))>.108&&p.getY(i)>1.23&&p.getY(i)<1.46)ids.push(i)
 }
 const v=new T.Vector3(),peak=[-Infinity,-Infinity]
 for(let i=0;i<80;i++){
  mixer.setTime(animations[0].duration*i/80)
  scene.updateMatrixWorld(true)
  // Remove torso lean and bob. Compare both sides in the rest frame.
  const local=chest.matrixWorld.clone().invert().premultiply(bind).multiply(mesh.matrixWorld)
  const inner=[0,0],outer=[0,0]
  for(const id of ids){
   mesh.getVertexPosition(id,v).applyMatrix4(local)
   const u=Math.abs(v.x),side=v.x<0?0:1
   if(u>.142&&u<.157)inner[side]=Math.max(inner[side],v.y)
   if(u>.171&&u<.236)outer[side]=Math.max(outer[side],v.y)
  }
  for(let j=0;j<2;j++){
   assert(inner[j]>1.39&&outer[j]>1.38)
   peak[j]=Math.max(peak[j],1000*(outer[j]-inner[j]))
  }
 }
 console.log('Peak sleeve height relative to inner shoulder (mm)',peak)
 assert(peak.every(mm=>mm<0))
})

test('The reaching shoulder advances progressively and the elbow stays soft across centre',async()=>{
 const {scene:skin,animations}=await readRig('isol-han','Drive')
 const root=new T.Group(),steering=new T.Group(),axis=new T.Vector3(0,-Math.sin(Math.PI/9),-Math.cos(Math.PI/9))
 root.add(steering,skin)
 steering.position.set(0,1.272,-.515)
 const grip=new DriverGrip({skin} as ActorView)
 const car={root,steering,angle:0} as CarView
 const mixer=new T.AnimationMixer(skin)
 mixer.clipAction(animations[0]).play()
 for(const side of ['L','R']){
  const sign=side==='L'?1:-1
  const chain=['Clavicle','Arm','Forearm','Hand'].map(k=>skin.getObjectByName(k+side)!)
  const track:T.Vector3[][]=[]
  for(let i=0;i<=96;i++){
   grip.restore()
   mixer.setTime(.25)
   car.angle=sign*STEERING_LIMIT*(i/48-1)
   steering.quaternion.setFromAxisAngle(axis,car.angle)
   grip.pose(car)
   const pose=chain.map(b=>b.getWorldPosition(new T.Vector3()))
   track.push(pose)
   const [collar,shoulder,elbow,wrist]=pose
   assert(Math.abs(collar.distanceTo(shoulder)-.158)<.0001)
   assert(shoulder.distanceTo(wrist)<shoulder.distanceTo(elbow)+elbow.distanceTo(wrist)-.006)
   if(i<2)continue
   for(let j=1;j<4;j++){
    const change=pose[j].clone().addScaledVector(track[i-1][j],-2).add(track[i-2][j])
    assert(change.length()<.0006,'no abrupt change of joint velocity at constant steering rate')
   }
  }
  assert(track[48][1].z-track[96][1].z>.035)
  assert(track[96][1].y-track[0][1].y>.019)
  assert(track[96][2].y-track[0][2].y>.10)
 }
})
