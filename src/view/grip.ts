import {leverPoint} from './scooter-brake'
import {gripSurface} from './grip-contact'
import {columnAxis,rimTilt,RoadSteering} from './road-pack'
import {ShoulderMotion} from './shoulder-shell'
import {Effort} from './muscle'
import * as T from 'three'
import type {CarView,ActorView} from './assets'
import {clamp,smooth} from '../math'
import {STEERING_LIMIT} from '../drive'
import {fitForearms,WristFrame} from './forearm'
import {fitPalms} from './han-palm'

const position=(n:T.Object3D,out:T.Vector3)=>out.setFromMatrixPosition(n.matrixWorld)
const before=new T.Vector3(),after=new T.Vector3()
const rotation=new T.Quaternion(),inverse=new T.Quaternion()
// Blend an additional world-space swing into a bone, leaving its
// authored twist intact. Parent transforms may include the road grade.
function swing(bone:T.Object3D,from:T.Vector3,to:T.Vector3){
 rotation.setFromUnitVectors(before.copy(from).normalize(),after.copy(to).normalize())
 bone.parent!.getWorldQuaternion(inverse)
 rotation.multiply(inverse).premultiply(inverse.invert())
 bone.quaternion.premultiply(rotation).normalize()
 bone.updateWorldMatrix(false,true)
}

const cabin=new T.Quaternion(),slide=new T.Vector3()
const shoulder=new T.Vector3(),elbow=new T.Vector3(),wrist=new T.Vector3()
const target=new T.Vector3(),aim=new T.Vector3(),pole=new T.Vector3()
const humerus=new T.Vector3(),lower=new T.Vector3(),collar=new T.Vector3()
const orientation=new T.Quaternion(),motion=new T.Quaternion(),hub=new T.Vector3()
const wristAim=new T.Vector3(),palmAim=new T.Vector3(),hint=new T.Vector3()
const knuckle=new T.Vector3(),grasp=new T.Vector3(),metacarpal=new T.Vector3()
const rimOrientation=new T.Quaternion(),identity=new T.Quaternion()
const toRim=new T.Matrix4(),fromRim=new T.Matrix4()
const unpitch=new T.Matrix4().makeRotationX(-rimTilt)
const nearest=new T.Vector3(),pad=new T.Vector3(),blade=new T.Vector3()
const origin=new T.Vector3(),knuckleEnd=new T.Vector3(),hinge=new T.Vector3()
const arcAxis=new T.Vector3(),bendAxis=new T.Vector3()

