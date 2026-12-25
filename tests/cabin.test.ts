import test from 'node:test'
import assert from 'node:assert/strict'
import {readRig} from '../tools/read-rig'
import * as T from 'three'
import {freshGame} from '../tools/driver'
import {neutral} from '../src/controls'
import {copyState} from '../src/state'
import {cockpitActive,inCabin} from '../src/view/pilot'
import {DriverGrip} from '../src/view/grip'
import type {ActorView,CarView} from '../src/view/assets'
import {CARS} from '../src/drive'

test('the fourth view is saved, clamps a long drag and releases for exit and rear view',async()=>{
 const g=await freshGame(),f=neutral()
 f.tap.add('camera')
 for(const n of [1,2,3]){
  g.tick(f);assert.equal(g.state.settings.view,n)
 }
 assert.equal(copyState(g.state).settings.view,3)
 f.tap.clear()
 f.lookX=40
 for(let i=0;i<120;i++)g.tick(f)
 assert.equal(g.camLook,-1.47)
 assert(cockpitActive(g))
 f.back=true;g.tick(f);assert(!cockpitActive(g))
 f.back=false;g.tick(f)
 const cam=new T.PerspectiveCamera()
 for(const aspect of [390/844,844/390,16/9]){
  cam.aspect=aspect
  inCabin(g,cam)
  assert.equal(cam.near,.158)
  assert.ok(cam.fov>=60&&cam.fov<=95)
  assert.ok(cam.position.y-g.car.y>1)
 }
 f.tap.add('camera')
 g.tick(f);assert.equal(g.state.settings.view,0)
 g.state.settings.view=3
 f.tap.clear();f.tap.add('enter')
 g.tick(f);assert(!cockpitActive(g))
 for(let i=0;i<80;i++)g.tick(neutral())
 assert(g.walking&&!cockpitActive(g))
})

test('both wrists follow the tilted wheel at full lock, with no cumulative drift',async()=>{
 const rig=await readRig('isol','Drive',false)
 const person={skin:rig.scene} as ActorView
 const mixer=new T.AnimationMixer(person.skin)
 mixer.clipAction(rig.animations[0]).play()
 const grip=new DriverGrip(person)
 const root=new T.Group(),steering=new T.Group()
 root.add(person.skin,steering)
 const car={root,steering,angle:0} as CarView
 const wrists=['HandL','HandR'].map(name=>person.skin.getObjectByName(name)!)
 const points=()=>wrists.map(n=>root.worldToLocal(n.getWorldPosition(new T.Vector3())))
 const axis=new T.Vector3(0,-Math.sin(Math.PI/9),-Math.cos(Math.PI/9))
 for(const {seat:[x,y,z]} of CARS){
  grip.restore()
  person.skin.position.set(x,y-.932,z)
  root.position.set(1451.72,11.71,-102.46)
  root.rotation.set(.052,1.61,-.06,'YXZ')
  steering.position.set(x,y+.34,z-.515)
  mixer.update(1/60);root.updateMatrixWorld()
  const rest=points()
  for(let i=0;i<=300;i++){
   grip.restore();mixer.update(1/60)
   car.angle=.93*Math.sin(i*Math.PI/50)
   steering.quaternion.setFromAxisAngle(axis,car.angle)
   grip.pose(car)
   const now=points()
   now.forEach((p,k)=>{
    const target=rest[k].clone().sub(steering.position).applyQuaternion(steering.quaternion).add(steering.position)
    assert.ok(p.distanceTo(target)<.0001)
   })
  }
 }
})

import {Seatbelt} from '../src/view/restraint'
import endpoints from '../src/view/restraint.json'

test('fitted 48 mm shoulder and lap straps move to the correct seat, retain their width and unbuckle on exit',()=>{
 const b=new Seatbelt()
 const row=16
 for(let i=0;i<3;i++){
  const parent=new T.Group()
  b.buckle(parent,i,true)
  assert.equal(b.parent,parent)
  assert.deepEqual(b.position.toArray(),Array.from(CARS[i].seat))
  const g=b.geometry,p=g.getAttribute('position'),normal=g.getAttribute('normal')
  const at=(j:number)=>new T.Vector3().fromBufferAttribute(p,j)
  const mid=(j:number)=>at(j).lerp(at(j+row-1),.5)
  assert.ok(mid(0).distanceTo(new T.Vector3().fromArray(endpoints.upper[i]).multiplyScalar(.001))<.001)
  const latch=mid(endpoints.sash.length*4*row)
  assert.ok(latch.distanceTo(new T.Vector3(.254,.059,0))<.001)
  for(let j=0;j<p.count;j+=row){
   assert.ok(Math.abs(at(j).distanceTo(at(j+row-1))-.048)<.00001)
   assert.ok(new T.Vector3().fromBufferAttribute(normal,j).length()>.9999)
  }
  b.buckle(parent,i,false)
  assert(!b.visible)
 }
})

test('the left wrist reaches each reader on a banked bus without changing the source gait',async()=>{
 const rig=await readRig('isol','Walk',false)
 const person={skin:rig.scene} as ActorView
 const mixer=new T.AnimationMixer(person.skin)
 mixer.clipAction(rig.animations[0]).play()
 const grip=new DriverGrip(person)
 const bus=new T.Group(),root=new T.Group()
 bus.position.set(1211.67,34,-21.1)
 bus.rotation.set(.087,1.574,.064,'YXZ')
 bus.add(root);root.add(person.skin)
 const wrist=person.skin.getObjectByName('HandL')!
 const finger=person.skin.getObjectByName('DigitsL')!
 const right=person.skin.getObjectByName('HandR')!
 const vec=(n:T.Object3D)=>bus.worldToLocal(n.getWorldPosition(new T.Vector3()))
 for(const entering of [true,false]){
  const s=entering?1:-1,q=entering?1.527:4.63
  const target=new T.Vector3(.912+s*.146,1.437,q-5.47)
  root.position.set(entering?1.148:.718,.377,entering?-4.48:-.218)
  root.rotation.y=s*Math.PI/2
  for(let j=0;j<60;j++){
   mixer.update(1/60)
   bus.updateMatrixWorld()
   const base=vec(wrist),untouched=vec(right)
   grip.tapReader(root,bus,entering,1)
   const actual=vec(wrist),delta=vec(finger).sub(actual).normalize()
   assert(actual.distanceTo(target)<.003,actual.distanceTo(target).toString())
   assert(delta.y>.985)
   assert(vec(right).distanceTo(untouched)<1.e-7)
   grip.restore()
   assert(vec(wrist).distanceTo(base)<1.e-6)
  }
 }
})
