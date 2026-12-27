import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {CARS} from '../src/drive'
import {Studio,studioProjection} from '../src/view/studio'

const displays=[320/664,360/800,390/844,390/895,428/926,.75,1,1.25,16/9,844/390,21/9]
test('garage lens never backs through a wall and the default framing leaves the car inside every aspect ratio',()=>{
 const camera=new T.PerspectiveCamera(35,1,.025,88)
 for(const [subject,car] of CARS.entries())for(const aspect of displays)for(const zoom of [.73,1,2.33]){
  for(let i=0;i<24;i++){
   studioProjection(camera,aspect,{subject,horizontal:Math.PI*i/12,elevation:.27,seated:false,cabin:false,zoom})
   assert(Math.hypot(camera.position.x,camera.position.z)<7.4)
   if(zoom>1)continue
   camera.updateMatrixWorld()
   for(const u of [-1,1])for(const v of [-1,1]){
    const p=new T.Vector3(car.w*.5*u,car.h*.49,car.l*.5*v).project(camera)
    assert(Math.abs(p.x)<1,car.id+' '+aspect.toFixed(2)+' x='+p.x)
    assert(p.z>=0&&p.z<1)
   }
  }
 }
})
test('the driver face, wrist and steering hub are visible from the passenger seat on tall screens',()=>{
 const camera=new T.PerspectiveCamera(35,1,.025,88)
 for(const [subject,car] of CARS.entries())for(const aspect of displays){
  studioProjection(camera,aspect,{subject,horizontal:1.355,elevation:.218,seated:true,cabin:true,zoom:1})
  camera.updateMatrixWorld()
  for(const offset of [[0,.57,.046],[0,.739,.068],[.185,.334,-.442],[0,.34,-.515],[0,.51,-.57]]){
   const p=new T.Vector3().fromArray(car.seat).add(new T.Vector3().fromArray(offset)).project(camera)
   assert(Math.abs(p.x)<.99&&Math.abs(p.y)<.99&&p.z<1,car.id+' '+aspect.toFixed(2)+' at '+p.toArray().map(x=>x.toFixed(3)))
  }
 }
})

test('portrait lens zoom keeps a stable working distance and the eyes in frame',()=>{
 const camera=new T.PerspectiveCamera()
 for(const aspect of displays){
  let fov=180
  for(const zoom of [6.32,7.84,10.32]){
   studioProjection(camera,aspect,{subject:3,horizontal:-2.68,elevation:.054,seated:false,cabin:false,zoom})
   assert(camera.position.distanceTo(new T.Vector3(0,1.57,0))>=.589)
   assert(camera.fov<=fov)
   camera.updateMatrixWorld()
   for(const x of [-.034,.034]){
    const p=new T.Vector3(x,1.602,-.072).project(camera)
    assert(Math.max(Math.abs(p.x),Math.abs(p.y))<.91)
   }
   fov=camera.fov
  }
 }
})

test('tap to look tolerates jitter and never captures a drag, pinch or cancellation',()=>{
 const area=Object.assign(new EventTarget(),{
  setPointerCapture(){},getBoundingClientRect:()=>({left:20,top:40,width:400,height:800})
 })
 const aims:number[][]=[]
 let moves=0,pinches=0
 const studio=Object.assign(Object.create(Studio.prototype),{
  portrait:true,points:new Map(),directGaze:(x:number,y:number)=>aims.push([x,y]),
  orbit:()=>moves++,adjustZoom:()=>pinches++
 })
 studio.control(area)
 const emit=(phase:string,x:number,id=1,y=440)=>area.dispatchEvent(
  Object.assign(new Event(phase),{clientX:x,clientY:y,pointerId:id}))
 emit('pointerdown',365);emit('pointermove',367);emit('pointerup',365)
 assert.equal(aims.length,1)
 assert(aims[0][0]>.9&&aims[0][1]===0&&moves===0)
 emit('pointerdown',307);emit('pointermove',360);emit('pointerup',307)
 emit('pointerdown',351);emit('pointercancel',351);emit('pointerup',351)
 emit('pointerdown',89);emit('pointerdown',321,2);emit('pointermove',325,2)
 emit('pointerup',325,2);emit('pointerup',89)
 assert.equal(moves,1)
 assert.equal(pinches,1)
 assert.equal(aims.length,1)
 emit('pointerdown',220);emit('pointerup',220)
 assert.deepEqual(aims[1],[0,0])
})
