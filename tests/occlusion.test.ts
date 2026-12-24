import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {readRig} from '../tools/read-rig'
import {CARS} from '../src/drive'
import {cache,type CarView} from '../src/view/assets'
import {carShade,trafficShade,SUN_ONLY} from '../src/view/occlusion'

test('all moving shadow parts stay attached to their doors, axles and chassis',async()=>{
 cache.set('shadows',await readRig('shadows'))
 const main=new T.PerspectiveCamera(),sun=new T.DirectionalLight().shadow.camera
 sun.layers.enable(SUN_ONLY)
 for(const kind of [0,1,2]){
  const {scene:visual}=await readRig(CARS[kind].id)
  const parts=['Body','door_L','door_R','wheel_FL','wheel_FR','wheel_RL','wheel_RR'].map(name=>visual.getObjectByName(name)!)
  const [,door,rightDoor,...wheels]=parts
  const car={kind,visual,door,rightDoor,wheels} as unknown as CarView
  carShade(car)
  let area=0
  const hulls=parts.map(p=>{
   const h=p.children.find(c=>c.name.startsWith('Shadow ')) as T.Mesh
   assert.ok(h&&h.castShadow)
   assert.ok(!main.layers.test(h.layers)&&sun.layers.test(h.layers))
   assert.ok(h.geometry.attributes.position.array.every(Number.isFinite))
   area+=h.geometry.index!.count/3
   return h
  })
  assert.ok(area>3200&&area<4600)
  const center=(n:T.Object3D)=>new T.Box3().setFromObject(n,true).getCenter(new T.Vector3())
  visual.updateMatrixWorld(true)
  const old=hulls.map(center)
  door.rotation.y+=1.17;rightDoor.rotation.y-=1.17
  for(const w of wheels)w.position.y+=.086
  visual.updateMatrixWorld(true)
  const now=hulls.map(center)
  assert.ok(old[0].distanceTo(now[0])<1e-6)
  for(let j=1;j<3;j++)assert.ok(old[j].distanceTo(now[j])>.37)
  for(let j=3;j<7;j++)assert.ok(Math.abs(now[j].y-old[j].y-.086)<.0001)
  const body=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshBasicMaterial(),7)
  const hull=trafficShade(kind,body)
  assert.equal(hull.instanceMatrix,body.instanceMatrix)
  assert.equal(hull.count,0)
  assert.ok(!main.layers.test(hull.layers)&&sun.layers.test(hull.layers))
  assert.ok(hull.geometry.index!.count/3<1300)
 }
})
