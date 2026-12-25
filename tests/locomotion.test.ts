import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {readRig} from '../tools/read-rig'
import {ActorView} from '../src/view/assets'
import {Locomotion,StepCycle,type StreetFrame} from '../src/view/locomotion'
import {ease,rng,wrap} from '../src/math'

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

test('actual controls transfer the supporting foot at starts, reversals, side steps and stationary turns',async()=>{
 const {freshGame}=await import('../tools/driver')
 const {neutral}=await import('../src/controls')
 const actor=await hero()
 const shoes=['FootR','FootL'].map(name=>actor.skin.getObjectByName(name)!)
 const durations:number[]=[]
 for(const mode of ['walk','run','pivot','analog','repeat']){
  const g=await freshGame({stage:10}),motion=new Locomotion()
  g.mode(false);g.walking=true;g.footSpeed=0
  Object.assign(g.person,{x:-617,z:-29.5,yaw:0});g.camYaw=0
  const drift:number[]=[],lift=[0,0]
  let last:T.Vector3[]=[],air=0,travel=0,minGap=Infinity
  for(let i=0;i<265;i++){
   const f=neutral()
   if(mode==='pivot'){
    if(i===35){
     g.marker={x:-617,z:18,name:'회전 기준점'}
     f.tap.add('camera')
    }
   }else if(mode==='repeat'){
    if(i>=30&&i<179)f.throttle=i%12<6?1:-1
   }else{
    if(i>=30&&i<85)f.throttle=1
    if(i>=85&&i<130)f.throttle=-1
    if(i>=130&&i<155)f.turn=1
    if(i>=200&&i<238)f.turn=-1
    if(mode==='analog'){f.touch=true;f.throttle*=.32;f.turn*=.32}
    f.sprint=mode==='run'
   }
   const {x,z}=g.person
   g.tick(f)
   travel+=Math.hypot(g.person.x-x,g.person.z-z)
   actor.skin.position.set(g.person.x,g.city.surface(g.person.x,g.person.z)+.014,g.person.z)
   actor.skin.rotation.y=g.person.yaw
   const start=performance.now()
   motion.restore();motion.prepare(actor,g);actor.mixer.update(1/60);motion.apply(g.city)
   if(i>29)durations.push((performance.now()-start)*1000)
   assert.equal(actor.skin.position.x,g.person.x)
   assert.equal(actor.skin.position.z,g.person.z)
   const points=shoes.map((foot,j)=>{
    const p=foot.getWorldPosition(new T.Vector3())
    p.y-=g.city.surface(p.x,p.z)+.105
    assert(p.y>-.005&&p.y<.57)
    if(i>30&&p.y<.013&&last[j].y<.013){
     drift.push(Math.hypot(p.x-last[j].x,p.z-last[j].z)*1000)
    }
    lift[j]=Math.max(lift[j],p.y)
    return p
   })
   minGap=Math.min(minGap,points[0].distanceTo(points[1]))
   if(points.every(p=>p.y>.031))air++
   last=points
  }
  motion.release()
  const max=Math.max(...drift),mean=drift.reduce((a,b)=>a+b,0)/drift.length
  if(process.env.MOTION_STATS)console.info({mode,samples:drift.length,travel,mean,max,lift,minGap,air})
  assert(minGap>.095&&drift.length>95,'articulated boots stay separated')
  if(mode==='pivot'){
   assert.equal(travel,0)
   assert(Math.abs(wrap(g.person.yaw-Math.PI))<.01)
   assert(lift.every(h=>h>.055&&h<.075))
   assert(max<8&&mean<.1&&air===0)
  }else{
   assert(travel>1.5)
   assert(max<98&&mean<(mode==='repeat'?6:3))
   if(mode==='walk'||mode==='analog')assert.equal(air,0)
  }
 }
 if(process.env.MOTION_STATS){
  durations.sort((a,b)=>a-b)
  console.info({samples:durations.length,mixerAndMotionUs:{median:durations[durations.length>>1],p95:durations[Math.floor(durations.length*.95)]}})
 }
})

test('pausing or skipping the procedural pass leaves no stale foot pin or pelvis twist',async()=>{
 const actor=await hero(),g=frame(),motion=new Locomotion()
 const sky={height:()=>0,surface:()=>0}
 const hips=actor.skin.getObjectByName('Hips')!
 const feet=['FootL','FootR'].map(name=>actor.skin.getObjectByName(name)!)
 actor.skin.position.y=.014
 for(let i=0;i<44;i++){
  motion.restore()
  g.time=i/60
  g.person.yaw=i<11?i*.136:1.36
  actor.skin.rotation.y=g.person.yaw
  if(i>12&&i<36)g.person.z-=.058
  actor.skin.position.z=g.person.z
  motion.prepare(actor,g);actor.mixer.update(1/60)
  const saved=hips.position.clone(),rotation=hips.quaternion.clone()
  if(i>10&&i<36)continue
  motion.apply(sky)
  const first=feet.map(f=>f.getWorldPosition(new T.Vector3()))
  motion.restore()
  assert(hips.position.equals(saved)&&hips.quaternion.equals(rotation))
  motion.prepare(actor,g);actor.mixer.update(0);motion.apply(sky)
  for(let j=0;j<2;j++)assert(first[j].distanceTo(feet[j].getWorldPosition(new T.Vector3()))<1e-5)
 }
 motion.release()
})

