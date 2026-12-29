import * as T from 'three'
import {clamp,dist,ease,lerp,smooth,wrap,type Pose} from '../math'
import type {ActorView} from './assets'
import {ArmFollow} from './arm-follow'
import {walkingGaze} from './expression'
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
 boardingWalk?:boolean
}
export class StepCycle{
 phase=.14
 moving=0
 running=0
 bank=0
 pitch=0
 look=0
 focus=0
 nod=0
 speed=0
 dt=-1
 yaw=0
 twist=0
 crouch=0
 brake=0
 cut=0
 turn=0
 private at=-1
 private last:Pose={x:0,z:0,yaw:0}
 get time(){return this.at}
 reset(){this.at=-1}
 update(g:StreetFrame){
  const p=g.person,dt=g.time-this.at
  const travel=dist(p,this.last)
  this.dt=dt
  if(this.at<0||dt<0||dt>.21||travel>Math.max(.36,dt*(g.boardingWalk?18:7.3))){
   this.dt=-1
   this.yaw=p.yaw
   this.turn=this.twist=this.crouch=this.brake=this.cut=0
   this.bank=this.focus=this.look=this.pitch=this.nod=0
   this.phase=.14
   this.speed=clamp(g.footSpeed,0,5.5)
   this.moving=smooth(.04,.88,this.speed)
   this.running=smooth(2,4.75,this.speed)
  }else if(dt>1e-6){
   const speed=clamp(travel/dt,0,5.5)
   const approach=this.speed
   const accel=clamp((speed-approach)/dt,-15,15)
   this.speed=speed
   const active=smooth(.036,.85,speed)
   const delta=wrap(p.yaw-this.last.yaw)
   if(this.moving===0&&active>.04){
    // Start on the outside support leg. At this point in the authored
    // stride its boot is almost directly beneath the hip.
    this.phase=delta<-.01?.744:.216
   }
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
   const turn=delta/dt
   // Gameplay yaw follows the stick. Hips catch up a little
   // later, so the skeleton can transfer load before a sharp reversal.
   const previous=this.yaw
   this.twist=clamp(wrap(p.yaw-previous)*Math.exp(-21*dt),-.98,.98)
   this.yaw=p.yaw-this.twist
   this.turn=wrap(this.yaw-previous)
   const pivot=smooth(1.1,8,Math.abs(this.turn/dt))
   // Keep some load through the final contact even as speed reaches zero.
   // Low-speed in-place turns still use the separate pivot step.
   const brake=smooth(1.2,10,-accel)*smooth(.25,2.6,approach)
   this.brake=lerp(this.brake,brake,ease(brake>this.brake?23:7.5,dt))
   const cut=clamp(turn*approach/17,-1,1)*smooth(.45,2,approach)
   this.cut=lerp(this.cut,cut,ease(14,dt))
   const load=Math.max(pivot*.044,this.brake*.054+Math.abs(this.cut)*.012)
   this.crouch=lerp(this.crouch,load,ease(load>this.crouch?32:12,dt))
   const lateral=clamp(turn*speed*.0106,-.183,.183)
   const glance=wrap(g.camYaw-p.yaw)
   const attention=Math.sin(glance)*(.385-.262*this.moving)
   const lead=clamp(turn*.085,-.48,.48)*Math.max(this.moving,pivot)
   const target=clamp(lead+attention,-.54,.54)
   this.focus=lerp(this.focus,target,ease(43,dt))
   this.look=lerp(this.look,target,ease(11,dt))
   this.nod=lerp(this.nod,clamp(-g.camPitch*.47,-.19,.12),ease(7.7,dt))
   this.bank=lerp(this.bank,lateral,ease(9.6,dt))
   this.pitch=lerp(this.pitch,accel*(accel<0?-.0054:-.008),ease(12.2,dt))
  }
  this.at=g.time
  this.last.x=p.x;this.last.z=p.z;this.last.yaw=p.yaw
 }
}

