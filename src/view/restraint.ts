import * as T from 'three'
import {CARS} from '../drive'
import anchors from './restraint.json'

/** Anchor and body samples are in millimetres relative to the driver's
 * hip. The fourth to sixth values orient the weave across the strap.
 * The chest is stationary in the Drive clip while the head and hands
 * move, so the fitted ribbon can share the parent frame of the driver. */
const section=[-.024,-.022,-.019,-.018,0,.018,.019,.022,.024]
const colors=[0x101821,0x293039,0x858490,0x2b313b,0x232731,0x797b81,0x2b3037,0x0a1016].map(v=>new T.Color(v))
function fitted(kind:number){
 const indices:number[]=[],positions:number[]=[],col:number[]=[]
 for(const nodes of [[anchors.upper[kind],...anchors.sash],anchors.lap]){
  const line=new T.CatmullRomCurve3(nodes.map(v=>new T.Vector3().fromArray(v).multiplyScalar(.001)))
  const div=(nodes.length-1)*4
  const trans=new T.CatmullRomCurve3(nodes.map(v=>new T.Vector3().fromArray(v,3).normalize()),false,'catmullrom',.39)
  const pos=new T.Vector3(),across=pos.clone(),tangent=pos.clone(),normal=pos.clone(),p=pos.clone()
  const base=positions.length/3
  const stride=2*(section.length-1)
  for(let i=0;i<=div;i++){
   const t=i/div
   line.getPoint(t,pos);trans.getPoint(t,across);line.getTangent(t,tangent)
   across.addScaledVector(tangent,-tangent.dot(across)).normalize()
   normal.crossVectors(tangent,across).normalize()
   const start=base+i*stride
   for(let j=0;j<section.length-1;j++){
    const c=colors[j],n=start+j*2
    for(const w of [section[j],section[j+1]]){
     p.copy(pos).addScaledVector(across,w).addScaledVector(normal,.84*w*w)
     positions.push(p.x,p.y,p.z);col.push(c.r,c.g,c.b)
    }
    if(i<div)indices.push(n,n+stride,n+1,n+1,n+stride,n+stride+1)
   }
  }
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(positions,3))
 g.setAttribute('color',new T.Float32BufferAttribute(col,3))
 g.setIndex(indices);g.computeVertexNormals();g.computeBoundingSphere()
 return g
}
export class Seatbelt extends T.Mesh<T.BufferGeometry,T.MeshStandardMaterial>{
 private variants=[0,1,2].map(fitted)
 constructor(){
  super(undefined,new T.MeshStandardMaterial({roughness:.89,vertexColors:true,side:T.DoubleSide}))
  this.name='Driver seatbelt'
  this.receiveShadow=true
  this.visible=false
 }
 buckle(car:T.Object3D,kind:number,buckled:boolean){
  this.visible=buckled
  if(!buckled||this.parent===car)return
  this.geometry=this.variants[kind]
  this.position.fromArray(CARS[kind].seat)
  car.add(this)
 }
}
