export type XZ = [number,number]
export type Point = { x:number; z:number }
export type Pose = Point & { yaw:number }
export const PI = Math.PI, TAU = Math.PI * 2, HALF = Math.PI / 2
export const clamp=(x:number,a:number,b:number)=>Math.max(a,Math.min(b,x))
// A queued frame can predate the performance.now() sampled at boot or
// resume. Never integrate a spring backwards or incur negative tick debt.
export const frameSeconds=(now:number,last:number,limit=.12)=>clamp((now-last)/1000,0,limit)
export const smooth=(a:number,b:number,x:number)=>{ const f=clamp((x-a)/(b-a),0,1); return f*f*(3-2*f) }
export const lerp=(a:number,b:number,t:number)=>a+(b-a)*t
export const ease=(rate:number,dt:number)=>1-Math.exp(-rate*dt)
export const wrap=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a))
export const blendAngle=(a:number,b:number,t:number)=>a+wrap(b-a)*t
export const dist=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.z-b.z)
export const len=(a:XZ,b:XZ)=>Math.hypot(a[0]-b[0],a[1]-b[1])
export const toPoint=(p:XZ):Point=>({x:p[0],z:p[1]})
export const toXZ=(p:Point):XZ=>[p.x,p.z]
export const yawTo=(p:Point,b:Point)=>Math.atan2(p.x-b.x,p.z-b.z)
export const yawOf=(dx:number,dz:number)=>Math.atan2(-dx,-dz)
export function offset(p:Pose,right:number,front:number): Point {
 const s=Math.sin(p.yaw),c=Math.cos(p.yaw)
 return {x:p.x+c*right-s*front,z:p.z-s*right-c*front}
}
export function rng(seed:number){
 let s=seed|0
 return ()=>{s=(Math.imul(s,1664525)+1013904223)|0;return (s>>>0)/4294967296}
}
export function value(seed:number){
 let h=Math.imul(seed^(seed>>>16),0x7feb352d)
 h=Math.imul(h^(h>>>15),0x846ca68b)
 return ((h^(h>>>16))>>>0)/4294967296
}
export function extent(x:number,z:number){ return Math.hypot(x-clamp(x,-1113,1422),z) }
export function segment(x:number,z:number,u:number,v:number,a:number,b:number){
 return clamp(((x-u)*(a-u)+(z-v)*(b-v))/((a-u)**2+(b-v)**2||1),0,1)
}
export function lineLength(line:XZ[]){
 let s=0;for(let i=1;i<line.length;i++)s+=len(line[i-1],line[i]);return s
}
export function along(line:XZ[],s:number):XZ{
 for(let i=1;i<line.length;i++){
  const d=len(line[i-1],line[i])
  if(s<=d){const t=clamp(s/(d||1),0,1);return [lerp(line[i-1][0],line[i][0],t),lerp(line[i-1][1],line[i][1],t)]}
  s-=d
 }
 return line[line.length-1]
}
export function inside(x:number,z:number,poly:XZ[]){
 let odd=false
 for(let i=0,j=poly.length-1;i<poly.length;j=i++){
  const a=poly[i],b=poly[j]
  if((a[1]>z)!=(b[1]>z) && x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])odd=!odd
 }
 return odd
}
export class Spatial<T>{
 private cells=new Map<number,T[]>()
 private zero:T[]=[]
 constructor(readonly size:number){}
 key(x:number,z:number){return Math.floor(x/this.size)*16384+Math.floor(z/this.size)}
 put(item:T,x:number,z:number,x1=x,z1=z,r=0){
  const ix0=Math.floor((Math.min(x,x1)-r)/this.size),ix1=Math.floor((Math.max(x,x1)+r)/this.size)
  const iz0=Math.floor((Math.min(z,z1)-r)/this.size),iz1=Math.floor((Math.max(z,z1)+r)/this.size)
  for(let u=ix0;u<=ix1;u++)for(let v=iz0;v<=iz1;v++){
   const k=u*16384+v;let list=this.cells.get(k)
   if(!list){list=[];this.cells.set(k,list)}
   list.push(item)
  }
 }
 at(x:number,z:number){return this.cells.get(this.key(x,z))||this.zero}
 near(x:number,z:number,r:number){
  const set=new Set<T>()
  for(let i=Math.floor((x-r)/this.size);i<=Math.floor((x+r)/this.size);i++)
   for(let j=Math.floor((z-r)/this.size);j<=Math.floor((z+r)/this.size);j++)
    for(const item of this.cells.get(i*16384+j)||this.zero)set.add(item)
  return set
 }
}

