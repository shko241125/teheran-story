import type {Point,Pose,XZ} from './math'
import {clamp,dist,len,toXZ} from './math'
import {VEHICLES} from './transit'

type Car=Pose&{kind:number}
const steps=[1,-1,0,0,1,1,-1,-1]
const rows=[0,0,1,-1,1,-1,1,-1]
const price=[0,10,14,54]

/** A half-metre cost field for the last section on foot. The long distance
 * car navigator is a graph and cannot see narrow gaps between street trees,
 * bollards, stairs or the edges of a building. RLE decoding takes place once.
 * The search favours crossings, stays local, and stamps in real parked cars. */
export class Footpath {
 private readonly width:number
 private readonly depth:number
 private readonly x0:number
 private readonly z0:number
 private readonly scale:number
 private readonly field:Uint8Array
 private cost=new Uint8Array()
 private track=new Int8Array()
 private best=new Uint32Array()
 private queue:number[]=[]
 constructor(data:Uint8Array){
  if(data.byteLength<16)throw Error('보행 지도 크기')
  const h=new DataView(data.buffer,data.byteOffset,data.byteLength)
  if(h.getUint32(0)!==0x54424631)throw Error('보행 지도 형식')
  this.width=h.getUint16(4,true);this.depth=h.getUint16(6,true)
  this.x0=h.getInt16(8,true);this.z0=h.getInt16(10,true)
  this.scale=h.getUint16(12,true)
  if(!this.scale||this.width*this.depth>1e7)throw Error('보행 지도 범위')
  this.field=new Uint8Array(this.width*this.depth)
  let p=0
  for(let i=16;i<data.length;i++){
   const count=1+(data[i]&63)
   this.field.fill(price[data[i]>>6],p,p+count);p+=count
  }
  if(p!==this.field.length)throw Error('보행 지도 데이터 오류')
 }
 private push(key:number){
  const q=this.queue
  let i=q.length
  while(i>0){
   const up=(i-1)>>1
   if(q[up]<=key)break
   q[i]=q[up];i=up
  }
  q[i]=key
 }
 private pop(){
  const q=this.queue
  const first=q[0],last=q.pop()!
  if(q.length){
   let i=0
   while(2*i+1<q.length){
    let k=2*i+1
    if(k+1<q.length&&q[k+1]<q[k])k++
    if(last<=q[k])break
    q[i]=q[k];i=k
   }
   q[i]=last
  }
  return first
 }
 route(from:Point,to:Point,cars:Car[]=[],reach=1.52):XZ[]|undefined{
  const d=dist(from,to)
  if(d>172)return
  if(d<=reach+.75)return [toXZ(from),toXZ(to)]
  const scale=this.scale,extra=Math.ceil(scale*clamp(10+d*.47,14,44))
  const x0=Math.max(1,Math.floor((Math.min(from.x,to.x)-this.x0)*scale)-extra)
  const z0=Math.max(1,Math.floor((Math.min(from.z,to.z)-this.z0)*scale)-extra)
  const x1=Math.min(this.width-1,Math.ceil((Math.max(from.x,to.x)-this.x0)*scale)+extra)
  const z1=Math.min(this.depth-1,Math.ceil((Math.max(from.z,to.z)-this.z0)*scale)+extra)
  const w=x1-x0,h=z1-z0,n=w*h
  if(n<=4||w<4||h<4)return
  if(n>this.cost.length){
   const size=Math.ceil(n/16384)*16384
   this.cost=new Uint8Array(size);this.track=new Int8Array(size);this.best=new Uint32Array(size)
  }
  const price=this.cost,track=this.track,best=this.best
  for(let z=0;z<h;z++){
   const i=(z+z0)*this.width+x0
   price.set(this.field.subarray(i,i+w),z*w)
   price[z*w]=0;price[z*w+w-1]=0
  }
  price.fill(0,0,w);price.fill(0,n-w,n)
  const left=this.x0+x0/scale,top=this.z0+z0/scale
  const originX=Math.round((from.x-left)*scale),originZ=Math.round((from.z-top)*scale)
  const targetX=(to.x-left)*scale,targetZ=(to.z-top)*scale
  const start=originZ*w+originX
  if(start<=w||start>=n-w||originX<=0||originX>=w-1)return
  for(const v of cars){
   const shape=VEHICLES[v.kind]
   const sx=(v.x-left)*scale,sz=(v.z-top)*scale
   const a=(shape.w/2+.41)*scale,b=(shape.l/2+.41)*scale
   const co=Math.cos(v.yaw),si=Math.sin(v.yaw)
   const radius=Math.ceil(Math.hypot(a,b))
   for(let j=Math.max(0,Math.floor(sz-radius));j<=Math.min(h-1,sz+radius);j++){
    for(let i=Math.max(0,Math.floor(sx-radius));i<=Math.min(w-1,sx+radius);i++){
     const dx=i-sx,dz=j-sz
     if(Math.abs(dx*co-dz*si)<a&&Math.abs(dx*si+dz*co)<b)price[i+j*w]=0
    }
   }
  }
  const step=steps.map((x,i)=>x+rows[i]*w)
  const radius=reach*scale,goal=radius*radius
  const heuristic=(i:number,j:number)=>{
   const x=Math.abs(targetX-i),z=Math.abs(targetZ-j)
   return Math.round((Math.max(x,z)*10+4*Math.min(x,z))*1.087)
  }
  best.fill(0xffffffff,0,n);best[start]=0;track[start]=-1
  this.queue.length=0
  this.push(heuristic(originX,originZ)*n+start)
  let end=-1,budget=37000
  while(this.queue.length&&budget-->0){
   const key=this.pop(),at=key%n,i=at%w,j=(at-i)/w
   if(key>(best[at]+heuristic(i,j))*n+at)continue
   if((i-targetX)**2+(j-targetZ)**2<=goal){end=at;break}
   for(let m=0;m<8;m++){
    const nx=at+step[m],p=price[nx]
    if(!p)continue
    if(m>3&&at!==start&&(!price[at+steps[m]]||!price[at+rows[m]*w]))continue
    const v=best[at]+(m>3?Math.round(1.414*p):p)
    if(v>=best[nx])continue
    track[nx]=m;best[nx]=v
    this.push((v+heuristic(i+steps[m],j+rows[m]))*n+nx)
   }
  }
  if(end<0)return
  const points=[end]
  for(let k=end;k!==start;){
   k-=step[track[k]];points.push(k)
  }
  // Keep the displayed line out of the road unless the graph took it
  // there. Treat a visually shorter line through a wall as impassable.
  const line:XZ[]=[toXZ(from)]
  let cursor=points.length-1
  while(cursor>0){
   const a=points[cursor],ax=a%w,az=(a-ax)/w
   let next=cursor-1
   check:for(let k=Math.max(0,cursor-96);k<cursor-1;k++){
    const b=points[k],bx=b%w,bz=(b-bx)/w
    const dx=bx-ax,dz=bz-az,L=Math.hypot(dx,dz),N=Math.ceil(L*2.3)
    let effort=0
    for(let i=1;i<=N;i++){
     const p=price[Math.round(ax+dx*i/N)+w*Math.round(az+dz*i/N)]
     if(!p)continue check
     effort+=p
    }
    if(effort*L/N>(best[b]-best[a])*1.09+9)continue
    next=k;break
   }
   cursor=next
   const b=points[next]
   const xy:XZ=[left+(b%w)/scale,top+Math.floor(b/w)/scale]
   if(len(line[line.length-1],xy)>.2)line.push(xy)
  }
  line.push(toXZ(to))
  return line
 }
}
