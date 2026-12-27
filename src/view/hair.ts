import * as T from 'three'
import {clamp,smooth} from '../math'

// A connected component is one continuous strip of hair in the exported
// model. Build the guide list once, before animation. This survives meshopt
// reordering and does not depend on a particular set of vertex indices.
function locks(g:T.BufferGeometry){
 const p=g.attributes.position,index=g.index!
 const parent=Int32Array.from({length:p.count},(_,i)=>i)
 const root=(i:number)=>{
  while(i!==parent[i]){parent[i]=parent[parent[i]];i=parent[i]}
  return i
 }
 for(let i=0;i<index.count;i+=3){
  const a=root(index.getX(i))
  parent[root(index.getX(i+1))]=a
  parent[root(index.getX(i+2))]=a
 }
 const parts=new Map<number,number[]>()
 for(let i=0;i<p.count;i++){
  const k=root(i)
  if(!parts.has(k))parts.set(k,[])
  parts.get(k)!.push(i)
 }
 const guides:Lock[]=[]
 for(const ids of parts.values()){
  let top=-Infinity,bottom=Infinity
  for(const i of ids){
   const y=p.getY(i)
   top=Math.max(top,y);bottom=Math.min(bottom,y)
  }
  const length=top-bottom
  // Leave the scalp and combed roots rigid. Include the shorter locks
  // beside the eyes, with much less travel than those down the back.
  // Front ribbons span the forehead and sit ahead of the temples.
  // Their combed section must stay pinned right up to the hairline.
  const front=top>1.63&&bottom<1.626&&ids.every(i=>p.getZ(i)<-.01)
  if(length<.051||(!front&&bottom>1.594)||top<1.57||ids.length>600)continue
  const anchor=new T.Vector3()
  let count=0
  for(const i of ids)if(top-p.getY(i)<length*.04){
   anchor.x+=p.getX(i);anchor.z+=p.getZ(i);count++
  }
  anchor.multiplyScalar(1/count)
  const side=length<.28
  // Offset from the head joint to the section where each lock hangs free.
  anchor.set(anchor.x,top-1.508,front?-.073:side?-.035:.105)
  const seed=Math.sin(anchor.x*318+bottom*102+length*700)
  const spring=new Bend(front?39+4*seed:side?29+4*seed:14+2.2*seed,side?.67:.54+.06*seed)
  const fixed=front?Math.min(.68*length,Math.max(.025,top-1.638)):Math.min(.038,.22*length)
  const span=length-fixed
  const fraction=ids.map(i=>Math.max(0,(top-p.getY(i)-fixed)/span))
  const weights=fraction.map(t=>smooth(0,1,t))
  const slopes=fraction.map(t=>-6*t*(1-t)/span)
  guides.push({ids,weights,slopes,anchor,spring,side,front,length})
 }
 return guides
}

interface Lock{
 ids:number[]
 weights:number[]
 slopes:number[]
 anchor:T.Vector3
 spring:Bend
 side:boolean
 front:boolean
 length:number
}

// Acceleration of the attachment supplies the inertial force. Integrate
// the damped spring in bounded substeps, with a separate history per guide.
export class Bend{
 readonly bend=new T.Vector3()
 private speed=new T.Vector3()
 private last=new T.Vector3()
 private velocity=new T.Vector3()
 private delta=new T.Vector3()
 private force=new T.Vector3()
 private samples=0
 constructor(private w:number,private damping:number){}
 pin(position:T.Vector3){
  this.last.copy(position)
  this.velocity.setScalar(0);this.speed.setScalar(0);this.bend.setScalar(0)
  this.samples=1
 }
 step(position:T.Vector3,dt:number){
  if(!this.samples||dt>.12||position.distanceToSquared(this.last)>.64){
   this.pin(position);return this.bend
  }
  if(dt<=0)return this.bend
  this.delta.subVectors(position,this.last).multiplyScalar(1/dt)
  this.last.copy(position)
  if(this.samples===1)this.velocity.copy(this.delta)
  this.samples=2
  this.force.subVectors(this.velocity,this.delta).multiplyScalar(.49/dt)
  this.force.addScaledVector(this.delta,-1.18).clampLength(0,19)
  this.velocity.copy(this.delta)
  const count=Math.ceil(dt*120),h=dt/count
  for(let i=0;i<count;i++){
   this.speed.addScaledVector(this.force,h)
   this.speed.addScaledVector(this.bend,-h*this.w*this.w)
   this.speed.multiplyScalar(Math.exp(-2*this.w*this.damping*h))
   this.bend.addScaledVector(this.speed,h).clampLength(0,.086)
  }
  return this.bend
 }
}

