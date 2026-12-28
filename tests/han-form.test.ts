import {strict as assert} from 'node:assert'
import test from 'node:test'
import * as T from 'three'
import {readRig} from '../tools/read-rig'
import {shapeHan} from '../src/view/han-form'
import {illumination,Pupil,streetLight} from '../src/view/photometry'

test('The adaptive surface keeps the eyes, mouth, shoes and source atlas intact',async()=>{
 const {scene}=await readRig('isol-han')
 const actor=scene.getObjectByName('Han_Isol_1') as T.SkinnedMesh
 const base=actor.geometry,points=base.getAttribute('position')
 const original=points.array.slice()
 const result=shapeHan(base)
 assert.equal(result,shapeHan(base))
 assert.notEqual(result,base)
 assert.deepEqual(points.array,original)
 const {position,skinIndex,skinWeight,normal,uv}=result.attributes
 assert(result.index!.count/3>50000&&result.index!.count/3<54500)
 assert(position.count<36000&&position.count===uv.count)
 const v=new T.Vector3(),q=new T.Vector3()
 let mouth=0,sockets=0,jaw=0,knees=0
 for(let i=0;i<position.count;i++){
  v.fromBufferAttribute(position,i)
  const len=q.fromBufferAttribute(normal,i).length()
  assert(Number.isFinite(v.length())&&len>.98&&len<1.02)
  let sum=0
  for(let j=0;j<4;j++){
   sum+=skinWeight.getComponent(i,j)
   assert(skinIndex.getComponent(i,j)<actor.skeleton.bones.length)
  }
  assert(Math.abs(1-sum)<.004)
  if(i>=points.count)continue
  q.fromBufferAttribute(points,i)
  const distance=v.distanceTo(q)*1000,x=Math.abs(q.x*1000),y=q.y*1000,z=q.z*1000
  assert(distance<7)
  if(y<158)assert.equal(distance,0)
  if(z< -40&&Math.hypot(x*.49,y-1526)<11){mouth++;assert.equal(distance,0)}
  if(z< -40&&Math.hypot((x-29)*.53,y-1590)<10){sockets++;assert.equal(distance,0)}
  if(z< -20&&y>1480&&y<1520&&distance>1)jaw++
  if(y>400&&y<510&&distance>.5)knees++
 }
 assert(mouth>100&&sockets>100&&jaw>90&&knees>30,JSON.stringify({mouth,sockets,jaw,knees}))
 const t=new T.Triangle(),before=new T.Vector3(),after=new T.Vector3()
 for(let k=0;k<base.index!.count;k+=3){
  const a=base.index!.getX(k),b=base.index!.getX(k+1),c=base.index!.getX(k+2)
  t.setFromAttributeAndIndices(points,a,b,c).getNormal(before)
  t.setFromAttributeAndIndices(position,a,b,c).getNormal(after)
  assert(before.dot(after)>0,'the fitted base triangles retain their winding')
 }
 for(let k=0;k<result.index!.count;k+=3){
  const idx=result.index!
  t.setFromAttributeAndIndices(position,idx.getX(k),idx.getX(k+1),idx.getX(k+2))
  assert(t.getArea()>0,'no collapsed triangles after subdivision')
 }
})

test('The eye meter reads sky, barrier and altitude, then attenuates the cabin',()=>{
 const light={width:2,height:1,data:[240,0,37,255,115,150,37,255]}
 const sample=(x:number,y=1.6,cabin=0)=>streetLight(light,x,y,0,1.46,3.43,cabin,.7)
 const noon=sample(-720),shade=sample(1040)
 assert(noon>shade*3)
 assert(Math.abs(sample(160)-(noon+shade)*.5)<1e-6)
 assert.equal(sample(-720),sample(-1900))
 assert.equal(sample(1040),sample(2111))
 assert(sample(1040,154)>shade)
 assert(sample(-720,1.6,1)<noon)
 assert(sample(-720,1.6,1)>sample(1040,1.6,1))
 assert(illumination(1,1,1,2,0,1)>illumination(1,1,1,2,0,0))
})

test('Pupils recover smoothly in shade and close faster in daylight across frame rates',()=>{
 function trace(hz:number){
  const state=new Pupil()
  const hold=(seconds:number,input:number)=>{
   for(let i=0;i<seconds*hz;i++)state.update(1/hz,input)
   return state.radius.value
  }
  const daylight=hold(2,4)
  const half=hold(.5,.12)
  const shade=hold(3.5,.12)
  const back=hold(.5,4)
  const bright=hold(1.5,4)
  assert(daylight>=1.74&&daylight<half&&half<shade&&shade<=3.36)
  assert(shade-back>half-daylight&&back>bright)
  assert(Math.abs(bright-daylight)<.01)
  state.update(0,0);state.update(.1,NaN)
  assert.equal(state.radius.value,bright)
  return [daylight,half,shade,back,bright]
 }
 const samples=trace(30)
 for(const hz of [60,120,144])trace(hz).forEach((r,i)=>assert(Math.abs(samples[i]-r)<.005))
})