// Solve the PIP and DIP joints as a chain of two fixed-length segments.
// Use a common dorsal pole so neither digit flips when close to extension.
function squeeze(first:T.Object3D,second:T.Object3D,last:T.Object3D,side:number,middle:boolean,pressure:number,pull:number){
 leverPoint(blade,side,middle,pull)
 const takeUp=smooth(0,.24,pressure)
 position(first,origin)
 const a=second.position.length(),b=last.position.length()
 knuckleEnd.copy(blade)
 knuckleEnd.x+=side*(middle?.005:.008)
 knuckleEnd.y+=.016-.006*takeUp-.003*pull
 knuckleEnd.z+=-.011-(middle?.001:.0036)*takeUp+.0005*pull
 knuckleEnd.applyMatrix4(fromRim)
 const d=clamp(arcAxis.subVectors(knuckleEnd,origin).length(),Math.abs(a-b)+.0001,a+b-.0002)
 arcAxis.normalize()
 const along=(a*a+d*d-b*b)/(2*d)
 bendAxis.set(0,1,0).transformDirection(fromRim)
 bendAxis.addScaledVector(arcAxis,-arcAxis.dot(bendAxis)).normalize()
 hinge.copy(arcAxis).multiplyScalar(along).addScaledVector(bendAxis,Math.sqrt(Math.max(0,a*a-along*along)))
 swing(first,position(second,lower).sub(origin),hinge)
 position(second,hinge)
 swing(second,position(last,lower).sub(hinge),aim.subVectors(knuckleEnd,hinge))
 // The pad's distal direction in the GLB is not the same as the DIP axis.
 last.getWorldQuaternion(rotation)
 pad.set(-side,middle?-.55:-.67,middle?0:.08).applyQuaternion(rotation)
 blade.x+=side*(middle?.006:.010)
 blade.y-=.006+.005*takeUp
 blade.z-=.022-(middle?.006:.0045)*takeUp+.001*pull
 swing(last,pad,aim.subVectors(blade.applyMatrix4(fromRim),position(last,grasp)))
}
// The centre of the leather is 178 mm from the hub. In the unpitched
// wheel frame the outer edge lies at 193 mm. Leave room for the skin.
function onRing(point:T.Vector3,radius:number,depth:number){
 point.applyMatrix4(toRim)
 const scale=radius/Math.max(.01,Math.hypot(point.x,point.y))
 return point.set(point.x*scale,point.y*scale,depth).applyMatrix4(fromRim)
}
function wrapJoint(joint:T.Object3D,next:T.Object3D,radius:number,depth:number,limit:number){
 position(joint,knuckle);position(next,grasp)
 onRing(nearest.copy(grasp),radius,depth)
 lower.subVectors(grasp,knuckle).normalize()
 aim.subVectors(nearest,knuckle).normalize()
 const angle=lower.angleTo(aim)
 if(angle>.001)swing(joint,lower,aim.lerpVectors(lower,aim,Math.min(1,limit/angle)))
}
class Arm {
 private fingers:{first:T.Object3D;joint:T.Object3D;tip:T.Object3D;start:T.Quaternion;base:T.Quaternion;end:T.Quaternion}[]=[]
 private side:number
 private rim?:T.Object3D
 private frame?:WristFrame
 private digits:T.Object3D
 private adjusted=false
 private bones:T.Object3D[]
 private base=[new T.Quaternion(),new T.Quaternion(),new T.Quaternion(),new T.Quaternion()]
 constructor(person:ActorView,side:string){
  this.side=side==='R'?1:-1
  if(person.skin.userData.roadModel){
   for(const digit of [2,3,4,5,1]){
    const joint=person.skin.getObjectByName('finger'+digit+'_2_'+side)!
    const tip=person.skin.getObjectByName(digit===3?'Tips'+side:'finger'+digit+'_3_'+side)!
    this.fingers.push({first:joint.parent!,joint,tip,start:new T.Quaternion(),base:new T.Quaternion(),end:new T.Quaternion()})
   }
  }
  this.rim=person.skin.getObjectByName('Rim'+side)
  if(this.rim&&person.skin.getObjectByName('Elbow'+side))this.frame=new WristFrame(person.skin,side)
  this.digits=person.skin.getObjectByName('Digits'+side)!
  this.bones=['Clavicle','Arm','Forearm','Hand'].map(key=>person.skin.getObjectByName(key+side)!)
 }
 reset(){
  if(!this.adjusted)return
  this.adjusted=false
  this.bones.forEach((b,i)=>b.quaternion.copy(this.base[i]))
  for(const f of this.fingers){f.first.quaternion.copy(f.start);f.joint.quaternion.copy(f.base);f.tip.quaternion.copy(f.end)}
  this.frame?.reset()
  if(this.rim){this.rim.quaternion.identity();this.rim.position.setScalar(0)}
 }
 private begin(){
  this.adjusted=true
  const [,arm,forearm,hand]=this.bones
  this.bones.forEach((b,i)=>this.base[i].copy(b.quaternion))
  for(const f of this.fingers){f.start.copy(f.first.quaternion);f.base.copy(f.joint.quaternion);f.end.copy(f.tip.quaternion)}
  position(arm,shoulder);position(forearm,elbow);position(hand,wrist)
  hand.getWorldQuaternion(orientation)
 }
 private rest=new T.Quaternion()
 private calibrated=false
 calibrate(hub:T.Object3D){
  if(this.calibrated)return
  // Store the wrist's Drive orientation relative to the unsteered cabin.
  // The steering clip still drives the shoulder and provides the elbow pole.
  hub.parent!.getWorldQuaternion(inverse)
  this.bones[3].getWorldQuaternion(this.rest).premultiply(inverse.invert())
  this.calibrated=true
 }
 seat(turn:number){
  this.begin()
  // Keep the four curled digits above the spoke, in the wheel's own frame.
  // A stable anchor avoids regripping when the outer arm is fully extended.
  const arc=.45
  nearest.set(this.side*.205*Math.cos(arc),.205*Math.sin(arc),-.008).applyMatrix4(fromRim)
  rotation.setFromAxisAngle(columnAxis,-this.side*(arc-.085))
  orientation.copy(rimOrientation).multiply(rotation).multiply(this.rest)
  // Soften the loaded wrist about the knuckle instead of bending the arm.
  const load=smooth(.30,1,-turn*this.side)
  aim.set(0,1,0).transformDirection(fromRim)
  orientation.premultiply(rotation.setFromAxisAngle(aim,-this.side*.215*load))
  target.copy(nearest).sub(grasp.copy(this.digits.position).applyQuaternion(orientation))
  this.solve()
  for(const f of this.fingers){
   // Guide the two phalanges around the back and inside of the rim.
   // The tangential coordinate is free so neighbouring fingers stay apart.
   if(f.joint.name.startsWith('finger1_')){
    // The thumb opposes the other digits on the near side.
    wrapJoint(f.first,f.joint,.189,.040,.40)
    wrapJoint(f.joint,f.tip,.163,.025,.58)
    continue
   }
   const little=f===this.fingers[3]
   wrapJoint(f.first,f.joint,little?.194:.189,-.023,.78)
   wrapJoint(f.joint,f.tip,little?.168:.162,-.010,.86)
  }
 }
 bar(pressure:number,pull:number){
  this.begin()
  orientation.premultiply(motion)
  // The grip runs along X. Seat the proximal joint just over the
  // cylinder, countering the turn with the elbow while preserving twist.
  target.set(this.side*.296,.032-.002*pressure,.046+.004*pull).applyMatrix4(fromRim)
  target.sub(grasp.copy(this.digits.position).applyQuaternion(orientation))
  this.solve()
  for(const [index,f] of this.fingers.entries()){
   if(index<2){
    squeeze(f.first,f.joint,f.tip,this.side,index===1,pressure,pull)
   }else if(index===2||index===3){
    // Ring and little fingers stay on the rubber behind the moving blade.
    const small=index===3
    const x=small?.319:.309
    nearest.set(this.side*x,small?.002:.009,(small?.059:.050)+.001*pull).applyMatrix4(fromRim)
    position(f.first,knuckle)
    swing(f.first,position(f.joint,lower).sub(knuckle),aim.subVectors(nearest,knuckle))
    position(f.joint,knuckle)
    nearest.set(this.side*(x-.003),-.022,small?.074:.063).applyMatrix4(fromRim)
    swing(f.joint,position(f.tip,lower).sub(knuckle),aim.subVectors(nearest,knuckle))
   }else{
    // Oppose the four digits from the rider side of the grip. Keep the
    // thumb below the palm, well clear of the moving lever hinge.
    position(f.first,knuckle)
    nearest.set(this.side*.260,.008,.091).applyMatrix4(fromRim)
    swing(f.first,position(f.joint,lower).sub(knuckle),aim.subVectors(nearest,knuckle))
    position(f.joint,knuckle)
    nearest.set(this.side*.259,-.020,.070).applyMatrix4(fromRim)
    swing(f.joint,position(f.tip,lower).sub(knuckle),aim.subVectors(nearest,knuckle))
   }
  }
 }
 pose(steer:number,contact:number){
  this.begin()
  orientation.premultiply(motion)
  target.copy(wrist).sub(hub).applyQuaternion(motion).add(hub)
  if(this.rim){
   // The fixed contact point is at the knuckles, not the wrist.
   grasp.copy(this.digits.position).applyQuaternion(orientation)
   target.add(grasp)
  }
  if(this.rim){
   // The hand going up the wheel leads with the collarbone. Keep the
   // shoulder on a sphere about its sternum attachment, even on a slope.
   const [joint,arm,forearm]=this.bones
   const lift=-this.side*Math.sin(steer)/Math.sin(STEERING_LIMIT)
   position(joint,collar)
   humerus.subVectors(shoulder,collar)
   slide.set(0,.012*lift+.003*lift*lift,-.027*lift-.016*lift*lift)
    .applyQuaternion(cabin).add(humerus)
   swing(joint,humerus,slide)
   position(arm,shoulder);position(forearm,elbow);position(this.bones[3],wrist)
   // Ease the low elbow away from the ribs. A continuously moving
   // pole avoids the abrupt reversal of a projected resting elbow.
   hint.set(this.side*(.31-.22*lift+.12*lift*lift),-1,.08).applyQuaternion(cabin)
   this.solve(hint,1,this.rim)
  }else this.solve()
  if(this.rim&&contact<1){
   // Fade on the same reversible timeline as the seated animation.
   for(let i=0;i<this.bones.length;i++)this.bones[i].quaternion.slerp(this.base[i],1-contact)
   this.rim.quaternion.slerp(identity,1-contact)
   this.rim.position.multiplyScalar(contact)
   this.frame?.fade(1-contact)
  }
 }
 reach(point:T.Vector3,direction:T.Vector3,elbowHint:T.Vector3,amount:number){
  this.begin()
  const hand=this.bones[3]
  target.copy(wrist).lerp(point,amount)
  position(this.digits??hand.children[0],before).sub(wrist).normalize()
  rotation.setFromUnitVectors(before,direction)
  motion.identity().slerp(rotation,amount)
  orientation.premultiply(motion)
  this.solve(elbowHint,amount)
 }
 private solve(elbowHint?:T.Vector3,amount=0,rim?:T.Object3D){
  const [joint,arm,forearm,hand]=this.bones
  const a=shoulder.distanceTo(elbow),fore=elbow.distanceTo(wrist)
  // Keep enough elbow flexion to absorb a steering reversal.
  // Solve to the knuckle using a forearm + palm triangle, then recover
  // its middle joint once the elbow is known.
  const span=rim?grasp.length():0
  // Refine the reach using the bend allowed in each anatomical plane.
  // A first pass needs only the elbow point, not a modified skeleton.
  let bend=rim ? .15 : 0
  let b=rim?Math.sqrt(fore*fore+span*span+2*fore*span*Math.cos(bend)):fore
  // At full lock the outside wrist moves past the resting reach.
  // Let the clavicle protract only as much as the arm needs.
  if(target.distanceTo(shoulder)>a+b-.009){
   position(joint,collar)
   const long=aim.subVectors(target,collar).length()
   const short=humerus.subVectors(shoulder,collar).length()
   aim.normalize()
   const along=clamp((long*long+short*short-(a+b-.009)**2)/(2*long),-short,short)
   pole.copy(humerus).addScaledVector(aim,-humerus.dot(aim)).normalize()
   pole.multiplyScalar(Math.sqrt(Math.max(0,short*short-along*along))).addScaledVector(aim,along)
   swing(joint,humerus,pole)
   position(arm,shoulder);position(forearm,elbow)
  }
  for(let pass=0;pass<(rim&&this.frame?2:1);pass++){
   const d=clamp(aim.subVectors(target,shoulder).length(),Math.abs(a-b)+.0001,a+b-.0001)
   aim.normalize()
   const q=(a*a-b*b+d*d)/(2*d)
   humerus.subVectors(elbow,shoulder)
   if(elbowHint){
    pole.copy(elbowHint).normalize().multiplyScalar(a)
    pole.lerpVectors(humerus,pole,amount)
   }else pole.copy(humerus)
   pole.addScaledVector(aim,-pole.dot(aim)).normalize()
   pole.multiplyScalar(Math.sqrt(Math.max(0,a*a-q*q))).addScaledVector(aim,q)
   if(!pass&&rim&&this.frame){
    knuckle.subVectors(target,shoulder).sub(pole).normalize()
    bend=this.frame.bend(metacarpal,orientation,knuckle,grasp)
    b=Math.sqrt(fore*fore+span*span+2*fore*span*Math.cos(bend))
   }
  }
  swing(arm,humerus,pole)
  position(forearm,elbow);position(hand,wrist)
  if(rim){
   knuckle.subVectors(target,elbow).normalize()
   const offset=fore*Math.sin(bend)/b
   if(!this.frame)metacarpal.copy(grasp)
   metacarpal.addScaledVector(knuckle,-metacarpal.dot(knuckle)).normalize()
    .multiplyScalar(offset).addScaledVector(knuckle,Math.sqrt(1-offset*offset))
   target.addScaledVector(metacarpal,-span)
   rimOrientation.copy(orientation)
   rotation.setFromUnitVectors(grasp.normalize(),metacarpal)
   orientation.premultiply(rotation)
   // Counter-rotate the part already on the leather, about the finger
   // bases. The cuff follows the wrist, the fingers follow the rim.
   rim.quaternion.copy(orientation).invert().multiply(rimOrientation)
   rim.position.copy(this.digits.position).applyQuaternion(rim.quaternion).negate().add(this.digits.position)
  }
  swing(forearm,lower.subVectors(wrist,elbow),aim.subVectors(target,elbow))
  if(rim)this.frame?.align(forearm,hand,orientation)
  forearm.getWorldQuaternion(inverse)
  hand.quaternion.copy(inverse.invert()).multiply(orientation).normalize()
  hand.updateWorldMatrix(false,true)
 }
}

