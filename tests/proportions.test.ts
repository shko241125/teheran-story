import assert from 'node:assert/strict'
import test from 'node:test'
import * as T from 'three'
import {readRig} from '../tools/read-rig'
import {shapeHan} from '../src/view/han-form'
import {releaseYoke} from '../src/view/han-yoke'
import {centreJoints} from '../src/view/han-alignment'

test('The jacket, hip, sleeve and calf sections follow the fitted bones on both sides',async()=>{
 const {scene}=await readRig('isol-han')
 const mesh=scene.getObjectByName('Han_Isol_1') as T.SkinnedMesh
 const raw=releaseYoke(shapeHan(mesh.geometry))
 const g=centreJoints(raw),p=g.attributes.position,n=g.attributes.normal
 assert.equal(centreJoints(g),g)
 const ref=raw.attributes.position
 const point=new T.Vector3(),v=new T.Vector3()
 for(let i=0;i<p.count;i++){
  point.fromBufferAttribute(p,i)
  assert.equal(point.y,ref.getY(i))
  if(point.y>=1.43||point.y<=.11)assert(point.equals(v.fromBufferAttribute(ref,i)))
  assert(Number.isFinite(point.x+point.z))
  if(v.fromBufferAttribute(raw.attributes.normal,i).length()>.9)
   assert(Math.abs(v.fromBufferAttribute(n,i).length()-1)<.001)
 }
 const band=(height:number,min:number,max:number,side=1)=>{
  let lo=Infinity,hi=-Infinity,front=Infinity,back=-Infinity
  for(let i=0;i<p.count;i++){
   const x=side*p.getX(i)*1000,z=p.getZ(i)*1000
   if(x<min||x>max||Math.abs(p.getY(i)*1000-height)>10.5)continue
   lo=Math.min(lo,x);hi=Math.max(hi,x)
   front=Math.min(front,z);back=Math.max(back,z)
  }
  assert(hi>lo)
  return {front,back,width:hi-lo,z:(front+back)/2,x:(lo+hi)/2}
 }
 for(const s of [-1,1]){
  const chest=band(1260,0,125,s),waist=band(1100,0,125,s),hips=band(920,0,150,s)
  const biceps=band(1180,150,272,s),elbow=band(1100,158,272,s)
  const forearm=band(1040,165,272,s),wrist=band(920,190,272,s)
  const calf=band(320,0,160,s),knee=band(500,0,160,s)
  const measurements=[-chest.front,-waist.front,hips.back,calf.z,knee.z,
   biceps.width,elbow.width,forearm.width,wrist.width]
  console.log('side, jacket, waist, hip, shin, knee, sleeve widths (mm)',s,measurements.map(x=>x.toFixed(1)))
  assert(chest.front> -133&&chest.front< -114)
  assert(Math.abs(waist.z)<17&&waist.front> -107&&waist.front< -88)
  assert(hips.back>95&&hips.back<114)
  assert(Math.abs(knee.z+13)<9&&calf.z>10&&calf.z<28)
  assert(Math.abs(elbow.x-220)<9&&Math.abs(elbow.z-18)<9)
  assert(biceps.width>elbow.width+3&&biceps.width<94)
  assert(forearm.width>wrist.width+14&&forearm.width<biceps.width+3)
 }
})
