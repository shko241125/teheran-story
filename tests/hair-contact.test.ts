import assert from 'node:assert/strict'
import test from 'node:test'
import * as T from 'three'
import {clone} from 'three/addons/utils/SkeletonUtils.js'
import {readRig} from '../tools/read-rig'
import {HairMotion} from '../src/view/hair'
import {jacketDepth} from '../src/view/hairContact'

async function fit(){
 const {scene:source,animations}=await readRig('isol-han')
 // ActorView clones the skeleton for each primitive, sharing bone objects.
 const actor=new T.Group(),scene=clone(source)
 actor.add(scene)
 const mixer=new T.AnimationMixer(scene)
 const head=scene.getObjectByName('Head')!,chest=scene.getObjectByName('Chest')!
 const tip=scene.getObjectByName('TailTip')!,neutral=tip.position.clone()
 const parts:T.SkinnedMesh[]=[]
 scene.traverse(m=>{if(m instanceof T.SkinnedMesh)parts.push(m)})
 const body=parts.find(m=>m.geometry.boundingBox!.min.y<.2)!
 const locks=parts.find(m=>m.geometry.boundingBox!.min.y>1.2&&m.geometry.boundingBox!.max.y>1.65)!
 const hair=new HairMotion(locks,head,actor,false,true)
 actor.updateMatrixWorld(true)
 const bind=chest.matrixWorld.clone(),space=new T.Matrix4(),point=new T.Vector3()
 const inspect=(m:T.SkinnedMesh)=>{
  const {position:p,skinIndex:s,skinWeight:w}=m.geometry.attributes
  const ids:number[]=[]
  for(let i=0;i<p.count;i++){
   if(p.getY(i)>1.475||p.getY(i)<1.21||p.getZ(i)<.02)continue
   // All guide edges, plus the opaque underside free of the fused collar.
   let free=m===locks
   for(let j=0;j<4;j++)if(m.skeleton.bones[s.getComponent(i,j)]===tip&&w.getComponent(i,j)>.285)free=true
   if(free)ids.push(i)
  }
  assert(ids.length>1000)
  return ()=>{
   actor.updateMatrixWorld(true)
   space.copy(chest.matrixWorld).invert().premultiply(bind).multiply(m.matrixWorld)
   let clearance=Infinity
   for(const i of ids){
    // Decode the actual skinned point independently of the contact solver.
    m.getVertexPosition(i,point).applyMatrix4(space)
    clearance=Math.min(clearance,point.z-jacketDepth(point.x,point.y))
   }
   return clearance
  }
 }
 return {actor,head,tip,neutral,animations,mixer,hair,bodyGap:inspect(body),guideGap:inspect(locks)}
}

test('Gathered hair and the opaque tail clear the moving collar even during the deep seat transition',async()=>{
 const {actor,head,tip,neutral,animations,mixer,hair,bodyGap,guideGap}=await fit()
 // Sample the real seat transition first. Without projection both layers
 // are under the collar at this pose, so the test exercises actual contact.
 const settle=animations.find(a=>a.name==='Settle')!
 mixer.clipAction(settle).play()
 mixer.setTime(settle.duration*.5)
 assert(guideGap()<-.005)
 assert(bodyGap()<-.015)
 hair.update(1/60,true,true)
 assert(bodyGap()>.0007&&guideGap()>.0007)
 const held=tip.position.clone()
 hair.update(0,true,true)
 assert(tip.position.distanceTo(held)<1e-8)

 for(const clip of animations){
  mixer.stopAllAction()
  mixer.clipAction(clip).play()
  const seated=['Drive','Ride','Settle'].includes(clip.name)
  for(let i=0;i<12;i++){
   const t=i/12
   actor.position.set(1200+t,4,-195)
   actor.rotation.set(.12,Math.PI*t,-.05)
   mixer.setTime(clip.duration*t)
   // Include shoulder checks and a downward glance while moving.
   head.rotateY(.41*Math.cos(2*Math.PI*t))
   head.rotateX(.16*Math.sin(2*Math.PI*t))
   hair.update(1/60,seated,i<2)
   assert(bodyGap()>.0007,clip.name+' underside '+t)
   assert(guideGap()>.0007,clip.name+' guide '+t)
   assert(tip.position.distanceTo(neutral)<.105,clip.name+' hit safety stop')
  }
 }
})

test('Jacket contact releases smoothly across frame rates and cannot accumulate after a reset',async()=>{
 const {tip,neutral,animations,mixer,hair}=await fit()
 for(const hz of [30,60,120]){
  const seat=animations.find(a=>a.name==='Settle')!
  mixer.stopAllAction()
  mixer.clipAction(seat).play()
  mixer.setTime(seat.duration*.5)
  hair.update(1/hz,true,true)
  const peak=tip.position.distanceTo(neutral)
  assert(peak>.03)
  mixer.stopAllAction()
  mixer.clipAction(animations.find(a=>a.name==='Drive')!).play()
  mixer.setTime(.2)
  hair.update(1/hz,true,false)
  const first=tip.position.distanceTo(neutral)
  assert(first>0&&first<peak)
  for(let i=1;i<hz;i++)hair.update(1/hz,true,false)
  assert(tip.position.distanceTo(neutral)<1e-6)
  hair.update(1/hz,true,true)
  assert.deepEqual(tip.position,neutral)
 }
})