test('a 90-degree turn uses alternating steps at 15, 30 and 60 Hz',async()=>{
 const actor=await hero(),ground={height:()=>0,surface:()=>0}
 const feet=['FootR','FootL'].map(name=>actor.skin.getObjectByName(name)!)
 actor.skin.position.y=.014
 for(const hz of [15,30,60])for(const sign of [-1,1]){
  const g=frame(),motion=new Locomotion()
  const steps:number[]=[]
  let last=-1
  for(let i=0;i<=hz;i++){
   g.time=i/hz
   g.person.yaw=g.camYaw=sign*Math.PI*.5*(1-Math.exp(-6.8*g.time))
   actor.skin.rotation.y=g.person.yaw
   motion.restore();motion.prepare(actor,g);actor.mixer.update(1/hz);motion.apply(ground)
   const heights=feet.map(f=>f.getWorldPosition(new T.Vector3()).y)
   assert(Math.min(...heights)<.11)
   const raised=heights.findIndex(h=>h>.12)
   if(raised!==-1&&raised!==last)steps.push(raised)
   last=raised
  }
  assert(steps.length===2||steps.length===3)
  assert.notEqual(steps[0],steps[1])
  motion.release()
 }
})

test('minute-long change-of-direction stress keeps both boots apart on a transverse grade',async()=>{
 const actor=await hero()
 const slope=(x:number,z:number)=>.033*x+.058*z
 const grade={height:slope,surface:slope}
 const feet=['FootR','FootL'].map(name=>actor.skin.getObjectByName(name)!)
 const joints=['Hips','ThighR','CalfR','FootR','ThighL','CalfL','FootL','Waist','Chest','Head']
  .map(name=>actor.skin.getObjectByName(name)!)
 const right=new T.Vector3(),left=new T.Vector3()
 for(const hz of [15,30,60]){
  const g=frame(),rand=rng(61729),motion=new Locomotion()
  let aim=0,pace=0,minGap=1
  for(let i=0;i<3600;i++){
   if(i%8===0){
    aim=(rand()-.5)*Math.PI*2
    pace=rand()<.3?0:rand()<.45?5.5:rand()*1.94
   }
   g.time=i/60
   g.footSpeed+=(pace-g.footSpeed)*ease(14,1/60)
   const p=g.person
   if(pace>.1)p.yaw+=wrap(aim-p.yaw)*ease(19,1/60)
   p.x-=g.footSpeed*Math.sin(p.yaw)/60;p.z-=g.footSpeed*Math.cos(p.yaw)/60
   if(i%(60/hz)!==0)continue
   actor.skin.position.set(p.x,slope(p.x,p.z)+.014,p.z);actor.skin.rotation.y=p.yaw
   motion.restore();motion.prepare(actor,g);actor.mixer.update(1/hz);motion.apply(grade)
   for(const joint of joints)assert(Math.abs(joint.quaternion.length()-1)<1e-6)
   minGap=Math.min(minGap,feet[0].getWorldPosition(right).distanceTo(feet[1].getWorldPosition(left)))
  }
  if(process.env.MOTION_STATS)console.info({hz,minGap})
  assert(minGap>.095)
  motion.release()
 }
})

test('the iris leads a street turn then recentres as the head arrives, even after driving',async()=>{
 const actor=await hero(),g=frame(),motion=new Locomotion()
 const {createExpression}=await import('../src/view/expression')
 const face=createExpression(actor.skin)
 const eye=actor.skin.getObjectByName('FaceGaze')!.position,centre=eye.clone()
 for(const sign of [-1,1]){
  face.update(2,{lookX:sign})
  g.time=0;g.camYaw=0
  motion.prepare(actor,g)
  // The last driving pose must not become the reference pose.
  face.reset()
  g.camYaw=sign*Math.PI/2
  let early=0,late=0
  for(let i=1;i<=60;i++){
   g.time=i/60
   motion.prepare(actor,g);actor.mixer.update(1/60);motion.apply()
   const shift=(centre.x-eye.x)*sign
   if(i===2)early=shift
   if(i===60)late=shift
   assert(shift>=0&&shift<.0017)
   motion.restore()
   assert(eye.equals(centre))
  }
  assert(early>.0008&&late>.0001&&late<early*.45)
  motion.release()
 }
})
