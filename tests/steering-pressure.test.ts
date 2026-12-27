import assert from 'node:assert/strict'
import test from 'node:test'
import * as T from 'three'
import {DriverGrip} from '../src/view/grip'
import type {ActorView,CarView} from '../src/view/assets'
import {readRig} from '../tools/read-rig'

async function setup(){
 const {scene:skin,animations}=await readRig('isol-han','Drive')
 const root=new T.Group(),steering=new T.Group(),grip=new DriverGrip({skin} as ActorView)
 const axis=new T.Vector3(0,-Math.sin(Math.PI/9),-Math.cos(Math.PI/9))
 const car={root,steering,angle:0} as CarView
 const mixer=new T.AnimationMixer(skin)
 mixer.clipAction(animations[0]).play()
 root.add(skin,steering)
 steering.position.set(0,1.272,-.515)
 let mesh:T.SkinnedMesh|undefined
 skin.traverse(o=>{
  if(o instanceof T.SkinnedMesh&&o.geometry.morphAttributes.normal?.length)mesh=o
 })
 assert(mesh)
 const step=(angle:number,dt=1/60,quiet=false)=>{
  grip.restore()
  mixer.update(dt)
  car.angle=angle
  steering.quaternion.setFromAxisAngle(axis,angle)
  root.updateMatrixWorld(true)
  grip.pose(car,dt,quiet)
  root.updateMatrixWorld(true)
 }
 return {grip,steering,mesh,step}
}

test('Digit pads follow the steering rim through reversals, and release before walking',async()=>{
 const {grip,steering,mesh,step}=await setup()
 const values=mesh.morphTargetInfluences!
 const {skinWeight,skinIndex}=mesh.geometry.attributes
 const points:{i:number,name:string}[]=[]
 for(let i=0;i<skinIndex.count;i++){
  for(let j=0;j<4;j++){
   if(skinWeight.getComponent(i,j)<.5)continue
   const name=mesh.skeleton.bones[skinIndex.getComponent(i,j)].name
   if(/^(Thumb|Tips|Digits)[LR]$/.test(name))points.push({i,name})
  }
 }
 const local=new T.Matrix4(),p=new T.Vector3()
 let deepest=0,peak=0,least=Infinity
 const home:T.Vector3[]=[]
 for(let n=0;n<=96;n++){
  const angle=.93*Math.sin(n*Math.PI/48)
  step(angle)
  local.copy(steering.matrixWorld).invert().multiply(mesh.matrixWorld)
  const counts=new Map<string,number>()
  if(n%3)continue
  for(const {i,name} of points){
   mesh.getVertexPosition(i,p).applyMatrix4(local)
   if(!n)home[i]=p.clone()
   peak=Math.max(peak,p.distanceTo(home[i]))
   const depth=-p.y*Math.sin(Math.PI/9)-p.z*Math.cos(Math.PI/9)
   const height=p.y*Math.cos(Math.PI/9)-p.z*Math.sin(Math.PI/9)
   const gap=Math.hypot(Math.hypot(p.x,height)-.176,depth)-.0175
   deepest=Math.max(deepest,-gap)
   if(Math.abs(gap)<.002)counts.set(name,(counts.get(name)||0)+1)
  }
  for(const side of ['L','R'])for(const key of ['Thumb','Digits','Tips'])
   least=Math.min(least,counts.get(key+side)??0)
  assert(values.every(v=>v>=0&&v<=1))
 }
 console.log({deepest,peak,least})
 assert(deepest<.001)
 assert(least>=8)
 assert(peak>.002&&peak<.01)
 grip.restore()
 assert(values.every(v=>v===0))
 grip.release()
 step(0)
 assert(values.every(v=>v===0))
})

test('Torque loads opposite hands, scales with elapsed time and settles without overshoot',async()=>{
 const {grip,mesh,step}=await setup()
 const v=mesh.morphTargetInfluences!,d=mesh.morphTargetDictionary!
 const peaks:number[]=[]
 for(const hz of [30,60,120]){
  grip.release()
  const dt=1/hz
  for(let k=0;k<=hz;k++)step(.77*k/hz,dt)
  assert(v[d.CurlR]>v[d.CurlL]&&v[d.RollL]>v[d.RollR])
  peaks.push(v[d.CurlR])
  for(let k=0;k<=hz;k++)step(.77*(1-2*k/hz),dt)
  assert(v[d.CurlL]>v[d.CurlR]&&v[d.RollR]>v[d.RollL])
  for(let k=0;k<hz;k++)step(0,dt)
  assert(v.every(f=>f<.0001))
  step(.6,dt,true)
  step(0,dt,true)
  assert(v.every(f=>f===0))
 }
 assert(Math.max(...peaks)-Math.min(...peaks)<.02)
})
