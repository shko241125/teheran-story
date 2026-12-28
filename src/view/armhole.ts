import * as T from 'three'
import {smooth} from '../math'

// Work in mesh space. An arm and a rib can be only a few mm apart
// without being neighbours. Join the UV islands at the sewn edges.
function patch(g:T.BufferGeometry,shape:boolean){
 if(!g.index)return
 const p=g.attributes.position,idx=g.index.array
 const rows:{sample:number,neighbours:Set<number>,mix:number}[]=[]
 const weld=new Map<string,number>(),slots=new Int32Array(p.count).fill(-1)
 for(let i=0;i<p.count;i++){
  const u=Math.abs(p.getX(i))*1000,h=p.getY(i)*1000
  if(u<95||u>225||h<=(shape?1150:1220)||h>=1405)continue
  const key=[p.getX(i),p.getY(i),p.getZ(i)].map(x=>Math.round(x*1e5)).join('/')
  let j=weld.get(key)
  if(j===undefined){
   j=rows.length
   weld.set(key,j)
   const low=1221+27*smooth(142,164,u)
   const ramp=shape?smooth(1160,1230,h):smooth(low,low+31,h)
   const mix=ramp*smooth(1390,1320,h)*smooth(101,130,u)*smooth(213,174,u)
   rows.push({sample:i,neighbours:new Set(),mix})
  }
  slots[i]=j
 }
 for(let k=0;k<idx.length;k+=3){
  for(let e=0;e<3;e++){
   const a=slots[idx[k+e]],b=slots[idx[k+(e+1)%3]]
   if(a<0||b<0||a===b)continue
   rows[a].neighbours.add(b);rows[b].neighbours.add(a)
  }
 }
 return {slots,rows,p,idx}
}

// Use identical neighbourhoods for the cross section at build time
// and the shoulder weights at bind time. Hold height and seam endpoints.
export function fairArmhole(g:T.BufferGeometry,weights?:T.BufferAttribute){
 const part=patch(g,!weights)
 if(!part)return
 const {slots,rows,p,idx}=part
 let src=new Float32Array(2*rows.length),dest=new Float32Array(src.length)
 for(const [j,{sample:i}] of rows.entries()){
  src[j*2]=(weights??p).getX(i)
  src[j*2+1]=weights?weights.getY(i):p.getZ(i)
 }
 for(let step=0;step<(weights?13:5);step++){
  for(let j=0;j<rows.length;j++){
   const {sample:i,neighbours,mix}=rows[j]
   let sum=0,a=0,b=0
   for(const slot of neighbours){
    const q=rows[slot].sample
    const dx=p.getX(i)-p.getX(q),dy=p.getY(i)-p.getY(q),dz=p.getZ(i)-p.getZ(q)
    const w=1/Math.sqrt(dx*dx+dy*dy+dz*dz+9e-6)
    sum+=w;a+=w*src[slot*2];b+=w*src[slot*2+1]
   }
   const t=mix*(weights?.74:.44)
   dest[2*j]=src[2*j]+(sum?t*(a/sum-src[2*j]):0)
   dest[2*j+1]=src[2*j+1]+(sum?t*(b/sum-src[2*j+1]):0)
  }
  const swap=src;src=dest;dest=swap
 }
 for(let i=0;i<slots.length;i++){
  const j=slots[i]
  if(j<0||!rows[j].mix)continue
  const a=src[2*j],b=src[2*j+1]
  if(weights)weights.setXYZ(i,a,b,Math.max(0,1-a-b))
  else p.setXYZ(i,a,p.getY(i),b)
 }
 if(weights)return
 // Rebuild one area-weighted normal per material point. Retain
 // the original field at the edges of the patch and over the trim.
 const normals=rows.map(()=>new T.Vector3()),n=g.attributes.normal
 const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3()
 for(let k=0;k<idx.length;k+=3){
  const i=idx[k],j=idx[k+1],l=idx[k+2]
  if(slots[i]<0&&slots[j]<0&&slots[l]<0)continue
  a.fromBufferAttribute(p,i);b.fromBufferAttribute(p,j);c.fromBufferAttribute(p,l)
  b.sub(a).cross(c.sub(a))
  for(let m=k;m<k+3;m++)normals[slots[idx[m]]]?.add(b)
 }
 for(const v of normals)v.normalize()
 for(let i=0;i<slots.length;i++){
  const j=slots[i]
  if(j<0||!rows[j].mix||!normals[j].lengthSq())continue
  a.fromBufferAttribute(n,i).lerp(normals[j],rows[j].mix*.89).normalize()
  n.setXYZ(i,a.x,a.y,a.z)
 }
}

