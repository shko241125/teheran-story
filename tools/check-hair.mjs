import {DriverGrip} from '../src/view/grip.ts'
import {alignHan,centreJoints} from '../src/view/han-alignment.ts'
/** Project the exported hair onto actual skinned jacket triangles. Unlike the
 * runtime constraint this measurement uses no fitted collar profile. The
 * full reconstructed collar is included. --original checks the old scan.
 * Run with node --import tsx tools/check-hair.mjs. */
import assert from 'node:assert/strict'
import * as T from 'three'
import {clone} from 'three/addons/utils/SkeletonUtils.js'
import {shapeHan} from '../src/view/han-form.ts'
import {readRig} from './read-rig.ts'
import {releaseYoke} from '../src/view/han-yoke.ts'
import {HairMotion} from '../src/view/hair.ts'
import {Attention} from '../src/view/attention.ts'

const {scene:source,animations}=await readRig('isol-han')
const scene=clone(source),meshes=[]
scene.traverse(o=>{if(o.isSkinnedMesh)meshes.push(o)})
scene.updateMatrixWorld()
const body=meshes.find(o=>o.geometry.boundingBox.min.y<.2)
const original=process.argv.includes('--original')||process.argv.includes('--control')
body.geometry=shapeHan(body.geometry)
if(!original){
 body.geometry=centreJoints(releaseYoke(body.geometry))
 animations.forEach(alignHan)
}
const hair=meshes.find(o=>o.geometry.boundingBox.min.y>1.2&&o.geometry.boundingBox.max.y>1.65)
const chest=scene.getObjectByName('Chest'),head=scene.getObjectByName('Head')
const bind=chest.matrixWorld.clone(),t=new T.Matrix4(),v=new T.Vector3()
const anim=new T.AnimationMixer(scene),look=new Attention(scene)
// Sweep the same moving jacket as the street, including the blade,
// underarm and cloth offsets, when measuring clearance.
const wearer={skin:scene,actions:new Map(animations.map(c=>[c.name,anim.clipAction(c)])),gripLoad:new T.Vector4()}
const grip=original?null:new DriverGrip(wearer)
const motion=new HairMotion(hair,head,scene,false,true)
const groom=motion.groom
assert(original?motion.count===70&&motion.contact:motion.count===32&&groom)
const select=(mesh,main)=>{
 const {skinIndex:s,skinWeight:w,position:p}=mesh.geometry.attributes
 const out=[]
 for(let i=0;i<p.count;i++){
  if(p.getY(i)>1.475||p.getZ(i)<.02||p.getY(i)<1.17)continue
  let sum=0
  for(let j=0;j<4;j++)if(mesh.skeleton.bones[s.getComponent(i,j)].name==='TailTip')sum+=w.getComponent(i,j)
  if(main&&sum<.285)continue
  out.push(i)
 }
 return out
}
const detail=motion.filaments.mesh
// The two generated vertices share a centre and expand only in the shader.
const groups=original?[select(body,true),select(hair,false),select(detail,false).filter(i=>i%2===0)]:[
 Array.from({length:groom.core.geometry.attributes.position.count},(_,i)=>i),
 Array.from({length:groom.hairs.geometry.attributes.position.count/2},(_,i)=>i*2),
 // Midpoints along the long edges catch inter-row intersections.
 Array.from({length:groom.core.geometry.attributes.position.count},(_,i)=>i).filter(i=>i%210<200)
]
console.log('groups',groups.map(g=>g.length))
const {position:p,skinIndex:j,skinWeight:wt}=body.geometry.attributes
// The jacket and exposed neck use separate triangle lists on one rig.
const si=body.geometry.index
const coat=body.getObjectByName('Han_Jacket')?.geometry.index
const cloth=[]
const clothv=new Map()
const eligible=i=>{
 if(Math.abs(p.getX(i))>.15||p.getZ(i)<.025||p.getY(i)<1.17||p.getY(i)>(original?1.468:1.494))return false
 for(let k=0;k<4;k++)if(wt.getComponent(i,k)>.001&&body.skeleton.bones[j.getComponent(i,k)].name.startsWith('Tail'))return false
 return true
}
for(const faces of coat?[si,coat]:[si])for(let n=0;n<faces.count;n+=3){
 const ids=[faces.getX(n),faces.getX(n+1),faces.getX(n+2)]
 if(ids.every(eligible)){
  const tri=[]
  for(const i of ids){
   if(!clothv.has(i))clothv.set(i,new T.Vector3())
   tri.push(clothv.get(i))
  }
  cloth.push(tri)
 }
}
console.log('sweeping',cloth.length,'outer jacket tris',clothv.size,'vertices')
const cell=(x,y)=>x+64*y
const grid=new Map()
const ix=x=>Math.floor(x*100)
function fitCloth(){
 grid.clear()
 for(const [i,vec] of clothv.entries())body.getVertexPosition(i,vec).applyMatrix4(body.matrixWorld).applyMatrix4(t)
 for(const tri of cloth){
  const [a,b,c]=tri
  const x0=ix(Math.min(a.x,b.x,c.x)),x1=ix(Math.max(a.x,b.x,c.x)),y0=ix(Math.min(a.y,b.y,c.y)),y1=ix(Math.max(a.y,b.y,c.y))
  for(let x=x0;x<=x1;x++)for(let y=y0;y<=y1;y++){
   const key=cell(x,y)
   if(!grid.has(key))grid.set(key,[])
   grid.get(key).push(tri)
  }
 }
}
const other=new T.Vector3()
const hit=[0,0,0]
function ray(x,y,z,k){
 const tris=grid.get(cell(ix(x),ix(y)))
 let near=1
 if(!tris)return near
 for(const [a,b,c] of tris){
  const u=b.x-a.x,v=b.y-a.y,r=c.x-a.x,s=c.y-a.y,det=u*s-r*v
  if(Math.abs(det)<1e-12)continue
  const w1=((x-a.x)*s-(y-a.y)*r)/det,w2=(u*(y-a.y)-v*(x-a.x))/det
  if(w1<0||w2<0||w1+w2>1)continue
  hit[k]++
  near=Math.min(near,z-((1-w1-w2)*a.z+w1*b.z+w2*c.z))
 }
 return near
}

