import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {readRig} from '../tools/read-rig'
import {ActorView} from '../src/view/assets'
import {Locomotion} from '../src/view/locomotion'
import {MotionStudy} from '../src/view/motion-study'
import {ease,lerp} from '../src/math'

async function hero(){
 const {scene,animations}=await readRig('isol-han')
 const actor=Object.create(ActorView.prototype) as ActorView
 actor.skin=scene
 actor.root=new T.Group()
 actor.root.add(scene)
 actor.mixer=new T.AnimationMixer(scene)
 actor.actions=new Map(animations.map(clip=>[clip.name,actor.mixer.clipAction(clip)]))
 actor.shadow=new T.Mesh()
 return actor
}

test('Both arms ease into a sprint, brace through a cut and restore all local rotations',async()=>{
 const actor=await hero(),m=new Locomotion()
 const g={time:0,person:{x:0,z:0,yaw:0},camYaw:0,camPitch:0,footSpeed:1.94}
 const joints=['Clavicle','Arm','Forearm','Hand'].flatMap(n=>['L','R'].map(s=>actor.skin.getObjectByName(n+s)!))
 const peak=[0,0],turn=[0,0],last:T.Quaternion[][]=[[],[]]
 for(let i=0;i<170;i++){
  const dt=1/60
  g.time+=dt
  g.footSpeed=lerp(g.footSpeed,i<28||i>120?1.94:5.5,ease(14,dt))
  g.person.yaw=lerp(g.person.yaw,i<62?0:i<83?1.27:-1.27,ease(19,dt))
  g.person.z-=g.footSpeed*dt
  m.prepare(actor,g);actor.mixer.update(dt)
  const before=joints.map(b=>b.quaternion.clone())
  m.apply()
  const after=joints.map(b=>b.quaternion.clone())
  for(const [j,pose] of [before,after].entries()){
   for(let k=0;k<pose.length;k++){
    assert(Math.abs(pose[k].length()-1)<1e-5)
    if(i>=28&&i<44&&k>=2)peak[j]=Math.max(peak[j],last[j][k].angleTo(pose[k]))
    if(i>=62&&i<115&&k<2)turn[k]=Math.max(turn[k],before[k].angleTo(after[k]))
   }
   last[j]=pose
  }
  m.restore()
  assert(joints.every((b,k)=>b.quaternion.equals(before[k])))
 }
 console.log('Sprint peak joint step (deg)',peak.map(T.MathUtils.radToDeg),'collar response',turn)
 assert(peak[1]<peak[0])
 assert(turn.every(n=>n>.04&&n<.24))
 m.release()
})

test('Pausing and leaving the movement study keeps the pose stable and releases the turn',async()=>{
 const actor=await hero(),study=new MotionStudy()
 for(let i=0;i<110;i++)study.sample(actor,1/60)
 assert.equal(actor.current,'Run')
 assert(actor.root.rotation.y>.5)
 const bone=actor.skin.getObjectByName('HandR')!
 const a=bone.getWorldPosition(new T.Vector3())
 for(let i=0;i<6;i++)study.sample(actor,0)
 assert(a.distanceTo(bone.getWorldPosition(new T.Vector3()))<.00001)
 study.stop(actor)
 assert.equal(actor.root.rotation.y,0)
 actor.play('Drive',1,0)
 actor.mixer.update(1/60)
 assert(!actor.actions.get('Run')!.isRunning())
})
