import assert from 'node:assert/strict'
import test from 'node:test'
import * as T from 'three'
import {readRig} from '../tools/read-rig'
import {DriverGrip} from '../src/view/grip'
import type {ActorView,CarView} from '../src/view/assets'
import {STEERING_LIMIT} from '../src/drive'

test('Grip decomposes wrist bend, rolls the forearm and keeps the third metacarpal aligned',async()=>{
 const {scene:skin,animations}=await readRig('isol-han','Drive')
 const mesh=skin.getObjectByName('Han_Isol_2') as T.SkinnedMesh
 const root=new T.Group(),steering=new T.Group(),car={root,steering,angle:0} as CarView
 root.add(steering,skin)
 root.rotation.set(.09,1.4,-.07)
 steering.position.set(0,1.272,-.515)
 const stress=new T.Vector4()
 const grip=new DriverGrip({skin,gripLoad:stress} as ActorView)
 const mixer=new T.AnimationMixer(skin)
 mixer.clipAction(animations[0]).play()
 const axis=new T.Vector3(0,-Math.sin(Math.PI/9),-Math.cos(Math.PI/9))
 const p=mesh.geometry.attributes.position
 const landmark=(x:number,y:number,z:number)=>{
  const target=new T.Vector3(x,y,z).multiplyScalar(.001)
  let id=-1,min=.006
  for(let i=0;i<p.count;i++){
   const distance=new T.Vector3().fromBufferAttribute(p,i).distanceTo(target)
   if(distance<min){id=i;min=distance}
  }
  assert(id>=0)
  return ()=>mesh.getVertexPosition(id,new T.Vector3()).applyMatrix4(mesh.matrixWorld)
 }
 const hands=['L','R'].map((name,j)=>{
  const sign=j?1:-1
  const hand=skin.getObjectByName('Hand'+name)!,arm=skin.getObjectByName('Forearm'+name)!
  const direction=(b:T.Object3D,x:number,y:number,z:number)=>{
   const matrix=mesh.skeleton.boneInverses[mesh.skeleton.bones.indexOf(b as T.Bone)]
   return new T.Vector3(x,y,z).transformDirection(matrix).transformDirection(b.matrixWorld)
  }
  const wrist=landmark(sign*257,824,-17),knuckle=landmark(sign*256,766,-30)
  return ()=>{
   const line=hand.getWorldPosition(new T.Vector3()).sub(arm.getWorldPosition(new T.Vector3())).normalize()
   const dorsal=direction(hand,sign,0,0)
   const sagittal=Math.abs(Math.asin(line.dot(dorsal)))
   const lateral=Math.abs(Math.asin(line.dot(direction(hand,0,0,-1))))
   const roll=dorsal.projectOnPlane(line).angleTo(direction(arm,sign,0,0).projectOnPlane(line))
   const surface=knuckle().sub(wrist()).angleTo(line)
   return [sagittal,lateral,roll,surface].map(T.MathUtils.radToDeg)
  }
 })
 const peak=[0,0,0,0]
 let lag=0
 for(let i=0;i<=96;i++){
  grip.restore()
  mixer.setTime(i/60)
  car.angle=STEERING_LIMIT*Math.tanh(4*Math.sin(i*Math.PI/24))/Math.tanh(4)
  steering.quaternion.setFromAxisAngle(axis,car.angle)
  root.updateMatrixWorld(true)
  grip.pose(car,1/60)
  root.updateMatrixWorld(true)
  for(const hand of hands)hand().forEach((value,j)=>peak[j]=Math.max(peak[j],value))
  const keys=mesh.morphTargetDictionary!,m=mesh.morphTargetInfluences!
  lag=Math.max(lag,Math.abs(m[keys.CurlL]-m[keys.WrapL]))
 }
 console.log('Wrist maxima in degrees [flexion/extension, deviation, axial, dorsal surface]',peak,'curl lag',lag)
 assert(peak[0]<10&&peak[1]<10&&peak[2]<.01&&peak[3]<12)
 assert(lag>.08&&lag<.6)
 grip.restore();grip.release()
 assert.equal(stress.length(),0)
})
