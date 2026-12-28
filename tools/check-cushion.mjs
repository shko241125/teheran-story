import {alignHan,centreJoints} from '../src/view/han-alignment.ts'
// Independently rasterize the front surface of each production seat in
// 1 mm cells. Compare actual posed geometry with the mesh, not the proxy.
import assert from 'node:assert/strict'
import * as T from 'three'
import {CARS} from '../src/drive.ts'
import {readRig} from './read-rig.ts'
import {HairMotion} from '../src/view/hair.ts'
import {shapeHan} from '../src/view/han-form.ts'
import {releaseYoke} from '../src/view/han-yoke.ts'
import {Attention} from '../src/view/attention.ts'

const cols=340,rows=550
async function upholstery({id,seat}){
 const {scene}=await readRig(id)
 scene.updateMatrixWorld(true)
 const field=new Float32Array(cols*rows).fill(Infinity)
 const origin=new T.Vector3(...seat).add(new T.Vector3(-.17,.168,0))
 scene.traverse(m=>{
  if(!m.isMesh||!m.name.startsWith('Body'))return
  const {index,attributes:{position:p}}=m.geometry
  const pts=Array.from({length:p.count},(_,i)=>new T.Vector3().fromBufferAttribute(p,i)
   .applyMatrix4(m.matrixWorld).sub(origin).multiplyScalar(1000))
  for(let i=0;i<index.count;i+=3){
   const a=pts[index.getX(i)],b=pts[index.getX(i+1)],c=pts[index.getX(i+2)]
   if(Math.min(a.z,b.z,c.z)<110||Math.max(a.z,b.z,c.z)>474)continue
   const u=b.x-a.x,v=b.y-a.y,r=c.x-a.x,s=c.y-a.y,det=u*s-r*v
   if(Math.abs(det)<.000001)continue
   const x0=Math.max(0,Math.ceil(Math.min(a.x,b.x,c.x))),x1=Math.min(cols-1,Math.max(a.x,b.x,c.x))
   const y0=Math.max(0,Math.ceil(Math.min(a.y,b.y,c.y))),y1=Math.min(rows-1,Math.max(a.y,b.y,c.y))
   for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
    const m=((x-a.x)*s-(y-a.y)*r)/det,n=(u*(y-a.y)-v*(x-a.x))/det
    if(m>=0&&n>=0&&m+n<=1)field[y*cols+x]=Math.min(field[y*cols+x],a.z+(b.z-a.z)*m+(c.z-a.z)*n)
   }
  }
 })
 const mid=field[428*cols+170]
 assert(mid>270&&mid<280,id+' headrest front '+mid)
 return field
}

const {scene,animations}=await readRig('isol-han','Drive')
const m=scene.getObjectByName('Han_Isol_1'),head=scene.getObjectByName('Head')
m.geometry=centreJoints(releaseYoke(shapeHan(m.geometry)))
animations.forEach(alignHan)
scene.updateMatrixWorld(true)
const motion=new HairMotion(scene.getObjectByName('Han_Isol_4'),head,scene,false,true)
const {groom}=motion
const anim=new T.AnimationMixer(scene),look=new Attention(scene)
anim.clipAction(animations[0]).play()
const pt=new T.Vector3()
for(const car of CARS){
 const field=await upholstery(car)
 for(const compact of [false,true]){
  groom.compact=compact
  const idle=[Infinity,Infinity],pressed=[Infinity,Infinity]
  let hits=0,overlap=0,point=null,min=Infinity
  look.clear()
  anim.setTime(0)
  motion.update(0,true,true,undefined,0,0)
  for(let f=0;f<180;f++){
   look.restore()
   anim.update(1/60)
   look.drive(1/60,{},Math.sin(f*.053)*.92,f/60,false)
   const accel=f<30?0:f<108?7:f<144?-6:0
   motion.update(1/60,true,false,undefined,0,accel)
   scene.updateMatrixWorld(true)
   if(groom.motion.seat.touches)hits++
   for(const [k,mesh] of [groom.core,groom.hairs].entries()){
    const p=mesh.geometry.attributes.position
    const count=compact&&k?p.count*6/16:p.count
    for(let i=0;i<count;i+=k?2:1){
     if(compact&&Math.floor(i/(k?2:10))%2)continue
     pt.fromBufferAttribute(p,i).applyMatrix4(mesh.matrixWorld).multiplyScalar(1e3)
     const x=Math.round(pt.x)+170,y=Math.round(pt.y)-1100
     if(x<0||x>=cols||y<0||y>=rows)continue
     const gap=field[y*cols+x]-pt.z
     if(gap<min){min=gap;point=[k,f,i,...pt.toArray().map(Math.round)]}
     if(gap<0)overlap++
     if(y<347)continue
     if(f<30)idle[k]=Math.min(idle[k],gap)
     if(f>=65&&f<108)pressed[k]=Math.min(pressed[k],gap)
    }
   }
  }
  const mm=x=>+x.toFixed(2)
  console.log(car.id,compact?'mobile':'full',JSON.stringify({idle:idle.map(mm),pressed:pressed.map(mm),min:mm(min),point,hits,overlap}))
  assert.equal(overlap,0)
  assert(hits>10&&Math.min(...pressed)<8&&Math.min(...idle)>12)
 }
}