/** Preserve the rig's own eyelid travel. A quick close, short hold and
 * slower opening use the same endpoints while walking and during calls.
 * The uneven intervals depend only on scene time, so pausing or sampling
 * the same instant twice cannot schedule extra blinks. */
export class BlinkLayer {
 private applied=false
 private lid?:T.Object3D
 private saved=new T.Vector3()
 private open=new T.Vector3()
 private shut=new T.Vector3()
 constructor(actor:ActorView){
  const track=actor.actions.get('Idle')?.getClip().tracks.find(t=>t.name==='Blink.position')
  if(!track)return
  this.lid=actor.skin.getObjectByName('Blink')
  this.open.fromArray(track.values)
  this.shut.copy(this.open)
  for(let k=0;k<track.values.length;k+=3){
   if(track.values[k+1]<this.shut.y)this.shut.fromArray(track.values,k)
  }
 }
 apply(time:number,first=1.58){
  if(!this.lid)return
  const beat=Math.max(0,Math.floor((time-first+2)/4))
  const phase=beat*2.27
  const t=time-first-beat*4-.79*Math.sin(phase)
  const close=smooth(-.063,0,t)
  const release=smooth(.04,.178+.026*Math.sin(phase*.71),t)
  if(!this.applied)this.saved.copy(this.lid.position)
  this.applied=true
  this.lid.position.lerpVectors(this.open,this.shut,close*(1-release))
 }
 restore(){
  if(this.applied)this.lid?.position.copy(this.saved)
  this.applied=false
 }
}

/** Restores each edited local transform before the next mixer sample.
 * This is important on the frame a repair, seat or cup takes control. */
export class Locomotion{
 readonly step=new StepCycle()
 private actor?:ActorView
 private arms?:ArmFollow
 private feet?:Grounding
 private blink?:BlinkLayer
 private gaze?:ReturnType<typeof walkingGaze>
 private joints:T.Object3D[]=[]
 private actions:T.AnimationAction[]=[]
 private saved=bones.map(()=>new T.Quaternion())
 private angles=new T.Euler(0,0,0,'YXZ')
 private offset=new T.Quaternion()
 private adjusted=false
 restore(){
  this.feet?.restore()
  if(!this.adjusted)return
  this.arms?.restore()
  this.blink?.restore()
  this.gaze?.restore()
  for(let i=0;i<this.joints.length;i++)this.joints[i].quaternion.copy(this.saved[i])
  this.adjusted=false
 }
 release(){
  if(!this.actor)return
  this.restore()
  for(let k=0;k<3;k++){
   const a=this.actions[k]
   if(a!==this.actor.actions.get(this.actor.current))a.stop()
   a.setEffectiveWeight(1).setEffectiveTimeScale(1)
  }
  this.actor=undefined
  this.step.reset()
 }
 prepare(p:ActorView,g:StreetFrame){
  if(this.actor!==p){
   this.release()
   this.actor=p
   this.feet=p.skin.userData.roadModel?undefined:new Grounding(p.skin)
   this.arms=p.skin.getObjectByName('Han_Isol')?new ArmFollow(p.skin):undefined
   this.joints=bones.map(name=>p.skin.getObjectByName(name)!).filter(Boolean)
   this.actions=clips.map(name=>p.actions.get(name)!)
   if(p.skin.userData.roadModel)this.actions[2]=p.actions.get('Sprint')!
   this.blink=new BlinkLayer(p)
   this.gaze=walkingGaze(p.skin.getObjectByName('FaceGaze'))
   p.mixer.stopAllAction()
   // A first step after driving must reattach the backpack and the shadow.
   p.current=''
   p.play('Idle',1,0)
   for(const action of this.actions)action.reset().play()
  }
  const state=this.step
  state.update(g)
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
  p.current=moving<.5?'Idle':running>.5?this.actions[2].getClip().name:'Walk'
 }
 private turn(index:number,x:number,y:number,z:number){
  const q=this.joints[index].quaternion
  this.saved[index].copy(q)
  q.premultiply(this.offset.setFromEuler(this.angles.set(x,y,z,'YXZ'))).normalize()
 }
 apply(ground?:Pick<City,'height'|'surface'>,leadTorso=!!ground){
  if(ground)this.feet?.place(ground,this.step)
  const {bank,pitch,look,nod,twist,focus}=this.step
  this.blink?.apply(this.step.time)
  // Positive yaw looks along -X. Acquire the turn with the eyes, then
  // counter-rotate them while the neck catches up to the same target.
  this.gaze?.apply(-.39*focus-2.75*(focus-look),.81*nod)
  const lead=leadTorso?twist*.48:0
  // The gaze leads the bend, the chest follows, and the neck cancels
  // most of the torso roll to keep the eyes close to the horizon.
  this.turn(0,pitch*.64,look*.08+lead*.43,bank*.63)
  this.turn(1,pitch*.36,look*.16+lead*.57,bank*.37)
  this.turn(2,nod*.4-pitch*.39,look*.34,-bank*.43)
  this.turn(3,nod*.6-pitch*.44,look*.42,-bank*.35)
  if(this.joints[4])this.turn(4,-pitch*.54,-look*.37,bank*.21)
  this.arms?.apply(this.step)
  this.adjusted=true
 }
}

