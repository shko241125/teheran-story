import assert from 'node:assert/strict'
import test from 'node:test'
import * as T from 'three'
import {readRig} from '../tools/read-rig'
import {DriverGrip} from '../src/view/grip'
import type {ActorView,CarView} from '../src/view/assets'

test('Both wrists track the wheel at the knuckles without a kink or dismount offset',async()=>{
 const {scene:skin,animations}=await readRig('isol-han','Drive')
 const root=new T.Group(),steering=new T.Group()
 const grip=new DriverGrip({skin} as ActorView)
 const car={root,steering,angle:0} as CarView
 const axis=new T.Vector3(0,-Math.sin(Math.PI/9),-Math.cos(Math.PI/9))
 root.add(skin,steering)
 root.position.set(1124.2,2.68,-6)
 root.rotation.set(.07,1.18,-.11)
 steering.position.set(0,1.272,-.515)
 const mixer=new T.AnimationMixer(skin)
 mixer.clipAction(animations[0]).play()
 const point=(name:string)=>skin.getObjectByName(name)!.getWorldPosition(new T.Vector3())
 let min=180,max=0,miss=0
 const sides=['L','R'],last=new Map<string,T.Vector3>()
 for(let i=0;i<=144;i++){
  grip.restore()
  mixer.update(1/60)
  car.angle=.93*Math.sin(Math.PI*i/72)
  steering.quaternion.identity()
  root.updateMatrixWorld(true)
  const original=sides.map(s=>['Arm','Forearm','Hand','Digits','Tips'].map(k=>point(k+s)))
  const contact=original.map(p=>[p[3],p[4]].map(v=>steering.worldToLocal(v.clone())))
  steering.quaternion.setFromAxisAngle(axis,car.angle)
  grip.pose(car)
  for(const [j,s] of sides.entries()){
   const [a,e,w,k,t]=['Arm','Forearm','Hand','Digits','Tips'].map(v=>point(v+s))
   const angle=T.MathUtils.radToDeg(w.clone().sub(e).angleTo(k.clone().sub(w)))
   min=Math.min(min,angle);max=Math.max(max,angle)
   const before=original[j]
   for(const [u,v,n] of [[a,e,0],[e,w,1],[w,k,2]] as const)
    assert(Math.abs(u.distanceTo(v)-before[n].distanceTo(before[n+1]))<.00001)
   for(const [n,v] of [k,t].entries())miss=Math.max(miss,v.distanceTo(steering.localToWorld(contact[j][n])))
   if(last.has(s))assert(w.distanceTo(last.get(s)!)<.014,'no abrupt wrist snap on steering reversal')
   last.set(s,w)
  }
  grip.restore()
  for(const [j,s] of sides.entries()){
   assert(point('Hand'+s).distanceTo(original[j][2])<1e-6)
   assert(point('Tips'+s).distanceTo(original[j][4])<1e-6)
  }
 }
 console.log({min,max,miss})
 assert(min<5&&max<10,'allow neutral through centre and bound the full sweep')
 assert(miss<.0001)
})

test('Grasp blends reversibly before the seated rig is attached to the car',async()=>{
 const {scene:skin,animations}=await readRig('isol-han','Drive')
 const root=new T.Group(),steering=new T.Group()
 const grip=new DriverGrip({skin} as ActorView)
 const car={root,steering,angle:0} as CarView
 root.add(steering)
 steering.position.set(0,1.272,-.515)
 const mixer=new T.AnimationMixer(skin)
 mixer.clipAction(animations[0]).play()
 mixer.setTime(.25)
 const sample=()=>skin.getObjectByName('HandR')!.getWorldPosition(new T.Vector3())
 const start=sample(),track:T.Vector3[]=[]
 for(let i=0;i<=32;i++){
  grip.restore()
  const step=Math.min(i,32-i)
  grip.transfer(car,skin,.84+.01*step)
  const p=sample()
  if(i)assert(p.distanceTo(track[i-1])<.005)
  if(i>=16&&i<32)assert(p.distanceTo(start)>.0001)
  if(i>16)assert(p.distanceTo(track[step])<1e-7)
  track.push(p)
 }
 assert(start.distanceTo(track[0])<1e-7)
 assert(start.distanceTo(track[16])>.01)
 grip.restore()
 root.add(skin)
 grip.pose(car)
 assert(track[16].distanceTo(sample())<1e-6)
})
