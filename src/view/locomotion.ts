import * as T from 'three'
import {clamp,dist,ease,lerp,smooth,wrap,type Pose} from '../math'
import type {ActorView} from './assets'
import type {Game} from '../game'
import type {City} from '../city'

/** Both authored clips start on the right heel. A whole cycle covers 1.44
 * or 3.20 m respectively, including two contacts. Work in travelled metres,
 * so a wall, a slow analog stick or a second render of the same physics step
 * cannot advance the feet independently of the player. */
export const walkStride=1.44,runStride=3.2
const clips=['Idle','Walk','Run'] as const
const bones=['Waist','Chest','Neck','Head','Tail'] as const

export type StreetFrame=Pick<Game,'time'|'footSpeed'|'camYaw'|'camPitch'>&{
 person:Pose
}
export class StepCycle{
 phase=.14
 moving=0
 running=0
 bank=0
 pitch=0
 look=0
 nod=0
 private speed=0
 private at=-1
 private last:Pose={x:0,z:0,yaw:0}
 reset(){this.at=-1}
 update(g:StreetFrame){
  const p=g.person,dt=g.time-this.at
  const travel=dist(p,this.last)
  if(this.at<0||dt<0||dt>.21||travel>Math.max(.36,dt*7.3)){
   this.bank=this.look=this.pitch=this.nod=0
   this.phase=.14
   this.speed=clamp(g.footSpeed,0,5.5)
   this.moving=smooth(.04,.88,this.speed)
   this.running=smooth(2,4.75,this.speed)
  }else if(dt>1e-6){
   const speed=clamp(travel/dt,0,5.5)
   const accel=clamp((speed-this.speed)/dt,-15,15)
   this.speed=speed
   const active=smooth(.036,.85,speed)
   this.moving=lerp(this.moving,active,ease(active>this.moving?26:18,dt))
   // Let a runner settle directly into rest when blocked. During an
   // ordinary stop the decelerating stride naturally passes through Walk.
   if(active>.04)this.running=lerp(this.running,smooth(2.04,4.69,speed),ease(25,dt))
   if(this.moving<.004){
    this.running=this.moving=0
   }else{
    const length=lerp(walkStride,runStride,this.running)
    this.phase=(this.phase+travel/(length*Math.max(.32,this.moving)))%1
   }
   const turn=wrap(p.yaw-this.last.yaw)/dt
   const lateral=clamp(turn*speed*.0106,-.183,.183)
   const glance=wrap(g.camYaw-p.yaw)
   const attention=Math.sin(glance)*(.385-.262*this.moving)
   const lead=clamp(turn*.085,-.48,.48)*this.moving
   this.look=lerp(this.look,clamp(lead+attention,-.54,.54),ease(14.5,dt))
   this.nod=lerp(this.nod,clamp(-g.camPitch*.47,-.19,.12),ease(7.7,dt))
   this.bank=lerp(this.bank,lateral,ease(9.6,dt))
   this.pitch=lerp(this.pitch,accel*(accel<0?-.0054:-.008),ease(12.2,dt))
  }
  this.at=g.time
  this.last.x=p.x;this.last.z=p.z;this.last.yaw=p.yaw
 }
}

/** Restores each edited local transform before the next mixer sample.
 * This is important on the frame a repair, seat or cup takes control. */
