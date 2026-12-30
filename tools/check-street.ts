// Run after npm run gcd -- game. This deliberately inspects locally built
// meshes, since the public repository cannot distribute the OpenGame files.
import assert from 'node:assert/strict'
import * as T from 'three'
import {readRig} from './read-rig'
import {restPitch,fitMotion} from '../src/view/stance'
import {streetLooks} from '../src/residents'

const {animations}=await readRig('mission/street-office',undefined,false)
assert.equal(animations.length,18)
let samples=0
for(const id of streetLooks){
 const {scene}=await readRig('mission/street-'+id)
 const mixer=new T.AnimationMixer(scene),pitch=restPitch(scene)
 for(const clip of animations){
  assert.ok(clip.tracks.length>30)
  const fitted=fitMotion(clip,pitch)
  mixer.stopAllAction()
  for(const track of fitted.tracks){
   const {nodeName}=T.PropertyBinding.parseTrackName(track.name)
   assert.ok(scene.getObjectByName(nodeName),id+' '+track.name)
  }
  mixer.clipAction(fitted).play()
  for(const t of [.12,.49,.81]){
   mixer.setTime(t*clip.duration)
   scene.updateMatrixWorld()
   scene.traverse(o=>{
    if(o instanceof T.Bone)assert.ok(o.matrixWorld.elements.every(Number.isFinite),id+' '+clip.name+' '+o.name)
   })
   samples++
  }
  if(clip.name==='standing_idle'){
   const box=new T.Box3().setFromObject(scene,true)
   const tilt=T.MathUtils.radToDeg(restPitch(scene))
   const height=box.max.y-box.min.y
   assert.ok(Math.abs(tilt)<4&&height>1.4&&height<2.1&&Math.abs(box.min.y)<.04,id)
  }
 }
}
console.log({looks:streetLooks.length,motions:animations.length,samples})