// Both fingers and thumb work against the tilted rim. Curl loads the
// pulling hand. Roll shifts the thumb pad before the other fingers ease.
// Keep the response in time, independently from the Drive animation loop.
class Pressure {
 private previous=0
 private rate=0
 private load=0
 private active=false
 private wrap=[0,0]
 private turn=0
 constructor(private values:number[],private slots:number[],private stress=new T.Vector4()){}
 clear(){
  for(const i of this.slots)this.values[i]=0
  this.stress.setScalar(0)
 }
 release(){
  this.clear()
  this.previous=this.rate=this.load=this.turn=0
  this.wrap.fill(0)
  this.active=false
 }
 step(angle:number,dt:number,quiet:boolean){
  const snap=!this.active||dt>.12||quiet
  const speed=snap||dt<=0?0:clamp((angle-this.previous)/dt,-3.5,3.5)
  this.previous=angle
  this.active=true
  this.rate=snap?0:this.rate+(speed-this.rate)*(1-Math.exp(-24*dt))
  // Steering torque changes sign before the hands cross the centre.
  // Let the fabric relax more slowly than the thumb changes direction.
  const target=clamp(angle/STEERING_LIMIT+.15*this.rate,-1,1)
  this.turn=snap?0:this.turn+(this.rate/3.5-this.turn)*(1-Math.exp(-11*dt))
  this.load=snap?target:this.load+(target-this.load)*(1-Math.exp(-14*dt))
  for(let j=0;j<2;j++){
   const side=j===0?-1:1
   const pull=side*this.load
   const curl=.94*Math.max(0,pull)+.09*Math.max(0,-pull)
   const slide=.72*Math.max(0,-pull)+.052*Math.abs(this.rate)
   const wrap=this.slots[4+j]
   this.wrap[j]=snap?curl:this.wrap[j]+(curl-this.wrap[j])*(1-Math.exp(-(curl>this.wrap[j]?18:24)*dt))
   this.values[this.slots[2*j]]=curl
   if(wrap!==undefined)this.values[wrap]=this.wrap[j]
   this.values[this.slots[2*j+1]]=Math.min(1-Math.max(curl,this.wrap[j]),slide)
   this.stress.setComponent(j,.62*curl+.38*this.wrap[j])
   this.stress.setComponent(2+j,side*this.turn)
  }
 }
}