type Ground=Pick<City,'height'|'surface'>
const up=new T.Vector3(0,1,0)
const normal=new T.Vector3()
const pole=new T.Vector3(),axis=new T.Vector3(),segment=new T.Vector3(),out=new T.Vector3()
const upper=new T.Quaternion(),lower=new T.Quaternion(),shoe=new T.Quaternion(),turn=new T.Quaternion()

/** Save a supporting ankle in world space. Once its leg starts to swing,
 * ease out the remaining correction in flight. The deliberately small
 * contact radius prevents the knee crossing the other leg on an about-face.
 * The y component of these vectors stores yaw, not ground elevation. */
class Contact{
 readonly target=new T.Vector3()
 private offset=new T.Vector3()
 private held=false
 private release=1
 private valid=false
 lift=0
 heel=0
 constructor(private side:number){}
 reset(){
  this.valid=this.held=false
  this.offset.set(0,0,0)
  this.heel=this.lift=0;this.release=1
 }
 drift(a:T.Vector3){return this.valid?dist(this.target,a):0}
 update(a:T.Vector3,step:StepCycle,flat:boolean,swing:number){
  const {dt,yaw}=step,t=this.target,o=this.offset
  if(dt===0&&this.valid)return
  if(dt<0||!this.valid){
   this.reset()
   this.valid=true;this.held=flat
   t.set(a.x,yaw,a.z)
   return
  }
  this.heel=this.lift=0
  if(swing>=0){
   // One shoe stays loaded while the other moves in a low arc. Advance
   // to the current animated goal, even if the player keeps turning.
   const prev=smooth(0,1,swing-dt/stepTime)
   const k=clamp((smooth(0,1,swing)-prev)/Math.max(.00001,1-prev),0,1)
   t.x=lerp(t.x,a.x,k);t.z=lerp(t.z,a.z,k)
   t.y+=wrap(yaw-t.y)*k
   this.lift=Math.sin(Math.PI*swing)*.065
   this.held=true;this.release=1
  }else if(!this.held||!flat||this.drift(a)>.177){
   if(this.held&&flat){
    // An abrupt direction change exhausted the planted leg's reach.
    // Lift the heel as it releases, then accept a fresh contact.
    this.release=0
    o.set(t.x-a.x,wrap(t.y-yaw),t.z-a.z)
   }
   this.release=Math.min(1,this.release+dt/.108)
   // The forefoot remains loaded during the release, unlike the step
   // above where the entire boot clears the ground.
   if(this.release<1)this.heel=Math.sin(Math.PI*this.release)*.021
   o.multiplyScalar(Math.exp(-dt*(flat?16:27)))
   this.held=flat&&this.release===1
   t.set(a.x+o.x,yaw+o.y,a.z+o.z)
  }
  // Limit the inward pull of a planted boot on a fast about-face. During
  // a sprint the airborne leg has more room to clear its supporting knee.
  const c=Math.cos(yaw),s=Math.sin(yaw)
  const inward=((a.x-t.x)*c-(a.z-t.z)*s)*this.side
  const limit=swing>=0?.235:.107+step.running*.065
  if(inward>limit){
   const dx=this.side*(inward-limit)
   t.x+=dx*c;t.z-=dx*s
  }
  // Let the planted heel turn before the shin and boot diverge too far.
  const range=.63-.27*Math.abs(step.cut)
  t.y=yaw+clamp(wrap(t.y-yaw),-range,range)
  o.set(t.x-a.x,t.y-yaw,t.z-a.z)
 }
}
const stepTime=.15

