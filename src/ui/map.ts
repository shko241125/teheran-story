import type {City} from '../city'
import {type Point,type XZ,dist,toXZ,clamp} from '../math'
import type {Game} from '../game'
import {cockpitActive} from '../view/pilot'
import {chips,parks,kit,center,yeoksam} from '../content'
import {type Ctx,round,disk,path,label,shade,glyph,acid,aqua,coral,milk,ink,edge,measure} from './paint'

const A=-1540,B=-485,SW=3380,SH=970,RES=1.18
export const NORTH=Math.asin(.35813)
const BASIN='#12252e'
// Seoul Metro OA-22534. Station centres and road junctions differ.
export const stations:[number,number,string,string][]=[[1422.34,1.48,'삼성역','219'],[0,0,'선릉역','220'],[-1112.61,1.55,'역삼역','221']]
function poly(c:Ctx,p:XZ[],close=false){
 c.beginPath()
 for(let i=0;i<p.length;i++)i?c.lineTo(...p[i]):c.moveTo(...p[i])
 if(close)c.closePath()
}
function serviceArea(c:Ctx){
 c.beginPath();c.roundRect(-1413,-300,3135,600,300)
}
export function compass(c:Ctx,x:number,y:number,r:number,angle=0){
 const a=angle+NORTH
 const u=x+Math.sin(a)*r,v=y-Math.cos(a)*r
 disk(c,u,v,9.6,'#0d191f','#ccd9df80')
 label(c,'N',u,v+.3,11,milk,850,'center')
}
export function playerIcon(c:Ctx,x:number,y:number,dir=0,s=1){
 c.save();c.translate(x,y);c.rotate(-dir);c.scale(s,s);c.lineJoin='round'
 shade(c,.6,6,1)
 path(c,[0,-12,8.2,9,0,5,-8.2,9],milk,'#0f1c28',2.4)
 c.restore()
}
const trace=(c:Ctx,route:XZ[],line:number,color=acid)=>{
 if(route.length<2)return
 c.lineJoin='round';c.lineCap='round'
 poly(c,route)
 c.strokeStyle='#1c313be8';c.lineWidth=line+line*.72;c.stroke()
 c.strokeStyle=color;c.lineWidth=line;c.stroke()
}
function diamond(c:Ctx,x:number,y:number,r:number,color=acid){
 path(c,[x-r,y,x,y-r,x+r,y,x,y+r],color,ink,1.6)
 disk(c,x,y,r*.31,ink)
}
import {SCAN_HALF_ANGLE} from '../pursuit'
export class Atlas{
 sheet=document.createElement('canvas')
 constructor(readonly city:City){
  const cv=this.sheet
  cv.width=Math.round(SW*RES);cv.height=Math.round(SH*RES)
  const c=cv.getContext('2d')!
  c.scale(RES,RES);c.translate(-A,-B)
  c.fillStyle=BASIN;c.fillRect(A,B,SW,SH)
  c.lineJoin='round';c.lineCap='round'
  const d=city.data
  for(const p of d.parks){
   poly(c,p,true);c.fillStyle='#20523f';c.fill()
  }
  c.lineWidth=1.36
  for(const b of d.buildings){
   poly(c,b.xy,true);c.fillStyle=b.h>88?'#38505c':b.h>28?'#2a424f':'#263b47';c.fill()
   c.strokeStyle='#3a5360';c.stroke()
  }
  for(const pass of [0,1]){
   for(let i=d.roads.length-1;i>=0;i--){
    const r=d.roads[i]
    if(r.c>3&&r.w<3.4)continue
    poly(c,r.xy)
    c.lineWidth=Math.max(r.w,4)+(pass===0?3:0)
    c.strokeStyle=pass===0?'#0c1d29':r.c===0?'#96a8b4':r.c===1?'#8398a6':r.c===2?'#627b88':'#506b78'
    c.stroke()
   }
  }
  for(const r of d.roads){
   if(r.c<=1&&r.w>14){poly(c,r.xy);c.lineWidth=2;c.strokeStyle='#425766';c.stroke()}
  }
  c.fillStyle='#07161f9c';serviceArea(c);c.rect(A,B,SW,SH);c.fill('evenodd')
  serviceArea(c);c.setLineDash([8,8]);c.lineWidth=1.5;c.strokeStyle='#adc3cf9e';c.stroke();c.setLineDash([])
 }
 drawSheet(c:Ctx){
  c.drawImage(this.sheet,A,B,SW,SH)
 }
 mini(c:Ctx,g:Game,x:number,y:number,r:number,compact:boolean){
  const p=g.player,rotation=g.walking?g.camYaw:cockpitActive(g)?g.car.yaw+clamp(g.camLook,-1.47,1.47):g.camYaw+g.camLook+(g.behind?Math.PI:0)
  const scale=r/(g.walking?73:164+Math.min(75,g.car.kmh*.72))
  const offset=r*.17
  const cs=Math.cos(rotation)*scale,sn=Math.sin(rotation)*scale
  const point=(q:Point):XZ=>[x+cs*(q.x-p.x)-sn*(q.z-p.z),y+offset+sn*(q.x-p.x)+cs*(q.z-p.z)]
  const dot=(q:Point,color:string,radius:number)=>{
   const [a,b]=point(q)
   if(Math.hypot(a-x,b-y)<r-5)disk(c,a,b,radius,color,ink,1.6)
  }
  c.save()
  shade(c,.52,16,4);disk(c,x,y,r+4,'#081820dc','#ffffff40',1)
  shade(c,0,0,0);disk(c,x,y,r,BASIN)
  c.clip();c.save();c.translate(x,y+offset);c.rotate(rotation)
  c.scale(scale,scale);c.translate(-p.x,-p.z)
  this.drawSheet(c)
  trace(c,g.route,(compact?3.3:4.3)/scale,g.receiver?aqua:acid)
  c.restore()
  for(const [a,b] of stations){
   const [u,v]=point({x:a,z:b})
   if(Math.hypot(u-x,v-y)<r-6){
    const size=compact?5.5:7.3
    disk(c,u,v,size,'#13a963','#ddffef',1.2)
    label(c,'2',u,v+.3,size*1.47,milk,900,'center')
   }
  }
  const ghost=g.ghost
  if(ghost)dot(ghost,aqua,5.2)
  if(g.walking)dot(g.car,milk,4.2)
  if(g.waiting&&!g.sampled&&g.state.stage===8){
   const [u,v]=point(g.passenger)
   if(Math.hypot(u-x,v-y)<r-7){
    disk(c,u,v,compact?6.1:8.1,ink,aqua,1.4)
    glyph(c,'radio',u,v,compact?8.5:12.5,aqua)
   }
  }
  for(const car of g.parked)dot(car,'#81baff',3.5)
  for(let i=0;i<chips.length;i++)if(!g.state.collected.includes(i))dot(chips[i],aqua,3.2)
  if(g.escort.visible){
   const [u,v]=point(g.escort),k=Math.min(1,(r-8)/(Math.hypot(u-x,v-y)||1))
   const positive=g.escort.status!=='lost'
   const nx=x+(u-x)*k,ny=y+(v-y)*k
   disk(c,nx,ny,compact?6.5:8.3,ink,positive?aqua:milk,1.6)
   glyph(c,'car',nx,ny,compact?10:12,positive?aqua:milk,2)
  }
  if(g.chase.active){
   const q=g.chase,[u,v]=point(q)
   const rr=Math.min(68*scale,51)
   c.save();c.translate(u,v);c.rotate(rotation-q.sensorYaw)
   const width=Math.tan(SCAN_HALF_ANGLE)*rr
   path(c,[0,0,-width,-rr,width,-rr],'#ff4f434d')
   c.restore();disk(c,u,v,5.5,coral,'#ffe1b6',1.2)
  }
  const t=g.target
  if(t&&dist(p,t)>6){
   const [u,v]=point(t),f=Math.min(1,(r-8)/(Math.hypot(u-x,v-y)||1))
   diamond(c,x+(u-x)*f,y+(v-y)*f,compact?6.1:8,g.receiver?aqua:acid)
  }
  playerIcon(c,x,y+offset,p.yaw-rotation,compact?.79:1.04)
  c.restore()
  disk(c,x,y,r,undefined,'#ffffff75',1.4)
  compass(c,x,y,r,rotation)
 }
 large(c:Ctx,g:Game,w:number,h:number,pan:Point,zoom:number){
  c.save()
  c.fillStyle=BASIN;c.fillRect(0,0,w,h)
  const xy=(x:number,z:number):XZ=>[w*.5+(x-pan.x)*zoom,h*.5+(z-pan.z)*zoom]
  const p=(q:Point)=>xy(q.x,q.z)
  c.save();c.translate(w*.5,h*.5);c.scale(zoom,zoom);c.translate(-pan.x,-pan.z)
  this.drawSheet(c)
  trace(c,g.route,4.3/zoom,g.receiver?aqua:acid);c.restore()
  const filled: number[][]=[]
  const tag=(x:number,y:number,s:string,color:string)=>{
   // Labels follow their point right up to the edge of the pannable area.
   if(x<0||x>w||y<0||y>h)return
   const ww=measure(c,s,12,740)+12
   x=clamp(x,ww/2+2,w-ww/2-2)
   y=clamp(y,11,h-11)
   if(filled.some(([a,b,r])=>Math.abs(x-a)<(ww+r)/2+2&&Math.abs(y-b)<21))return
   filled.push([x,y,ww]);round(c,x-ww*.5,y-10,ww,20,4,'#05131ce3')
   label(c,s,x,y+.5,12,color,740,'center')
  }
  for(const [a,b,name] of stations){
   const [x,y]=xy(a,b)
   disk(c,x,y,9,'#13a963','#e1ffed',1.4)
   label(c,'2',x,y+.5,12,milk,850,'center')
   tag(x,y+24,name,milk)
  }
  const t=g.target
  if(t){const [x,y]=p(t);diamond(c,x,y,10.8,g.receiver?aqua:acid);tag(x,y-27,t.name,g.receiver?aqua:acid)}
  if(g.waiting&&!g.sampled&&g.state.stage===8&&zoom>.42){
   const [x,y]=p(g.passenger)
   disk(c,x,y,10.8,ink,aqua,1.4);glyph(c,'radio',x,y,14.8,aqua)
   tag(x,y+28,'민서의 녹음',aqua)
  }
  if(zoom>.32){
   for(const [i,ch] of chips.entries()){
    if(g.state.collected.includes(i)||ch===t)continue
    const [x,y]=p(ch)
    disk(c,x,y,7,ink,aqua,1.2)
    if(zoom>.58)glyph(c,'chip',x,y,11,aqua)
    else disk(c,x,y,3,aqua)
   }
   for(const [i,s] of parks.entries()){
    const [x,y]=p(s)
    round(c,x-7,y-7,14,14,3,'#387de1',milk)
    label(c,g.state.parked.includes(i)?'✓':'P',x,y+.5,11,milk,800,'center')
   }
   if(g.walking){
    const [x,y]=p(g.car)
    disk(c,x,y,11,ink,milk);glyph(c,'car',x,y,15,milk)
   }
  }
  if(zoom>.51){
   for(const [i,q] of [kit,center,yeoksam].entries()){
    if(q===t)continue
    const [x,y]=p(q)
    disk(c,x,y,9,ink,edge);glyph(c,'bolt',x,y,13,g.state.stage>=[2,8,10][i]?aqua:acid)
   }
   for(const r of this.city.data.roads.filter(r=>r.c===1)){
    const v=r.xy.reduce((a,b)=>Math.abs(a[1])<Math.abs(b[1])?a:b)
    const [x,y]=xy(v[0],-159)
    tag(x,y,r.name,'#b8d0df')
   }
   for(const [a,b,n] of [[-585,69,'센터필드'],[820,79,'포스코사거리'],[1224,-134,'무역센터']] as const){
    const [x,y]=xy(a,b);tag(x,y,n,dimBlue)
   }
  }
  if(zoom>.95){
   for(const [x,z,num] of this.city.data.stairs.map(([x,z,,,n])=>[x,z,n] as const)){
    const [a,b]=xy(x,z)
    disk(c,a,b,6.7,'#0b592d',milk)
    label(c,num,a,b+.3,9.3,milk,750,'center')
   }
  }
  if(g.escort.visible){const [x,y]=p(g.escort);disk(c,x,y,6.6,aqua,ink)}
  if(g.chase.active){const [x,y]=p(g.chase);disk(c,x,y,6.6,coral,milk)}
  const [a,b]=p(g.player)
  disk(c,a,b,15,'#4bdec455','#88ffcf66')
  playerIcon(c,a,b,g.player.yaw,1.15)
  c.restore()
 }
}
const dimBlue='#c8dee8'