export class Locomotion{
 readonly step=new StepCycle()
 private actor?:ActorView
 private feet?:Grounding
 private lids?:T.Object3D
 private blink?:T.LinearInterpolant
 private savedLids=new T.Vector3()
 private gazeTime=0
 private joints:T.Object3D[]=[]
 private actions:T.AnimationAction[]=[]
 private saved=bones.map(()=>new T.Quaternion())
 private angles=new T.Euler(0,0,0,'YXZ')
 private offset=new T.Quaternion()
 private adjusted=false
 restore(){
  this.feet?.restore()
  if(!this.adjusted)return
  if(this.lids&&this.blink)this.lids.position.copy(this.savedLids)
  for(let i=0;i<this.joints.length;i++)this.joints[i].quaternion.copy(this.saved[i])
  this.adjusted=false
 }
 release(){
  if(!this.actor)return
  this.restore()
  for(let k=0;k<3;k++){
   const a=this.actions[k]
   if(clips[k]!==this.actor.current)a.stop()
   a.setEffectiveWeight(1).setEffectiveTimeScale(1)
  }
  this.actor=undefined
  this.step.reset()
 }
 prepare(p:ActorView,g:StreetFrame){
  if(this.actor!==p){
   this.release()
   this.actor=p
   this.feet=new Grounding(p.skin)
   this.joints=bones.map(name=>p.skin.getObjectByName(name)!)
   this.actions=clips.map(name=>p.actions.get(name)!)
   this.lids=p.skin.getObjectByName('Blink')
   const track=this.actions[0].getClip().tracks.find(t=>t.name==='Blink.position')
   this.blink=track&&new T.LinearInterpolant(track.times,track.values,3)
   p.mixer.stopAllAction()
   // A first step after driving must reattach the backpack and the shadow.
   p.current=''
   p.play('Idle',1,0)
   for(const action of this.actions)action.reset().play()
  }
  const state=this.step
  state.update(g)
  // Sample the hero's own eyelid curve independently of the leg cadence.
  this.gazeTime=(g.time+.47*Math.sin(g.time*.442))%this.actions[0].getClip().duration
  const {moving,running,phase}=state
  for(let k=0;k<3;k++){
   const action=this.actions[k]
   const weight=k===0?1-moving:k===1?moving*(1-running):moving*running
   action.setEffectiveWeight(weight)
   action.enabled=weight>0
   if(k!==0){
    action.timeScale=0
    action.time=phase*action.getClip().duration
   }
  }
  p.current=moving<.5?'Idle':running>.5?'Run':'Walk'
 }
 private turn(index:number,x:number,y:number,z:number){
  const q=this.joints[index].quaternion
  this.saved[index].copy(q)
  q.premultiply(this.offset.setFromEuler(this.angles.set(x,y,z,'YXZ'))).normalize()
 }
 apply(ground?:Pick<City,'height'|'surface'>){
  if(ground)this.feet?.place(ground)
  if(this.lids&&this.blink){
   this.savedLids.copy(this.lids.position)
   this.lids.position.fromArray(this.blink.evaluate(this.gazeTime))
  }
  const {bank,pitch,look,nod}=this.step
  // The gaze leads the bend, the chest follows, and the neck cancels
  // most of the torso roll to keep the eyes close to the horizon.
  this.turn(0,pitch*.64,look*.08,bank*.63)
  this.turn(1,pitch*.36,look*.16,bank*.37)
  this.turn(2,nod*.4-pitch*.39,look*.34,-bank*.43)
  this.turn(3,nod*.6-pitch*.44,look*.42,-bank*.35)
  this.turn(4,-pitch*.54,-look*.37,bank*.21)
  this.adjusted=true
 }
}

type Ground=Pick<City,'height'|'surface'>
const up=new T.Vector3(0,1,0)
const normal=new T.Vector3()
const pole=new T.Vector3(),axis=new T.Vector3(),segment=new T.Vector3(),out=new T.Vector3()
const upper=new T.Quaternion(),lower=new T.Quaternion(),shoe=new T.Quaternion(),turn=new T.Quaternion()

/** Two fixed lengths, one hinge. Keep each leg's animated bend plane and
 * roll the entire boot (including its toe joint) onto the local slope.
 * The ground is sampled in world space, independent of camera direction. */
