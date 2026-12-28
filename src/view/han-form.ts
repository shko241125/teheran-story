import {fitShoulders} from './han-shoulder'
import {sculptPlanes} from './han-relief'
import * as T from 'three'
import {smooth} from '../math'

// Fit in rest-space millimetres. Pin the animated mouth and eyelid seams,
// fingertips, shoe soles, collar, ponytail and the back of the seated hips.
const bell=(d:number)=>Math.exp(-d*d)

// The original FaceJaw weight falls from 1 to almost 0 over a few mm
// at the chin. At full speech that folds the underside through the face.
// Distribute the displacement over depth towards the hyoid, keeping
// FaceLip, smile controls and the two sides of the mouth seam intact.
function jawEnvelope(points:number[],bones:number[],weights:number[]){
 const neck=3,head=4,jaw=8 // indices in Han's 38-joint palette
 for(let i=0;i<points.length/3;i++){
  const x=Math.abs(points[3*i]*1000),y=points[3*i+1]*1000,z=points[3*i+2]*1000
  if(y<=1463||y>=1512||z>=8||x>60)continue
  const gain=smooth(1463,1482,y)*smooth(1512,1500,y)*smooth(8,-14,z)*smooth(60,43,x)
  let available=0,oldNeck=0,oldJaw=0
  const extra:number[]=[]
  for(let k=i*4;k<i*4+4;k++){
   if(bones[k]===neck)oldNeck+=weights[k]
   if(bones[k]===jaw)oldJaw+=weights[k]
   if([neck,head,jaw].includes(bones[k]))available+=weights[k]
   else if(weights[k])extra.push(k)
  }
  if(extra.length>1||available<.001)continue
  const tip=smooth(3,64,-z)*smooth(58,25,x)
  const hinge=smooth(1494,1460,y)*smooth(-52,-10,z)
  const j=oldJaw*(1-gain)+available*gain*tip
  const n=oldNeck*(1-gain)+available*gain*hinge*(1-tip)
  const k=extra[0]
  const rest=k===undefined?0:weights[k],joint=k===undefined?0:bones[k]
  bones.splice(i*4,4,head,neck,jaw,joint)
  weights.splice(i*4,4,Math.max(0,available-j-n),n,j,rest)
 }
}
function strength(x:number,y:number,z:number){
 const u=Math.abs(x)
 if(y>1473){
  const socket=smooth(0,9,Math.hypot((u-29)*.53,y-1590)-11)
  const nose=smooth(0,10,Math.hypot(u,(y-1559)*.47)-12)
  const lips=smooth(0,8,Math.hypot(u*.49,y-1526)-12)
  const face=smooth(1473,1490,y)*smooth(1652,1613,y)*smooth(8,-20,z)*socket*nose*lips
  const lobe=smooth(30,51,u)*smooth(62,58,u)*smooth(1505,1543,y)*smooth(1570,1555,y)
    *smooth(-8,13,z)*smooth(47,25,z)
  return Math.max(face,lobe)
 }
 const sleeve=smooth(855,955,y)*smooth(1470,1396,y)*smooth(159,204,u)
 const trunk=smooth(174,237,y)*smooth(1460,1374,y)*smooth(208,154,u)
 const back=smooth(5,70,z)*smooth(608,763,y)*smooth(1070,964,y)
 const tie=smooth(63,27,u)*smooth(36,82,z)*smooth(1100,1190,y)
 return Math.max(sleeve,trunk)*(1-back)*(1-tie)
}

