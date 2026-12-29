import assert from 'node:assert/strict'
import test from 'node:test'
import * as T from 'three'
import {readRig} from '../tools/read-rig'
import {pedestrians,prepareRoadAsset,roadAsset,roadCars,roadExpression,RoadSteering} from '../src/view/road-pack'

test('The supplied GLBs resolve by role without replacing episode-specific props',async()=>{
 assert.equal(roadAsset('isol-han'),'han_isol')
 assert.equal(roadAsset('haru'),'bus')
 for(const id of ['isol-day','dawn-rider','haru-cabin','minseo','taeseong'])assert.equal(roadAsset(id),undefined)
 for(const id of pedestrians.flat()){
  const g=prepareRoadAsset(await readRig('ro/'+id,undefined,false),id)
  assert.equal(g.scene.children[0].quaternion.w,1)
  for(const key of ['Idle','Walk','Answer'])assert.ok(g.animations.some(c=>c.name===key),id+' '+key)
 }
})

test('Han Isol keeps the uploaded skeleton, steering samples and facial morphs',async()=>{
 const g=prepareRoadAsset(await readRig('ro/han_isol'),'han_isol')
 const mixer=new T.AnimationMixer(g.scene)
 const action=(key:string)=>mixer.clipAction(g.animations.find(c=>c.name===key)!)
 for(const key of ['Idle','Walk','Run','Sprint','Repair','Enter','Exit','Drive','Steer']){
  const a=action(key)
  for(const track of a.getClip().tracks)assert.ok(g.scene.getObjectByName(track.name.split('.')[0]),track.name)
  a.play();mixer.update(.2);a.stop()
 }
 const drive=action('Drive').play(),steer=new RoadSteering(mixer,drive,action('Steer'))
 const wrist=g.scene.getObjectByName('HandL')!
 const heights=[-1,0,1].map(x=>{
  steer.apply(x)
  return wrist.getWorldPosition(new T.Vector3()).y
 })
 assert.ok(heights[0]<heights[1]&&heights[1]<heights[2],heights.join(','))
 steer.restore()
 assert.ok(drive.enabled)
 const face=roadExpression(g.scene)
 assert.ok(face.enabled)
 face.update(.02,{smile:.6},1.58)
 g.scene.traverse(o=>{
  if(o instanceof T.Mesh&&o.morphTargetDictionary?.blink!==undefined){
   assert.equal(o.morphTargetInfluences![o.morphTargetDictionary.blink],1)
   assert.equal(o.morphTargetInfluences![o.morphTargetDictionary.smile],.6)
  }
 })
})

test('Each of the nine street vehicles has four independently bound wheels',async()=>{
 for(const id of roadCars){
  const g=prepareRoadAsset(await readRig('ro/'+id),id)
  for(const key of ['Body','wheel_FL','wheel_FR','wheel_RL','wheel_RR']){
   const node=g.scene.getObjectByName(key)
   assert.ok(node,id+' '+key)
   if(key!=='Body')assert.ok(node.position.y>0)
  }
 }
})
