import assert from 'node:assert/strict'
import test from 'node:test'
import * as T from 'three'
import {readRig} from '../tools/read-rig'
import {shapeHan} from '../src/view/han-form'
import {releaseYoke} from '../src/view/han-yoke'
import {alignHan,centreJoints} from '../src/view/han-alignment'

test('The jacket, hip, sleeve and calf sections follow the fitted bones on both sides',async()=>{
 const {scene}=await readRig('isol-han')
 const mesh=scene.getObjectByName('Han_Isol_1') as T.SkinnedMesh
 const raw=releaseYoke(shapeHan(mesh.geometry))
 const g=centreJoints(raw),p=g.attributes.position,n=g.attributes.normal
 assert.equal(centreJoints(g),g)
 const ref=raw.attributes.position
 const point=new T.Vector3(),v=new T.Vector3()
 let adjusted=0,peak=0
 for(let i=0;i<p.count;i++){
  point.fromBufferAttribute(p,i)
  // Only spaceRings can change height, in four tangent steps of at most
  // 0.68 mm each. Retain exact height everywhere outside its two patches.
  const y=ref.getY(i),x=Math.abs(point.x)
  if(point.y!==y){
   const elbow=y>1.015&&y<1.17&&x>.162
   const socket=y>1.184&&y<1.355&&x>.103&&x<.201
   assert(elbow||socket)
   assert(Math.abs(point.y-y)<.0015)
   peak=Math.max(peak,Math.abs(point.y-y))
   adjusted++
  }
  if(point.y>=1.452||point.y<=.11)assert(point.equals(v.fromBufferAttribute(ref,i)))
  assert(Number.isFinite(point.x+point.z))
  if(v.fromBufferAttribute(raw.attributes.normal,i).length()>.9)
   assert(Math.abs(v.fromBufferAttribute(n,i).length()-1)<.001)
 }
 console.log('Vertices with new heights, maximum shift (mm)',adjusted,peak*1000)
 assert(adjusted>0&&adjusted<p.count*.1)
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

// Intersect triangles at a fixed height, then wrap the convex hull as a
// taut tape would. Measurements include the clothing, in the bind pose.
type Point={x:number,z:number}
function section(g:T.BufferGeometry,height:number,select:(x:number)=>boolean){
 const p=g.attributes.position,idx=g.index!.array,y=height/1000
 const ring:Point[]=[]
 for(let i=0;i<idx.length;i+=3){
  for(let j=0;j<3;j++){
   const a=idx[i+j],b=idx[i+(j+1)%3],lo=p.getY(a),hi=p.getY(b)
   if((lo<y)===(hi<y))continue
   const t=(y-lo)/(hi-lo)
   const x=T.MathUtils.lerp(p.getX(a),p.getX(b),t)*1000
   if(select(x))ring.push({x,z:T.MathUtils.lerp(p.getZ(a),p.getZ(b),t)*1000})
  }
 }
 assert(ring.length>8)
 return ring
}
function tape(g:T.BufferGeometry,height:number,select:(x:number)=>boolean){
 const ring=section(g,height,select)
 ring.sort((a,b)=>a.x-b.x||a.z-b.z)
 const cross=(a:Point,b:Point,c:Point)=>(b.x-a.x)*(c.z-a.z)-(b.z-a.z)*(c.x-a.x)
 const hull:Point[]=[]
 for(let pass=0;pass<2;pass++){
  const start=hull.length
  for(const v of ring){
   while(hull.length>=start+2&&cross(hull.at(-2)!,hull.at(-1)!,v)<=0)hull.pop()
   hull.push(v)
  }
  hull.pop()
  ring.reverse()
 }
 return Math.round(hull.reduce((sum,a,i)=>{
  const b=hull[(i+1)%hull.length]
  return sum+Math.hypot(a.x-b.x,a.z-b.z)
 },0))
}

test('Both sleeves taper through the elbow and wrist, with continuous flanks and calf volume',async()=>{
 const {scene}=await readRig('isol-han')
 const mesh=scene.getObjectByName('Han_Isol_1') as T.SkinnedMesh
 const g=centreJoints(releaseYoke(shapeHan(mesh.geometry)))
 const jacket=Array.from({length:13},(_,i)=>tape(g,1080+i*10,x=>Math.abs(x)<150))
 console.log('Jacket sections (mm)',jacket)
 // Measure the relaxed garment with ease over the lower rib cage.
 assert(Math.min(...jacket)>730&&Math.max(...jacket)<800)
 assert(Math.max(...jacket)-Math.min(...jacket)<54)
 for(let i=1;i<jacket.length-1;i++)assert(Math.abs(jacket[i+1]+jacket[i-1]-2*jacket[i])<10)
 const sleeves:number[][]=[]
 for(const side of [-1,1]){
  const sleeve=[1225,1185,1095,1025,975,925].map(h=>tape(g,h,x=>side*x>(h>=1095?150:h>976?164:185)))
  sleeves.push(sleeve)
  const leg=[820,720,500,360,320,240,190].map(h=>tape(g,h,x=>side*x>0))
  console.log(side,'sleeve and leg (mm)',sleeve,leg)
  const [top,arm,elbow,forearm,mid,cuff]=sleeve
  assert(Math.abs(top-arm)<20&&arm>forearm&&forearm>elbow&&elbow>mid&&mid>cuff)
  const [thigh,quad,knee,calf,low,tendon,ankle]=leg
  assert(thigh>quad&&quad>calf&&calf>knee&&calf>low&&low>tendon&&tendon>ankle)
 }
 assert(sleeves[0].every((mm,i)=>Math.abs(mm-sleeves[1][i])<8))
})

test('Sleeve centres follow the bind axes and idle leaves both elbows slightly flexed',async()=>{
 const {scene,animations}=await readRig('isol-han','Idle')
 const mesh=scene.getObjectByName('Han_Isol_1') as T.SkinnedMesh
 const g=centreJoints(releaseYoke(shapeHan(mesh.geometry)))
 const mixer=new T.AnimationMixer(scene)
 alignHan(animations[0])
 mixer.clipAction(animations[0]).play()
 for(const side of ['L','R']){
  const sign=side==='L'?-1:1
  const bones=['Arm','Forearm','Hand'].map(n=>scene.getObjectByName(n+side) as T.Bone)
  const axes=bones.map(bone=>{
   const inv=mesh.skeleton.boneInverses[mesh.skeleton.bones.indexOf(bone)]
   return new T.Vector3().setFromMatrixPosition(inv.clone().invert()).multiplyScalar(1000)
  })
  // A displaced cross-section may keep the same circumference and
  // never change radius during a swing. Compare its centre to the bone.
  for(const [bone,lo,hi,limit] of [[0,1160,1240,1.8],[1,910,1030,.85]]){
   let peak=0
   const a=axes[bone],b=axes[bone+1]
   for(let h=lo;h<=hi;h+=10){
    const cut=h>1030?154:h>970?172:188
    const ring=section(g,h,x=>sign*x>cut)
    const mid=(k:keyof Point)=>{
     const v=ring.map(p=>p[k])
     return (Math.min(...v)+Math.max(...v))*.5
    }
    const target=a.clone().lerp(b,(h-a.y)/(b.y-a.y))
    peak=Math.max(peak,Math.hypot(mid('x')-target.x,mid('z')-target.z))
   }
   console.log('Sleeve centre error (mm)',bones[bone].name,peak)
   assert(peak<limit)
  }
  for(let k=0;k<24;k++){
   mixer.setTime(animations[0].duration*k/24)
   const [a,b,c]=bones.map(j=>j.getWorldPosition(new T.Vector3()))
   // The frontal projection can bow even at modest total flexion.
   const upper=b.clone().sub(a),lower=c.sub(b)
   const bend=T.MathUtils.radToDeg(upper.angleTo(lower))
   upper.z=0;lower.z=0
   assert(T.MathUtils.radToDeg(upper.angleTo(lower))<.5)
   assert(bend>.5&&bend<.9,side+' '+bend)
  }
 }
})
