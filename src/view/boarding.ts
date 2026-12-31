import * as T from 'three'
import {CARS} from '../drive'
import type {Game} from '../game'
import {blendAngle,clamp,dist,lerp,smooth,yawTo} from '../math'
import type {ActorView,CarView} from './assets'
import {Leg,type StreetFrame} from './locomotion'

const up=new T.Vector3(0,1,0)
const scratch=new T.Quaternion()
const ankle=new T.Vector3(),floor=new T.Vector3()
const mirrored=['Thigh','Calf','Foot','Sole','Clavicle','Arm','Forearm','Hand','Digits','Tips']
// The pull is inset from the door hinge by half the panel length,
// matching the dimensions of our own procedural door meshes.
const pullZ=[.535,.6055,.4295]
const hinge=new T.Vector3(),shoulder=new T.Vector3(),elbow=new T.Vector3()
const wrist=new T.Vector3(),tip=new T.Vector3(),goal=new T.Vector3()
const pole=new T.Vector3(),end=new T.Vector3(),target=new T.Vector3(),aim=new T.Vector3()
const upper=new T.Quaternion(),lower=new T.Quaternion(),hand=new T.Quaternion()
const collar=new T.Vector3(),base=new T.Vector3()

export function doorPull(car:CarView,side:number,out:T.Vector3){
 const door=side<0?car.door:car.rightDoor
 if(!door)return
 return door.localToWorld(out.set(-side*.047,.214,pullZ[car.kind]-.073))
}

class HandleReach{
 private nodes:T.Object3D[]
 private saved=[new T.Quaternion(),new T.Quaternion(),new T.Quaternion()]
 private active=false
 private collarRotation=new T.Quaternion()
 constructor(p:ActorView,side:string){
  this.nodes=['Arm','Forearm','Hand','Digits'].map(n=>p.skin.getObjectByName(n+side)!)
 }
 restore(){
  if(this.active){
   this.saved.forEach((q,i)=>this.nodes[i].quaternion.copy(q))
   this.nodes[0].parent!.quaternion.copy(this.collarRotation)
  }
  this.active=false
 }
 pose(car:CarView,side:number,amount:number){
  if(amount<=0||!doorPull(car,side,hinge))return
  this.active=true
  const [arm,fore,palm,digits]=this.nodes
  const clavicle=arm.parent!
  this.collarRotation.copy(clavicle.quaternion)
  this.saved.forEach((q,i)=>q.copy(this.nodes[i].quaternion))
  digits.updateWorldMatrix(true,false)
  shoulder.setFromMatrixPosition(arm.matrixWorld);elbow.setFromMatrixPosition(fore.matrixWorld)
  wrist.setFromMatrixPosition(palm.matrixWorld);tip.setFromMatrixPosition(digits.matrixWorld)
  const a=shoulder.distanceTo(elbow),b=elbow.distanceTo(wrist),r=wrist.distanceTo(tip)
  if(hinge.distanceTo(shoulder)>a+b+r-.009){
   // Protract the clavicle only by the part of the reach that the arm
   // cannot cover. Its length and the elbow's bend plane are preserved.
   collar.setFromMatrixPosition(clavicle.matrixWorld)
   const length=base.subVectors(shoulder,collar).length()
   const span=aim.subVectors(hinge,collar).length()
   const reach=a+b+r-.009
   const along=clamp((length*length+span*span-reach*reach)/(2*span),-length,length)
   aim.normalize()
   pole.copy(base).addScaledVector(aim,-base.dot(aim)).normalize()
   target.copy(aim).multiplyScalar(along).addScaledVector(pole,Math.sqrt(Math.max(0,length*length-along*along)))
   scratch.setFromUnitVectors(base.normalize(),target.normalize())
   upper.setFromRotationMatrix(clavicle.matrixWorld).premultiply(scratch)
   lower.setFromRotationMatrix(clavicle.parent!.matrixWorld).invert().multiply(upper)
   clavicle.quaternion.slerp(lower,amount)
   digits.updateWorldMatrix(true,false)
   shoulder.setFromMatrixPosition(arm.matrixWorld);elbow.setFromMatrixPosition(fore.matrixWorld)
   wrist.setFromMatrixPosition(palm.matrixWorld);tip.setFromMatrixPosition(digits.matrixWorld)
  }
  // Point the knuckles at the moving pull, keeping the upper arm and
  // forearm at their authored lengths, including at full extension.
  aim.subVectors(hinge,shoulder).normalize()
  goal.copy(hinge).addScaledVector(aim,-r).lerp(wrist,1-amount)
  hand.setFromRotationMatrix(palm.matrixWorld)
  scratch.setFromUnitVectors(tip.sub(wrist).normalize(),aim)
  upper.identity().slerp(scratch,amount)
  hand.premultiply(upper)
  const d=clamp(aim.subVectors(goal,shoulder).length(),Math.abs(a-b)+.0001,a+b-.001)
  aim.normalize()
  const along=(a*a+d*d-b*b)/(2*d)
  pole.subVectors(elbow,shoulder)
  pole.addScaledVector(aim,-pole.dot(aim)).normalize()
  target.copy(aim).multiplyScalar(along).addScaledVector(pole,Math.sqrt(Math.max(0,a*a-along*along)))
  upper.setFromRotationMatrix(arm.matrixWorld)
  lower.setFromRotationMatrix(fore.matrixWorld)
  upper.premultiply(scratch.setFromUnitVectors(end.subVectors(elbow,shoulder).normalize(),pole.copy(target).normalize()))
  lower.premultiply(scratch.setFromUnitVectors(end.subVectors(wrist,elbow).normalize(),aim.multiplyScalar(d).sub(target).normalize()))
  arm.quaternion.setFromRotationMatrix(arm.parent!.matrixWorld).invert().multiply(upper).normalize()
  fore.quaternion.copy(upper).invert().multiply(lower).normalize()
  palm.quaternion.copy(lower).invert().multiply(hand).normalize()
 }
}

