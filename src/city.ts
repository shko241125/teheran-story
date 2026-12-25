import {type XZ,type Point, Spatial,clamp,extent,len,lerp,inside,segment,yawOf} from './math'
import {kit,center,yeoksam,inBay,mastOffset,repeaterSites} from './content'
import {metroLayout,stairLength} from './metro'
export interface Building {
 id:string;name?:string;k?:string;h:number;l:number;m:string;xy:XZ[]
}
export interface Road {
 id?:string; name:string; w:number; c:number; lanes:number; one?:boolean; xy:XZ[]
}
export type PlaceKind='garden'|'tree'|'rack'|'bench'|'rail'|'bin'|'kiosk'|'art'|'rill'|'cafe'|'hydrant'|'planter'|'boxes'|'pavilion'
export type Place={kind:PlaceKind;x:number;z:number;a:number;w:number;d:number;h:number;variant:number}
export interface WorldData {
 places?:Place[]
 version:number
 buildings: Building[]
 roads: Road[]
 terrain: {x:number;z:number;step:number;height:number[][]}
 refuges:XZ[]
 graph:[number,XZ[]][]
 stairs:[number,number,number,number,string,string,number,string][]
 buses:[number,number,number,number,string][]
 cross:[number,number,number,number,number][]
 signals:[number,number,string][]
 trees:[number,number,number,number][]
 parks:XZ[][]
}
export type Approach={side:'E'|'W'|'N'|'S';ids:number[];stopIds:number[];stop:[XZ,XZ]}
export type Junction=Point & {
 id:number;name:string;main:boolean;laneWidth:number
 approaches:Approach[]
 lanes:{id:number;inbound:boolean;side:string;moves:string;points:XZ[]}[]
 connections:{from:number;to:number;move:string;group:number;valid:boolean}[]
}
export interface Cits {junctions:Junction[]; route:{nodes:(Point & {name:string})[];west:{lanes:number;speed:number}[]}}
export type Wall={a:XZ;b:XZ;height:number;lo:number;solid:boolean;edge:boolean;relay:boolean}
type RoadSegment={road:Road;i:number;a:XZ;b:XZ;dx:number;dz:number}
export type Closest=RoadSegment & Point & {d:number;side:number;on:boolean;yaw:number}
export const laneOffset=(lane:number)=>3.0+lane*3.48
export const station=(x:number)=>x>1100?'삼성역':x>560?'포스코사거리':x>320?'삼성동':x>-215?'선릉역':x>-790?'센터필드':'역삼역'
export const stationNo=(x:number)=>x>560?219:x>-510?220:221
export function rect(x:number,z:number,nx:number,nz:number,l:number,w:number):XZ[]{
 const ux=nz*l/2,uz=-nx*l/2,vx=nx*w/2,vz=nz*w/2
 return [[x-ux-vx,z-uz-vz],[x+ux-vx,z+uz-vz],[x+ux+vx,z+uz+vz],[x-ux+vx,z-uz+vz]]
}
export function polygonCenter(poly:XZ[]):XZ{
 let total=0,x=0,z=0
 for(let i=0;i<poly.length;i++){
  const a=poly[i],b=poly[(i+1)%poly.length],w=a[0]*b[1]-b[0]*a[1]
  total+=w;x+=(a[0]+b[0])*w;z+=(a[1]+b[1])*w
 }
 return total?[x/(3*total),z/(3*total)]:poly[0]
}
export class City {
 readonly places:Place[]=[]
 readonly planted:WorldData['trees']=[]
 readonly roadGrid=new Spatial<RoadSegment>(32)
 readonly walls=new Spatial<Wall>(18)
 readonly obstacles=new Spatial<XZ[]>(32)
 readonly wallBuffer:number[]=[]
 readonly junctions:Junction[]
 readonly terrain:Float32Array
 readonly nx:number
 readonly nz:number
 readonly avenue:XZ[]
 constructor(readonly data:WorldData,readonly traffic:Cits){
  data=metroLayout(data)
  this.data=data
  const t=data.terrain
  this.nx=t.height[0].length;this.nz=t.height.length;this.terrain=new Float32Array(t.height.flat())
  this.avenue=data.roads[0].xy
  this.junctions=traffic.junctions.filter(j=>j.main).sort((a,b)=>b.x-a.x)
  data.roads.forEach((r,i)=>{
   for(let k=1;k<r.xy.length;k++){
    const a=r.xy[k-1],b=r.xy[k],l=len(a,b)
    if(l<.01)continue
    this.roadGrid.put({road:r,i,a,b,dx:(b[0]-a[0])/l,dz:(b[1]-a[1])/l},a[0],a[1],b[0],b[1],r.w/2+28)
   }
  })
  for(const b of data.buildings){
   const [x,z]=polygonCenter(b.xy)
   if(extent(x,z)<440)this.barrier(b.xy,b.h,true)
  }
  for(const [x,z,nx,nz,,,w] of data.stairs)this.barrier(rect(x,z,nx,nz,stairLength,w),2.7,true)
  for(const [x,z,nx,nz] of data.buses)this.barrier(rect(x+nx*.88,z+nz*.88,nx,nz,6,.2),2.45,true)
  for(const [x,z,,s] of data.trees){
   if(extent(x,z)>310 || Math.abs(z-this.center(x))<2)continue
   this.barrier(rect(x,z,1,0,.32*s,.32*s),3.4,false)
  }
  for(const {x,z} of [kit,center,yeoksam])this.barrier(rect(x,z,0,1,1.53,.997),2.24,true,false,true)
  for(const {x} of repeaterSites)this.barrier(rect(x,this.center(x)-mastOffset,1,0,.49,.49),7,true)
  for(const piece of data.places||[])this.install(piece)
  const boundary:XZ[]=[]
  for(let i=0;i<=56;i++)boundary.push([1422+300*Math.sin(i*Math.PI/56),-300*Math.cos(i*Math.PI/56)])
  for(let i=0;i<=56;i++)boundary.push([-1113-300*Math.sin(i*Math.PI/56),300*Math.cos(i*Math.PI/56)])
  this.barrier(boundary.reverse(),9,false,true)
 }
 install(piece:Place){
  this.places.push(piece)
  const {x,z,a,w,d,h,kind,variant}=piece
  if(kind==='tree'){
   this.planted.push([x,z,variant%2?1:3,h])
   this.barrier(rect(x,z,0,1,.37,.37),3.4,false)
  }else{
   this.barrier(rect(x,z,-Math.sin(a),Math.cos(a),w,d),h,true)
  }
 }
 barrier(poly:XZ[],h:number,solid:boolean,edge=false,relay=false){
  const xs=poly.map(p=>p[0]),zs=poly.map(p=>p[1])
  if(solid)this.obstacles.put(poly,Math.min(...xs),Math.min(...zs),Math.max(...xs),Math.max(...zs))
  for(let j=0;j<poly.length;j++){
   const a=poly[j],b=poly[(j+1)%poly.length]
   if(len(a,b)<.035)continue
   const ha=this.height(...a),hb=this.height(...b),lo=edge?-35:Math.min(ha,hb)-1.5,hi=edge?120:Math.max(ha,hb)+Math.min(7,h)
   this.wallBuffer.push(a[0],a[1],b[0],b[1],lo,hi)
   this.walls.put({a,b,lo,height:Math.max(ha,hb)+h,solid,edge,relay},a[0],a[1],b[0],b[1],3)
  }
 }
 height(x:number,z:number){
  const {step,x:ox,z:oz}=this.data.terrain
  const u=clamp((x-ox)/step,0,this.nx-1),v=clamp((z-oz)/step,0,this.nz-1)
  const a=Math.min(u|0,this.nx-2),b=Math.min(v|0,this.nz-2),fx=u-a,fz=v-b
  const i=b*this.nx+a,j=i+this.nx,h=this.terrain
  return (fx+fz)<1?h[i]*(1-fx-fz)+h[i+1]*fx+h[j]*fz:h[j+1]*(fx+fz-1)+h[j]*(1-fx)+h[i+1]*(1-fz)
 }
 grade(x:number,z:number,yaw:number){
  const dx=-Math.sin(yaw),dz=-Math.cos(yaw)
  const pitch=Math.atan((this.height(x+dx,z+dz)-this.height(x-dx,z-dz))*.5)
  const roll=Math.atan((this.height(x-dz,z+dx)-this.height(x+dz,z-dx))*.5)
  return {pitch,roll}
 }
 center(x:number){
  let k=1
  while(k<this.avenue.length-1 && this.avenue[k][0]<x)k++
  const [a,b]=this.avenue[k-1],[c,d]=this.avenue[k]
  return lerp(b,d,(x-a)/(c-a))
 }
 avenueYaw(x:number,west=true){
  const t=(this.center(x+5)-this.center(x-5))*.1
  return west?Math.atan2(1,t):Math.atan2(-1,-t)
 }
 lane(x:number,lane=2,west=true){return this.center(x)+(west?-1:1)*laneOffset(lane)}
 closest(x:number,z:number,max=4):Closest|null{
  let best=Infinity,hit:RoadSegment|undefined,px=0,pz=0,dis=0
  for(const seg of this.roadGrid.at(x,z)){
   const {a,b,road:r}=seg
   if(r.c>max)continue
   const f=segment(x,z,...a,...b),u=lerp(a[0],b[0],f),v=lerp(a[1],b[1],f)
   const d=Math.sqrt((u-x)**2+(v-z)**2)
   const w=d-r.w*.5+r.c*.11
   if(w<best){best=w;hit=seg;px=u;pz=v;dis=d}
  }
  if(!hit)return null
  const side=Math.sign((z-pz)*hit.dx-(x-px)*hit.dz)||-1
  return {...hit,x:px,z:pz,d:dis,side,on:dis<=hit.road.w*.5,yaw:yawOf(hit.dx*side,hit.dz*side)}
 }
 onRoad(x:number,z:number,margin=0){
  if(inBay(x,z,margin))return true
  for(const {a,b,road} of this.roadGrid.at(x,z)){
   const t=segment(x,z,...a,...b)
   if((x-lerp(a[0],b[0],t))**2+(z-lerp(a[1],b[1],t))**2<(road.w/2+margin)**2)return true
  }
  return false
 }
 surface(x:number,z:number){return this.height(x,z)+(this.onRoad(x,z)?0:.108)}
 blocked(x:number,z:number,r=.32,includeBoundary=true){
  if(includeBoundary&&extent(x,z)>299.8-r)return true
  if(this.obstacles.at(x,z).some(p=>inside(x,z,p)))return true
  for(const {a,b,edge} of this.walls.at(x,z)){
   if(edge&&!includeBoundary)continue
   const t=segment(x,z,...a,...b)
   if((x-lerp(a[0],b[0],t))**2+(z-lerp(a[1],b[1],t))**2<r*r)return true
  }
  return false
 }
 // Parametric line-of-sight test. Values below one indicate occlusion.
 ray(x:number,z:number,u:number,v:number,y=0,dy=0,fadeRelay=false){
  const dx=u-x,dz=v-z,n=Math.ceil(Math.hypot(dx,dz)/3.5)||1
  let first=1,last=NaN
  for(let i=0;i<=n && i/n<first+.12;i++){
   const xa=x+dx*i/n,za=z+dz*i/n,key=this.walls.key(xa,za)
   if(key===last)continue
   last=key
   for(const {a,b,height,solid,relay} of this.walls.at(xa,za)){
    if(!solid||fadeRelay&&relay)continue
    const vx=b[0]-a[0],vz=b[1]-a[1],den=dx*vz-dz*vx
    if(Math.abs(den)<1e-5)continue
    const kx=a[0]-x,kz=a[1]-z
    const t=(kx*vz-kz*vx)/den,s=(kx*dz-kz*dx)/den
    if(t>0 && t<first && s>=0 && s<=1 && y+dy*t<height)first=t
   }
  }
  return first
 }
 slide(p:Point,dx:number,dz:number,r=.35){
  let x=p.x+dx,z=p.z+dz
  for(let k=0;k<2;k++)for(const {a,b} of this.walls.at(x,z)){
   const t=segment(x,z,...a,...b),rx=x-lerp(a[0],b[0],t),rz=z-lerp(a[1],b[1],t),l=Math.sqrt(rx*rx+rz*rz)
   if(l<r && l>.000001){x+=rx*(r/l-1);z+=rz*(r/l-1)}
  }
  if(extent(x,z)<299.6){p.x=x;p.z=z}
 }
}

