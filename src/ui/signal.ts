import {choices,padKeys,tokens} from '../signal'
import type {Game} from '../game'
import type {TouchKey} from '../controls'
import {clamp} from '../math'
import {type Ctx,label,round,path,disk,ink,milk,dim,edge,glyph} from './paint'
import peaks from './takes.json'

const fill='#091c27ed',gold='#ffcd78',mint='#76f1dc',orange='#ffa086'
const theme=[mint,gold,orange]
const names=['날갯짓','셔터','자전거 벨']
const glyphKeys=['wing','shutter','bell'] as const
type Box={left:number;right:number;top:number;base:number;small:boolean;portrait:boolean;touch:boolean}
type Hit=(x:number,y:number,w:number,h:number,key:TouchKey)=>void

/** Each shape has a distinct silhouette and number in addition to colour. */
function mark(c:Ctx,i:number,x:number,y:number,r:number,col:string){
 c.save()
 c.translate(x,y);c.scale(r/12,r/12)
 if(glyphKeys[i]==='wing'){
  c.beginPath();c.moveTo(10,-9)
  c.bezierCurveTo(-7,-9,-9,-2,-8,6)
  c.lineTo(-3,1);c.lineTo(-4,5);c.bezierCurveTo(3,4,10,0,10,-9)
  c.fillStyle=col;c.fill()
  path(c,[-10,9,-1,0],undefined,col,2)
 }else if(glyphKeys[i]==='shutter'){
  for(let j=-1;j<=1;j++)round(c,-9,j*5-1.5,18,3,1,col)
  round(c,-4,9,8,1.7,.7,col)
 }else glyph(c,'bell',0,0,22,col,2)
 c.restore()
}
function ribbon(c:Ctx,i:number,x:number,y:number,w:number,t:number,bright:boolean){
 const row=peaks[i]
 for(let j=0;j<22;j++){
  const hh=1.4+row[Math.floor(j*3.19)]*.076
  const u=(j+.5)/22,p=x+u*w
  path(c,[p,y-hh,p,y+hh],undefined,bright?u<=t?milk:ink:theme[i],1.5)
 }
}
export function signalPanel(c:Ctx,g:Game,b:Box,hit:Hit){
 const e=g.dawn.signal!
 const {top,base,left,right,touch,small:m}=b
 const h=base-top,w=right-left,cx=(right+left)*.5,tiny=h<450
 const wide=Math.min(w,m?483:634),l=cx-wide/2
 const pad=m?13:20,foot=m?46:54,sz=m?15:18
 const hdw=Math.min(m?247:308,w-(m?105:236)),hd=tiny?41:m?66:78
 const stage=e.stage
 c.save()
 // The solved words gradually replace the three dark bars.
 round(c,left,top,hdw,hd,16,fill,edge)
 label(c,'우리만의 신호',left+pad,top+(m?21:25),m?16:20,milk,840,'left',hdw*.56)
 label(c,e.found===3?'해독 완료':(e.round+1)+' / 3',left+hdw-pad,top+(m?21:25),m?13:16,gold,810,'right',hdw*.35)
 for(let i=0;i<3&&!tiny;i++){
  const col=i<e.found?mint:i===e.round?gold:'#49616d'
  const bw=(hdw-pad*2+6)/3,x=left+pad+i*bw,y=top+hd-11
  round(c,x,y,bw-6,3,2,col)
  label(c,i<e.found?tokens[i]:'···',x+bw/2-3,y-11,m?13:16,col,790,'center')
 }
 const button=(x:number,y:number,width:number,key:TouchKey,text:string,hot:string,color?:string)=>{
  const fg=color?ink:milk
  round(c,x,y,width,foot,14,color||fill,color||edge)
  const show=!touch&&width>97
  if(show){
   round(c,x+10,y+foot/2-11,22,22,5,color?'#ffffff87':'#354b57')
   label(c,hot,x+21,y+foot/2,14,fg,790,'center')
  }
  label(c,text,x+width/2+(show?12:0),y+foot/2,sz,fg,815,'center',width-(show?44:16))
  hit(x+width/2,y+foot/2,width,foot,key)
 }
 const bottom=base-foot
 let cap=bottom-31
 const quit=e.returnToCard?'엽서로':'낮으로'
 if(stage!=='intro'&&stage!=='done'){
  const width=Math.min(hdw,touch?100:128),y=top+hd+8
  round(c,left,y,width,43,14,fill,edge)
  label(c,(touch?'':'F  ')+quit,left+width/2,y+21.5,m?14:16,milk,770,'center',width-12)
  hit(left+width/2,y+21.5,width,43,'enter')
 }
 if(stage==='intro'){
  const t=tiny?52:83
  round(c,l,bottom-t-10,wide,t,16,fill,edge)
  label(c,'세 소리의 순서를 기억하세요',cx,bottom-10-t+(tiny?17:25),m?16:21,gold,820,'center',wide-18)
  label(c,touch?'차례대로 불이 켜지면 같은 순서로 눌러요.':'소리와 불빛을 보고 숫자 1, 2, 3으로 따라 하세요.',cx,bottom-10-(tiny?15:25),m?13:16,milk,600,'center',wide-16)
  const close=Math.min(138,wide*.31)
  button(l,bottom,close,'enter',quit,'F')
  button(l+close+9,bottom,wide-close-9,'use','민서의 신호 듣기','E',gold)
  cap-=t+10
 }else if(stage==='listen'||stage==='input'||stage==='found'){
  const busy=stage==='listen',won=stage==='found',active=e.focus
  const padHeight=tiny?52:m?84:96,y=base-padHeight,col=(wide+9)/3
  for(let i=0;i<3;i++){
   const x=l+col*i,bw=col-9,mid=x+bw*.5
   const on=active===i,assist=e.hint===i,bad=e.miss&&on
   const tone=theme[i],fg=on?ink:tone
   round(c,x,y,bw,padHeight,15,on?bad?'#ff9286':tone:fill,assist?milk:tone,on||assist?3:1)
   const titleY=y+(tiny?17:m?27:29)
   mark(c,i,mid-(m?29:42),titleY,m?10:13,fg)
   label(c,names[i],mid+(m?9:10),titleY,m?13:18,fg,800,'center',bw-40)
   if(!tiny)ribbon(c,i,x+14,y+(m?51:56),bw-28,e.ready?e.age/.42:((e.time-.68)/e.speed)%1,on)
   label(c,assist?'여기':String(i+1),mid,base-(tiny?13:m?13:17),m?12:14,fg,810,'center')
   if(e.ready)hit(mid,y+padHeight/2,bw,padHeight,padKeys[i])
  }
  const bar=tiny?44:54,by=y-bar-8
  round(c,l,by,wide,bar,14,fill,edge)
  const start=busy?'듣는 중':won?'해독 성공':e.miss&&e.age<1?'다시 시도':'내 차례'
  label(c,start,l+pad,by+bar/2,m?13:16,busy?gold:won?mint:e.miss&&e.age<1?orange:milk,785,'left',wide*.23)
  const span=Math.min(m?33:48,(wide*.47)/e.row.length)
  for(let j=0;j<e.row.length;j++){
   const x=cx+(j+.5-e.row.length*.5)*span,mid=by+bar*.5
   const revealed=j<e.filled||busy&&j===e.beat&&active>=0
   const color=theme[e.row[j]]
   const hot=busy?e.beat===j:j===e.filled
   const radius=span*.419
   disk(c,x,mid,radius,revealed?color:'#253b48',hot?milk:edge,hot?2:1)
   if(revealed)mark(c,e.row[j],x,mid,radius*.8,ink)
   else disk(c,x,mid,2.4,hot?milk:'#627d8b')
  }
  const rw=Math.min(wide*.244,m?98:123),rx=l+wide-rw-5
  if(e.ready){
   round(c,rx,by+5,rw,bar-10,10,'#344a56')
   label(c,(touch?'':'Q  ')+'다시 듣기',rx+rw/2,by+bar/2,m?12:15,milk,739,'center',rw-8)
   hit(rx+rw/2,by+bar/2,rw,bar,'route')
  }else label(c,won?tokens[e.round]:(clamp(e.beat+1,0,e.row.length)+' / '+e.row.length),l+wide-pad,by+bar*.5,m?14:17,gold,800,'right')
  cap=by-(tiny?23:31)
 }else if(stage==='invite'){
  const col=(wide+8)/3
  for(let i=0;i<3;i++)button(l+col*i,bottom,col-8,padKeys[i],choices[i][0],String(i+1),theme[i])
 }else if(stage==='reply'){
  button(cx-69,bottom,138,'use','건너뛰기','E')
 }else{
  const col=(wide+9)/3
  button(l,bottom,col-9,'route','한 번 더','Q')
  button(l+col,bottom,col-9,'camera','사진 저장','C',gold)
  button(l+2*col,bottom,col-9,'enter',quit,'F',mint)
  const y=bottom-(tiny?48:60)
  round(c,l,y,wide,bottom-y-8,14,fill,edge)
  label(c,e.wrong||e.extra?'우리만의 신호  ·  해독 완료':'배지  ·  한 번에 들었어요',l+pad,y+(bottom-y-8)/2,sz,mint,800,'left',wide*.62)
  label(c,'약속  '+(g.state.promises?.length||1)+' / 3',l+wide-pad,y+(bottom-y-8)/2,m?13:16,dim,750,'right')
  cap=y-(tiny?22:31)
  const sw=Math.min(204,hdw)
  round(c,left,top+hd+7,sw,42,13,fill,gold)
  label(c,(touch?'':'E   ')+'세 번째 잔 배달  →',left+sw/2,top+hd+28,m?14:16,gold,835,'center',sw-10)
  hit(left+sw/2,top+hd+28,sw,42,'use')
 }
 const [name,text]=e.line,cy=cap
 const ch=tiny?36:m?43:48
 round(c,l,cy-ch/2,wide,ch,16,fill,edge)
 label(c,g.dawn.captionTime>0?'저장':name,l+pad,cy,sz,name==='민서'?gold:mint,830)
 label(c,g.dawn.captionTime>0?g.dawn.caption:text,l+pad+(m?38:51),cy,m?14:18,milk,680,'left',wide-pad*2-(m?38:51))
 c.restore()
}