/** The character's original clips were authored facing the windshield,
 * right foot first. Swap the sagittal rotations during passenger-side
 * entry. The shared Idle and Drive poses remain exact at both endpoints. */
class Pair{
 private l:T.Object3D
 private r:T.Object3D
 private left=new T.Quaternion()
 private right=new T.Quaternion()
 constructor(p:ActorView,key:string){
  this.l=p.skin.getObjectByName(key+'L')!
  this.r=p.skin.getObjectByName(key+'R')!
 }
 pose(t:number){
  const a=this.left.copy(this.l.quaternion),b=this.right.copy(this.r.quaternion)
  this.l.quaternion.slerp(scratch.set(b.x,-b.y,-b.z,b.w),t)
  this.r.quaternion.slerp(scratch.set(a.x,-a.y,-a.z,a.w),t)
 }
 restore(){
  this.l.quaternion.copy(this.left);this.r.quaternion.copy(this.right)
 }
}

class TransferRig{
 private legs:Leg[]
 private arms:HandleReach[]
 private pairs:Pair[]
 private adjusted=false
 private swapped=false
 constructor(readonly actor:ActorView){
  this.legs=[new Leg(actor.skin,'L'),new Leg(actor.skin,'R')]
  this.arms=[new HandleReach(actor,'L'),new HandleReach(actor,'R')]
  this.pairs=mirrored.map(name=>new Pair(actor,name))
 }
 restore(){
  if(!this.adjusted)return
  for(const leg of this.legs)leg.restore()
  for(const arm of this.arms)arm.restore()
  if(this.swapped)for(const pair of this.pairs)pair.restore()
  this.adjusted=this.swapped=false
 }
 pose(g:Game,car:CarView,stand:T.Vector3,phase:number){
  const s=phase,side=g.doorSide
  const [x,y,z]=CARS[car.kind].seat
  this.swapped=side>0
  if(this.swapped){
   const k=smooth(0,.21,s)*(1-smooth(.79,1,s))
   for(const pair of this.pairs)pair.pose(k)
  }
  // The boot nearest the cabin clears the sill first, then the loaded
  // foot leaves the pavement and follows it into the footwell.
  for(let i=0;i<2;i++){
   const sign=i*2-1,outer=sign===side
   const u=outer?smooth(.405,.935,s):smooth(.08,.682,s)
   ankle.set(.112*sign,0,.014-.023*sign).applyAxisAngle(up,g.car.yaw).add(stand)
   ankle.y=g.city.surface(ankle.x,ankle.z)+.105
   floor.set(x+sign*.11,y-.201,z-.598).applyMatrix4(car.root.matrixWorld)
   const blend=smooth(.005,.154,s)*(1-smooth(.81,.982,s))
   ankle.lerp(floor,u)
   ankle.y+=Math.sin(Math.PI*u)*(.237+Math.max(0,y-.5)*.3)
   this.legs[i].stepTo(ankle,blend)
  }
  this.arms[side<0?0:1].pose(car,side,smooth(.194,.36,s)*(1-smooth(.524,.72,s)))
  this.adjusted=true
 }
}

/** A visual path between the pavement and the exact transform used by
 * ActorView.setDriver. Game owns the 1.2 s interaction and collisions.
 * The common clock is reversible, zero on foot and one at the wheel. */
