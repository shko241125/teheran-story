import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {CARS} from '../src/drive'
import {readRig} from '../tools/read-rig'
import {Studio} from '../src/view/studio'

test('bumper returns taper continuously on both sides in close and traffic models',async()=>{
 for(const car of CARS.slice(0,2)){
  for(const suffix of ['','-low']){
   const id=car.id+suffix
   const scene=(await readRig(id)).scene
   scene.updateMatrixWorld(true)
   const body=scene.getObjectByName('Body')!
   // A horizontal section above the vents, clear of the wheel arches.
   // Sample outside the plate and measure inset from the car footprint.
   for(const end of [-1,1])for(const side of [-1,1]){
    const inset=[.44,.52,.6,.65,.7,.74].map(x=>{
     const ray=new T.Raycaster(new T.Vector3(x*side,.485,end*3),new T.Vector3(0,0,-end))
     const hit=ray.intersectObject(body,true)[0]
     assert(hit,id+' missing body at '+x)
     return hit.distance-(3-car.l/2)
    })
    for(let j=1;j<inset.length;j++)assert(inset[j]>inset[j-1],id+' reversed corner '+inset)
    assert(inset[4]>.16&&inset[4]<.26,id+' bumper inset '+inset[4])
   }
  }
 }
})

test('turntable rotation stops the motor and keeps rim and exterior angles in range',()=>{
 const studio=Object.create(Studio.prototype) as Studio
 Object.assign(studio,{rim:false,spin:true,horizontal:0,elevation:.05,cabin:false})
 studio.orbit(.12,-.08)
 assert.equal(studio.spin,false)
 assert.equal(studio.horizontal,.12)
 assert.equal(studio.elevation,-.012)
 studio.rim=true
 studio.orbit(-2,2)
 assert.equal(studio.horizontal,-.77)
 assert.equal(studio.elevation,1.33)
 studio.orbit(2,0)
 assert.equal(studio.horizontal,.99)
})