// Long, narrow triangles bridging several rings became nearly edge-on
// at full flexion. Exchange only the interior diagonal of a convex pair.
// No seam crossing, new vertices or changes to the rig or morph indices.
export function balanceSleeve(g:T.BufferGeometry){
 const {position:p,uv}=g.attributes
 if(!g.index||!uv)return
 const idx=g.index.array
 const inside=(i:number)=>{
  const h=p.getY(i),x=Math.abs(p.getX(i))
  return (h>1.012&&h<1.18&&x>.161)||(h>1.195&&h<1.345&&x>.109&&x<.208)
 }
 const points=new Map<number,T.Vector3>(),faces:number[]=[]
 for(let i=0;i<idx.length;i+=3){
  if(!inside(idx[i])||!inside(idx[i+1])||!inside(idx[i+2]))continue
  faces.push(i)
  for(let j=i;j<i+3;j++)if(!points.has(idx[j]))points.set(idx[j],new T.Vector3().fromBufferAttribute(p,idx[j]))
 }
 const cross=new T.Vector3()
 function score(a:number,b:number,c:number,n:T.Vector3){
  const x=points.get(a)!,y=points.get(b)!,z=points.get(c)!
  n.subVectors(y,x).cross(cross.subVectors(z,x))
  const area=n.length()
  n.normalize()
  return area/(x.distanceToSquared(y)+y.distanceToSquared(z)+z.distanceToSquared(x))
 }
 const winding=(a:number,b:number,c:number)=>(uv.getX(b)-uv.getX(a))*(uv.getY(c)-uv.getY(a))-
  (uv.getY(b)-uv.getY(a))*(uv.getX(c)-uv.getX(a))
 const n=new T.Vector3(),m=n.clone(),u=n.clone(),v=n.clone()
 const key=(a:number,b:number)=>a*p.count+b
 for(let pass=0;pass<5;pass++){
  const edges=new Map<number,number>(),used=new Set<number>()
  for(const i of faces){
   for(let j=0;j<3;j++)edges.set(key(idx[i+j],idx[i+(j+1)%3]),i+j)
  }
  for(const i of faces){
   if(used.has(i))continue
   for(let j=0;j<3;j++){
    const a=idx[i+j],b=idx[i+(j+1)%3],c=idx[i+(j+2)%3]
    const edge=edges.get(key(b,a))
    if(edge===undefined)continue
    const other=edge-edge%3
    if(used.has(other))continue
    const d=idx[other+(edge+2)%3]
    if(edges.has(key(c,d))||edges.has(key(d,c)))continue
    const old=Math.min(score(a,b,c,n),score(b,a,d,m))
    const next=Math.min(score(a,d,c,u),score(b,c,d,v))
    // Bound surface deviation and reject folds in either chart.
    if(next<=old*1.13||n.dot(m)<.78||u.dot(v)<.78||n.dot(u)<.8||m.dot(v)<.8)continue
    const sign=winding(a,b,c)
    if(sign*winding(b,a,d)<=0||sign*winding(a,d,c)<=0||sign*winding(b,c,d)<=0)continue
    idx.set([a,d,c],i);idx.set([b,c,d],other)
    used.add(i);used.add(other)
    edges.set(key(c,d),i+1);edges.set(key(d,c),other+1)
    break
   }
  }
  if(!used.size)break
 }
}

