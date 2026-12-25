import {drinks,replies} from '../delivery'
import {padKeys} from '../signal'
import type {Game} from '../game'
import type {TouchKey} from '../controls'
import {dist} from '../math'
import {type Ctx,disk,round,linear,path,label,milk,edge,ink} from './paint'

type Hit=(x:number,y:number,w:number,h:number,key:TouchKey)=>void
type Box={left:number;right:number;top:number;base:number;small:boolean;portrait:boolean;touch:boolean}
const gold='#ffce83',mint='#7af1d4',rust='#ff977a',fill='#0b1c25ed'
function latte(c:Ctx,g:Game,x:number,y:number,r:number){
 const {lateral,fore,slope}=g.dawn.delivery!.cup
 c.save();c.translate(x,y);c.scale(r/24,r/24)
 const vivid=!g.state.settings.reduced
 round(c,18,-6,14,12,5,'#f2dfbd')
 disk(c,0,0,23.5,'#fff5da',slope>.56?rust:'#d7be94',2)
 disk(c,0,0,20,'#552a17')
 c.beginPath();c.arc(0,0,19.7,0,2*Math.PI);c.clip()
 if(vivid)c.translate(lateral*9,-fore*9)
 disk(c,0,0,19.5,linear(c,-12,-9,14,11,'#9c4b28','#e9aa5e'))
 c.rotate(.43)
 for(let k=0;k<4;k++){
  const w=3+1.74*k,h=-10+k*5
  for(const s of [-1,1]){
   c.beginPath();c.ellipse(s*w*.66,h,w*.79,2.25,s*.51,0,Math.PI*2)
   c.fillStyle='#fff0c5';c.fill()
  }
 }
 path(c,[0,13,0,-8],undefined,'#fff2ce',1.7,false)
 c.restore()
}
function stamps(c:Ctx,g:Game,x:number,y:number,step:number){
 const job=g.dawn.delivery!
 for(let i=0;i<3;i++){
  const on=i===job.stamps.length,a=x+i*step
  const color=job.stamps[i]===1?gold:job.stamps[i]===0?rust:on?milk:'#58707c'
  disk(c,a,y,step*.36,job.stamps[i]?color:'#061720',color,1.6)
  if(job.stamps[i])path(c,[a-4,y,a-1,y+3,a+4,y-3],undefined,ink,2.3,false)
  else label(c,job.stamps[i]===0?'×':String(i+1),a,y,12,color,820,'center')
 }
}
export function tray(c:Ctx,g:Game,b:Box,hit:Hit){
 const {small:m,portrait:p,top:y,left,right,touch}=b
 const x=left+(m&&!p?125:0)
 const w=m?Math.min(286,right-x-(p?94:163)):355,h=m?90:112
 const j=g.dawn.delivery!,t=j.target
 const title=t?t.name:'역삼역',close=j.parked(g),v=g.car.kmh
 const meters=Math.round(dist(g.car,j.goal(g)))
 const ok=t?v>=t.low&&v<=t.high:close&&v<=7
 const hot=t?v>t.high:v>7&&meters<42
 const col=ok?mint:hot?rust:gold
 const sx=m?13:18,ty=m?21:26
 c.save();c.translate(x,y)
 round(c,0,0,w,h,16,linear(c,0,0,w,44,'#183341f8','#0a1722f2'),edge)
 label(c,'세 번째 잔',sx,ty,m?16:20,gold,840)
 stamps(c,g,w-(m?72:87),ty,m?25:29)
 const k=m?47:59,mid=m?61:75
 latte(c,g,m?30:36,mid,m?18:22)
 const l=m?61:74
 label(c,title,l,k,m?16:21,milk,860,'left',w-l-80)
 label(c,meters+' m',w-sx,k,m?13:16,milk,730,'right')
 const msg=t?t.low+'~'+t.high+' km/h'+(hot?'  ↓':ok?'  ✓':'  ↑'):close?v>7?'제동하세요':touch?'문 버튼으로 하차':'F로 하차':g.car.x<j.goal(g).x?'하차 지점으로 복귀':'오른쪽 차로에 정차'
 label(c,msg,l,mid+5,m?13:16,col,765,'left',w-l-sx-42)
 const stability=Math.round(g.dawn.balance*100)
 label(c,stability+'%',w-sx,mid+5,m?12:15,milk,740,'right')
 const bw=w-sx-l
 round(c,l,h-11,bw,4,2,'#314351')
 if(stability>0)round(c,l,h-11,bw*stability/100,4,2,j.cup.slope>.56?rust:gold)
 const bw2=m?128:161
 round(c,0,h+6,bw2,38,12,fill,j.assisted?mint:edge)
 label(c,(touch?'':'Q   ')+(j.assisted?'완충  ·  45 km/h':'직접 가속'),bw2/2,h+25,m?13:15,j.assisted?mint:milk,785,'center')
 hit(x+bw2*.5,y+h+25,bw2,42,'route')
 if(hot&&meters<72&&t)label(c,'감속',bw2+26,h+25,14,'#fff5db',800,'center')
 c.restore()
 return {w,bottom:y+h+44}
}
export function briefing(c:Ctx,b:Box,hit:Hit){
 const m=b.small,cx=(b.left+b.right)*.5,compact=m&&!b.portrait
 const w=Math.min(b.right-b.left,compact?387:m?473:630)
 const h=compact?103:m?144:158,y=b.base-h-(m?6:24),x=cx-w/2
 c.save();c.translate(x,y)
 round(c,0,0,w,h,17,fill,edge)
 label(c,'삼성역   →   역삼역      /      아침 배달',w/2,compact?18:24,m?14:17,gold,815,'center')
 label(c,'세 곳에서 속도를 맞춰 커피 도장을 모으세요.',w/2,compact?42:54,m?15:20,milk,780,'center',w-24)
 if(!compact)label(c,'급제동과 충돌은 거품을 줄여요. 시간 제한은 없어요.',w/2,81,m?13:16,milk,550,'center',w-28)
 const bw=w-22
 round(c,11,h-50,bw,41,10,gold)
 label(c,b.touch?'민서와 태성에게 출발':'E   출발       /       W  가속   ·   S  제동',w/2,h-29,16,ink,840,'center')
 hit(cx,y+h-29,bw,45,'use')
 c.restore()
}
export function cafeScene(c:Ctx,g:Game,b:Box,hit:Hit){
 const m=b.small,{top,left,base,right,touch}=b,cx=(left+right)/2
 const narrow=m&&!b.portrait,j=g.dawn.delivery!,t=g.dawn.elapsed
 const w=Math.min(right-left,656),x=cx-w/2,by=base-(m?46:53)
 const entered=j.complete,final=entered&&t>8.63,asking=!entered&&t>=6.7
 const [who,words]=j.line(t,g.dawn.balance)
 const band=(z:number,y:number,bw:number,tag:string,key:TouchKey,col:string,code:string)=>{
  const h=base-y
  round(c,z,y,bw,h,13,col,edge)
  label(c,(touch?'':code+'  ')+tag,z+bw/2,y+h/2,m?14:17,col===fill?milk:ink,823,'center',bw-13)
  hit(z+bw/2,y+h/2,bw,h,key)
 }
 const score=j.score(g.dawn.balance)
 const labelW=Math.min(258,right-left-(m?100:228))
 round(c,left,top,labelW,52,13,fill,edge)
 label(c,'세 번째 잔',left+13,top+16,15,gold,850)
 label(c,score+'점  ·  '+Math.round(100*g.dawn.balance)+'%',left+13,top+35,13,milk,745)
 stamps(c,g,left+labelW-70,top+25,24)
 if(!final){
  const h=narrow?40:m?48:52,y=by-h-9
  round(c,x,y,w,h,14,fill,edge)
  label(c,who,x+16,y+h/2,m?14:17,who==='태성'?gold:mint,870)
  label(c,words,x+(m?58:73),y+h/2,m?15:19,milk,630,'left',w-(m?72:96))
 }
 if(asking){
  const col=(w+7)/3
  replies.forEach((text,i)=>band(x+i*col,by,col-7,text,padKeys[i],[gold,mint,'#ffb397'][i],String(i+1)))
 }else if(final){
  const h=narrow?72:101,y=by-h-9
  round(c,x,y,w,h,17,fill,edge)
  label(c,g.dawn.captionTime>0?g.dawn.caption:'약속 0'+(j.choice+1)+'   /   '+drinks[j.choice],cx,y+(narrow?20:27),m?19:25,milk,850,'center',w-25)
  const mark=j.marks===3&&!j.hits&&g.dawn.balance>=.9
  label(c,(mark?'거품까지 그대로':'배달 완료')+'  ·  최고 '+(g.state.coffeeBest||0)+'점',cx,y+(narrow?49:63),m?14:17,gold,770,'center')
  if(!narrow)label(c,'도장 '+j.marks+' / 3   ·   충격 '+j.hits+'회   ·   약속 '+(g.state.outings?.length||1)+' / 3',cx,y+84,13,milk,585,'center')
  const step=(w+8)/3
  band(x,by,step-8,'한 번 더','route',fill,'Q')
  band(x+step,by,step-8,'사진 저장','camera',gold,'C')
  band(x+step*2,by,step-8,'낮으로','enter',mint,'F')
 }else band(cx-79,by,158,'건너뛰기','use',fill,'E')
}
