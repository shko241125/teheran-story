import {bar,frame,type Draw} from './mesh'
import type {Building} from '../city'

// POSCO's photo history describes two unequal towers. The west feature
// received a site-wide maximum during the original height join. Retain
// the input heights for audit; the west parapet is a visual estimate.
export function steelTower(b:Building){
 const east=b.id==='840263996'
 if(!east&&b.id!=='466291216')return
 return {east,levels:east?30:20,height:east?b.h:135.6*20/30}
}

const alloy=0xb6c5cd,light=0xd4dcd9,shadow=0x405768,slate=0x536573
/** Offset eaves and paired fin caps. The high rise and low atrium share
 * the near tile. No extra materials or meshes are needed. */
export function steelFront(mid:Draw,small:Draw,base:number,h:number,east:boolean){
 const t=east?frame(759.85,base,68.59,Math.PI-.029):frame(693,base,47.94,Math.PI-.092)
 const half=east?23.2:30.7,n=east?6:8
 for(const [dy,rise,depth,tone] of [[.22,.54,1.1,light],[1.02,.84,.72,shadow],[2.28,.46,1.33,alloy],[4,.25,.86,alloy]]){
  t.box(mid,0,h-dy,.41,half*2,rise,depth,tone)
 }
 // Paired, shaded steel shutters above the crown. Narrow ribs become
 // two broad vertical posts at road level.
 for(let k=-n;k<=n;k++){
  const x=half*k/n
  t.box(mid,x,h-2.08,.74,.163,4.08,.49,light,undefined,true)
  if(k%2!==0||Math.abs(k)>=n)continue
  for(const delta of [-.17,.17]){
   t.box(mid,x+delta,6.72,.81,.132,11.7,.63,alloy,undefined,true)
   t.box(small,x+delta,.79,.83,.19,1.73,.67,shadow)
  }
 }
 const width=east?26.9:38.8
 // Trellis over the entrance. Dark underside, thin sunlit fascia, and
 // tension rods whose sockets are visible from directly underneath.
 t.box(mid,0,5.625,4.659,width,.39,1.29,shadow)
 t.box(mid,0,5.815,5.312,width+.19,.17,.21,light)
 t.box(mid,0,5.578,5.343,width+.14,.263,.15,alloy)
 for(let i=0;i<=n;i++){
  const u=(i/n-.5)*(width-.7)
  bar(mid,t.pt(u,10.82,.86),t.pt(u,5.91,5.16),.071,slate,6)
  bar(small,t.pt(u,6.24,4.87),t.pt(u,5.82,5.24),.135,alloy,6)
  t.box(small,u,10.73,.89,.28,.4,.29,light)
  if(i<n){
   t.box(small,u+width/n*.5,5.36,4.62,1.78,.062,.16,0xffe1a1)
   t.box(small,u+width/n*.5,5.43,3.04,.135,.15,4.41,alloy)
  }
 }
 if(east)return
 // North face of the enclosed upper bridge between the two OSM outlines.
 const f=frame(731.32,base,70.13,Math.PI)
 f.box(mid,0,6.43,0,7.63,.51,7.73,0x697e8b)
 f.box(mid,0,6.17,0,7.7,.12,7.83,shadow)
 f.box(mid,0,6.48,3.91,7.58,.32,.11,light)
 for(const x of [-3.03,-1.51,0,1.51,3.03]){
  f.box(mid,x,8.53,3.75,.14,3.81,.26,alloy)
  f.box(small,x,8.36,3.54,1.44,3.28,.13,0x325267)
  f.box(small,x,7.32,3.91,1.46,.063,.12,light)
 }
 f.box(mid,0,10.21,3.66,7.51,.378,1.15,alloy)
 for(let j=0;j<4;j++){
  const start=10.4+j*5.035,end=start+5.035
  bar(mid,f.pt(-3.44,j%2===0?start:end,-.72),f.pt(3.44,j%2===0?end:start,-.72),.134,alloy,6)
  for(const s of [-1,1])f.box(mid,s*3.36,start,-.477,.38,.59,1.04,light)
 }
 f.box(mid,0,30.64,-.52,7.65,.38,1.74,alloy)
}
