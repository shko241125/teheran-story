import * as T from 'three'
import {smooth} from '../math'

// The source atlas was a single continuous surface. Partition its triangles
// without resampling the UVs or cutting holes along the neckline and cuffs.
// Only immutable rest attributes and the character's joint palette are shared.
export function splitJacket(body:T.SkinnedMesh){
 const g=body.geometry,p=g.attributes.position,idx=g.index!.array
 const outer:number[]=[],base:number[]=[]
 for(let k=0;k<idx.length;k+=3){
  const a=idx[k],b=idx[k+1],c=idx[k+2]
  const x=Math.abs(p.getX(a)+p.getX(b)+p.getX(c))/3
  const h=(p.getY(a)+p.getY(b)+p.getY(c))/3
  const sleeve=x>.186
  const panel=h>(sleeve?.86:1.003)&&h<1.45-.034*smooth(.083,.026,x)
  const part=panel?outer:base
  part.push(a,b,c)
 }
 const coat=new T.BufferGeometry()
 coat.attributes={...g.attributes,position:p.clone()}
 coat.setIndex(outer)
 g.setIndex(base)
 const jacket=new T.SkinnedMesh(coat,body.material)
 jacket.name='Han_Jacket'
 jacket.bind(body.skeleton,body.bindMatrix)
 jacket.frustumCulled=false
 jacket.castShadow=body.castShadow
 jacket.receiveShadow=body.receiveShadow
 jacket.customDepthMaterial=body.customDepthMaterial
 jacket.customDistanceMaterial=body.customDistanceMaterial
 jacket.applyBoneTransform=body.applyBoneTransform
 body.add(jacket)
 return jacket
}

