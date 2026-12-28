import * as T from 'three'
import {clamp,rng,smooth,TAU} from '../math'
import {Cushion,LockContact} from './han-contact'
import {jacketDepth} from './hairContact'

export const locks=24,segments=10,followers=16
export const knot=new T.Vector3(-.006,1.555,.127)
const V=T.Vector3
const chain=()=>Array.from({length:segments+1},()=>new V())

// One damped oscillator per fine hair. Bend the free end relative to its
// parent under acceleration. No phase clock or idle noise.
class Fibre {
 readonly displacement=new V()
 private velocity=new V()
 readonly omega:number
 readonly gain:number
 constructor(random:()=>number){
  this.omega=22+random()*23
  this.gain=.13+.32*random()
 }
 advance(force:T.Vector3,h:number){
  if(!h){this.velocity.setScalar(0);this.displacement.setScalar(0);return}
  this.velocity.addScaledVector(force,h*this.gain)
   .addScaledVector(this.displacement,-h*this.omega*this.omega)
   .multiplyScalar(Math.exp(-this.omega*h*.87))
  this.displacement.addScaledVector(this.velocity,h).clampLength(0,.009)
 }
}

// A guide and its children are simulated in Chest bind space, in metres.
// Rest arcs reflect the measured fall of the old scan, including the bend
// around the stand collar. Each chain gets its own mass response and length.
export class Guide {
 readonly nodes=chain()
 readonly fibres:Fibre[]
 readonly radius:number
 readonly shade:number
 private rest=chain()
 readonly prev=chain()
 private targets=chain()
 private length:number[]=[]
 private delta=new V()
 private next=new V()
 private root=new V()
 private oldRoot=new V()
 private omega:number
 private drag:number
 private step=0
 constructor(i:number){
  const rand=rng(92812+i*1297),r=Math.sqrt((i+.32)/locks),a=i*2.39996+.17*rand()
  this.omega=12+rand()*6
  this.drag=10+rand()*6
  this.radius=(.008+.005*rand())*(1.08-.22*r)
  this.shade=.2+.73*rand()
  const length=.367-.065*r*r-.069*rand(),phase=rand()*TAU
  const drift=.029*(rand()-.5),curl=.036*(rand()-.5)
  for(let k=0;k<=segments;k++){
   const u=k/segments,angle=a+.36*Math.sin(4*u+phase)*u+.42*u
   const spread=smooth(0,.48,u),sweep=smooth(.32,1,u)
   const y=knot.y-length*u
   const x=-.006+.014*spread-.024*sweep
    +r*Math.cos(angle)*(.011+.022*spread-.012*sweep)+.004*u*Math.sin(11*u+phase)+drift*sweep
   // Let the free end rest over the refitted lower back. A target
   // buried inside the new surface arrests the swing on every step.
   const z=.127+.021*spread-.046*smooth(.5,1,u)
    +r*Math.sin(angle)*(.009+.012*spread)+.003*u*Math.cos(9*u+phase)+curl*sweep
   this.rest[k].set(x,y,z)
   if(k)this.length[k]=this.rest[k].distanceTo(this.rest[k-1])
  }
  this.fibres=Array.from({length:followers},()=>new Fibre(rand))
 }
 pose(toChest:T.Matrix4,seat:Cushion){
  for(let i=0;i<=segments;i++){
   const p=this.targets[i].copy(this.rest[i])
   const local=this.next.copy(p).applyMatrix4(toChest)
   const u=i/segments
   p.lerp(local,1-.88*smooth(0,.8,u))
   // Longitudinal load bows the free section below the knot. Keep the
   // lower part draped over the shoulder and off the backrest.
   if(seat.active)p.z+=(.009+.071*seat.pressure)*smooth(0,.23,u)*smooth(.88,.26,u)
  }
  this.root.copy(this.targets[0])
 }
 advance(force:T.Vector3,h:number,seated:boolean,progress:number){
  const {nodes,prev,delta,next,targets}=this
  const resistance=Math.exp(-this.drag*h)
  nodes[0].lerpVectors(this.oldRoot,this.root,progress)
  for(let i=1;i<=segments;i++){
   const p=nodes[i],u=i/segments
   const target=targets[i]
   if(!h){p.copy(target);continue}
   // Variable-step Verlet. Restore the styled bend more strongly near
   // the root. Accelerations act on loose ends even at a steady head yaw.
   const restore=this.omega+17*(1-u)**3
   next.subVectors(p,prev[i]).multiplyScalar(resistance*(this.step?h/this.step:0))
    .addScaledVector(force,h*h*u*(seated?.2:.83))
    .addScaledVector(delta.subVectors(target,p),h*h*restore*restore)
   prev[i].copy(p)
   p.add(next)
   delta.subVectors(p,target).clampLength(0,(seated?.019:.093)*u+.013)
   p.copy(target).add(delta)
  }
  // Alternate distance projection and clearance. The last operation
  // gives the garment priority at the shoulder, even after a pose cut.
  for(let pass=0;pass<4;pass++){
   // Preserve local curvature instead of allowing the arc to buckle
   // into a zigzag when the animated root drops on a running stride.
   for(let i=1;i<segments;i++){
    next.addVectors(nodes[i-1],nodes[i+1]).multiplyScalar(.5).sub(nodes[i])
    delta.addVectors(targets[i-1],targets[i+1]).multiplyScalar(.5).sub(targets[i])
    nodes[i].addScaledVector(next.sub(delta),.39)
   }
   for(let n=1;n<=segments;n++){
    const i=pass%2?n:segments+1-n
    const p=nodes[i],parent=nodes[i-1]
    delta.subVectors(p,parent)
    const error=1-this.length[i]/Math.max(.0001,delta.length())
    if(error<0)delta.multiplyScalar(.24)
    if(i>1)parent.addScaledVector(delta,.46*error)
    p.addScaledVector(delta,-(i>1?.54:1)*error)
    const radius=this.radius+.005
    const floor=jacketDepth(p.x,p.y,true)+radius
    const neck=.088+radius-.53*Math.abs(p.x)
    p.z=Math.max(p.z,floor,neck*smooth(1.40,1.48,p.y))
   }
  }
  this.step=h
  for(const fibre of this.fibres)fibre.advance(force,h)
  if(progress===1)this.oldRoot.copy(this.root)
 }
 constrain(seat:Cushion,reset:boolean){
  for(let i=1;i<=segments;i++){
   const p=this.nodes[i],prev=this.prev[i]
   if(seat.active){
    const margin=this.radius*.76*(1-smooth(.53,1,i/segments))+.001
    const limit=seat.depth(p.x,p.y,p.z,margin)
    if(limit<p.z){
     p.z=limit
     prev.z=Math.max(limit,prev.z)
     prev.x+=(p.x-prev.x)*.34
    }
   }
   if(reset)prev.copy(p)
  }
 }
}

