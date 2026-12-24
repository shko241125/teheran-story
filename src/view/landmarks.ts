import {rect} from '../city'
import {type Draw,frame,type V4} from './mesh'

// The two meshes use identical footprints and transitions, preventing a
// visible change of silhouette as a district switches to its street mesh.
export const tradeSteps=[69,111,154,193,218,228].map((top,j)=>{
 const span=49-4.65*j,depth=41-j*3.2
 const angle=-.04,x=1296-j*2.45,z=-222
 const outline=rect(x,z,-Math.sin(angle),Math.cos(angle),span,depth)
 return {top,span,depth,x,z,angle,outline,levels:[15,10,10,9,6,3][j]}
})
export const financeOutline=rect(-1129,70,-Math.sin(.015),Math.cos(.015),70,42)

export function tradeTrim(d:Draw,y:number,opt?:V4){
 let previous=5.6
 for(const [index,deck] of tradeSteps.entries()){
  const {angle,x,z,span:w,depth:l,top}=deck
  const centre=(previous+top)*.5,thickness=top-previous
  const f=frame(x,y,z,angle)
  // A deep shadow under the aluminium crown at each setback, with
  // paired corner posts and a vertical spine on the western facade.
  f.box(d,0,top-.88,0,w+.92,1.16,l+.92,0x83979e,opt)
  f.box(d,0,top-.15,0,w+1.17,.32,l+1.17,0xc4d3d5,opt)
  f.box(d,0,top-1.86,0,w+.23,.74,l+.23,0x33485a,opt,true)
  for(const a of [-1,1]){
   for(const s of [-1,1]){
    f.box(d,(w/2-.22)*s,centre,(l/2-.25)*a,.87,thickness,1,0xacb7b8,opt,true)
   }
   f.box(d,-w/2-.15,centre,a*(l*.5-2.7),.64,thickness,1.12,0x95a8ab,opt,true)
   f.box(d,-w/2-.05,centre,a*(l*.5-4.12),.46,thickness,1.45,0x3c637b,opt,true)
  }
  if(index===tradeSteps.length-1){
   f.box(d,0,.41+top,0,15.8,.82,11.63,0xb6c1c5,opt)
   for(const k of [-1,1]){
    f.box(d,4.65,top+.82,4.45*k,1.5,1.36,1.5,0xa1acb1,opt)
    f.box(d,4.65,top+2.75,4.45*k,.31,4.8,.31,0x9ba5a7,opt)
   }
  }
  previous=top
 }
}
export function financeTrim(d:Draw,y:number,h:number,opt?:V4){
 const f=frame(-1129,y,70,.015)
 for(const a of [-1,1]){
  for(const s of [-1,1]){
   const [x,,z]=f.pt(s*34.8,0,a*21)
   if(opt){
    // The skyline mesh uses tile attributes for culling. Twelve simple
    // faces per column keep the circular core legible when zooming in.
    for(let j=0;j<12;j++){
     const p=j*Math.PI/6,q=p+Math.PI/6
     d.wall([x+3.4*Math.sin(p),z+3.4*Math.cos(p)],[x+3.4*Math.sin(q),z+3.4*Math.cos(q)],y-5,y+h-3,0xb9c2c5,undefined,opt)
    }
   }else{
    d.pole(x,y,z,h-3,3.5,3.3,0xb7bec2,12)
   }
   f.box(d,s*34.8,h-3.05,a*21,5.1,1.03,5.1,0xb8babb,opt)
  }
  for(let j=-4;j<=4;j++)f.box(d,j*6.57,(h+11)/2,a*21,.516,h-24,.85,0x909faa,opt,true)
  f.box(d,a*35,(h+11)/2,0,1.3,h-23,3.24,0xb6c4cc,opt,true)
 }
 for(const level of [18,h-7,h-1.5])f.box(d,0,level,0,71.2,1.3,43.2,0x9eadb5,opt,true)
}
