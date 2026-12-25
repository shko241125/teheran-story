import {cafeScene} from './delivery'
import {signalPanel} from './signal'
import {letters,takes,recordRadius,crisp} from '../daybreak'
import {dist,clamp} from '../math'
import type {TouchKey} from '../controls'
import type {Game} from '../game'
import {type Ctx,ink,round,label,disk,path,glyph,dim,aqua,milk,edge,linear} from './paint'
import peaks from './takes.json'

type Box={left:number;right:number;top:number;base:number;small:boolean;portrait:boolean;touch:boolean}
type Hit=(x:number,y:number,w:number,h:number,key:TouchKey)=>void
const amber='#ffce79',mint='#70eee1',pink='#ff9e89',coal='#0c1b23ef',tints=[mint,amber,pink]
function wave(c:Ctx,i:number,x:number,y:number,w:number,h:number,u=1){
 const v=peaks[i],n=v.length
 for(let j=0;j<n;j++){
  const p=x+(j+.5)*w/n,a=.79+v[j]*h*.01
  path(c,[p,y-a,p,y+a],undefined,j/n<=u?tints[i]:'#556676',Math.max(1,w/n*.55),false)
 }
}
export function recorder(c:Ctx,g:Game,b:Box,hit:Hit){
 if(g.dawn.phase==='toast')return cafeScene(c,g,b,hit)
 if(g.dawn.signal)return signalPanel(c,g,b,hit)
 const d=g.dawn,r=g.ride,m=b.small,{top:y,base,left,right,touch}=b
 const x=left+(d.walking&&m&&!b.portrait?117:0),cx=(right+left)/2,w=right-left
 const pad=m?12:18,h=m?46:53,tiny=m&&!b.portrait
 const font=m?14:16
 function action(at:number,cy:number,width:number,key:TouchKey,name:string,letter:string,color=''){
  const bg=color||coal,fg=color?ink:milk
  round(c,at-width/2,cy-h/2,width,h,15,bg,color||edge)
  const keycap=touch?0:27
  if(!touch){
   const a=at-width/2+11
   round(c,a,cy-11,21,22,5,color?'#ffffff88':'#31434e')
   label(c,letter,a+10.5,cy,13,fg,820,'center')
  }
  label(c,name,at+keycap*.5,cy,font,fg,760,'center',width-keycap-18)
  hit(at,cy,width,h,key)
 }
 const cw=Math.min(m?304:384,right-x-(m?103:242))
 const cap=d.delivery?'세 번째 잔':d.table||d.handoff?'열두 초의 서울':d.buffer?'예비 녹음':d.walking?d.carrying?'민서에게 전하기':'잔빛커피':d.phase==='collect'?'커피 두 잔':'첫차의 두 잔'
 const description=d.line?r.phase==='wait'?'선릉역  ·  '+Math.ceil(r.distance)+' m':r.seated?'217  ·  '+(r.target?.short||'역삼역'):r.phase==='enter'?'217  ·  승차 중':'역삼역  ·  하차 중':
 d.walking?(d.auto?'안내 중':'도보')+'  '+Math.ceil(dist(g.person,g.target!))+' m':d.phase==='post'?'엽서 완성':d.phase==='play'?'재생 중':'역삼역'
 const heading=m?65:80
 c.save()
 round(c,x,y,cw,heading,16,linear(c,x,y,x+cw,y+heading,'#183544f7','#0a1925ef'),edge)
 const titleY=y+(m?20:25)
 label(c,cap,x+pad,titleY,m?17:21,milk,830,'left',cw*.49)
 label(c,description,x+cw-pad,titleY,font-1,amber,750,'right',cw*.43)
 const ratio=(cw-2*pad+6)/3,ly=y+(m?45:56)
 for(let j=0;j<3;j++){
  const a=x+pad+ratio*j,done=d.scores[j],live=(d.line&&j===d.cursor)||(d.buffer&&j===d.index)
  const color=done?tints[j]:live?milk:dim
  const n=done===3?'선명':done===2?'완료':done?'보정':''
  if(d.delivery){
   const won=d.delivery.stamps[j]===1
   label(c,['포스코','선릉','센터필드'][j],a,ly,m?12:14,won?amber:dim,750,'left',ratio-8)
   round(c,a,ly+(m?10:13),ratio-6,3,1.5,won?amber:'#384656')
   continue
  }
  label(c,takes[j].name+(n&&cw>290?'  '+n:''),a,ly,m?11.7:13,color,710,'left',ratio-7)
  round(c,a,ly+(m?10:13),ratio-6,3,1.5,done?color:live?'#88b6c4':'#40505b')
  if(live&&d.recording)round(c,a,ly+(m?10:13),(ratio-6)*d.progress,3,1.5,tints[j])
 }
 const line=(msg:string,cy:number,color=milk,max=515)=>{
  const size=Math.min(w,max),high=m?34:41
  round(c,cx-size/2,cy-high/2,size,high,high/2,coal,edge)
  label(c,msg,cx,cy,font,color,665,'center',size-25)
 }
 const say=(txt:string)=>line(txt,base-h-29)
 const yy=base-h/2
 if(d.locked||d.buffer){
  const i=d.buffer?d.index:d.cursor,active=d.sampleNow||d.buffer,slot=takes[i]
  const size=Math.min(w,m?466:566),a=cx-size/2,u=d.aim
  const play=d.recording,ready=active&&!play,color=tints[i]
  const pw=size-2*pad,gap=play?0:h+8,back=base-gap-(m?86:103)
  round(c,a,back,size,base-gap-back,18,coal,edge)
  const ty=back+(m?21:25),cy=base-gap-(m?30:35)
  disk(c,a+pad+4,ty,4.5,play?'#ff7168':color)
  label(c,play?slot.cue:slot.name+'  ·  '+(ready?'표시가 금빛 칸에 오면 누르세요':'녹음 준비'),a+pad+18,ty,font,color,760,'left',pw-82)
  label(c,play?d.elapsed.toFixed(1)+' / 4초':d.buffer?'복구':Math.max(0,Math.round(d.gap))+' m',a+size-pad,ty,font,dim,700,'right',64)
  const px=a+pad
  if(!play){
   const mid=d.buffer?d.marker:.5
   const span=d.buffer?d.width:crisp/(recordRadius*2)*(g.state.settings.reduced?1.6:touch?1.25:1)
   const lo=clamp(mid-span,0,1),hi=clamp(mid+span,0,1)
   round(c,px+lo*pw,cy-19,(hi-lo)*pw,38,6,'#ffc05340',amber)
  }
  const now=play?d.progress:u
  wave(c,i,px,cy,pw,m?15:19,now)
  const needle=px+now*pw
  path(c,[needle,cy-19,needle,cy+19],undefined,milk,2.1,false)
  disk(c,needle,cy-19,3.2,milk)
  if(!play){
   if(d.buffer)action(cx,yy,size,'use',slot.name+' 복구','E',amber)
   else{
    action(a+size*.17,yy,size*.34,'camera','시선 고정','C')
    action(a+size*.67+4,yy,size*.66-8,'use',ready?'4초 녹음':'창가에서 대기','E',ready?amber:'')
   }
  }
  if(d.buffer&&d.captionTime>0)line(d.caption,back-28)
 }else if(d.line){
  if(r.seated){
   const ww=Math.min(w,415)
   action(cx-ww*.25-2,yy,ww*.5-5,'camera','시점 전환','C')
   action(cx+ww*.25+2,yy,ww*.5-5,'route',d.manual?'빠르게 이동':'정속으로 이동','Q')
   const next=d.shot
   say(d.captionTime>0?d.caption:next?next.place+'   ·   '+next.text:'종점 역삼역에서 자동으로 내립니다.')
  }else{
   line(d.captionTime>0?d.caption:r.phase==='wait'?'217번 첫차가 오면 자동으로 탑승합니다.':r.phase==='enter'?'첫차를 타고 아침의 12초를 기록합니다.':'역삼역입니다. 뒷문으로 내립니다.',base-23)
  }
 }else if(d.walking){
  const near=d.close(g)
  const cw2=Math.min(touch?112:193,touch&&b.portrait?w*.32:w*.4)
  const ax=touch?right-cw2*.5:cx
  const ay=touch?base-(near?125:118):yy
  action(ax,ay,cw2,near?'use':'route',near?d.carrying?'건네기':'두 잔 받기':d.auto?'안내 정지':'자동 보행',near?'E':'Q',near?amber:mint)
  if(!touch)line('WASD  이동     Shift  달리기     C  목표 보기     M  지도',base-h-27,dim,424)
  if(d.carrying){
   const ty=y+heading+7
   round(c,x,ty,cw,41,13,coal,edge)
   const color=d.drift>.67?pink:mint
   label(c,'안정도  '+Math.round(100*d.balance)+'%',x+pad,ty+20,font,color,720)
   const left=x+pad+101,rw=cw-2*pad-101
   round(c,left,ty+17,rw,6,3,'#344659')
   round(c,left,ty+17,Math.max(3,rw*(1-d.drift)),6,3,color)
  }
  if(d.captionTime>0&&!near&&!tiny)line(d.caption,base-(touch?193:131),milk,487)
 }else if(d.table){
  const play=d.phase==='play',post=d.phase==='post',a=Math.min(w,m?430:532),z=cx-a/2
  const ph=m?89:105,py=base-h-ph-9
  if(d.captionTime>0&&(!tiny||post))line(d.caption,py-27)
  else if(post)line('배지에 저장한 소리 엽서  '+(g.state.postcards?.length||1)+' / 6',py-27,mint,293)
  round(c,z,py,a,ph,17,coal,edge)
  label(c,play?'민서의 녹음기':post?letters[d.order][0]:g.state.postcards?.includes(d.order)?'들어 본 순서':'먼저 들려줄 소리를 골라요',z+pad,py+22,font,amber,780,'left',a-132)
  label(c,play?d.elapsed.toFixed(1)+' / 12초':post?'선명  '+d.sharp+' / 3':'순서  '+(d.order+1)+' / 6',z+a-pad,py+22,font,milk,700,'right')
  const step=(a-2*pad+10)/3
  for(let j=0;j<3;j++){
   const i=d.album[j],xx=z+pad+step*j,v=play?clamp(d.elapsed/4-j,0,1):1
   wave(c,i,xx,py+ph-35,step-10,m?12:16,v)
   label(c,takes[i].name,xx,py+ph-14,m?12:14,tints[i],715)
  }
  if(play)action(cx,yy,Math.min(w,238),'camera','순서 다시 고르기','C')
  else{
   const n=post?3:2,width=(a+9)/n
   action(z+(width-9)/2,yy,width-9,'route','순서 변경','Q')
   action(z+width+(width-9)/2,yy,width-9,'use',post?'다시 듣기':'함께 듣기','E',amber)
   if(post){
    action(z+2*width+(width-9)/2,yy,width-9,'enter','낮으로','F',mint)
    const bw=Math.min(a,258),by=tiny?y+heading+31:y+heading+35
    action(x+bw/2,by,bw,'camera','민서의 소리 암호','C',mint)
   }
  }
 }else if(d.captionTime>0)line(d.caption,base-25)
 c.restore()
}
