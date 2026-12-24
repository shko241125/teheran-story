import type {Road} from './city'
import {clamp,dist,extent,type Point,type Pose} from './math'

/** First intersection with the 300 m capsule. A segment ending inside
 * cannot have left it. This keeps the common inner-city case cheap. */
export function distanceToRim(p:Point,dx:number,dz:number,max:number){
 if(extent(p.x+dx*max,p.z+dz*max)<300)return Infinity
 let lo=0,hi=max
 for(let i=0;i<16;i++){
  const t=(lo+hi)*.5
  if(extent(p.x+dx*t,p.z+dz*t)<300)lo=t
  else hi=t
 }
 return hi
}
export function drivingLimit(p:Pose,horizon:number){
 const nearest=300-extent(p.x,p.z)
 if(nearest>horizon)return Infinity
 const dx=-Math.sin(p.yaw),dz=-Math.cos(p.yaw)
 // Do not ask a car already driving inward to turn around.
 if((p.x-clamp(p.x,-1113,1422))*dx+p.z*dz<2)return Infinity
 return distanceToRim(p,dx,dz,horizon)
}
export type Boundary=Point&{angle:number;span:number;road:Road;dot:number}

export function crossings(roads:Road[]){
 const nodes:Boundary[]=[]
 for(const road of roads){
  for(let j=1;j<road.xy.length;j++){
   let [x,z]=road.xy[j-1], [u,v]=road.xy[j]
   const outside=extent(x,z)>=300
   if(outside===(extent(u,v)>=300))continue
   if(outside){const a=x,b=z;x=u;z=v;u=a;v=b}
   const length=Math.hypot(u-x,v-z)
   const dx=(u-x)/length,dz=(v-z)/length
   const d=distanceToRim({x,z},dx,dz,length+.01)
   x+=d*dx;z+=d*dz
   const nx=(x-clamp(x,-1113,1422))/300,nz=z/300
   const dot=dx*nx+dz*nz
   const span=road.w/Math.max(dot,.54)
   nodes.push({x,z,angle:Math.atan2(nx,-nz),span,road,dot})
  }
 }
 return nodes
}
// Adjacent driveway fragments share the larger road's sign.
export function signs(nodes:Boundary[]){
 const packed:Boundary[]=[]
 for(const gate of [...nodes].sort((a,b)=>a.road.c-b.road.c||b.span-a.span)){
  if(packed.some(p=>dist(p,gate)<(p.span+gate.span)*.5+1.37))continue
  packed.push(gate)
 }
 return packed
}