// The input atlas is split into many islands. Make position neighbours
// across the UV cuts, while keeping UVs, joint palettes and colours local.
const formed=new WeakMap<T.BufferGeometry,T.BufferGeometry>()
export function shapeHan(source:T.BufferGeometry){
 const saved=formed.get(source)
 if(saved)return saved
 const {position,normal,color,uv,skinIndex,skinWeight}=source.attributes
 if(!source.index||!normal||!color||!uv||!skinIndex||!skinWeight)return source
 const count=position.count,ids=new Uint32Array(count),keyed=new Map<string,number>()
 const points:T.Vector3[]=[],power:number[]=[]
 const temp=new T.Vector3()
 for(let i=0;i<count;i++){
  temp.fromBufferAttribute(position,i).multiplyScalar(1000)
  const {x,y,z}=temp
  const key=x+'|'+y+'|'+z
  let id=keyed.get(key)
  if(id===undefined){
   id=points.length
   keyed.set(key,id)
   points.push(temp.clone())
   power.push(strength(x,y,z))
  }
  ids[i]=id
 }
 const indices=source.index.array
 // Keep sub-pixel stitches, registration tabs and the mouth seam exact.
 for(let k=0;k<indices.length;k+=3){
  const a=ids[indices[k]],b=ids[indices[k+1]],c=ids[indices[k+2]]
  if(Math.min(points[a].distanceToSquared(points[b]),points[b].distanceToSquared(points[c]),
    points[c].distanceToSquared(points[a]))<.0025)power[a]=power[b]=power[c]=0
 }
 const size=points.length
 const accum=new Float64Array(size*3),total=new Float64Array(size)
 const rest=points.map(v=>v.clone())
 // Short edges carry more weight near a change of tessellation density.
 // Each pass moves along the averaged neighbourhood by a bounded amount.
 function visit(i:number,j:number){
  if(!power[i])return
  const a=points[i],b=points[j],w=1/Math.max(.0001,a.distanceTo(b))
  total[i]+=w
  accum[3*i]+=w*b.x;accum[3*i+1]+=w*b.y;accum[3*i+2]+=w*b.z
 }
 for(let pass=0;pass<4;pass++){
  accum.fill(0);total.fill(0)
  for(let k=0;k<indices.length;k+=3){
   const a=ids[indices[k]],b=ids[indices[k+1]],c=ids[indices[k+2]]
   visit(a,b);visit(a,c);visit(b,a);visit(b,c);visit(c,a);visit(c,b)
  }
  for(let i=0;i<size;i++)if(total[i]){
   const p=points[i],face=p.y>1473
   temp.fromArray(accum,i*3).multiplyScalar(1/total[i]).sub(p)
   if(!face&&pass>1)continue
   p.addScaledVector(temp.clampLength(0,face?.98:1.65),power[i]*(face?.66:.46))
  }
 }
 for(let i=0;i<size;i++){
  // Taper the scanned core into the loose ends. The jacket stays below
  // 70 mm depth here. Bound the horizontal shift on the outer locks.
  const end=points[i]
  if(end.y>1210&&end.y<1283&&end.z>80&&end.x<22&&end.x> -56){
   const fold=.52*smooth(1283,1237,end.y)*smooth(80,94,end.z)
   const core=-34+.52*(end.y-1238)
   end.x+=fold*12*Math.tanh((core-end.x)/12)
  }
  if(!power[i])continue
  const p=points[i],{x,y,z}=rest[i],u=Math.abs(x),side=Math.sign(x)
  if(y>1473){
   // Taper the mandibular corners toward a round chin and retain
   // a soft malar pad. Limit the adjustment below the sideburns.
   const pad=bell((u-38)/19)*bell((y-1543)/24)*smooth(-10,-48,z)
   const angle=bell((u-44)/17)*bell((y-1507)/18)*smooth(12,-19,z)
   const chin=bell((y-1487)/11)*smooth(-29,-58,z)
   p.x+=power[i]*side*(1.48*pad-3.12*angle-1.44*chin)
   p.y+=power[i]*(chin*(3.55*smooth(6,36,u)-1.21)+.78*angle)
   p.z-=power[i]*(1.85*pad+.85*chin)
  }else{
   // Shape the fabric around the knee and the outside of the calf.
   const patella=bell((y-469)/44)*smooth(6,-38,z)
   const calf=bell((y-318)/93)
   p.x+=side*power[i]*calf*.94
   p.z+=power[i]*(1.56*calf*smooth(-3,42,z)-1.62*patella)
  }
 }
 // Area-weighted smooth normals shared by seam duplicates.
 const field=points.map(()=>new T.Vector3()),edge=new T.Vector3()
 for(let k=0;k<indices.length;k+=3){
  const a=ids[indices[k]],b=ids[indices[k+1]],c=ids[indices[k+2]]
  temp.subVectors(points[b],points[a]).cross(edge.subVectors(points[c],points[a]))
  field[a].add(temp);field[b].add(temp);field[c].add(temp)
 }
 for(const n of field)n.normalize()
 const attrs=[position,normal,uv,color,skinIndex,skinWeight]
 const values:number[][]=attrs.map(()=>[])
 const [xyz,norm,tex,rgba,bones,weights]=values
 for(let i=0;i<count;i++){
  const j=ids[i],p=points[j]
  xyz.push(p.x*.001,p.y*.001,p.z*.001)
  temp.fromBufferAttribute(normal,i)
  if(power[j]&&temp.dot(field[j])>-.2)temp.lerp(field[j],power[j]*.82).normalize()
  norm.push(temp.x,temp.y,temp.z)
  for(let k=2;k<attrs.length;k++){
   const a=attrs[k]
   for(let c=0;c<a.itemSize;c++)values[k].push(a.getComponent(i,c))
  }
 }
 // Bisect only long edges. Cache a midpoint for each indexed edge, so
 // adjacent triangles agree even where only one or two edges subdivide.
 const halves=new Map<number,number>(),tri:number[]=[]
 const palette=new Map<number,number>()
 function mid(i:number,j:number){
  const a=ids[i],b=ids[j],mask=Math.min(power[a],power[b])
  if(mask<.22)return -1
  const p=points[a],q=points[b]
  const limit=p.y>1473&&q.y>1473?4.4:18
  if(p.distanceToSquared(q)<limit*limit)return -1
  const key=Math.min(i,j)*count+Math.max(i,j),old=halves.get(key)
  if(old!==undefined)return old
  const id=xyz.length/3
  halves.set(key,id)
  // Project the midpoint onto each endpoint's tangent plane and blend.
  edge.subVectors(q,p)
  temp.copy(field[b]).multiplyScalar(edge.dot(field[b])).addScaledVector(field[a],-edge.dot(field[a]))
  temp.multiplyScalar(.125*mask).clampLength(0,limit*.074).addScaledVector(p,.5).addScaledVector(q,.5)
  xyz.push(temp.x*.001,temp.y*.001,temp.z*.001)
  for(let k=0;k<3;k++)norm.push((norm[i*3+k]+norm[j*3+k])*.5)
  temp.fromArray(norm,id*3).normalize().toArray(norm,id*3)
  for(let k=0;k<2;k++)tex.push((tex[i*2+k]+tex[j*2+k])*.5)
  palette.clear()
  for(let k=0;k<4;k++){
   rgba.push((rgba[i*4+k]+rgba[j*4+k])*.5)
   for(const v of [i*4+k,j*4+k])if(weights[v])palette.set(bones[v],(palette.get(bones[v])||0)+weights[v])
  }
  const best=[...palette].sort((a,b)=>b[1]-a[1]||a[0]-b[0]).slice(0,4)
  const sum=best.reduce((s,p)=>s+p[1],0)
  for(let k=0;k<4;k++){
   bones.push(best[k]?.[0]??0);weights.push((best[k]?.[1]??0)/sum)
  }
  return id
 }
 function fan(a:number,b:number,c:number,d:number,e:number,f:number){
  if(d<0){tri.push(a,b,c);return}
  if(e>=0&&f>=0){tri.push(a,d,f,d,b,e,f,e,c,d,e,f);return}
  if(e>=0){tri.push(a,d,c,d,e,c,d,b,e);return}
  tri.push(a,d,c,d,b,c)
 }
 for(let k=0;k<indices.length;k+=3){
  const a=indices[k],b=indices[k+1],c=indices[k+2],d=mid(a,b),e=mid(b,c),f=mid(c,a)
  if(d>=0&&(f<0||e>=0))fan(a,b,c,d,e,f)
  else if(e>=0&&d<0)fan(b,c,a,e,f,d)
  else fan(c,a,b,f,d,e)
 }
 // Draw the scan's irregular sleeve edge under the separate rolled cuff.
 // Taper about each forearm axis without pulling the adjacent hip panel.
 for(let i=0;i<xyz.length;i+=3){
  const h=xyz[i+1]*1000,x=xyz[i]*1000
  if(h<849||h>905||Math.abs(x)<201)continue
  const dx=x-Math.sign(x)*240,dz=xyz[i+2]*1000+17-.14*(h-858)
  const r=Math.hypot(dx/24,dz/35)
  const inward=smooth(905,866,h)*Math.min(.17,5.5/Math.hypot(dx,dz),.4*smooth(.63,1.15,r))
  // The sleeve was crossing the rounded band at different heights
  // around the wrist. Tuck its cut edge inside the band before flaring.
  const radius=Math.hypot(dx/28,dz/39)
  const limit=.865+.44*smooth(884,901,h)
  const safe=1-6.2/Math.max(.001,Math.hypot(dx,dz))
  const scale=Math.max(safe,Math.min(1-inward,limit/Math.max(.001,radius)))
  xyz[i]-=.001*dx*(1-scale)
  xyz[i+2]-=.001*dz*(1-scale)
 }
 fitShoulders(xyz,bones,weights)
 jawEnvelope(xyz,bones,weights)
 sculptPlanes(xyz,norm)
 const g=new T.BufferGeometry()
 g.name='Han fitted surface'
 for(let i=0;i<attrs.length;i++){
  const a=attrs[i],v=values[i]
  const part=i===4?new T.Uint8BufferAttribute(v,4):
   i===2||i===3?new T.Uint16BufferAttribute(Uint16Array.from(v,x=>Math.round(x*65535)),a.itemSize,true):
   new T.Float32BufferAttribute(v,a.itemSize)
  g.setAttribute(['position','normal','uv','color','skinIndex','skinWeight'][i],part)
 }
 g.setIndex(tri)
 g.computeBoundingBox();g.computeBoundingSphere()
 formed.set(source,g)
 return g
}
