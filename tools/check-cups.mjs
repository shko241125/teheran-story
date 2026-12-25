/** Verify the actual compressed .glbs, including armature interpolation. */
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {AnimationMixer, Vector3, LoopOnce} from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js'
import path from 'node:path'

globalThis.self=globalThis
globalThis.createImageBitmap=async()=>({width:1,height:1})
const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
const dir=process.argv[2]||'public/models'
async function actor(id){
 const bin=await readFile(path.join(dir,id+'.glb'))
 const {scene,animations}=await loader.parseAsync(bin.buffer.slice(bin.byteOffset,bin.byteOffset+bin.byteLength),'')
 const mixer=new AnimationMixer(scene)
 function play(name){
  mixer.stopAllAction()
  const clip=animations.find(c=>c.name===name)
  assert(clip,name)
  const action=mixer.clipAction(clip)
  action.setLoop(LoopOnce,1)
  action.clampWhenFinished=true
  action.play()
  return clip.duration
 }
 function sample(time){
  mixer.setTime(time)
  scene.updateMatrixWorld(true)
 }
 function cup(side){
  const mesh=scene.getObjectByName('Coffee'+side)
  assert(mesh?.isSkinnedMesh)
  // Positions are evaluated exactly as Three.js does it on the CPU.
  const n=mesh.geometry.attributes.position.count
  const p=new Vector3()
  const bounds=()=>{
   let y=-Infinity,z=-Infinity,x=-Infinity,i=Infinity,j=Infinity,k=Infinity
   for(let a=0;a<n;a++){
    mesh.getVertexPosition(a,p).applyMatrix4(mesh.matrixWorld)
    x=Math.max(x,p.x);i=Math.min(i,p.x)
    y=Math.max(y,p.y);j=Math.min(j,p.y)
    z=Math.max(z,p.z);k=Math.min(k,p.z)
   }
   return new Vector3((x+i)*.5,(y+j)*.5,(z+k)*.5)
  }
  const points=()=>{
   const list=[]
   for(let i=0;i<n;i++)list.push(mesh.getVertexPosition(i,new Vector3()).applyMatrix4(mesh.matrixWorld))
   return list
  }
  return {bounds,points}
 }
 return {scene,play,sample,cup}
}
const isol=await actor('isol-day'),minseo=await actor('minseo')
minseo.scene.rotation.y=Math.PI
minseo.scene.position.z=-.956
const r=isol.cup('R'),l=isol.cup('L'),guest=minseo.cup('L')
assert.equal(isol.play('Serve'),minseo.play('Accept'))
let worst=0
for(let i=95;i<=102;i++){
 isol.sample(i/60);minseo.sample(i/60)
 const delta=r.bounds().distanceTo(guest.bounds())
 worst=Math.max(worst,delta)
}
console.log('Transfer centre error, worst over eight 60Hz frames', (worst*1000).toFixed(4),'mm')
assert(worst<.00045,'cup teleports during the exchange')
const ref=r.points(),end=guest.points()
assert.equal(ref.length,end.length)
let max=0
for(const point of ref){
 let best=Infinity
 for(const other of end)best=Math.min(best,point.distanceToSquared(other))
 max=Math.max(max,best)
}
console.log('Coincidence of the complete meshes at transfer',ref.length,'vertices',Math.sqrt(max)*1000,'mm')
assert(max<.00045**2)
isol.play('Collect')
isol.sample(.444*2.2)
for(const [cup,x] of [[r,.122],[l,-.122]]){
 const p=cup.bounds()
 console.log('Counter centre',p.toArray().map(v=>Math.round(v*1000)))
 assert(p.distanceTo(new Vector3(x,1.129,-.487))<.004)
}
const t=isol.play('Carry')
isol.sample(0)
const start=[r.bounds(),l.bounds()]
isol.sample(t-.00001)
for(const [i,cup] of [r,l].entries())assert(start[i].distanceTo(cup.bounds())<.0001)