// Disable only the contact step on this disposable clone for the control run.
const control=process.argv.includes('--control')
if(control)motion.contact.update=()=>{}
let poses=0,penetrations=0
for(const stress of [false,true])for(const clip of animations){
 hit.fill(0)
 const min=[Infinity,Infinity,Infinity],negative=[0,0,0]
 look.clear()
 anim.stopAllAction()
 anim.clipAction(clip).play()
 wearer.current=clip.name
 motion.update(1/60,false,true)
 for(let f=0;f<55;f++){
  look.restore()
  anim.setTime(f/55*clip.duration)
  const phase=f/55*Math.PI*2
  if(stress){
   head.rotateX(.17*Math.sin(phase))
   head.rotateY(.45*Math.cos(phase))
  }else if(clip.name==='Drive')look.drive(1/60,{},Math.sin(phase),1.1+f/50,false)
  else if(clip.name==='Idle')look.aim(1/60,{},Math.sin(phase),Math.cos(phase))
  grip?.support?.()
  grip?.effort?.update(1/60)
  grip?.shell?.update(1/60)
  motion.update(1/60,['Drive','Ride','Settle'].includes(clip.name),false)
  scene.updateMatrixWorld(true)
  t.copy(chest.matrixWorld).invert().premultiply(bind)
  fitCloth()
  for(const [k,m] of (original?[body,hair,detail]:[groom.core,groom.hairs,groom.core]).entries())for(const i of groups[k]){
   if(original)m.getVertexPosition(i,v).applyMatrix4(m.matrixWorld).applyMatrix4(t)
   else {
    const pos=m.geometry.attributes.position
    v.fromBufferAttribute(pos,i)
    if(k===2)v.lerp(other.fromBufferAttribute(pos,i+10),.5)
   }
   const distance=ray(v.x,v.y,v.z,k)
   if(distance<0){
    if(negative[k]===0)console.log('overlap',k,i,f,v.toArray().map(x=>Math.round(x*1000)))
    negative[k]++
   }
   min[k]=Math.min(min[k],distance)
  }
  poses++
 }
 assert(hit.every(n=>n>0))
 penetrations+=negative[0]+negative[1]+negative[2]
 console.log(clip.name,stress?'turned':'normal','minimum gap (mm)',min.map(x=>(x*1e3).toFixed(2)),'overlaps',negative)
}
console.log({poses,penetrations,control})
assert.equal(poses,990)
if(!control)assert.equal(penetrations,0)
