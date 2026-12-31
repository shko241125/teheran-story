import * as T from 'three'
import {clamp,smooth} from '../math'

// In handlebar coordinates the lever starts at the inner end of each
// metal blade. Positive depth is towards the rider. Travel is mirrored.
export const hingeX=.195,hingeZ=.012,travel=.084
export const leverName=(side:number)=>side<0?'BrakeLeft':'BrakeRight'

// The exported lever pair shares one draw. Partition the triangles once,
// preserving the original normals, vertex colours, end caps and pivots.
export function splitLevers(mesh:T.Mesh,bar:T.Group){
 const g=mesh.geometry as T.BufferGeometry
 const p=g.getAttribute('position'),indices=g.index!
 const halves:number[][]=[[],[]]
 for(let i=0;i<indices.count;i+=3){
  const a=indices.getX(i),b=indices.getX(i+1),c=indices.getX(i+2)
  halves[+(p.getX(a)>0)].push(a,b,c)
 }
 mesh.removeFromParent()
 halves.forEach((faces,i)=>{
  const pivot=new T.Group(),side=i?1:-1
  pivot.name=leverName(side)
  pivot.position.set(side*hingeX,.003,hingeZ)
  const part=new T.BufferGeometry()
  for(const [name,attr] of Object.entries(g.attributes))part.setAttribute(name,attr)
  part.setIndex(faces)
  const blade=new T.Mesh(part,mesh.material)
  blade.position.copy(mesh.position).sub(pivot.position)
  blade.quaternion.copy(mesh.quaternion)
  blade.scale.copy(mesh.scale)
  pivot.add(blade)
  bar.add(pivot)
 })
}

// Contact centre for the index and middle fingertips on the curved blade.
// Sampled from the two relevant cross sections of the supplied GLB.
export function leverPoint(out:T.Vector3,side:number,middle:boolean,pull:number){
 const x=(middle?.29677:.26824)-hingeX,z=(middle?.01562:.00029)-hingeZ
 const a=pull*travel,c=Math.cos(a),s=Math.sin(a)
 return out.set(side*(hingeX+x*c-z*s),middle?-.0027:.00033,hingeZ+x*s+z*c)
}

export class ScooterBrake{
 private blades:T.Object3D[]
 pressure=0
 pull=0
 constructor(bar:T.Object3D){
  this.blades=[bar.getObjectByName(leverName(-1))!,bar.getObjectByName(leverName(1))!]
 }
 update(input:number,dt:number,instant=false){
  const target=clamp(input,0,1)
  const k=target>this.pressure?17:12
  this.pressure=instant?target:this.pressure+(target-this.pressure)*(1-Math.exp(-k*dt))
  if(Math.abs(target-this.pressure)<.0001)this.pressure=target
  // Close the small clearance at the pads before pulling either lever.
  this.pull=smooth(.22,1,this.pressure)
  this.blades[0].rotation.y=this.pull*travel
  this.blades[1].rotation.y=-this.pull*travel
 }
}
