import assert from 'node:assert/strict'
import test from 'node:test'
import * as T from 'three'
import {readRig} from '../tools/read-rig'

test('Ten continuous nail plates stay on their distal bones and clear the steering rim',async()=>{
 const {scene,animations}=await readRig('isol-han','Drive')
 const mixer=new T.AnimationMixer(scene)
 mixer.clipAction(animations[0]).play()
 mixer.setTime(.24)
 scene.updateMatrixWorld(true)
 let mesh:T.SkinnedMesh|undefined
 scene.traverse(o=>{
  if(o instanceof T.SkinnedMesh&&o.geometry.morphAttributes.normal?.length)mesh=o
 })
 assert(mesh)
 const {uv,skinIndex,skinWeight}=mesh.geometry.attributes
 const index=mesh.geometry.index!
 // UV.x selects keratin, UV.y falls below one at joint creases.
 // Recover plate islands by mesh connectivity, independent of vertex order.
 const parent=Array.from({length:uv.count},(_,i)=>i)
 const root=(i:number):number=>parent[i]===i?i:parent[i]=root(parent[i])
 for(let i=0;i<index.count;i+=3){
  for(let k=0;k<3;k++){
   const a=index.getX(i+k),b=index.getX(i+(k+1)%3)
   if(uv.getX(a)>.8&&uv.getX(b)>.8)parent[root(a)]=root(b)
  }
 }
 const plates=new Map<number,number[]>()
 const folds=new Set<string>()
 for(let i=0;i<uv.count;i++){
  const bone=mesh.skeleton.bones[skinIndex.getX(i)].name
  if(uv.getY(i)<.62)folds.add(bone)
  if(uv.getX(i)<=.8)continue
  const id=root(i)
  if(!plates.has(id))plates.set(id,[])
  plates.get(id)!.push(i)
 }
 const names:string[]=[]
 const hub=new T.Vector3(0,1.272,-.515)
 const point=new T.Vector3(),axis=new T.Vector3(1,0,0)
 for(const ids of plates.values()){
  assert(ids.length>=16)
  const bone=skinIndex.getX(ids[0])
  names.push(mesh.skeleton.bones[bone].name)
  for(const i of ids){
   assert.equal(skinIndex.getX(i),bone)
   assert.equal(skinWeight.getX(i),1)
   mesh.getVertexPosition(i,point).applyMatrix4(mesh.matrixWorld).sub(hub)
   point.applyAxisAngle(axis,Math.PI/9)
   assert(Math.hypot(Math.hypot(point.x,point.y)-.176,point.z)>.0195)
  }
 }
 assert.equal(plates.size,10)
 for(const side of ['L','R']){
  assert.equal(names.filter(name=>name==='Tips'+side).length,4)
  assert.equal(names.filter(name=>name==='Thumb'+side).length,1)
  for(const group of ['Thumb','Digits','Tips','Hand'])assert(folds.has(group+side))
 }
})