// Contact coordinates live in the local material frame, before DQ skinning.
// Sew UV duplicates, retain triangle adjacency and use one contact per
// material point. Distances in the integrator are mm. No two-way force on
// the skeleton, no nearest-neighbour search through the opposite sleeve.
const thickness=1.1
export class JacketContact {
 readonly skin=new T.BufferGeometry()
 readonly ids:number[]=[]
 private weld:Int32Array
 private nodes:number[]=[]
 private edge:Int32Array
 private start:Int32Array
 private readonly slip:T.BufferAttribute
 private readonly rest:Float32Array
 private readonly base:Float32Array
 private readonly gain:Float32Array
 private readonly slots:Int16Array
 private readonly load:Float32Array
 private normal:Float32Array
 private mobility:Float32Array
 private ease:Float32Array
 private current:Float32Array
 private speed:Float32Array
 private goal:Float32Array
 private prior:Float32Array
 private step:Float32Array
 private next:Float32Array
 private active=false
 contacts=0
 sticking=0
 sliding=0
 minGap=Infinity
 friction=1
 constructor(readonly jacket:T.SkinnedMesh){
  const source=jacket.geometry,p=source.attributes.position
  this.slip=new T.BufferAttribute(new Int16Array(p.count*2),2).setUsage(T.DynamicDrawUsage)
  source.setAttribute('clothSlip',this.slip)
  const outside=jacket.parent as T.SkinnedMesh
  // The shader is shared. Other meshes have a neutral wrinkle field.
  outside.geometry.setAttribute('clothSlip',new T.BufferAttribute(new Int16Array(p.count*2),2))
  const pins=new Set(outside.geometry.index!.array)
  const dict=new Map<string,number>(),neighbours:Set<number>[]=[]
  const verts:number[]=[],tri:number[]=[],mob:number[]=[],ease:number[]=[]
  this.weld=new Int32Array(p.count).fill(-1)
  for(const i of source.index!.array){
   const x=p.getX(i)*1000,y=p.getY(i)*1000,z=p.getZ(i)*1000,u=Math.abs(x)
   const key=[x,y,z].map(v=>Math.round(v*100)).join('/')
   let j=dict.get(key)
   if(j===undefined){
    j=this.nodes.length
    dict.set(key,j)
    this.nodes.push(i)
    verts.push(x,y,z)
    neighbours.push(new Set())
    // The bonded zipper, hem and cuff stay on the reference surface.
    const free=smooth(1015,1060,y)*smooth(1440,1380,y)*smooth(11,42,u)
    const shaft=smooth(147,181,u)*smooth(1350,1245,y)
    mob.push(free*(1-.90*shaft))
    ease.push(.045+.095*smooth(135,60,u)*smooth(1360,1200,y))
   }
   if(pins.has(i))mob[j]=0
   if(this.weld[i]<0)this.ids.push(i)
   this.weld[i]=j
   tri.push(j)
  }
  for(let i=0;i<tri.length;i+=3){
   for(let k=0;k<3;k++){
    const a=tri[i+k],b=tri[i+(k+1)%3]
    if(a===b)continue
    neighbours[a].add(b);neighbours[b].add(a)
   }
  }
  const edges:number[]=[],starts=[0]
  for(const row of neighbours){edges.push(...row);starts.push(edges.length)}
  this.edge=Int32Array.from(edges)
  this.start=Int32Array.from(starts)
  const n=verts.length
  this.mobility=Float32Array.from(mob)
  this.ease=Float32Array.from(ease)
  this.current=new Float32Array(n)
  this.speed=new Float32Array(n)
  this.goal=new Float32Array(n)
  this.prior=new Float32Array(n)
  this.step=new Float32Array(n)
  this.next=new Float32Array(n)
  this.rest=Float32Array.from(verts)
  this.base=new Float32Array(n)
  this.gain=new Float32Array(4*this.nodes.length)
  this.load=new Float32Array(2*this.nodes.length)
  this.slots=new Int16Array(this.nodes.length*2)
  const {muscleField:f,muscleAxis:axis}=source.attributes
  for(let j=0;j<this.nodes.length;j++){
   const i=this.nodes[j]
   this.slots[2*j]=f.getX(i);this.slots[2*j+1]=f.getY(i)
   this.gain[4*j]=f.getZ(i)*1000;this.gain[4*j+1]=f.getW(i)*1000
   this.gain[4*j+2]=axis.getX(i);this.gain[4*j+3]=axis.getY(i)
  }
  this.skin.setIndex(tri)
  this.skin.setAttribute('position',new T.Float32BufferAttribute(verts,3))
  this.skin.computeVertexNormals()
  this.normal=this.skin.attributes.normal.array as Float32Array
  // The inner mesh represents the skin beneath the fitted garment.
  // It is a collision surface only and costs no extra colour/depth pass.
  const v=new T.Vector3()
  for(let j=0;j<this.nodes.length;j++){
   v.fromArray(this.normal,3*j)
   if(v.lengthSq()<.5)v.fromBufferAttribute(source.attributes.normal,this.nodes[j]).normalize()
   v.toArray(this.normal,3*j)
  }
 }
 update(dt:number,active:boolean,reset:boolean,tissue:Float32Array,muscles:Float32Array){
  if(!active){
   if(dt>0)this.active=false
   this.slip.array.fill(0)
   this.slip.needsUpdate=true
   return
  }
  const offset=this.jacket.geometry.attributes.shellOffset
  const data=(offset as T.InterleavedBufferAttribute).data.array
  const skin=this.skin.attributes.position.array as Float32Array
  const init=!this.active||reset||dt>.12
  const count=init?1:Math.ceil(dt*120)
  const normal=this.normal
  if(count){
   for(let j=0;j<this.nodes.length;j++){
    const i=this.nodes[j],k=j*3,a=6*i
    const load=muscles[this.slots[2*j]]*this.gain[4*j]+muscles[this.slots[2*j+1]]*this.gain[4*j+1]
    this.load[2*j]=load*this.gain[4*j+2];this.load[2*j+1]=load*this.gain[4*j+3]
    const free=this.mobility[j],gap=thickness+this.ease[j]*free
    for(let c=0;c<3;c++){
     const b=k+c,n=normal[b]
     const gain=c===1?0:this.load[2*j+(c>>1)]
     const base=tissue[3*i+c]+gain
     // The inner surface follows tissue. The unrestrained garment
     // follows its own lagged target, with a small amount of pre-tension.
     this.base[b]=base
     skin[b]=this.rest[b]+base-n*gap
     const under=skin[b]-this.rest[b]
     this.goal[b]=base+free*(data[a+c]*.001+gain-base-.21*n-(c===1?.055:0))
     if(init){
      this.current[b]=base
      this.speed[b]=0
      this.prior[b]=under
     }
     this.step[b]=(under-this.prior[b])/count
    }
   }
   this.skin.attributes.position.needsUpdate=true
   for(let t=0;t<count;t++)this.integrate(init?1/120:dt/count)
   this.active=true
  }
  // Write the result to the same stream used by shadows and ray tests.
  const fabric=this.current,slip=this.slip.array
  for(let r=0;r<this.ids.length;r++){
   const i=this.ids[r],j=this.weld[i],k=3*j
   if(!this.mobility[j])continue
   data[6*i]=Math.round(1000*(fabric[k]-this.load[2*j]))
   data[6*i+1]=Math.round(1000*fabric[k+1])
   data[6*i+2]=Math.round(1000*(fabric[k+2]-this.load[2*j+1]))
   const dx=fabric[k]-this.base[k],dy=fabric[k+1]-this.base[k+1],dz=fabric[k+2]-this.base[k+2]
   const lift=dx*normal[k]+dy*normal[k+1]+dz*normal[k+2]
   slip[2*i]=Math.round(1000*lift)
   slip[2*i+1]=Math.round(1000*(dy-normal[k+1]*lift))
  }
  this.slip.needsUpdate=true
 }
 private integrate(h:number){
  const x=this.current,v=this.speed,n=this.normal,s=this.prior,step=this.step
  const next=this.next,goal=this.goal
  let contacts=0,stick=0,slide=0,min=Infinity
  const inertia=h/(1+98*h)
  for(let j=0;j<this.nodes.length;j++){
   const k=j*3,from=this.start[j],end=this.start[j+1],m=this.mobility[j]
   // Jacobi membrane force on the displacement field, retaining the
   // original rest edge vectors and leaving anchored seams immobile.
   for(let c=k;c<k+3;c++){
    s[c]+=step[c]
    if(!m){next[c]=goal[c];continue}
    let sum=0
    for(let e=from;e<end;e++)sum+=x[3*this.edge[e]+c-k]-x[c]
    const accel=4380*(goal[c]-x[c])+1680*sum/Math.max(1,end-from)
    const predicted=x[c]+inertia*(v[c]+h*accel)
    next[c]=goal[c]+m*clampSlip(predicted-goal[c])
   }
   if(!m)continue
   const a=n[k],b=n[k+1],c=n[k+2]
   const gap=(next[k]-s[k])*a+(next[k+1]-s[k+1])*b+(next[k+2]-s[k+2])*c
   const pressure=thickness-gap
   if(pressure>0){
    contacts++
    // Coulomb friction uses slip relative to the moving skin, never
    // the absolute speed of a running character in the world.
    const dx=next[k]-x[k]-step[k],dy=next[k+1]-x[k+1]-step[k+1],dz=next[k+2]-x[k+2]-step[k+2]
    const normal=dx*a+dy*b+dz*c
    const tx=dx-normal*a,ty=dy-normal*b,tz=dz-normal*c
    const ds=Math.sqrt(tx*tx+ty*ty+tz*tz)
    const hold=ds<=.54*this.friction*pressure
    const drag=hold?1:.36*this.friction*pressure/ds
    if(hold)stick++
    else slide++
    next[k]+=pressure*a-drag*tx
    next[k+1]+=pressure*b-drag*ty
    next[k+2]+=pressure*c-drag*tz
   }
   // Project onto a small ball centred on the skin's *current*
   // material point. Both the centre and the contact solution have
   // valid normal clearance, so the segment between them does too.
   const atRest=thickness+this.ease[j]*m
   const dx=next[k]-s[k]-a*atRest,dy=next[k+1]-s[k+1]-b*atRest,dz=next[k+2]-s[k+2]-c*atRest
   const limit=.42*m,rr=dx*dx+dy*dy+dz*dz
   if(rr>limit*limit){
    const excess=1-limit/Math.sqrt(rr)
    next[k]-=excess*dx;next[k+1]-=excess*dy;next[k+2]-=excess*dz
   }
   min=Math.min(min,(next[k]-s[k])*a+(next[k+1]-s[k+1])*b+(next[k+2]-s[k+2])*c)
  }
  for(let i=0;i<x.length;i++)v[i]=(next[i]-x[i])/h
  this.current=next;this.next=x
  this.contacts=contacts;this.sticking=stick;this.sliding=slide;this.minGap=min
 }
}
function clampSlip(mm:number){return Math.max(-.34,Math.min(.34,mm))}
