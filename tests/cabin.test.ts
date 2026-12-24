import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js'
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

// Read the exact exported skeleton and Drive clip. The test needs neither a
// DOM nor an image decoder because material and mesh references are removed.
async function skeleton(){
 const bytes=await readFile('public/models/isol.glb')
 const size=bytes.readUInt32LE(12),doc=JSON.parse(bytes.toString('utf8',20,20+size))
 for(const node of doc.nodes){delete node.mesh;delete node.skin}
 for(const k of ['meshes','materials','textures','images','skins'])delete doc[k]
 doc.animations=doc.animations.filter((clip:{name:string})=>clip.name==='Drive')
 const chunk=Buffer.from(JSON.stringify(doc))
 const pad=Buffer.alloc((4-chunk.length%4)%4,32)
 const data=Buffer.concat([bytes.subarray(0,20),chunk,pad,bytes.subarray(20+size)])
 data.writeUInt32LE(data.length,8);data.writeUInt32LE(chunk.length+pad.length,12)
 const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
 return loader.parseAsync(Uint8Array.from(data).buffer,'')
}
test('both wrists follow the tilted wheel at full lock, with no cumulative drift',async()=>{
 const rig=await skeleton()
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
