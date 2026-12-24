import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {CARS} from '../src/drive'
import {studioProjection} from '../src/view/studio'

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
