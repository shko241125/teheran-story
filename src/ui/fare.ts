import {clamp} from '../math'
import {bound,cabinViews,perSide,type Ride} from '../ride'
import type {TouchKey} from '../controls'
import {type Ctx,type Icon,glass,panel,edge,ink,acid,milk,aqua,dim,glyph,label,path,round,disk,linear} from './paint'

type Layout={left:number;right:number;top:number;base:number;small:boolean;touch:boolean}
type Hit=(x:number,y:number,w:number,h:number,key:TouchKey)=>void
export function fare(c:Ctx,r:Ride,box:Layout,hit:Hit){
 const {left:x,right,top:y,base,small:m,touch}=box
 const b=r.bus,p=r.platform,t=r.target
 if(!p||!t||!b)return
 const waiting=r.phase==='wait',enter=r.phase==='enter',leaving=r.phase==='alight'
 const at=r.atStop,terminal=t.terminal,requested=r.request>=0
 const bell=(requested||terminal)&&r.seated
 const accent=bell?'#ffb265':aqua
 const width=Math.min(right-x-(m?104:242),m?315:376)
 const crossing=enter||leaving
 const h=crossing?(m?40:49):(m?98:116),pad=m?13:17,tag=m?51:65
 c.save()
 round(c,x,y,width,h,m?13:17,linear(c,x,y,x+width,y+h,'#0b284af5','#061521eb'),edge)
 const first=y+(m?20:25)
 round(c,x+pad,first-(m?11:14),tag,m?22:28,7,'#2863ca')
 glyph(c,'bus',x+pad+(m?12:15),first,m?15:18,milk)
 label(c,'217',x+pad+(m?33:42),first+.6,m?16.8:20.5,milk,815,'center',m?23:28,true)
 const tx=x+pad+tag+(m?8:11)
 label(c,crossing?t.short:bound(p),tx,first+.5,m?13:16,milk,730,'left',width-tag-2*pad-(m?(crossing?62:80):98))
 const meters=Math.ceil(r.distance)
 const velocity=Math.max(0,Math.round(b.speed*3.6))
 const status=enter?'승차 중':leaving?'하차 중':waiting?meters>1?meters+' m':'곧 도착':at?'정차 중':velocity+' km/h'
 label(c,status,x+width-pad,first+.5,m?12.7:15,accent,760,'right')
 if(!crossing){
  const second=y+(m?49:60)
  const lead=waiting?'탑승':at?'이번':'다음'
  label(c,lead,x+pad,second,m?13:15.6,accent,760)
  label(c,t.short,x+pad+(m?32:40),second,m?19:24,milk,835,'left',width-pad*2-(m?36:43))
  const ly=y+h-(m?23:26),a=x+pad+5,d=(width-2*pad-10)/(perSide-1)
  const progress=t!==p?clamp(1-r.distance/Math.abs(t.bay-p.bay),0,1):0
  path(c,[a,ly,a+d*(perSide-1),ly],undefined,'#5a738b',3.4,false)
  path(c,[a+r.line[r.from].index*d,ly,a+(p.index+progress)*d,ly],undefined,accent,3.4,false)
  for(let i=0;i<perSide;i++){
   const q=r.line[i+p.id-p.index]
   const current=q.id===t.id
   disk(c,a+d*i,ly,current?5.8:3.4,current?ink:i<p.index?'#7c9aae':'#a6cde6',current?accent:undefined,current?2.25:1)
  }
  disk(c,a+d*(p.index+progress),ly,4.1,acid,ink,.95)
 }
 if(r.seated){
  const name=at?(requested?'하차벨 접수':'지금 내릴 수 있어요'):terminal?'종점 자동 하차':requested?'하차벨 접수':'정류장까지'
  const w=m?162:192,bh=m?30:35,cl=bell?accent:milk
  round(c,x,y+h+5,w,bh,9,panel,edge)
  const cy=y+h+5+bh/2
  glyph(c,bell?'bell':'pin',x+17,cy,m?16:18,accent)
  label(c,name,x+31,cy,m?13:15,cl,720,'left',at?w-36:w-89)
  if(!at)label(c,meters+' m',x+w-10,cy,m?13:15,cl,790,'right')
 }
 const scale=m?clamp((right-x)/370,.84,1):1.1
 const cy=base-(m?26:31),gap=m?8:13
 const buttons:{key:TouchKey;code:string;text:string;icon:Icon;w:number;active?:boolean;blocked?:boolean}[]=[]
 if(waiting||r.seated){
  if(r.seated)buttons.push({key:'camera',code:'C',text:r.cabinReady?cabinViews[r.view]:'버스 뒤',icon:'camera',w:100,blocked:!r.cabinReady})
  const clock=r.fast?r.multiplier>1?r.multiplier+'배속':'일반 속도':'빠르게'
  buttons.push({key:'route',code:'Q',text:clock,icon:'fast',w:111,active:r.multiplier>1,blocked:!r.canSkip})
  buttons.push({key:'use',code:'E',text:waiting?'대기 취소':terminal?'종점 하차':requested?'하차 예정':at?'지금 하차':'하차벨',
   icon:waiting?'close':bell?'check':'bell',w:123,active:bell,blocked:bell})
 }
 let col=(right+x-buttons.reduce((v,item)=>v+item.w*scale+gap,-gap))/2
 const bh=m?50:56
 for(const item of buttons){
  const w=item.w*scale
  const press=item.key==='use'&&!waiting,fg=press?ink:item.active?aqua:milk
  round(c,col,cy-bh/2,w,bh,14,press?bell?accent:acid:glass,item.active?accent:edge)
  const lead=touch?17:18.5
  if(touch)glyph(c,item.icon,col+lead,cy,18,fg)
  else{
   round(c,col+9,cy-11,21,22,4,press?'#1520292a':'#ffffff26')
   label(c,item.code,col+19.5,cy+.6,14.6,fg,870,'center')
  }
  label(c,item.text,col+(w+(touch?21:27))/2,cy+.3,m?14:16,fg,790,'center',w-(touch?35:42))
  if(!item.blocked)hit(col+w/2,cy,w,bh+4,item.key)
  col+=w+gap
 }
 const tip=waiting?'자동 승차 · 도로 상황에 따라 도착 시간이 달라집니다':enter?'승차 태그 · 창가 자리로 이동 중':leaving?'하차 태그 · 지원 차량을 준비 중입니다':
  !r.cabinReady?'실내를 불러오는 동안 외부 시점으로 이동합니다':r.elapsed<5.4?(touch?'화면을 밀어 창밖을 둘러보세요':'방향키 또는 드래그로 둘러보기'):''
 if(tip){
  const tw=Math.min(right-x,waiting||!r.cabinReady?337:271),tx=(x+right)/2,ty=buttons.length?cy-bh*.5-24:cy
  round(c,tx-tw/2,ty-15,tw,30,9,glass)
  label(c,tip,tx,ty+.3,m?13:14,milk,665,'center',tw-13)
 }
 c.restore()
}
