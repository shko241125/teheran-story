import assert from 'node:assert/strict'
import test from 'node:test'
import {readFile} from 'node:fs/promises'
import sharp from 'sharp'
import * as T from 'three'
import {eyeGeometry} from '../src/view/globe'
import {finishHanEyes} from '../src/view/han-eyes'
import {eyeField} from '../src/view/eye-field'
import {macroFragment} from '../src/view/macro'
import {readRig} from '../tools/read-rig'

for(const optics of [false,true])test((optics?'GLSL':'glTF')+' eye shells are closed and the animated lids cover both pupils',async()=>{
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
 if(optics){
  const source=eyes.geometry
  const index=eyes.skeleton.bones.findIndex(b=>b.name==='Head')
  const material=new T.MeshStandardMaterial({side:T.DoubleSide,vertexColors:true})
  const cabin={value:.8}
  finishHanEyes(material,eyes,cabin)
  finishHanEyes(material,eyes,cabin)
  assert.notEqual(source,eyes.geometry)
  assert.equal(eyes.geometry,eyeGeometry(index))
  assert.equal(material.vertexColors,false)
  const shader={...T.ShaderLib.standard,uniforms:{}} as Parameters<typeof material.onBeforeCompile>[0]
  material.onBeforeCompile(shader,{} as T.WebGLRenderer)
  assert.equal(shader.uniforms.uCarLight,cabin)
  assert.equal(shader.fragmentShader.split(eyeField).length,2)
  assert(macroFragment.includes(eyeField))
  assert(!shader.vertexShader.includes('#include <skinning_vertex>'))
  const {position,skinIndex,skinWeight}=eyes.geometry.attributes
  for(let i=0;i<position.count;i++){
   assert.equal(skinIndex.getX(i),index)
   assert.equal(skinWeight.getX(i),1)
  }
 }
 const pos=eyes.geometry.attributes.position,index=eyes.geometry.index!
 const pupils:number[]=[]
 for(const side of [-1,1]){
  const verts=new Set<number>(),edges=new Map<number,number>()
  let front=-1,faces=0
  for(let i=0;i<index.count;i+=3){
   const a=index.getX(i),b=index.getX(i+1),c=index.getX(i+2)
   if(side*pos.getX(a)<=0)continue
   if(optics){
    const triangle=new T.Triangle().setFromAttributeAndIndices(pos,a,b,c)
    const n=triangle.getNormal(new T.Vector3())
    const center=new T.Vector3(.0289*side,1.5899,-.05595)
    assert(n.dot(triangle.a.clone().sub(center))>.011,'outward-facing triangles')
   }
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

test('Lower lids match the embedded cheek atlas through packing and sRGB conversion',async()=>{
 const {scene}=await readRig('isol-han')
 let face:T.BufferGeometry|undefined,detail:T.BufferGeometry|undefined
 scene.traverse(o=>{
  if(!(o instanceof T.SkinnedMesh)||o.geometry.boundingBox!.max.x<.18)return
  if(!o.geometry.morphAttributes.normal)face=o.geometry
  else detail=o.geometry
 })
 assert(face&&detail)
 const bytes=await readFile('public/models/isol-han.glb')
 const length=bytes.readUInt32LE(12)
 const header=JSON.parse(bytes.toString('utf8',20,20+length))
 const view=header.bufferViews[header.images[0].bufferView]
 const start=28+length+(view.byteOffset??0)
 const {data,info}=await sharp(bytes.subarray(start,start+view.byteLength)).removeAlpha().raw().toBuffer({resolveWithObject:true})
 const plate=new T.Mesh(face,new T.MeshBasicMaterial({side:T.DoubleSide}))
 const beam=new T.Raycaster()
 const pos=detail.attributes.position,col=detail.attributes.color
 const applied=new T.Color()
 let error=0,count=0
 for(const side of [-1,1])for(const offset of [-10,-7,-4,0,4,7,10]){
  // First fully feathered row behind the moving margin, in bind space.
  const x=28.9+offset*17.9/18,t=(x-28.9)/14.2
  const y=1589.9-1.54+1.33*t-2.84*(1-t*t)**.76-4.15
  let k=-1
  for(let i=0;i<pos.count;i++){
   if(Math.abs(1000*pos.getX(i)-x*side)<.01&&Math.abs(1000*pos.getY(i)-y)<.01){k=i;break}
  }
  assert(k>=0)
  beam.set(new T.Vector3(pos.getX(k),pos.getY(k),-.2),new T.Vector3(0,0,1))
  const uv=beam.intersectObject(plate,false)[0]?.uv
  assert(uv)
  const u=Math.floor(uv.x*info.width),v=Math.floor(uv.y*info.height)
  applied.fromBufferAttribute(col,k).convertLinearToSRGB()
  for(const [channel,actual] of applied.toArray().entries()){
   let sum=0
   for(let j=-2;j<=2;j++)for(let i=-2;i<=2;i++)sum+=data[((v+j)*info.width+u+i)*3+channel]
   error+=Math.abs(sum/25-255*actual)
   count++
  }
 }
 assert(error/count<5,'mean sRGB error at cheek junction '+error/count)
})