/** Two fixed lengths, one hinge. Keep each leg's animated bend plane and
 * roll the entire boot (including its toe joint) onto the local slope.
 * The ground is sampled in world space, independent of camera direction. */
export class Leg {
 readonly contact:Contact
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
 private steer=0
 private l1:number
 private l2:number
 constructor(skin:T.Object3D,side:string){
  this.contact=new Contact(side==='R'?1:-1)
  this.thigh=skin.getObjectByName('Thigh'+side)!
  this.calf=skin.getObjectByName('Calf'+side)!
  this.foot=skin.getObjectByName('Foot'+side)!
  this.l1=this.calf.position.length()
  this.l2=this.foot.position.length()
 }
 restore(){
  this.thigh.quaternion.copy(this.base[0]);this.calf.quaternion.copy(this.base[1]);this.foot.quaternion.copy(this.base[2])
 }
 read(){
  this.base[0].copy(this.thigh.quaternion);this.base[1].copy(this.calf.quaternion);this.base[2].copy(this.foot.quaternion)
  this.foot.updateWorldMatrix(true,false)
  this.h.setFromMatrixPosition(this.thigh.matrixWorld)
  this.k.setFromMatrixPosition(this.calf.matrixWorld)
  this.a.setFromMatrixPosition(this.foot.matrixWorld)
  return this.contact.drift(this.a)
 }
 // The door transfer supplies a world-space foot arc instead of a
 // terrain sample. Reuse the character's actual leg lengths and knee pole.
 stepTo(point:T.Vector3,blend:number){
  this.read()
  this.tilt.identity()
  this.support=1
  this.steer=0
  this.desired.copy(this.a).lerp(point,blend)
  this.solve(0)
 }
 measure(map:Ground,ground:number,step:StepCycle,swing:number){
  const y=this.a.y
  this.support=1-smooth(.126,.241,y-ground)
  this.contact.update(this.a,step,y-ground<.118,swing)
  if(this.support<.001){
   this.support=this.steer=0
   this.tilt.identity()
   this.desired.copy(this.a)
   return 0
  }
  const {x,z}=this.contact.target
  // Sample slope from the continuous terrain, height from the actual
  // walkable surface. A curb can lift a boot without rotating it 40°.
  const rise=clamp(map.surface(x,z)-ground,-.138,.138)
  const gx=clamp((map.height(x+.12,z)-map.height(x-.12,z))/.24,-.19,.19)
  const gz=clamp((map.height(x,z+.12)-map.height(x,z-.12))/.24,-.19,.19)
  this.tilt.setFromUnitVectors(up,normal.set(-gx*this.support,1,-gz*this.support).normalize())
  const yaw=this.contact.target.y
  this.steer=Math.max(step.brake,Math.abs(step.cut))*this.support
  const heel=Math.min(this.contact.heel,Math.max(0,ground+.131-y))
  if(heel>0){
   const right=axis.set(Math.cos(yaw),0,-Math.sin(yaw))
   this.tilt.multiply(turn.setFromAxisAngle(right,-heel/.179))
  }
  this.tilt.multiply(turn.setFromAxisAngle(up,(yaw-step.yaw)*this.support))
  const footHeight=Math.max(y,ground+.103)
  this.desired.set(x,footHeight+(rise+this.contact.lift+heel)*this.support,z)
  const dx=x-this.h.x,dz=z-this.h.z
  const reach=Math.sqrt(Math.max(0,(this.l1+this.l2-.001)**2-dx*dx-dz*dz))
  return Math.max(0,this.h.y-this.desired.y-reach)
 }
 transfer(drop:number,shift?:T.Vector3){
  this.desired.y-=drop*(1-this.support)
  if(shift)this.desired.addScaledVector(shift,1-this.support)
 }
 keepClear(other:Leg,yaw:number){
  if(!this.support&&!other.support)return
  const c=Math.cos(yaw),s=Math.sin(yaw),a=this.desired,b=other.desired
  const dx=b.x-a.x,dz=b.z-a.z
  const room=.115*(1-smooth(.12,.31,Math.abs(dx*s+dz*c)))*(1-smooth(.115,.2,Math.abs(a.y-b.y)))
  if(!room)return
  const overlap=room-(dx*c-dz*s)
  if(overlap<=0)return
  // Take the correction on the lighter foot as it swings past the
  // supporting one. Divide it between both shoes during double stance.
  const left=smooth(-.038,.038,a.y-b.y)
  a.x-=left*c*overlap;a.z+=left*s*overlap
  b.x+=(1-left)*c*overlap;b.z-=(1-left)*s*overlap
 }
 // Estimate load at the midfoot, discounting airborne and lifting boots.
 pressure(ground:number){
  return (1-smooth(.109,.177,this.desired.y-ground))*this.support
 }
 lateral(origin:T.Vector3,c:number,s:number){
  return (this.desired.x-origin.x)*c-(this.desired.z-origin.z)*s
 }
 solve(drop:number,shift?:T.Vector3){
  const {h,k,a,desired,l1,l2}=this
  if(!this.support){
   normal.copy(a)
   if(shift)normal.add(shift)
   normal.y-=drop
   if(normal.distanceToSquared(desired)<1e-12)return
  }
  if(a.distanceToSquared(desired)<1e-12&&drop<1e-6&&!shift&&this.tilt.w>.9999999)return
  // Preserve the pole from the original pose before shifting the pelvis.
  axis.subVectors(a,h).normalize()
  pole.subVectors(k,h);pole.addScaledVector(axis,-pole.dot(axis)).normalize()
  if(this.steer>0){
   // Stabilize the knee's bend plane in the toe direction during braking.
   const yaw=this.contact.target.y
   const front=normal.set(-Math.sin(yaw),0,-Math.cos(yaw)).projectOnPlane(axis).normalize()
   pole.lerp(front,this.steer*.41).normalize()
  }
  if(shift)h.add(shift)
  h.y-=drop
  const d=clamp(axis.subVectors(desired,h).length(),Math.abs(l1-l2)+.0001,l1+l2-.00025)
  axis.normalize()
  const along=(l1*l1-l2*l2+d*d)/(2*d)
  pole.addScaledVector(axis,-pole.dot(axis)).normalize()
  out.copy(axis).multiplyScalar(along).addScaledVector(pole,Math.sqrt(Math.max(0,l1*l1-along*along)))
  upper.setFromRotationMatrix(this.thigh.matrixWorld)
  lower.setFromRotationMatrix(this.calf.matrixWorld)
  shoe.setFromRotationMatrix(this.foot.matrixWorld).premultiply(this.tilt)
  h.y+=drop
  if(shift)h.sub(shift)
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
 private savedPosition=new T.Vector3()
 private savedRotation=new T.Quaternion()
 private swing?:Leg
 private age=0
 private load=0
 private across=0
 private back=0
 private shift=new T.Vector3()
 private centre=new T.Vector3()
 private chest:T.Object3D
 private last=-1
 private dirty=false
 constructor(private skin:T.Object3D){
  this.hips=skin.getObjectByName('Hips')!
  this.chest=skin.getObjectByName('Chest')!
  this.left=new Leg(skin,'L');this.right=new Leg(skin,'R')
 }
 place(map:Ground,step:StepCycle){
  if(step.dt<0||Math.abs(step.time-this.last-step.dt)>1e-5){
   this.left.contact.reset();this.right.contact.reset()
   this.swing=undefined
   this.load=this.across=this.back=0
  }
  this.last=step.time
  this.savedPosition.copy(this.hips.position)
  this.savedRotation.copy(this.hips.quaternion)
  if(step.dt>0){
   const support=this.swing?(this.swing===this.left?1:-1)*Math.sin(Math.PI*this.age/stepTime):0
   this.load=lerp(this.load,support,ease(27,step.dt))
  }
  this.hips.position.x+=this.load*.021
  this.hips.quaternion.premultiply(turn.setFromAxisAngle(up,-step.twist))
  this.skin.updateWorldMatrix(true,false)
  const e=this.skin.matrixWorld.elements
  const ground=map.surface(e[12],e[14])
  const left=this.left.read(),right=this.right.read()
  const rest=step.speed<.23&&step.moving<.33&&step.dt>=0
  if(!rest)this.swing=undefined
  else if(step.dt>0){
   if(this.age>=stepTime)this.swing=undefined
   if(!this.swing&&(Math.max(left,right)>.086||Math.abs(step.turn)>step.dt*3.18)){
    this.swing=left>right?this.left:this.right
    this.age=0
   }
   if(this.swing)this.age=Math.min(stepTime,this.age+step.dt)
  }
  const phase=this.age/stepTime
  const l=this.left.measure(map,ground,step,rest?(this.swing===this.left?phase:0):-1)
  const r=this.right.measure(map,ground,step,rest?(this.swing===this.right?phase:0):-1)
  const c=Math.cos(step.yaw),s=Math.sin(step.yaw)
  const a=this.left.pressure(ground),b=this.right.pressure(ground)
  const contact=Math.min(1,a+b)
  if(step.dt>0){
   // Project a pelvis/trunk mass proxy onto the lateral support axis.
   // Positive yaw is a left turn, so the outside foot is the right one.
   this.chest.updateWorldMatrix(false,false)
   this.centre.setFromMatrixPosition(this.hips.matrixWorld)
    .lerp(normal.setFromMatrixPosition(this.chest.matrixWorld),.35)
   const leftLoad=a*(1-.45*step.cut),rightLoad=b*(1+.45*step.cut)
   const offset=(leftLoad*this.left.lateral(this.centre,c,s)+rightLoad*this.right.lateral(this.centre,c,s))
    /Math.max(.01,leftLoad+rightLoad)
   const demand=Math.max(step.brake,Math.abs(step.cut))
   const across=clamp(offset*.4,-.042,.042)*demand*contact
   this.across=lerp(this.across,across,ease(18,step.dt))
   this.back=lerp(this.back,.043*step.brake*contact,ease(21,step.dt))
  }
  // Move only the pelvis. Solve against the original ground contacts, so
  // the mass transfer cannot drag the shoes along with the trunk.
  const active=Math.abs(this.across)+this.back>1e-5
  if(active){
   this.shift.set(c*this.across+s*this.back,0,c*this.back-s*this.across)
   this.hips.position.add(normal.copy(this.shift).applyQuaternion(
    upper.setFromRotationMatrix(this.hips.parent!.matrixWorld).invert()))
  }
  const drop=Math.min(.069,Math.max(l,r,step.crouch))
  this.hips.position.y-=drop
  const shift=active?this.shift:undefined
  this.left.transfer(drop,shift);this.right.transfer(drop,shift)
  this.left.keepClear(this.right,step.yaw)
  this.left.solve(drop,shift);this.right.solve(drop,shift)
  this.dirty=true
 }
 restore(){
  if(!this.dirty)return
  this.hips.position.copy(this.savedPosition)
  this.hips.quaternion.copy(this.savedRotation)
  this.left.restore();this.right.restore()
  this.dirty=false
 }
}
