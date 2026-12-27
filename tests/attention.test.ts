import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {readRig} from '../tools/read-rig'
import {Attention} from '../src/view/attention'
import {createExpression,type ExpressionParams} from '../src/view/expression'
import {finishPortrait} from '../src/view/complexion'

test('the eyes lead the neck, then settle at the same target across frame rates',async()=>{
 const {scene}=await readRig('isol',undefined,false)
 const gaze=new Attention(scene),head=scene.getObjectByName('Head')!,neck=scene.getObjectByName('Neck')!
 const original=[head,neck].map(b=>b.quaternion.clone())
 const pose:ExpressionParams={}
 const aim=(dt:number)=>gaze.aim(dt,pose,1,.8)
 aim(1/60)
 assert.equal(pose.lookX,-1)
 assert(head.quaternion.angleTo(original[0])<.006)
 gaze.clear()
 const results=[24,30,60,120].map(fps=>{
  for(let i=0;i<fps/2;i++)aim(1/fps)
  const result=[pose.lookX!,pose.lookY!,...head.quaternion.toArray(),...neck.quaternion.toArray()]
  assert(head.quaternion.angleTo(original[0])>.13)
  assert(neck.quaternion.angleTo(original[1])>.068)
  assert(pose.lookX!>-.56&&pose.lookX!<-.44)
  gaze.clear()
  assert(head.quaternion.equals(original[0])&&neck.quaternion.equals(original[1]))
  return result
 })
 for(const row of results)row.forEach((value,i)=>assert(Math.abs(value-results[0][i])<1e-8))
 aim(.5)
 gaze.release(.016)
 assert(head.quaternion.angleTo(original[0])>.12)
 for(let i=0;i<75;i++)gaze.release(1/60)
 assert(head.quaternion.equals(original[0])&&neck.quaternion.equals(original[1]))
 aim(.15)
 gaze.aim(.15,pose,-1,.8,true)
 assert(head.quaternion.equals(original[0])&&neck.quaternion.equals(original[1]))
 assert.equal(pose.lookX,1)
})

test('driver turns toward the steering direction and releases the neck in reduced motion',async()=>{
 const {scene,animations}=await readRig('isol',undefined,false)
 const mixer=new T.AnimationMixer(scene)
 mixer.clipAction(animations.find(c=>c.name==='Drive')!).play()
 mixer.update(.2)
 const gaze=new Attention(scene),pose:ExpressionParams={}
 const head=scene.getObjectByName('Head')!,base=head.quaternion.clone()
 const marker=scene.getObjectByName('FaceGaze')!,position=new T.Vector3()
 const center=marker.getWorldPosition(position).x
 for(const dir of [1,-1]){
  for(let i=0;i<30;i++)gaze.drive(1/60,pose,dir*.916,i/60,false)
  assert.ok((marker.getWorldPosition(position).x-center)*dir>.004)
  assert.ok(pose.lookX!*dir>.12)
  gaze.drive(1/60,{},dir,0,true)
  assert.ok(head.quaternion.equals(base))
 }
})

for(const id of ['isol','isol-day','isol-fit'])test(id+' has a joined deformable throat through the full gaze range',async()=>{
 const {scene}=await readRig(id)
 const gaze=new Attention(scene),expression=createExpression(scene)
 // Use geometry, not material names. Only the continuous collar-to-cheek
 // component can have all these horizontal stations connected by edges.
 const skins:T.SkinnedMesh[]=[]
 scene.traverse(o=>{if(o instanceof T.SkinnedMesh)skins.push(o)})
 const mesh=skins.find(o=>{
  const p=o.geometry.attributes.position
  let ring=0
  for(let i=0;i<p.count;i++)if(Math.abs(p.getY(i)-1.46)<.0001&&Math.abs(p.getX(i))<.05&&Math.abs(p.getZ(i))<.055)ring++
  return ring>=30
 })!
 assert(mesh)
 const p=mesh.geometry.attributes.position,indices=mesh.geometry.index!
 const edges=new Map<string,number>(),faces:number[][]=[]
 const neighbors=new Map<number,Set<number>>()
 for(let i=0;i<indices.count;i+=3){
  const triangle=[0,1,2].map(j=>indices.getX(i+j))
  if(!triangle.every(k=>p.getY(k)>1.435&&p.getY(k)<1.521))continue
  faces.push(triangle)
  triangle.forEach((a,j)=>{
   const b=triangle[(j+1)%3],key=Math.min(a,b)+'/'+Math.max(a,b)
   edges.set(key,(edges.get(key)??0)+1)
   if(!neighbors.has(a))neighbors.set(a,new Set())
   neighbors.get(a)!.add(b)
  })
 }
 assert(faces.length>1200)
 const seen=new Set([faces[0][0]])
 for(const a of seen)for(const b of neighbors.get(a)!)seen.add(b)
 assert.equal(seen.size,neighbors.size)
 const border=new Set<number>()
 for(const [key,count] of edges){
  assert(count===2||count===1)
  if(count===1)for(const a of key.split('/'))border.add(+a)
 }
 for(const k of border)assert(p.getY(k)<1.45||p.getY(k)>1.517)
 const vertices=Array.from({length:p.count},()=>new T.Vector3())
 const ab=new T.Vector3(),ac=new T.Vector3()
 const normals=()=>faces.map(([i,j,k])=>{
  const n=ab.subVectors(vertices[j],vertices[i]).cross(ac.subVectors(vertices[k],vertices[i]))
  assert(n.lengthSq()>1e-19)
  return n.clone().normalize()
 })
 for(const i of seen)vertices[i].fromBufferAttribute(p,i)
 const rest=normals()
 for(const x of [-1,0,1])for(const y of [-1,0,1])for(const speech of [0,1]){
  const pose:ExpressionParams={speech,aperture:speech,smile:speech}
  gaze.clear()
  gaze.aim(1,pose,x,y)
  expression.reset()
  for(let f=0;f<18;f++)expression.update(1/60,pose,1)
  scene.updateMatrixWorld(true)
  for(const i of seen)mesh.applyBoneTransform(i,vertices[i].fromBufferAttribute(p,i))
  normals().forEach((n,i)=>assert(n.dot(rest[i])>0,'flipped face at '+[i,x,y,speech]))
 }
})

test('the pinned Three shader exposes attenuated lights to skin and fibre passes',()=>{
 for(const name of ['Isol_Portrait','Isol_Skin','Isol_Hair']){
  const mat=new T.MeshStandardMaterial({map:new T.Texture()})
  mat.name=name
  finishPortrait(mat)
  const source={...T.ShaderLib.standard,uniforms:{}}
  mat.onBeforeCompile(source as Parameters<typeof mat.onBeforeCompile>[0],
    {capabilities:{getMaxAnisotropy:()=>8}} as T.WebGLRenderer)
  const code=source.fragmentShader
  const light=code.indexOf('getDirectionalLightInfo')
  const shadow=code.indexOf('getShadow(',light)
  assert(light>0&&shadow>light)
  assert(code.indexOf(name==='Isol_Hair'?'float strand=':'vec3 returnLight=',light)>shadow)
 }
})