export class HairMotion{
 private guides:Lock[]
 private rest:T.BufferAttribute
 private flex:T.BufferAttribute
 private normals:T.BufferAttribute
 private original:T.BufferAttribute
 private sample=new T.Vector3()
 private local=new T.Vector3()
 private space=new T.Matrix4()
 private orientation=new T.Quaternion()
 private sitting?:boolean
 private frozen=false
 constructor(mesh:T.Mesh,private head:T.Object3D,private actor:T.Object3D,private pack:boolean,private gathered=false){
  const g=mesh.geometry
  this.guides=locks(g)
  this.rest=g.attributes.position as T.BufferAttribute
  this.flex=this.rest.clone().setUsage(T.DynamicDrawUsage)
  // Each instance owns its deformed buffers. The shadow and colour
  // passes use the same geometry. Preserve packed GLB data as a rest pose.
  this.original=g.attributes.normal as T.BufferAttribute
  mesh.geometry=g.clone()
  mesh.geometry.setAttribute('position',this.flex)
  this.normals=mesh.geometry.attributes.normal as T.BufferAttribute
  this.normals.setUsage(T.DynamicDrawUsage)
 }
 get count(){return this.guides.length}
 update(dt:number,seated:boolean,quiet:boolean){
  const changed=this.sitting!==seated
  if(!changed&&((quiet&&this.frozen)||dt<=0))return
  this.head.updateWorldMatrix(true,false)
  // A moving vehicle supplies the local reference frame. Translation on a
  // straight road should not drive a perpetual wind inside the closed car.
  if(seated){
   this.space.copy(this.actor.matrixWorld).invert().multiply(this.head.matrixWorld)
   this.orientation.identity()
  }else{
   this.space.copy(this.head.matrixWorld)
   this.orientation.setFromRotationMatrix(this.actor.matrixWorld).invert()
  }
  const rest=this.rest
  for(const {ids,weights,slopes,anchor,spring,side,front,length} of this.guides){
   this.sample.copy(anchor).applyMatrix4(this.space)
   if(changed||this.frozen||quiet)spring.pin(this.sample)
   else spring.step(this.sample,dt)
   const d=this.local.copy(spring.bend).applyQuaternion(this.orientation)
   // A lateral swing raises the ends along a shallow arc. Limit travel
   // into the nape, behind the ears and into the back of the seat.
   const amount=(front?.22:side?.39:seated?.36:1)*(this.gathered?.35:1)
   const limit=front?.0025:side?.005:.068
   const x=clamp(d.x*amount,-limit,limit)
   const z=front?clamp(d.z*.16,-.002,.001):side?clamp(d.z*.34,-.004,.004):clamp((d.z+Math.abs(d.y)*.58)*amount,-.007,seated?.012:.061)
   const lift=(x*x+z*z)/(2*length)+clamp(d.y*amount*.17,-.002,.006)
   for(let j=0;j<ids.length;j++){
    const i=ids[j],weight=weights[j],y=rest.getY(i),depth=rest.getZ(i)
    // The uniform has a pack that is hidden in the car and on the bus.
    // Refit the drape to the shirt before applying the same dynamics.
    const fit=seated&&this.pack&&!side&&depth>.118?clamp((1.508-y)/.194,0,1):0
    const tuck=.86*smooth(0,1,fit)
    this.flex.setXYZ(i,rest.getX(i)+x*weight,y+lift*weight,depth-tuck*(depth-.118)+z*weight)
    // Inverse transpose of the bend and seat compression. This keeps
    // streaks of reflected light attached to the changing lock profile.
    const nx=this.original.getX(i),nz=this.original.getZ(i)/(1-tuck)
    const slope=slopes[j],dz=z*slope+.86*6*fit*(1-fit)*(depth-.118)/.194
    const ny=(this.original.getY(i)-x*slope*nx-dz*nz)/(1+lift*slope)
    const scale=1/Math.sqrt(nx*nx+ny*ny+nz*nz||1)
    this.normals.setXYZ(i,nx*scale,ny*scale,nz*scale)
   }
  }
  this.normals.needsUpdate=this.flex.needsUpdate=true
  this.sitting=seated
  this.frozen=quiet
 }
}
