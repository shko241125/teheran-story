import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {readRig} from '../tools/read-rig'
import {ActorView} from '../src/view/assets'
import {Locomotion,StepCycle,type StreetFrame} from '../src/view/locomotion'
import {wrap} from '../src/math'

const frame=():StreetFrame=>({person:{x:0,z:0,yaw:0},time:0,camPitch:0,camYaw:0,footSpeed:0})
async function hero(){
 const gltf=await readRig('isol',undefined,false)
 const actor=Object.create(ActorView.prototype) as ActorView
 actor.skin=gltf.scene
 actor.mixer=new T.AnimationMixer(actor.skin)
 actor.actions=new Map(gltf.animations.map(clip=>[clip.name,actor.mixer.clipAction(clip)]))
 actor.shadow=new T.Mesh()
 return actor
}

test('world distance drives strides at slow stick speed, walk and sprint',()=>{
 for(const hz of [15,30,60])for(const [speed,length] of [[.41,1.44],[1.94,1.44],[5.5,3.20]]){
  const g=frame(),step=new StepCycle()
  g.footSpeed=speed
  step.update(g)
  for(let i=1;i<=hz*3;i++){
   g.time=i/hz;g.person.z=-speed*g.time
   step.update(g)
   const phase=step.phase
   step.update(g)
   assert.equal(phase,step.phase,'two draws of the same physics tick')
   if(speed>=1)assert(Math.abs(phase-(.14-g.person.z/length)%1)<1e-6)
  }
  const phase=step.phase
  for(let i=0;i<hz;i++){
   g.time+=1/hz
   step.update(g)
   assert(Math.abs(step.phase-phase)<1e-7,'stationary collision should stop gait')
  }
  assert.equal(step.moving,0)
 }
})

test('actual walk and run tracks blend at matching heel phases when crossing speed thresholds',async()=>{
 const actor=await hero(),g=frame(),motion=new Locomotion()
 for(let i=0;i<180;i++){
  const t=i%60
  g.footSpeed=(t<30?t:60-t)*.18
  g.person.z-=g.footSpeed/60;g.time+=1/60
  motion.prepare(actor,g);actor.mixer.update(1/60)
  const clips=['Idle','Walk','Run'].map(k=>actor.actions.get(k)!)
  const weight=clips.reduce((v,a)=>v+a.getEffectiveWeight(),0)
  assert(Math.abs(weight-1)<1e-5)
  const phases=clips.slice(1).map(a=>a.time/a.getClip().duration)
  assert(Math.abs(phases[0]-phases[1])<1e-6)
 }
 motion.release()
 actor.play('Enter',1,.09)
 for(let i=0;i<24;i++)actor.mixer.update(1/60)
 for(const name of ['Idle','Walk','Run']){
  const action=actor.actions.get(name)!
  assert.equal(action.timeScale,1)
  assert(!action.isRunning())
 }
})

test('packed foot stays planted on matching flat stance, no render-frequency skid',async()=>{
 const actor=await hero(),motion=new Locomotion()
 for(const speed of [1.94,5.5]){
  const g=frame()
  g.footSpeed=speed
  const ankle=actor.skin.getObjectByName('FootR')!
  let stride=-1,first=-1,last=-1,frames=0
  for(let i=0;i<240;i++){
   g.person.z=-speed*i/60;g.time=i/60
   motion.prepare(actor,g);actor.mixer.update(1/60)
   const phase=motion.step.phase
   if(phase>=(speed<2?.115:.051)&&phase<=(speed<2?.369:.114)){
    const pos=ankle.getWorldPosition(new T.Vector3())
    if(i!==last+1||stride===-1){first=pos.z+g.person.z;stride++}
    assert(Math.abs(first-(pos.z+g.person.z))<.003)
    assert(Math.abs(pos.y-.091)<.003)
    last=i;frames++
   }
  }
  assert(frames>=12)
  motion.release()
 }
})

test('the gaze anticipates a corner, follows the shorter arc and is reversible before another pose',async()=>{
 const actor=await hero(),motion=new Locomotion(),g=frame()
 const joints=['Waist','Chest','Neck','Head','Tail'].map(name=>actor.skin.getObjectByName(name)!)
 g.person.yaw=g.camYaw=Math.PI-.15
 for(let i=0;i<36;i++){
  g.footSpeed=4
  g.time+=1/60;g.person.z+=4/60
  g.person.yaw=g.camYaw=wrap(g.person.yaw+.027)
  motion.prepare(actor,g);actor.mixer.update(1/60)
  const reference=joints.map(j=>j.quaternion.clone())
  motion.apply()
  for(let j=0;j<joints.length;j++){
   assert(Math.abs(joints[j].quaternion.length()-1)<1e-7)
   assert(reference[j].angleTo(joints[j].quaternion)<.25)
  }
  if(i===35)motion.release()
  else motion.restore()
  for(let j=0;j<joints.length;j++)assert(joints[j].quaternion.equals(reference[j]))
  if(i>4&&i<35)assert(motion.step.look>.02&&motion.step.bank>.02)
 }
})

