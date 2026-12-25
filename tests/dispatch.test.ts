import assert from 'node:assert/strict'
import test from 'node:test'
import * as T from 'three'
import {readRig} from '../tools/read-rig'
import {ActorView} from '../src/view/assets'
import {dispatch,RadioGesture,takesIsol} from '../src/view/dispatch'
import {pronounce} from '../src/view/syllables'

test('three spoken lines articulate, settle and replay from the same cue',()=>{
 assert.deepEqual(takesIsol.map(t=>t.place),['역삼역','선릉역','삼성역'])
 for(const [i,take] of takesIsol.entries()){
  const cues=Array.from({length:Math.ceil(take.length*60)},(_,j)=>dispatch(i,j/60,false,-2.68))
  assert(cues.some(c=>(c.aperture??0)>.6))
  assert(cues.some(c=>(c.rounding??0)>.53))
  assert(cues.every(c=>Object.values(c).every(Number.isFinite)))
  assert.equal(dispatch(i,take.length+.1,false,0).speech,0)
  assert.deepEqual(cues[0],dispatch(i,0,false,-2.68))
 }
 assert(dispatch(1,.3,false,0).squint>dispatch(2,.3,false,0).squint)
 assert(dispatch(0,2,false,0).smile>dispatch(0,0,false,0).smile)
})
test('reduced motion holds the expression still and the full body poses rest the mouth',()=>{
 for(const i of [-1,0,1,2]){
  const fixed=dispatch(i,.15,true,.4)
  assert.equal(fixed.speech,0)
  assert.deepEqual(fixed,dispatch(i,1.5,true,.4))
 }
 const resting=dispatch(-1,.5,false,.1)
 assert.equal(resting.lookX,0)
 assert.equal(resting.speech,0)
 assert.equal(resting.aperture,undefined)
})

test('radio cues lead with the eyes, anticipate rounded vowels and keep consonant closures',()=>{
 let anticipation=0
 for(const [mood,take] of takesIsol.entries()){
  const early=dispatch(mood,.11,false,0)
  const late=dispatch(mood,.44,false,0)
  assert(Math.abs(early.lookX)>.47&&Math.abs(late.lookX)<.33)
  const poses:number[]=[],original:number[]=[]
  for(let i=1;i<take.length*60;i++){
   const t=i/60,raw=pronounce(take.text,t,take.length)
   const pose=dispatch(mood,t,false,0)
   if(!raw.aperture)assert.equal(pose.aperture,0)
   if((pose.rounding??0)>raw.rounding+.14)anticipation++
   original.push(raw.aperture)
   poses.push(pose.aperture!)
  }
  // Compare squared frame-to-frame changes in opening velocity.
  const roughness=(a:number[])=>a.reduce((sum,v,i)=>i<2?sum:sum+(v-2*a[i-1]+a[i-2])**2,0)
  assert(roughness(poses)<roughness(original)*.8)
  assert(Math.max(...poses)>.9)
 }
 // Only adjacent vowels qualify. The other lines have pauses or
 // closures before their strongly rounded vowels.
 assert(anticipation>0)
})

test('radio pauses use the authored eyelid span, a quick close and longer opening, and release the mixer',async()=>{
 const {scene,animations}=await readRig('isol',undefined,false)
 const actor=Object.create(ActorView.prototype) as ActorView
 actor.skin=scene
 actor.mixer=new T.AnimationMixer(scene)
 actor.actions=new Map(animations.map(c=>[c.name,actor.mixer.clipAction(c)]))
 const gesture=new RadioGesture(actor)
 const joints=['Chest','Neck','Head','Tail'].map(n=>scene.getObjectByName(n)!)
 const lid=scene.getObjectByName('Blink')!.position,open=lid.clone()
 actor.actions.get('Idle')!.play()
 for(const [mood,pause] of [1.34,1.96,.74].entries()){
  let motion=0
  const sample=(t:number)=>{
   actor.mixer.setTime(t)
   const raw=joints.map(j=>j.quaternion.clone()),initial=lid.clone()
   gesture.apply(mood,t)
   const travel=lid.distanceTo(open)
   for(let i=0;i<joints.length;i++){
    const q=joints[i].quaternion
    assert(Math.abs(q.length()-1)<1e-6)
    motion=Math.max(motion,raw[i].angleTo(q))
   }
   gesture.restore()
   assert(initial.equals(lid))
   for(let i=0;i<joints.length;i++)assert(raw[i].equals(joints[i].quaternion))
   return travel
  }
  assert(sample(.4)<.0001)
  assert(sample(pause-.065)<.0001)
  const shut=sample(pause+.02)
  assert(shut>.0085&&shut<.0093)
  assert(sample(pause+.095)>shut*.5)
  assert(sample(pause+.18)<.0001)
  assert(motion>.035&&motion<.09)
  assert.equal(dispatch(mood,pause,false,0).aperture,0)
 }
})