// Sample the attachment in world space outdoors and actor space inside
// a car. A camera cut or a teleport must not kick the new pose sideways.
export class Mane {
 readonly contact=new LockContact(locks)
 readonly seat=new Cushion()
 readonly guides=Array.from({length:locks},(_,i)=>new Guide(i))
 private previous=new V()
 private velocity=new V()
 private change=new V()
 private point=new V()
 private force=new V()
 private frame=new T.Matrix4()
 private car=new T.Matrix4()
 private inverse=new T.Quaternion()
 private seated?:boolean
 private ready=false
 private quiet=false
 update(toChest:T.Matrix4,chestToWorld:T.Matrix4,actor:T.Object3D,dt:number,seated:boolean,quiet:boolean,load?:number){
  this.frame.copy(chestToWorld)
  if(seated)this.frame.premultiply(this.car.copy(actor.matrixWorld).invert())
  this.point.copy(knot).applyMatrix4(toChest).applyMatrix4(this.frame)
  const reset=dt>.12||this.seated!==seated||quiet||this.quiet||this.previous.distanceToSquared(this.point)>.64
  if(!reset&&dt<=0)return
  this.seat.begin(this.frame,seated?load:undefined,reset?0:dt)
  if(reset){
   this.ready=false
   this.force.setScalar(0)
  }else{
   this.change.subVectors(this.point,this.previous).divideScalar(dt)
   if(!this.ready)this.velocity.copy(this.change)
   this.inverse.setFromRotationMatrix(this.frame.extractRotation(this.frame)).invert()
   this.force.subVectors(this.velocity,this.change).multiplyScalar(.56/dt)
    .addScaledVector(this.change,-1.32).applyQuaternion(this.inverse)
   this.force.y*=.43
   this.force.z=clamp(this.force.z+.22*Math.abs(this.force.y),-8,14)
   this.force.clampLength(0,20)
   this.velocity.copy(this.change)
   this.ready=true
  }
  this.quiet=quiet
  this.seated=seated
  this.previous.copy(this.point)
  for(const guide of this.guides)guide.pose(toChest,this.seat)
  const steps=reset?1:Math.ceil(dt*120),h=reset?0:dt/steps
  for(let k=1;k<=steps;k++){
   for(const guide of this.guides)guide.advance(this.force,h,seated,k/steps)
   this.contact.solve(this.guides,reset?0:.42)
   for(const guide of this.guides)guide.constrain(this.seat,reset)
  }
 }
}