export class Boarding{
 private rig?:TransferRig
 private active?:Game['move']
 private start=new T.Vector3()
 private stand=new T.Vector3()
 private corner=new T.Vector3()
 private split=0
 private seat=new T.Vector3()
 private firstYaw=0
 private approach=0
 private step:StreetFrame={person:{x:0,z:0,yaw:0},time:0,footSpeed:0,camYaw:0,camPitch:0,boardingWalk:true}
 phase=0
 restore(){
  this.rig?.restore()
 }
 sample(p:ActorView,g:Game,car:CarView):StreetFrame|undefined{
  const m=g.move!,side=g.doorSide,root=p.root
  const info=car.spec??CARS[car.kind],[x,y,z]=info.seat
  car.root.updateWorldMatrix(true,false)
  if(p.skin.userData.roadModel)this.seat.copy(car.driverOrigin)
  else this.seat.set(x,y-.932,z)
  this.seat.applyMatrix4(car.root.matrixWorld)
  if(this.active!==m||this.rig?.actor!==p){
   if(this.rig?.actor!==p)this.rig=new TransferRig(p)
   this.active=m
   const point=m.enter?m.from:m.to
   this.start.set(point.x,g.city.surface(point.x,point.z)+.014,point.z)
   this.firstYaw=m.enter?root.rotation.y:g.car.yaw
   this.stand.set(side*(info.w*.5+.395),0,z+.206).applyMatrix4(car.root.matrixWorld)
   let distance=dist(this.stand,this.start)
   this.split=0
   const local=car.root.worldToLocal(this.corner.copy(this.start))
   if(Math.abs(local.x)<info.w*.5+.24&&Math.abs(local.z)>info.l*.46){
    // Approach the bumper corner before walking parallel to the door.
    const sign=Math.sign(local.z)
    this.corner.set(side*(info.w*.5+.418),0,sign*(info.l*.5+.38)).applyMatrix4(car.root.matrixWorld)
    const lead=dist(this.corner,this.start)
    distance=lead+dist(this.corner,this.stand)
    this.split=lead/distance
   }
   this.approach=distance>.765?clamp(distance/6.7,.13,.44):0
   // On a short transfer the planted boot stays close to the point
   // where the player stopped, rather than sliding to a fixed mark.
   if(!this.approach)this.stand.lerp(this.start,.75)
   this.stand.y=g.city.surface(this.stand.x,this.stand.z)+.014
  }
  const t=clamp(m.elapsed/1.2,0,1),u=m.enter?t:1-t
  const s=this.phase=clamp((u-this.approach)/(1-this.approach),0,1)
  if(u<this.approach){
   const a=u/this.approach
   const q=a+a*a*(1-a)
   let face=yawTo(this.start,this.stand)
   if(this.split){
    const f=this.split
    face=blendAngle(yawTo(this.start,this.corner),yawTo(this.corner,this.stand),smooth(f-.095,f+.095,q))
    if(q<f)root.position.lerpVectors(this.start,this.corner,q/f)
    else root.position.lerpVectors(this.corner,this.stand,(q-f)/(1-f))
   }else root.position.lerpVectors(this.start,this.stand,q)
   if(!m.enter)face+=Math.PI
   const yaw=blendAngle(blendAngle(this.firstYaw,face,smooth(0,.29,a)),g.car.yaw,smooth(.62,1,a))
   root.position.y=g.city.surface(root.position.x,root.position.z)+.014
   root.rotation.set(0,yaw,0)
   const {person}=this.step
   person.x=root.position.x;person.z=root.position.z;person.yaw=yaw
   this.step.time=g.time;this.step.footSpeed=g.footSpeed;this.step.camYaw=g.camYaw;this.step.camPitch=g.camPitch
   return this.step
  }
  const sit=smooth(.229,.707,s)
  const slide=side<0?smooth(.237,.813,s):smooth(.217,.928,s)
  const face=blendAngle(this.approach?g.car.yaw:this.firstYaw,g.car.yaw,smooth(0,.34,s))
  root.position.lerpVectors(this.start,this.stand,this.approach?1:smooth(0,.3,s))
  const height=root.position.y
  root.position.lerp(this.seat,slide)
  root.position.y=lerp(height,this.seat.y,sit)
  root.quaternion.setFromAxisAngle(up,face).slerp(car.root.quaternion,sit)
 }
 apply(g:Game,car:CarView){
  if(!this.rig!.actor.skin.userData.roadModel)this.rig!.pose(g,car,this.stand,this.phase)
  const p=this.rig!.actor
  p.shadow.visible=this.phase<.29
  const bag=p.skin.getObjectByName('Backpack')
  if(bag)bag.visible=this.phase<.39
 }
}
