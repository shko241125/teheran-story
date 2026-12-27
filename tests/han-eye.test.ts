import assert from 'node:assert/strict'
import test from 'node:test'
import * as T from 'three'
import {readRig} from '../tools/read-rig'

test('Han has two closed eye shells and the animated lids cover both pupils',async()=>{
 const {scene,animations}=await readRig('isol-han')
 const parts:T.SkinnedMesh[]=[]
 scene.traverse(m=>{
  if(!(m instanceof T.SkinnedMesh))return
  parts.push(m)
  for(const mat of Array.isArray(m.material)?m.material:[m.material])mat.side=T.DoubleSide
 })
 const eyes=parts.find(m=>{
  const box=m.geometry.boundingBox!
  return box.min.y>1.56&&box.max.y<1.62&&box.min.x<-.04&&box.max.x>.04
 })
 assert(eyes,'a skinned primitive reserved for both eyes')
 const pos=eyes.geometry.attributes.position,index=eyes.geometry.index!
 const pupils:number[]=[]
 for(const side of [-1,1]){
  const verts=new Set<number>(),edges=new Map<number,number>()
  let front=-1,faces=0
  for(let i=0;i<index.count;i+=3){
   const a=index.getX(i),b=index.getX(i+1),c=index.getX(i+2)
   if(side*pos.getX(a)<=0)continue
   faces++
   for(const [u,v] of [[a,b],[b,c],[c,a]]){
    assert(side*pos.getX(u)>.01,'no bridge across the nose')
    verts.add(u)
    if(front<0||pos.getZ(u)<pos.getZ(front))front=u
    const key=Math.min(u,v)*pos.count+Math.max(u,v)
    edges.set(key,(edges.get(key)??0)+1)
   }
  }
  assert(front>=0)
  assert([...edges.values()].every(n=>n===2),'no open border on the globe')
  assert.equal(verts.size-edges.size+faces,2,'one spherical shell per side')
  pupils.push(front)
 }
 const mixer=new T.AnimationMixer(scene)
 mixer.clipAction(animations.find(c=>c.name==='Idle')!).play()
 const head=scene.getObjectByName('Head')!
 const ray=new T.Raycaster()
 for(const time of [.2,1.57]){
  mixer.setTime(time)
  scene.updateMatrixWorld(true)
  const forward=new T.Vector3(0,0,1).transformDirection(head.matrixWorld)
  for(const i of pupils){
   const point=eyes.getVertexPosition(i,new T.Vector3()).applyMatrix4(eyes.matrixWorld)
   ray.set(point.addScaledVector(forward,-.03),forward)
   const nearest=ray.intersectObjects(parts,false)[0]
   assert(nearest)
   assert.equal(nearest.object===eyes,time<1,'pupil visible only with lids open')
  }
 }
})