export class DriverGrip {
 private surface?:ReturnType<typeof gripSurface>
 private sampled?:RoadSteering
 private adjusted=false
 private arms:Arm[]
 private pressure?:Pressure
 readonly support?:()=>void
 readonly effort?:Effort
 readonly shell?:ShoulderMotion
 constructor(p:ActorView){
  if(p.skin.userData.roadModel){
   this.sampled=new RoadSteering(p.mixer,p.actions.get('Drive')!,p.actions.get('Steer')!)
   this.surface=gripSurface(p.skin)
  }
  const fingers=fitPalms(p.skin)
  if(p.skin.getObjectByName('RimL')){
   const hinge=fitForearms(p.skin)
   this.support=fingers?()=>{hinge?.();fingers()}:hinge
  }
  this.effort=Effort.attach(p)
  this.shell=ShoulderMotion.attach(p,this.effort)
  this.arms=[new Arm(p,'L'),new Arm(p,'R')]
  p.skin.traverse(m=>{
   if(!(m instanceof T.SkinnedMesh)||!m.morphTargetInfluences||!m.morphTargetDictionary)return
   if(!m.geometry.morphAttributes.normal?.length)return
   const indices=['CurlL','RollL','CurlR','RollR'].map(name=>m.morphTargetDictionary![name])
   const wraps=['WrapL','WrapR'].map(name=>m.morphTargetDictionary![name])
   if(wraps.every(Number.isInteger))indices.push(...wraps)
   if(indices.every(Number.isInteger))this.pressure=new Pressure(m.morphTargetInfluences,indices,p.gripLoad)
  })
 }
 release(){this.pressure?.release()}
 // Restore before mixer.update even if the clip did not key the channel
 // this frame. That also keeps a dismount from inheriting the last pose.
 restore(){
  this.sampled?.restore()
  this.surface?.clear()
  this.pressure?.clear()
  if(!this.adjusted)return
  for(const arm of this.arms)arm.reset()
  this.adjusted=false
 }
 // The NFC pad is on the rider's left at both doors. Its inward and
 // outward faces are in bus coordinates, including the local camber.
 tapReader(actor:T.Object3D,bus:T.Object3D,front:boolean,amount:number){
  if(amount<=0)return
  actor.updateWorldMatrix(true,true)
  bus.updateWorldMatrix(true,false)
  const s=front?1:-1
  wristAim.set(.912+s*.146,1.437,(front?1.527:4.63)-5.47).applyMatrix4(bus.matrixWorld)
  palmAim.set(-s*.085,1,-s*.12).transformDirection(bus.matrixWorld)
  hint.set(s*.76,-1,s*.694).transformDirection(bus.matrixWorld)
  this.arms[0].reach(wristAim,palmAim,hint,amount)
  this.adjusted=true
 }
 pose(car:CarView,dt=1/60,quiet=false){
  if(this.sampled){
   if(car.scooter){
    car.root.updateWorldMatrix(true,true)
    const bar=car.steering
    bar.parent!.getWorldQuaternion(inverse)
    motion.copy(inverse).multiply(bar.quaternion).multiply(inverse.invert())
    fromRim.copy(bar.matrixWorld)
    for(const arm of this.arms)arm.bar(car.levers?.pressure??0,car.levers?.pull??0)
    this.surface?.seat(toRim.copy(fromRim).invert(),true,car.levers?.pull??0)
    this.adjusted=true
    return
   }
   for(const arm of this.arms)arm.calibrate(car.steering)
   if(Math.abs(car.angle)>.00001)this.sampled.apply(car.angle/STEERING_LIMIT)
   car.root.updateWorldMatrix(true,true)
   car.steering.getWorldQuaternion(rimOrientation)
   fromRim.multiplyMatrices(car.steering.matrixWorld,unpitch)
   toRim.copy(fromRim).invert()
   for(const arm of this.arms)arm.seat(car.angle/STEERING_LIMIT)
   this.surface?.seat(toRim)
   this.adjusted=true
   return
  }
  this.pressure?.step(car.angle,dt,quiet)
  if(!this.pressure&&Math.abs(car.angle)<.00001)return
  this.steer(car,1)
 }
 transfer(car:CarView,actor:T.Object3D,phase:number){
  if(!this.pressure||phase<=.84)return
  // During entry and exit the character still belongs to the street.
  actor.updateWorldMatrix(true,true)
  this.steer(car,smooth(.84,1,phase))
 }
 private steer(car:CarView,contact:number){
  car.root.updateWorldMatrix(true,true)
  const wheel=car.steering
  position(wheel,hub)
  wheel.parent!.getWorldQuaternion(inverse)
  cabin.copy(inverse)
  motion.copy(inverse).multiply(wheel.quaternion).multiply(inverse.invert())
  for(const arm of this.arms)arm.pose(car.angle,contact)
  this.adjusted=true
 }
}
