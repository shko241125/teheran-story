import assert from 'node:assert/strict'
import test from 'node:test'
import * as T from 'three'
import {readRig} from '../tools/read-rig'
import {Bend,HairMotion} from '../src/view/hair'
import {Attention} from '../src/view/attention'

test('A lock lags behind its moving root and settles at 30, 60 and 120 Hz',()=>{
 const peaks:number[]=[]
 for(const hz of [30,60,120]){
  const b=new Bend(14,.56),p=new T.Vector3()
  b.pin(p)
  let peak=0
  for(let i=0;i<=hz;i++){
   p.x=.12*(1-Math.cos(Math.PI*Math.min(i/hz*2,1)))
   const d=b.step(p,1/hz)
   peak=Math.max(peak,-d.x)
   assert.ok(d.length()<=.08601)
  }
  peaks.push(peak)
  for(let i=0;i<hz;i++)b.step(p,1/hz)
  assert.ok(b.bend.length()<.00001)
  assert.equal(b.step(p.set(20,0,0),1/hz).length(),0)
  assert.equal(b.step(p.set(20.3,0,0),.5).length(),0)
 }
 assert.ok(Math.min(...peaks)>.006)
 assert.ok(Math.max(...peaks)-Math.min(...peaks)<.003)
})

for(const id of ['isol','isol-day','isol-fit'])test(id+' bends independently in motion and keeps the scalp pinned',async()=>{
 const {scene,animations}=await readRig(id)
 const candidates:T.Mesh[]=[]
 scene.traverse(m=>{
  if(m instanceof T.SkinnedMesh&&m.geometry.boundingBox!.min.y>1.12&&m.geometry.boundingBox!.max.y>1.7)candidates.push(m)
 })
 assert.equal(candidates.length,1)
 const mesh=candidates[0],original=mesh.geometry
 const rest=original.getAttribute('position')
 const head=scene.getObjectByName('Head')!
 const hair=new HairMotion(mesh,head,scene,id!=='isol-day')
 const moved=mesh.geometry.getAttribute('position')
 assert.notEqual(moved,rest)
 assert.ok(hair.count>=50)
 const mixer=new T.AnimationMixer(scene)
 const attention=new Attention(scene)
 const measured:Record<string,number>={}
 for(const name of ['Walk','Run','Turn']){
  mixer.stopAllAction()
  mixer.clipAction(animations.find(c=>c.name===(name==='Turn'?'Idle':name))!).play()
  hair.update(1/60,false,true)
  let max=0,fringe=0
  for(let i=0;i<90;i++){
   attention.restore()
   mixer.update(1/60)
   if(name==='Turn')attention.aim(1/60,{},i<30?1:-1,0)
   hair.update(1/60,false,false)
   for(let j=0;j<moved.count;j++){
    const d=Math.hypot(moved.getX(j)-rest.getX(j),moved.getY(j)-rest.getY(j),moved.getZ(j)-rest.getZ(j))
    max=Math.max(max,d)
    if(rest.getY(j)>1.703)assert.equal(d,0)
    // Only the short front tips above the eyebrows. Exclude the temples,
    // cap and the much longer locks at the back of the head.
    if(rest.getZ(j)<-.073&&rest.getY(j)<1.625&&rest.getY(j)>1.595&&Math.abs(rest.getX(j))<.04)
     fringe=Math.max(fringe,d)
   }
  }
  measured[name]=Math.round(max*10000)/10
  measured[name+'Front']=Math.round(fringe*100000)/100
  // The swept ponytail has no loose front fringe.
  if(id==='isol-fit')assert.equal(fringe,0)
  else assert.ok(fringe>.00002&&fringe<.004,name+' front '+fringe)
  assert.ok(max>.001&&max<.1,name+' '+max)
 }
 hair.update(1/60,true,true)
 const still=moved.array.slice()
 // Rigid motion of the enclosing car must not flap the hair.
 for(let i=0;i<30;i++){
  scene.position.z+=.4
  scene.rotation.y+=.031
  hair.update(1/60,true,false)
 }
 for(let j=0;j<moved.array.length;j++)assert.ok(Math.abs(still[j]-moved.array[j])<.00001)
 hair.update(1/60,false,true)
 assert.deepEqual(moved.array,rest.array)
 if(process.env.HAIR_STATS)console.log(id,hair.count,measured)
})