test('a stop produces a brief counter-lean and teleport clears rotational history',()=>{
 const g=frame(),s=new StepCycle()
 s.update(g)
 for(let i=1;i<=12;i++){
  g.time=i/60;g.person.z-=.09;g.person.yaw+=.04
  s.update(g)
 }
 assert(s.pitch<0&&s.bank>0)
 g.time+=1/60;s.update(g)
 assert(s.pitch>0)
 g.time+=1/60;g.person.x=300;s.update(g)
 assert.equal(s.pitch,0)
 assert.equal(s.bank,0)
 assert.equal(s.look,0)
})

test('both planted ankles follow the actual Teheran-ro grades without moving the simulation root',async()=>{
 const {city}=await import('../tools/driver')
 const actor=await hero(),motion=new Locomotion()
 const feet=['FootR','FootL'].map(name=>actor.skin.getObjectByName(name)!)
 const bones=['ThighR','ThighL','CalfR','CalfL',...feet.map(f=>f.name)].map(name=>actor.skin.getObjectByName(name)!)
 const hips=actor.skin.getObjectByName('Hips')!
 const error=(p:T.Vector3)=>Math.abs(p.y-city.surface(p.x,p.z)-.105)
 let samples=0,before=0,after=0
 for(const [x,z] of [[-1179,-21.51],[-610,-24.57],[-1012,-18.49]])for(const sign of [-1,1])for(const speed of [1.94,5.5]){
  const g=frame()
  g.footSpeed=speed;g.person.yaw=g.camYaw=-sign*Math.PI/2
  for(let i=0;i<90;i++){
   g.time=i/60;g.person.x=x+sign*g.time*speed;g.person.z=z
   actor.skin.position.set(g.person.x,city.surface(g.person.x,z)+.014,z)
   actor.skin.rotation.y=g.person.yaw
   const origin=actor.skin.position.clone()
   motion.prepare(actor,g);actor.mixer.update(1/60)
   const height=hips.position.y,reference=bones.map(b=>b.quaternion.clone())
   const raw=feet.map(f=>f.getWorldPosition(new T.Vector3()))
   motion.apply(city)
   for(let j=0;j<2;j++){
    const phase=(motion.step.phase+j*.5)%1
    if(phase<(speed<2?.115:.051)||phase>(speed<2?.369:.114))continue
    const ankle=feet[j].getWorldPosition(new T.Vector3())
    before=Math.max(before,error(raw[j]));after=Math.max(after,error(ankle))
    samples++
   }
   assert(origin.equals(actor.skin.position))
   for(const bone of bones)assert(Math.abs(bone.quaternion.length()-1)<1e-6)
   motion.restore()
   assert.equal(hips.position.y,height)
   for(let j=0;j<bones.length;j++)assert(bones[j].quaternion.equals(reference[j]))
  }
  motion.release()
 }
 if(process.env.MOTION_STATS)console.info({samples,before,after})
 assert(samples>250)
 assert(before>.009)
 assert(after<.003)
})

test('a raised curb changes boot height while keeping its sole parallel to the pavement',async()=>{
 const actor=await hero(),motion=new Locomotion(),g=frame()
 const curb={height:()=>0,surface:(_x:number,z:number)=>z<-.05?.108:0}
 g.footSpeed=1.94
 actor.skin.position.y=.014
 const ankle=actor.skin.getObjectByName('FootR')!
 motion.prepare(actor,g);actor.mixer.update(1/60)
 const base=ankle.getWorldPosition(new T.Vector3()),q=ankle.getWorldQuaternion(new T.Quaternion())
 assert(base.z<-.05)
 motion.apply(curb)
 const raised=ankle.getWorldPosition(new T.Vector3())
 assert(Math.abs(raised.y-base.y-.108)<1e-5)
 assert(ankle.getWorldQuaternion(new T.Quaternion()).angleTo(q)<1e-5)
 motion.release()
 assert(ankle.getWorldPosition(new T.Vector3()).distanceTo(base)<1e-5)
})

test('a blink uses the authored eyelid travel, independent of sprint cadence',async()=>{
 const actor=await hero(),motion=new Locomotion(),g=frame()
 const eye=actor.skin.getObjectByName('Blink')!
 const counts:number[]=[]
 for(const speed of [0,1.94,5.5]){
  g.footSpeed=speed
  const open=eye.position.clone()
  let closed=false,blinks=0
  for(let i=0;i<720;i++){
   g.time=i/60;g.person.z=-g.time*speed
   motion.prepare(actor,g);actor.mixer.update(1/60)
   const saved=eye.position.clone()
   motion.apply()
   const amount=eye.position.distanceTo(open)
   assert(amount<.0093)
   if(amount>.006&&!closed)blinks++
   closed=amount>.006
   motion.restore()
   assert(eye.position.equals(saved))
  }
  counts.push(blinks)
  motion.release()
 }
 assert.deepEqual(counts,[3,3,3])
})