// Redistribute the long, thin faces left along chart boundaries where
// changing a diagonal would invalidate the UVs. Move only in the tangent
// plane, and never across the medial gap between arm and rib cage.
export function spaceRings(g:T.BufferGeometry){
 const {position:p,normal:n}=g.attributes
 const index=g.index!.array
 const slots=new Map<string,number>(),faces:number[]=[]
 const ids=new Int32Array(p.count).fill(-1)
 const point:T.Vector3[]=[],normal:T.Vector3[]=[],gain:number[]=[]
 for(let i=0;i<p.count;i++){
  const u=Math.abs(p.getX(i))*1000,h=p.getY(i)*1000
  if(u<80||h<960||h>1415)continue
  const v=new T.Vector3().fromBufferAttribute(p,i)
  const key=v.toArray().map(x=>Math.round(x*1e5)).join('/')
  let j=slots.get(key)
  if(j===undefined){
   j=point.length
   slots.set(key,j)
   point.push(v)
   normal.push(new T.Vector3())
   const elbow=smooth(165,186,u)*smooth(1015,1050,h)*smooth(1170,1140,h)
   const socket=smooth(106,140,u)*smooth(198,168,u)*smooth(1184,1240,h)*smooth(1355,1300,h)
   gain.push(Math.max(elbow,socket))
  }
  ids[i]=j
 }
 const ab=new T.Vector3(),ac=ab.clone(),alt=ab.clone()
 for(let k=0;k<index.length;k+=3){
  const a=ids[index[k]],b=ids[index[k+1]],c=ids[index[k+2]]
  if(a<0||b<0||c<0||!(gain[a]+gain[b]+gain[c]))continue
  faces.push(a,b,c)
  ab.subVectors(point[b],point[a]).cross(ac.subVectors(point[c],point[a]))
  normal[a].add(ab);normal[b].add(ab);normal[c].add(ab)
 }
 for(const v of normal)v.normalize()
 const step=point.map(()=>new T.Vector3())
 const old=ab.clone(),now=ab.clone()
 for(let pass=0;pass<4;pass++){
  for(const v of step)v.setScalar(0)
  for(let k=0;k<faces.length;k+=3){
   for(let j=0;j<3;j++){
    const a=faces[k+j],b=faces[k+(j+1)%3],c=faces[k+(j+2)%3]
    ab.subVectors(point[b],point[a])
    const length=ab.length()
    if(length<.004)continue
    const t=ac.subVectors(point[c],point[a]).dot(ab)/(length*length)
    if(t<=0||t>=1)continue
    alt.copy(ac).addScaledVector(ab,-t)
    const h=alt.length()
    const desired=.32*length
    if(h>=desired||h<1e-7)continue
    alt.multiplyScalar(.25*(desired-h)/h)
    step[c].add(alt)
    step[a].addScaledVector(alt,t-1)
    step[b].addScaledVector(alt,-t)
   }
  }
  for(let i=0;i<point.length;i++){
   step[i].projectOnPlane(normal[i]).clampLength(0,.00068).multiplyScalar(gain[i])
  }
  // Use one line search for the complete patch. No triangle may turn
  // inside out, including the ones adjoining a pinned seam.
  let scale=1
  while(scale>1e-4){
   let valid=true
   for(let k=0;k<faces.length;k+=3){
    const a=faces[k],b=faces[k+1],c=faces[k+2]
    ab.subVectors(point[b],point[a]);ac.subVectors(point[c],point[a])
    old.crossVectors(ab,ac)
    ab.addScaledVector(alt.subVectors(step[b],step[a]),scale)
    ac.addScaledVector(alt.subVectors(step[c],step[a]),scale)
    if(now.crossVectors(ab,ac).dot(old)<.52*old.lengthSq()){valid=false;break}
   }
   if(valid)break
   scale*=.5
  }
  if(scale<=1e-4)break
  for(let i=0;i<point.length;i++)point[i].addScaledVector(step[i],scale)
 }
 for(let i=0;i<p.count;i++){
  const j=ids[i]
  if(j<0||!gain[j])continue
  const v=point[j]
  p.setXYZ(i,v.x,v.y,v.z)
  alt.fromBufferAttribute(n,i).lerp(normal[j],.42*gain[j]).normalize()
  n.setXYZ(i,alt.x,alt.y,alt.z)
 }
}
