import * as T from 'three'
import {clamp,smooth} from '../math'
import type {Guide} from './han-guide'

// All three driver's seats are authored from the same hip anchor in
// build_vehicles.py. In actor space Y=0.932 is the seat datum. The
// upholstery and head pad share a 14° tilt but have separate front planes.
const slope=Math.tan(14*Math.PI/180)
const back=.191-.096*Math.hypot(1,slope)-slope*.836
const pad=.349-.0745*Math.hypot(1,slope)-slope*1.528

export class Cushion {
 active=false
 pressure=0
 touches=0
 private local=new T.Matrix4()
 private load=0
 private inverse=1
 begin(chestToActor:T.Matrix4,acceleration:number|undefined,dt:number){
  this.active=acceleration!==undefined
  this.touches=0
  if(!this.active){this.pressure=this.load=0;return}
  this.local.copy(chestToActor)
  const e=this.local.elements
  this.inverse=1/Math.max(.5,e[10]-slope*e[9])
  const goal=clamp(acceleration!/7,-.5,1)
  this.load+=(goal-this.load)*(dt?1-Math.exp(-dt*13):1)
  this.pressure+=(this.load-this.pressure)*(dt?1-Math.exp(-dt*19):1)
 }
 // Project onto the seat plane along chest Z. Return the corrected
 // coordinate for use by the geometry and its Verlet history.
 depth(x:number,y:number,z:number,margin:number){
  const e=this.local.elements
  const height=e[1]*x+e[5]*y+e[9]*z+e[13]
  if(height>1.644||height<1.10)return z
  const rear=e[2]*x+e[6]*y+e[10]*z+e[14]
  const h=smooth(1.40,1.432,height)
  const limit=back+(pad-back)*h+slope*height-margin
  if(rear<limit-.036)return z
  const side=Math.abs(e[0]*x+e[4]*y+e[8]*z+e[12])
  if(side>(height>1.43?.143:.22)+margin)return z
  const bolster=(1-h)*.035*smooth(.114,.149,side+margin)
  const overlap=rear-limit+bolster
  if(overlap<=0)return z
  if(h>.98)this.touches++
  return z-overlap*this.inverse
 }
}

// At each horizontal slice interpolate the segments that actually cross
// that height. Different length locks cannot use matching joint numbers.
// Only the dense part of each lock resists compression. The feathered
// edges can interleave. Friction is bounded by the normal correction.
export class LockContact {
 private row:Float64Array
 private index:Uint8Array
 private last:Uint8Array
 contacts=0
 slip=0
 constructor(count:number){
  this.row=new Float64Array(count*5)
  this.index=new Uint8Array(count)
  this.last=new Uint8Array(count)
 }
 solve(guides:Guide[],friction:number){
  const {row,index,last}=this
  last.fill(1)
  this.contacts=this.slip=0
  const top=guides[0].nodes[0].y
  for(let layer=1;layer<=12;layer++){
   const height=top-layer*.027
   let used=0
   for(let i=0;i<guides.length;i++){
    const g=guides[i],p=g.nodes
    let j=last[i]
    while(j<p.length&&p[j].y>height)j++
    last[i]=j
    if(j>=p.length)continue
    const a=p[j-1],b=p[j],k=5*used
    const t=clamp((a.y-height)/Math.max(.001,a.y-b.y),0,1)
    const u=(j-1+t)/(p.length-1)
    const radius=g.radius*(.25+.37*smooth(0,.42,u))*(1-smooth(.5,.94,u))
    if(radius<.001)continue
    row[k]=a.x+(b.x-a.x)*t
    row[k+1]=a.z+(b.z-a.z)*t
    row[k+2]=radius
    row[k+3]=t
    row[k+4]=j
    index[used++]=i
   }
   for(let a=0;a<used;a++)for(let b=0;b<a;b++){
    const l=a*5,r=b*5,reach=row[l+2]+row[r+2]
    const x=row[l]-row[r]
    if(x>reach||x< -reach)continue
    const z=row[l+1]-row[r+1],d2=x*x+z*z
    if(d2>=reach*reach)continue
    const d=Math.sqrt(d2),nx=d>1e-7?x/d:1,nz=d>1e-7?z/d:0
    const ga=guides[index[a]],gb=guides[index[b]]
    const i=row[l+4],j=row[r+4],s=row[l+3],t=row[r+3]
    const overlap=(reach-d)*.31
    // Both locks receive equal and opposite friction. Fade it out near
    // the fixed tie without assigning any impulse to an immovable node.
    const slide=(this.velocity(ga,i,s,nx,nz)-this.velocity(gb,j,t,nx,nz))*
     Math.min(i===1?s:1,j===1?t:1)
    const drag=clamp(slide*.21,-friction*overlap,friction*overlap)
    this.contacts++
    this.slip+=Math.abs(drag)
    this.correct(ga,i,s,nx,nz,overlap,drag)
    this.correct(gb,j,t,-nx,-nz,overlap,drag)
   }
  }
 }
 private velocity(g:Guide,i:number,t:number,nx:number,nz:number){
  const p=g.nodes[i],old=g.prev[i]
  const v=(p.z-old.z)*nx-(p.x-old.x)*nz
  if(i===1)return v
  const a=g.nodes[i-1],b=g.prev[i-1]
  return t*v+(1-t)*((a.z-b.z)*nx-(a.x-b.x)*nz)
 }
 private correct(g:Guide,i:number,t:number,nx:number,nz:number,push:number,drag:number){
  for(let k=i;k>=Math.max(1,i-1);k--){
   const w=k===i?t:1-t,v=g.nodes[k],old=g.prev[k]
   v.x+=nx*push*w;v.z+=nz*push*w
   // Shift history along with the normal to avoid injecting kinetic
   // energy. Only relative motion in the tangent loses momentum.
   const impulse=i===1?drag:w*drag
   old.x+=nx*push*w-nz*impulse;old.z+=nz*push*w+nx*impulse
  }
 }
}
