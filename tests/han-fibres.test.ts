import assert from 'node:assert/strict'
import test from 'node:test'
import * as T from 'three'
import {readRig} from '../tools/read-rig'
import {HairMotion} from '../src/view/hair'
import {shapeHan} from '../src/view/han-form'

test('Secondary strands share one draw, stay attached on turns and return to rest',async()=>{
 const {scene}=await readRig('isol-han')
 const hair=scene.getObjectByName('Han_Isol_4') as T.SkinnedMesh
 const head=scene.getObjectByName('Head')!,bind=head.quaternion.clone()
 const motion=new HairMotion(hair,head,scene,false,true)
 const batch=motion.filaments!
 assert(batch&&batch.starts.length-1===318)
 const {mesh,starts}=batch
 const {position:p,normal,skinWeight}=mesh.geometry.attributes
 assert(mesh.material.forceSinglePass&&mesh.material.transparent&&!mesh.material.depthWrite)
 assert.equal(mesh.skeleton,hair.skeleton)
 assert.equal(mesh.geometry.index!.count/3,p.count-2*(starts.length-1))
 assert(mesh.geometry.index!.count<54000)
 for(let i=0;i<p.count;i+=2){
  assert(Math.abs(1-new T.Vector3().fromBufferAttribute(normal,i).length())<1e-4)
  const w=skinWeight.getX(i)+skinWeight.getY(i)+skinWeight.getZ(i)+skinWeight.getW(i)
  assert(Math.abs(w-1)<.004)
 }
 const view=new T.PerspectiveCamera(27,16/9,.01,40)
 view.position.set(0,1.36,1.1);view.lookAt(0,1.36,0);view.updateMatrixWorld()
 const first=Array.from(p.array),v=new T.Vector3(),last=new Map<number,T.Vector3>()
 let speed=0,swing=0,pinned=0,extensions=0
 // Track the projected tip paths, separately from the pinned roots.
 for(let f=0;f<16;f++){
  head.quaternion.copy(bind)
  head.rotateY(.32*Math.sin(Math.PI*f/15)**2)
  motion.update(1/60,false,false)
  scene.updateMatrixWorld(true)
  for(let s=0;s<starts.length-1;s++){
   const a=starts[s]*2,i=starts[s+1]*2-2
   // Roots near the scalp stay fixed in bind space. The secondary
   // tufts beginning below the tie follow their moving parent ends.
   if(first[a*3+1]>1.5){
    for(let k=0;k<3;k++)assert.equal(first[a*3+k],p.getComponent(a,k))
    pinned++
   }else extensions++
   swing=Math.max(swing,v.fromBufferAttribute(p,i).distanceTo(new T.Vector3().fromArray(first,i*3)))
   mesh.getVertexPosition(i,v).applyMatrix4(mesh.matrixWorld).project(view)
   v.set(v.x*560,v.y*315,0)
   if(last.has(s))speed=Math.max(speed,last.get(s)!.distanceTo(v))
   last.set(s,v.clone())
  }
 }
 assert.equal(pinned,234*16)
 assert.equal(extensions,84*16)
 assert(speed>1&&speed<60,'maximum projected tip travel in px '+speed)
 assert(swing>.0004&&swing<.066,'local strand travel in m '+swing)
 motion.update(1/60,true,true)
 assert.deepEqual(Array.from(p.array),first)
 const version=(p as T.BufferAttribute).version
 motion.update(1/60,true,true)
 assert.equal((p as T.BufferAttribute).version,version)
})

test('A full syllable keeps the fitted chin facing outward through the jaw arc',async()=>{
 const {scene}=await readRig('isol-han')
 const body=scene.getObjectByName('Han_Isol_1') as T.SkinnedMesh
 const jaw=scene.getObjectByName('FaceJaw')!,start=jaw.quaternion.clone()
 assert.deepEqual([3,4,5,6,8].map(i=>body.skeleton.bones[i].name),['Neck','Head','Tail','TailTip','FaceJaw'])
 body.geometry=shapeHan(body.geometry)
 const p=body.geometry.attributes.position,index=body.geometry.index!.array
 const inside=(i:number)=>Math.abs(p.getX(i))<.036&&p.getZ(i)<-.02&&p.getY(i)>1.477&&p.getY(i)<1.510
 const area:number[]=[],normals:T.Vector3[]=[]
 for(let j=0;j<index.length;j+=3)if(inside(index[j])&&inside(index[j+1])&&inside(index[j+2]))area.push(j)
 assert(area.length>900)
 const tri=new T.Triangle(),n=new T.Vector3()
 for(let f=0;f<=16;f++){
  jaw.quaternion.copy(start);jaw.rotateX(-.103*f/16)
  scene.updateMatrixWorld(true)
  for(const j of area){
   body.getVertexPosition(index[j],tri.a)
   body.getVertexPosition(index[j+1],tri.b)
   body.getVertexPosition(index[j+2],tri.c)
   tri.getNormal(n)
   if(!f)normals[j]=n.clone()
   assert(n.dot(normals[j])>.94,'chin fold at triangle '+j/3+' step '+f)
  }
 }
})
