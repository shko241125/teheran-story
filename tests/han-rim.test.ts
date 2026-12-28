import assert from 'node:assert/strict'
import test from 'node:test'
import * as T from 'three'
import {readRig} from '../tools/read-rig'
import {inspectGrip} from '../tools/actors/rim'
import {CARS,STEERING_LIMIT} from '../src/drive'
import type {Game} from '../src/game'
import {inCabin} from '../src/view/pilot'
import {DriverGrip} from '../src/view/grip'
import type {ActorView,CarView} from '../src/view/assets'

test('Both grips stay close to the leather and clear the steering meshes throughout full lock',async()=>{
 const {scene:skin,animations}=await readRig('isol-han','Drive')
 const grip=new DriverGrip({skin} as ActorView)
 const mixer=new T.AnimationMixer(skin)
 mixer.clipAction(animations[0]).play()
 const axis=new T.Vector3(0,-Math.sin(Math.PI/9),-Math.cos(Math.PI/9))
 for(const {id,seat} of CARS){
  const {scene:root}=await readRig(id)
  const steering=root.getObjectByName('steering')!
  const car={root,steering,angle:0} as CarView
  root.add(skin)
  skin.position.fromArray(seat)
  skin.position.y-=.932
  const snap=new Float32Array(32)
  snap[6]=1
  const driver={vehicle:{seat},car:{snap,slip:0},city:{onRoad:()=>true},
   state:{settings:{reduced:false}},camPitch:0,camLook:0} as unknown as Game
  // Check settled pressure for every car. In the GT, also exercise
  // pressure lag as the steering reverses and the Drive clip loops.
  const samples=[-1,0,1].map(turn=>({turn,time:.25,settled:true}))
  if(id==='sport'){
   for(let i=0;i<=80;i++)samples.push({turn:-Math.cos(i*Math.PI/40),time:i/60,settled:i===0})
  }
  for(const {turn,time,settled} of samples){
   grip.restore()
   mixer.setTime(time)
   car.angle=STEERING_LIMIT*turn
   steering.quaternion.setFromAxisAngle(axis,car.angle)
   root.updateMatrixWorld(true)
   grip.pose(car,1/60,settled)
   const {rim,other,gaps,pads}=inspectGrip(skin,steering)
   for(const aspect of [16/9,844/390,390/844]){
    const cam=new T.PerspectiveCamera(50,aspect)
    inCabin(driver,cam)
    cam.updateMatrixWorld(true)
    for(const joint of ['HandL','DigitsL','HandR','DigitsR']){
     const p=skin.getObjectByName(joint)!.getWorldPosition(new T.Vector3()).project(cam)
     assert(Math.abs(p.x)<.97&&Math.abs(p.y)<.9&&Math.abs(p.z)<1,
      id+' '+joint+' at '+turn+' aspect '+aspect+' projects to '+p.toArray())
    }
   }
   assert.equal(rim,0,id+' leather intersections at '+turn)
   assert.equal(other,0,id+' trim or spoke intersections at '+turn)
   for(let i=0;i<10;i++){
    assert(gaps[i]<1&&pads[i]>=8,id+' digit '+i+' at '+turn+' gap '+gaps[i]+' mm')
   }
  }
 }
})