class Leg {
 private thigh:T.Object3D
 private calf:T.Object3D
 private foot:T.Object3D
 private base=[new T.Quaternion(),new T.Quaternion(),new T.Quaternion()]
 private h=new T.Vector3()
 private k=new T.Vector3()
 private a=new T.Vector3()
 private desired=new T.Vector3()
 private tilt=new T.Quaternion()
 private support=0
 private l1:number
 private l2:number
 constructor(skin:T.Object3D,side:string){
  this.thigh=skin.getObjectByName('Thigh'+side)!
  this.calf=skin.getObjectByName('Calf'+side)!
  this.foot=skin.getObjectByName('Foot'+side)!
  this.l1=this.calf.position.length()
  this.l2=this.foot.position.length()
 }
 restore(){
  this.thigh.quaternion.copy(this.base[0]);this.calf.quaternion.copy(this.base[1]);this.foot.quaternion.copy(this.base[2])
 }
 measure(map:Ground,ground:number){
  this.base[0].copy(this.thigh.quaternion);this.base[1].copy(this.calf.quaternion);this.base[2].copy(this.foot.quaternion)
  this.foot.updateWorldMatrix(true,false)
  this.h.setFromMatrixPosition(this.thigh.matrixWorld)
  this.k.setFromMatrixPosition(this.calf.matrixWorld)
  this.a.setFromMatrixPosition(this.foot.matrixWorld)
  const {x,y,z}=this.a
  this.support=1-smooth(.126,.241,y-ground)
  if(this.support<.001)return 0
  // Sample slope from the continuous terrain, height from the actual
  // walkable surface. A curb can lift a boot without rotating it 40°.
  const rise=clamp(map.surface(x,z)-ground,-.138,.138)
  const gx=clamp((map.height(x+.12,z)-map.height(x-.12,z))/.24,-.19,.19)
  const gz=clamp((map.height(x,z+.12)-map.height(x,z-.12))/.24,-.19,.19)
  this.tilt.setFromUnitVectors(up,normal.set(-gx*this.support,1,-gz*this.support).normalize())
  this.desired.copy(this.a)
  this.desired.y+=rise*this.support
  const dx=x-this.h.x,dz=z-this.h.z
  const reach=Math.sqrt(Math.max(0,(this.l1+this.l2-.001)**2-dx*dx-dz*dz))
  return Math.max(0,this.h.y-this.desired.y-reach)
 }
 solve(drop:number){
  if(this.support<.001)return
  const {h,k,a,desired,l1,l2}=this
  if(Math.abs(a.y-desired.y)+drop<1e-6&&this.tilt.w>.9999999)return
  // Preserve the pole from the original pose before shifting the pelvis.
  axis.subVectors(a,h).normalize()
  pole.subVectors(k,h);pole.addScaledVector(axis,-pole.dot(axis)).normalize()
  h.y-=drop
  desired.y-=drop*(1-this.support)
  const d=clamp(axis.subVectors(desired,h).length(),Math.abs(l1-l2)+.0001,l1+l2-.00025)
  axis.normalize()
  const along=(l1*l1-l2*l2+d*d)/(2*d)
  pole.addScaledVector(axis,-pole.dot(axis)).normalize()
  out.copy(axis).multiplyScalar(along).addScaledVector(pole,Math.sqrt(Math.max(0,l1*l1-along*along)))
  upper.setFromRotationMatrix(this.thigh.matrixWorld)
  lower.setFromRotationMatrix(this.calf.matrixWorld)
  shoe.setFromRotationMatrix(this.foot.matrixWorld).premultiply(this.tilt)
  h.y+=drop
  upper.premultiply(turn.setFromUnitVectors(segment.subVectors(k,h).normalize(),normal.copy(out).normalize()))
  lower.premultiply(turn.setFromUnitVectors(segment.subVectors(a,k).normalize(),axis.multiplyScalar(d).sub(out).normalize()))
  this.thigh.quaternion.setFromRotationMatrix(this.thigh.parent!.matrixWorld).invert().multiply(upper).normalize()
  this.calf.quaternion.copy(upper).invert().multiply(lower).normalize()
  this.foot.quaternion.copy(lower).invert().multiply(shoe).normalize()
 }
}

class Grounding{
 private hips:T.Object3D
 private left:Leg
 private right:Leg
 private savedHeight=0
 private dirty=false
 constructor(private skin:T.Object3D){
  this.hips=skin.getObjectByName('Hips')!
  this.left=new Leg(skin,'L');this.right=new Leg(skin,'R')
 }
 place(map:Ground){
  this.skin.updateWorldMatrix(true,false)
  const e=this.skin.matrixWorld.elements
  const ground=map.surface(e[12],e[14])
  const drop=Math.min(.069,Math.max(this.left.measure(map,ground),this.right.measure(map,ground)))
  this.savedHeight=this.hips.position.y
  this.hips.position.y-=drop
  this.left.solve(drop);this.right.solve(drop)
  this.dirty=true
 }
 restore(){
  if(!this.dirty)return
  this.hips.position.y=this.savedHeight
  this.left.restore();this.right.restore()
  this.dirty=false
 }
}
