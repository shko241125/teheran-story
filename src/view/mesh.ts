import * as T from 'three'
import {TAU,type XZ} from '../math'
export type P3=[number,number,number]
export type V4=[number,number,number,number]
const unit:V4=[0,0,1,1], zero:V4=[0,0,0,0]
const colorMap=new Map<number,P3>()
export function rgb(n:number){
 let c=colorMap.get(n)
 if(!c){
  const t=new T.Color(n)
  c=[Math.round(t.r*255),Math.round(t.g*255),Math.round(t.b*255)]
  colorMap.set(n,c)
 }
 return c
}
/** Flat faces, metre UVs and optional compact material parameters. Seams
 * stay independent so both normals and the facade grid stop at corners. */
export class Draw {
 p:number[]=[];color:number[]=[];uv:number[]=[];extra:number[]=[];index:number[]=[]
 constructor(private params=false){}
 vertex(a:P3,co:P3,u:number,v:number,opt:V4){
  this.p.push(a[0],a[1],a[2]);this.color.push(co[0],co[1],co[2]);this.uv.push(u,v)
  if(this.params)this.extra.push(opt[0],opt[1],opt[2],opt[3])
 }
 tri(a:P3,b:P3,c:P3,color:number,opt:V4=zero){
  const k=this.p.length/3,t=rgb(color)
  this.vertex(a,t,0,0,opt);this.vertex(b,t,1,0,opt);this.vertex(c,t,1,1,opt)
  this.index.push(k,k+1,k+2)
 }
 quad(a:P3,b:P3,c:P3,d:P3,color:number=0xffffff,uv:V4=unit,opt:V4=zero){
  const k=this.p.length/3,t=rgb(color),[u0,v0,u1,v1]=uv
  this.vertex(a,t,u0,v0,opt);this.vertex(b,t,u1,v0,opt)
  this.vertex(c,t,u1,v1,opt);this.vertex(d,t,u0,v1,opt)
  this.index.push(k,k+1,k+2,k,k+2,k+3)
 }
 // A vertical wall. Looking at it, a is on the left, b on the right.
 wall(a:XZ,b:XZ,y:number,top:number,c:number,uv=unit,opt=zero){
  this.quad([a[0],y,a[1]],[b[0],y,b[1]],[b[0],top,b[1]],[a[0],top,a[1]],c,uv,opt)
 }
 box(x:number,y:number,z:number,w:number,h:number,d:number,color:number,angle=0,opt:V4=zero,open=false){
  const sx=Math.cos(angle)*w*.5,sz=Math.sin(angle)*w*.5,tx=-Math.sin(angle)*d*.5,tz=Math.cos(angle)*d*.5
  const lo=y-h*.5,hi=y+h*.5
  const a:P3=[x-sx+tx,lo,z-sz+tz],b:P3=[x+sx+tx,lo,z+sz+tz],c:P3=[x+sx-tx,lo,z+sz-tz],f:P3=[x-sx-tx,lo,z-sz-tz]
  const A:P3=[a[0],hi,a[2]],B:P3=[b[0],hi,b[2]],C:P3=[c[0],hi,c[2]],F:P3=[f[0],hi,f[2]]
  this.quad(a,b,B,A,color,unit,opt);this.quad(b,c,C,B,color,unit,opt);this.quad(c,f,F,C,color,unit,opt);this.quad(f,a,A,F,color,unit,opt)
  if(!open){this.quad(A,B,C,F,color,unit,opt);this.quad(f,c,b,a,color,unit,opt)}
 }
 pole(x:number,y:number,z:number,h:number,r:number,r2:number,color:number,sides=6){
  for(let i=0;i<sides;i++){
   const u=i*2*Math.PI/sides,v=(i+1)*2*Math.PI/sides
   this.quad([x+Math.sin(u)*r,y,z+Math.cos(u)*r],[x+Math.sin(v)*r,y,z+Math.cos(v)*r],
    [x+Math.sin(v)*r2,y+h,z+Math.cos(v)*r2],[x+Math.sin(u)*r2,y+h,z+Math.cos(u)*r2],color)
  }
 }
 roof(poly:XZ[],top:number,color:number,opt=zero){
  const shape=poly.map(([x,z])=>new T.Vector2(x,z))
  const indices=T.ShapeUtils.triangulateShape(shape,[])
  for(const [i,j,k] of indices){
   const a=poly[i],b=poly[j],c=poly[k]
   this.tri([a[0],top,a[1]],[c[0],top,c[1]],[b[0],top,b[1]],color,opt)
  }
 }
 make(){
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(this.p,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(this.uv,2))
  g.setAttribute('color',new T.Uint8BufferAttribute(this.color,3,true))
  if(this.params)g.setAttribute('detail',new T.Float32BufferAttribute(this.extra,4))
  g.setIndex(this.index);g.computeVertexNormals();g.computeBoundingSphere()
  this.p=[];this.uv=[];this.color=[];this.index=[];this.extra=[]
  return g
 }
 mesh(mat:T.Material,cast=false,receive=true){
  const mesh=new T.Mesh(this.make(),mat)
  mesh.castShadow=cast;mesh.receiveShadow=receive
  mesh.matrixAutoUpdate=false
  return mesh
 }
}
const tmp=new T.Vector3()
export function bar(d:Draw,p:P3,q:P3,r:number,color:number,n=4){
 const vec=new T.Vector3(q[0]-p[0],q[1]-p[1],q[2]-p[2]).normalize()
 const u=tmp.set(0,1,0)
 if(Math.abs(vec.y)>.92)u.set(0,0,1)
 u.cross(vec).normalize()
 const v=new T.Vector3().crossVectors(vec,u)
 const at=(b:P3,i:number):P3=>{
  const h=TAU*(i+.5)/n,s=Math.cos(h)*r,t=Math.sin(h)*r
  return [b[0]+u.x*s+v.x*t,b[1]+u.y*s+v.y*t,b[2]+u.z*s+v.z*t]
 }
 for(let j=0;j<n;j++)d.quad(at(p,j),at(p,j+1),at(q,j+1),at(q,j),color)
}
type Item={mesh:T.Object3D;x:number;z:number;range:number;radius:number;cast:boolean;min:number}
export class Layers {
 items:Item[]=[]
 scale=1
 constructor(readonly scene:T.Scene){}
 add(mesh:T.Object3D,x:number,z:number,range:number,radius=0,min=0){
  this.scene.add(mesh)
  this.items.push({mesh,x,z,range,radius,cast:mesh.castShadow,min})
 }
 show(x:number,z:number){
  for(const k of this.items){
   const d=Math.hypot(x-k.x,z-k.z)-k.radius
   k.mesh.visible=d<k.range*this.scale && d>=k.min*this.scale || (d<0 && k.min===0)
   if(k.cast)k.mesh.castShadow=d<103
  }
 }
}
export function tileKey(x:number,z:number,size=160){return Math.floor(x/size)*4096+Math.floor(z/size)}
export function tileCenter(key:number,size=160):XZ{
 const x=Math.round(key/4096)
 return [(x+.5)*size,(key-x*4096+.5)*size]
}
export class Pool {
 bins=new Map<number,Draw>()
 constructor(readonly size=160,readonly params=false){}
 at(x:number,z:number){
  const key=tileKey(x,z,this.size)
  if(!this.bins.has(key))this.bins.set(key,new Draw(this.params))
  return this.bins.get(key)!
 }
 finish(layers:Layers,mat:T.Material,r:number,cast=false,receive=true){
  for(const [k,d] of this.bins){
   if(!d.p.length)continue
   layers.add(d.mesh(mat,cast,receive),...tileCenter(k,this.size),r,this.size*.71)
  }
  this.bins.clear()
 }
}
export function frame(x:number,y:number,z:number,ang:number){
 const cos=Math.cos(ang),sin=Math.sin(ang)
 return {
  pt:(u:number,h:number,v:number):P3=>[x+cos*u-sin*v,y+h,z+sin*u+cos*v],
  box:(d:Draw,u:number,h:number,v:number,w:number,b:number,t:number,c:number,opt=zero,open=false)=>{
   d.box(x+cos*u-sin*v,y+h,z+sin*u+cos*v,w,b,t,c,ang,opt,open)
  },
  face:(d:Draw,u:number,h:number,v:number,w:number,b:number,c:number,uv=unit,opt=zero)=>{
   const a:XZ=[x+cos*(u-w*.5)-sin*v,z+sin*(u-w*.5)+cos*v]
   const q:XZ=[x+cos*(u+w*.5)-sin*v,z+sin*(u+w*.5)+cos*v]
   d.wall(a,q,y+h-b*.5,y+h+b*.5,c,uv,opt)
  }
 }
}
export const lambert=(props:T.MeshLambertMaterialParameters={})=>new T.MeshLambertMaterial({vertexColors:true,...props})
export async function texture(file:string,normal=false){
 const t=await new T.TextureLoader().loadAsync('/textures/'+file+'.webp')
 if(!normal)t.colorSpace=T.SRGBColorSpace
 t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=4
 return t
}

