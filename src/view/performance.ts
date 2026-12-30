import * as T from 'three'
import {clone} from 'three/addons/utils/SkeletonUtils.js'
import type {GLTF} from 'three/addons/loaders/GLTFLoader.js'
import {fitMotion,restPitch} from './stance'

// Work in the two rigs' common, forward-facing space. A local rotation
// copied verbatim would send an A-pose arm across a vertical rest arm.
function transfer(source:T.Group,target:T.Group,mixamo:boolean){
 const root=clone(source)
 if(mixamo)root.rotation.y=Math.PI
 root.updateMatrixWorld(true)
 target.updateMatrixWorld(true)
 const mixer=new T.AnimationMixer(root)
 const names:Record<string,string>={Hips:'Hips',Waist:'Spine',Chest:'Spine2',Neck:'Neck',Head:'Head'}
 const aim:Record<string,string>={}
 for(const side of ['L','R']){
  const prefix=side==='L'?'Left':'Right'
  for(const [joint,key] of Object.entries({Clavicle:'Shoulder',Arm:'Arm',Forearm:'ForeArm',Hand:'Hand',Digits:'HandMiddle1',Thigh:'UpLeg',Calf:'Leg',Foot:'Foot',Sole:'ToeBase'})){
   names[joint+side]=prefix+key
  }
  for(const [a,b] of Object.entries({Arm:'Forearm',Forearm:'Hand',Hand:'Digits',Thigh:'Calf',Calf:'Foot',Foot:'Sole'}))aim[a+side]=b+side
 }
 const src=(k:string)=>root.getObjectByName(mixamo?'mixamorig'+names[k]:k)!
 const dst=(k:string)=>target.getObjectByName(k)!
 const world=(o:T.Object3D)=>new T.Vector3().setFromMatrixPosition(o.matrixWorld)
 const axis=(bone:T.Object3D,end:T.Object3D)=>world(end).sub(world(bone)).normalize()
 const corrections=new Map<string,T.Quaternion>()
 const joints=Object.keys(names).filter(key=>!key.startsWith('Digits')&&
  (!mixamo||!/^(Thigh|Calf|Foot|Sole)/.test(key))).map(key=>{
   const from=src(key),to=dst(key)
   const offset=from.getWorldQuaternion(new T.Quaternion()).invert()
   if(aim[key])offset.multiply(new T.Quaternion().setFromUnitVectors(axis(to,dst(aim[key])),axis(from,src(aim[key]))))
   corrections.set(key,offset)
   return {key,from,parent:to.parent!.name,offset,world:new T.Quaternion()}
  })
 const poses=new Map(joints.map(j=>[j.key,j.world]))
 const hip=src('Hips'),lift=dst('Hips').position.y-hip.position.y
 const local=new T.Quaternion(),rotation=new T.Matrix4()
 function bake(clip:T.AnimationClip){
  const samples=Math.max(1,Math.ceil(clip.duration*24))
  const times=Float32Array.from({length:samples+1},(_,i)=>i*clip.duration/samples)
  const tracks=joints.map(j=>new T.QuaternionKeyframeTrack(j.key+'.quaternion',times,new Float32Array(times.length*4)))
  const position=new T.VectorKeyframeTrack('Hips.position',times,new Float32Array(times.length*3))
  const action=mixer.clipAction(clip).reset().setLoop(T.LoopOnce,1).play()
  action.clampWhenFinished=true
  for(let i=0;i<times.length;i++){
   mixer.setTime(times[i]);root.updateMatrixWorld(true)
   for(const j of joints)j.world.setFromRotationMatrix(rotation.extractRotation(j.from.matrixWorld)).multiply(j.offset)
   for(let k=0;k<joints.length;k++){
    const j=joints[k],parent=poses.get(j.parent)
    if(parent)local.copy(parent).invert().multiply(j.world)
    else local.copy(j.world)
    local.normalize().toArray(tracks[k].values,i*4)
   }
   if(!mixamo){
    hip.position.toArray(position.values,i*3)
    position.values[i*3+1]+=lift
   }
  }
  action.stop()
  return new T.AnimationClip(clip.name,clip.duration,mixamo?tracks:[...tracks,position])
 }
 // Cups and the cane are rigid objects weighted to one hand. Transform the
 // original vertices into the new palm's bind frame, then bind to its bone.
 function attach(){
  const body=target.getObjectByProperty('isSkinnedMesh',true) as T.SkinnedMesh
  source.updateMatrixWorld(true)
  source.traverse(o=>{
   if(!(o instanceof T.SkinnedMesh)||!/^(Coffee[LR]|Cane_)/.test(o.name))return
   const key=o.name==='CoffeeL'?'HandL':'HandR',palm=dst(key)
   const index=body.skeleton.bones.indexOf(palm as T.Bone)
   if(index<0)throw Error('Missing palm for '+o.name)
   const matrix=palm.matrixWorld.clone()
    .multiply(new T.Matrix4().makeRotationFromQuaternion(corrections.get(key)!.clone().invert()))
    .multiply(source.getObjectByName(key)!.matrixWorld.clone().invert()).multiply(o.matrixWorld)
   const geometry=o.geometry.clone().applyMatrix4(matrix)
   const weights=geometry.getAttribute('skinWeight'),bones=geometry.getAttribute('skinIndex')
   for(let i=0;i<weights.count;i++){
    weights.setXYZW(i,1,0,0,0);bones.setXYZW(i,index,0,0,0)
   }
   const prop=new T.SkinnedMesh(geometry,o.material)
   prop.name=o.name
   prop.bind(body.skeleton,new T.Matrix4())
   target.add(prop)
  })
 }
 return {bake,attach}
}

// Reuse a single transfer per shared skeleton and clip. All 15 supplied
// characters share the body joints. Fingers keep their own rest transforms.
const libraries=new WeakMap<GLTF,Map<string,T.AnimationClip>>()
export function gesture(library:GLTF,target:GLTF,name:string){
 let clips=libraries.get(library)
 if(!clips){clips=new Map();libraries.set(library,clips)}
 if(!clips.has(name)){
  const original=library.animations.find(c=>c.name===name)!
  const take=fitMotion(original,restPitch(library.scene))
  const mapped=transfer(library.scene,target.scene,true).bake(take)
  mapped.tracks=mapped.tracks.filter(t=>t.name!=='Hips.quaternion')
  // Retain the feet and weight-bearing stance from the uploaded idle.
  const idle=target.animations.find(c=>c.name==='Idle')!
  for(const t of idle.tracks){
   if(!/^(Thigh|Calf|Foot|Sole|Hips|root)/.test(t.name))continue
   const track=t.clone().scale(mapped.duration/idle.duration)
   mapped.tracks.push(track)
  }
  clips.set(name,mapped)
 }
 return clips.get(name)!
}

const takes:Record<string,string[]>={
 'isol-day':['Carry','Collect','Enjoy','Hold','Salute','Serve'],
 minseo:['Accept','Answer','Board','Enjoying','Idle','Walk'],
 'dawn-rider':['Pedal']
}
export function episodeActor(id:string,source:GLTF,actor:GLTF){
 const scene=clone(actor.scene) as T.Group
 const mapper=transfer(source.scene,scene,false)
 const animations=actor.animations.filter(c=>!takes[id].includes(c.name))
 for(const name of takes[id])animations.push(mapper.bake(source.animations.find(c=>c.name===name)!))
 mapper.attach()
 return {...actor,scene,animations}
}
