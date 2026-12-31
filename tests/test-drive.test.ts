import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {readRig} from '../tools/read-rig'
import {fleet,vehicleById} from '../src/fleet'
import {columnAxis,driverPosition,prepareRoadAsset,rimTilt,roadCars} from '../src/view/road-pack'
import {DriverGrip} from '../src/view/grip'
import type {ActorView,CarView} from '../src/view/assets'
import {STEERING_LIMIT} from '../src/drive'

test('All ten steering controls bind both hands on a graded road through a reversal',async()=>{
 const hero=prepareRoadAsset(await readRig('ro/han_isol'),'han_isol')
 const skin=hero.scene,mixer=new T.AnimationMixer(skin)
 const actions=new Map(hero.animations.map(c=>[c.name,mixer.clipAction(c)]))
 const grip=new DriverGrip({skin,mixer,actions} as ActorView)
 assert.equal(new Set(fleet.map(v=>v.physics)).size,10)
 assert.equal(vehicleById('unknown'),undefined)
 for(const spec of fleet){
  const {id}=spec,scooter=id==='scooter'
  const root=prepareRoadAsset(await readRig('ro/'+id,undefined,true,true),id).scene
  root.position.set(1344,3.2,-16)
  root.rotation.set(.045,1.73,-.031,'YXZ')
  const steering=root.getObjectByName('steering')!
  assert.ok(steering.children.length>=4)
  root.add(skin)
  driverPosition(spec,steering,skin.position)
  const car={root,steering,angle:0,scooter} as CarView
  mixer.stopAllAction()
  actions.get(scooter?'Scooter':'Drive')!.reset().play()
  for(const turn of [0,-.5,-1,-.25,.25,1,.5,0]){
   car.angle=turn*STEERING_LIMIT
   if(scooter)steering.rotation.y=-turn*.34
   else steering.quaternion.setFromAxisAngle(columnAxis,car.angle)
   mixer.update(1/30)
   grip.pose(car)
   const inv=steering.matrixWorld.clone()
   if(!scooter)inv.multiply(new T.Matrix4().makeRotationX(-rimTilt))
   inv.invert()
   for(const side of ['L','R']){
    const joint=(key:string)=>skin.getObjectByName(key+side)!
    const point=(key:string)=>joint(key).getWorldPosition(new T.Vector3()).applyMatrix4(inv)
    const p=point('Digits'),sign=side==='L'?-1:1
    const info=[id,turn,side,p.toArray()].join(' ')
    if(scooter)assert.ok(p.distanceTo(new T.Vector3(sign*.296,.036,.06))<.003,info)
    else{
     assert.ok(Math.abs(p.x-sign*.205)<.003&&Math.abs(p.z+.008)<.002,info)
     assert.ok(p.y>.004&&p.y<.026,info)
     for(const i of [2,3,4,5]){
      const bend=point('finger'+i+'_2_'),end=point(i===3?'Tips':'finger'+i+'_3_')
      assert.ok(bend.z<-.009&&bend.z>-.047,info+' '+i+' bend '+bend.toArray())
      assert.ok(Math.hypot(end.x,end.y)<.192,info+' '+i+' tip '+end.toArray())
     }
     assert.ok(point('finger1_2_').z>.006,info)
    }
    for(const [a,b] of [['Arm','Forearm'],['Forearm','Hand'],['Hand','Digits']])
     assert.ok(Math.abs(point(a).distanceTo(point(b))-joint(b).position.length())<1e-6,info)
   }
   grip.restore()
  }
 }
})

test('Distant traffic preserves each GLB silhouette with a bounded drawing cost',async()=>{
 const {scene}=await readRig('ro/distance',undefined,true,true)
 for(const id of roadCars){
  const body=scene.getObjectByName('far_'+id)!
  const box=new T.Box3().setFromObject(body),size=box.getSize(new T.Vector3()),spec=vehicleById(id)!
  assert.ok(Math.abs(size.z-spec.l)<.38,id+' '+size.toArray())
  assert.ok(size.y>.9&&box.min.y<.055,id)
  let count=0,faces=0
  body.traverse(m=>{
   if(m instanceof T.Mesh){count++;faces+=m.geometry.index.count/3}
  })
  assert.equal(count,2)
  assert.ok(faces>800&&faces<2200,id)
 }
})

test('The actual WASM bus and scooter can accelerate, leave the cab and reboard',async()=>{
 const {Game}=await import('../src/game')
 const {city}=await import('../tools/driver')
 const {defaults}=await import('../src/state')
 const {neutral}=await import('../src/controls')
 const {readFile}=await import('node:fs/promises')
 const wasm=await WebAssembly.compile(await readFile('public/drive.wasm'))
 for(const id of ['bus','scooter']){
  const spec=vehicleById(id)!
  const game=new Game(city,await WebAssembly.instantiate(wasm),{...defaults(),stage:10,kind:spec.kind},undefined,spec)
  game.teleport(game.spawnAt(1344))
  const f=neutral()
  f.throttle=1
  for(let i=0;i<78;i++)game.tick(f)
  assert.ok(game.car.speed>1)
  game.teleport(game.spawnAt(1344))
  for(const outside of [true,false]){
   const frame=neutral()
   frame.tap.add('enter');game.tick(frame)
   frame.tap.clear()
   for(let i=0;i<160;i++)game.tick(frame)
   assert.equal(game.walking,outside,id)
   assert.equal(game.car.spec?.id,id)
  }
 }
})
