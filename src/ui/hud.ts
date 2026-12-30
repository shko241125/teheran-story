import {clamp,dist,TAU,PI} from '../math'
import {duration,passage} from '../coda'
import type {Game} from '../game'
import {awards} from '../state'
import {range as convoyRange,tolerance as grace} from '../escort'
import {names,routeIndex,routeNames,threshold,validity} from '../reply'
import type {Director} from '../view/director'
import type {TouchKey,Controls} from '../controls'
import {busAhead,followingAlert,signalAhead,type FollowingAlert} from '../advice'
import {parkingCamera} from './parking'
import {briefing,tray} from './delivery'
import {recorder} from './recorder'
import {fare} from './fare'
import {Atlas} from './map'
import {cockpitActive} from '../view/pilot'
import {type Ctx,type Icon,glass,edge,panel,ink,acid,aqua,coral,milk,dim,path,round,disk,shade,linear,label,measure,glyph,lengthLabel,decimal,seconds} from './paint'

type Region={x:number;y:number;w:number;h:number;key:TouchKey}
export class HUD {
 c:Ctx
 hits:Region[]=[]
 atlas:Atlas
 private scale=1
 private ratio=1
 private w=0;private h=0
 private touch=false;private portrait=false;private small=false
 private l=0;private t=0;private r=0;private b=0
 private edge=0;private top=0;private end=0;private base=0
 private timeTip=0
 private hint=''
 private warning:FollowingAlert|null=null
 private goalBox=0
 private goalRight=0
 private selectionRight=0
 constructor(readonly canvas:HTMLCanvasElement,readonly g:Game,readonly director:Director,readonly controls:Controls){
  this.c=canvas.getContext('2d')!
  this.atlas=director.atlas=new Atlas(g.city)
  controls.layout=(x,y)=>this.hit(x,y)
  this.resize()
 }
 resize(){
  this.touch=this.controls.mobile
  this.portrait=innerWidth<innerHeight
  this.small=this.touch||innerWidth<840||innerHeight<550
  const v=innerWidth,u=innerHeight
  this.scale=this.small?clamp(Math.min(v,u)/404,.8,1.12):clamp(Math.min(v/1330,u/790),.79,1.4)
  this.w=v/this.scale;this.h=u/this.scale
  const px=clamp(Math.min(window.devicePixelRatio,2,Math.sqrt(3500000/(v*u))),.65,2)
  this.canvas.width=Math.round(v*px);this.canvas.height=Math.round(u*px)
  this.ratio=px*this.scale
  if(typeof getComputedStyle==='function'){
   const s=getComputedStyle(document.documentElement)
   const safe=(side:string)=>parseFloat(s.getPropertyValue('--safe-'+side))/this.scale||0
   this.l=safe('l');this.t=safe('t');this.r=safe('r');this.b=safe('b')
  }
  const margin=this.small?15:34
  this.edge=this.l+margin;this.top=this.t+margin;this.base=this.h-this.b-margin;this.end=this.w-this.r-margin
  this.padSize()
 }
 private padSize(){
  const u=this.controls
  u.pedals=this.g.state.settings.pedals
  u.stickRadius=(u.pedals?45:69)*this.scale
  u.stickCX=(this.edge+(u.pedals?69:76))*this.scale
  u.stickCY=(this.base-(u.pedals?69:77))*this.scale
 }
 subtitles(time:number){
  const c=this.c,{w,h}=this
  const t=clamp(time,0,duration),subtitle=passage(t,this.g.sampled)
  this.hits.length=0
  c.setTransform(this.ratio,0,0,this.ratio,0,0)
  c.clearRect(0,0,w,h)
  c.save()
  const tiny=h<475,small=this.small,portrait=this.portrait
  const pad=tiny?16:small?24:42
  const size=tiny?17.2:small?19.4:24.5
  const line=size*1.35,cap=size*.747
  const last=this.base-(tiny?21:portrait?46:small?34:23)
  const x=(this.edge+this.end)/2
  const safe=this.end-this.edge
  const soft=c.createLinearGradient(0,h,0,Math.min(last-4.3*line,h*(tiny?.65:.74)))
  soft.addColorStop(0,'#020e1bed')
  soft.addColorStop(.39,'#020e1bbb')
  soft.addColorStop(1,'#020e1b00')
  c.fillStyle=soft;c.fillRect(0,0,w,h)
  if(t<5.89){
   c.globalAlpha=Math.min(1,t*4,(5.89-t)*3)
   const left=this.l+pad,top=this.t+pad
   const wide=w>530
   round(c,left-3,top-4,wide?173:96,33,8,'#07121edb')
   path(c,[left+10,top+20,left+14,top+5,left+19,top+5,left+15,top+20],acid)
   label(c,wide?'역삼역   /   5번 출구':'역삼역',left+29,top+13,wide?15.7:15,milk,790)
   c.globalAlpha=1
  }
  if(subtitle){
   const [from,to,who,str]=subtitle
   const rows:string[]=[]
   for(const word of str.split(' ')){
    const prev=rows.at(-1)
    if(!prev||measure(c,prev+' '+word,size,720)>safe-12)rows.push(word)
    else rows[rows.length-1]=prev+' '+word
   }
   if(rows.length===2){
    const words=str.split(' ')
    let best=Infinity
    for(let i=1;i<words.length;i++){
     const a=words.slice(0,i).join(' '),b=words.slice(i).join(' ')
     const mx=Math.max(measure(c,a,size,720),measure(c,b,size,720))
     if(mx<best){rows[0]=a;rows[1]=b;best=mx}
    }
   }
   c.globalAlpha=Math.min(1,(t-from)*10,(to-t)*14)
   const top=last-line*(rows.length-1)
   const col=who==='이솔'?acid:who==='민서'?'#ffcb8f':aqua
   shade(c,.97,6,1.2)
   label(c,who,x,top-line,cap,col,800,'center')
   for(const [i,row] of rows.entries()){
    label(c,row,x,top+line*i,size,milk,720,'center',safe-8)
   }
   shade(c,0,0)
   c.globalAlpha=1
  }
  const n=clamp(t/duration,0,1)
  c.fillStyle='#e6f2fb2a';c.fillRect(this.l,h-3-this.b,w-this.l-this.r,3)
  c.fillStyle=acid;c.fillRect(this.l,h-3-this.b,(w-this.l-this.r)*n,3)
  if(t>duration-.37){
   c.globalAlpha=(t-duration+.37)/.37;c.fillStyle=ink;c.fillRect(0,0,w,h)
  }
  c.restore()
 }
 private area(x:number,y:number,w:number,h:number,key:TouchKey){
  this.hits.push({x,y,w,h,key})
 }
 hit(screenX:number,screenY:number):TouchKey{
  const x=screenX/this.scale,y=screenY/this.scale
  for(let i=this.hits.length-1;i>=0;i--){
   const a=this.hits[i]
   if(a.key==='stick'&&!this.controls.pedals){
    if(Math.hypot(x-a.x,y-a.y)<=a.w*.5)return 'stick'
   }else if(Math.abs(x-a.x)<a.w*.5 && Math.abs(y-a.y)<a.h*.5)return a.key
  }
  if(this.touch&&this.controls.pedals&&!this.g.ride.active&&(!this.g.dawn.active||this.g.dawn.walking||this.g.dawn.road)&&x<this.w*.39&&y>this.h*.54)return 'stick'
  return 'orbit'
 }
 private button(x:number,y:number,r:number,icon:Icon,key:TouchKey,tint=milk,fill=glass){
  const c=this.c,on=this.controls.held(key)
  disk(c,x,y,r,on?acid:fill,on?milk:edge,on?2:1.15)
  glyph(c,icon,x,y,r*1.045,on?ink:tint,2.15)
  this.area(x,y,Math.max(42,r*2+5),Math.max(44,r*2+5),key)
 }
 private mission(){
  const c=this.c,m=this.small,g=this.g,stage=g.state.stage,p=this.portrait
  const x=this.edge+(m&&!p?146:0),y=this.top
  const alert=g.chase.active,a=g.approach
  const steering=!!a&&!!a.turn&&a.ahead<85
  const past=!!a?.past&&!g.prompt
  const slowing=a&&(a.brake||a.pressing&&a.ahead<a.range+12)&&!past
  const next=steering&&a&&a.ahead<13&&!a.past
  const imminent=!!a&&(!a.turn?a.ahead-a.range<Math.max(6,g.car.speed*.97)&&a.ahead>0&&g.car.speed>4:a.ahead<50)
  const show=a&&(slowing||past||steering||imminent)&&!g.prompt
  const light=!g.story&&!g.training&&g.challenge!=='sprint'&&g.driveStarted&&Math.abs(g.camLook)<.58&&!g.behind?signalAhead(g):null
  const bus=g.driveStarted&&!g.prompt&&!g.receiver&&!show?busAhead(g):null
  const hold=light?.stop&&(light.meters<65||light.brake)&&!g.prompt&&!(next||slowing&&a&&a.ahead<light.meters)
  const w=m?Math.min(274,this.end-x-(p?94:156)):322,h=m?77:112
  const col=alert?coral:g.story?acid:aqua
  c.save()
  c.translate(x,y)
  shade(c,.31,14,4)
  round(c,0,0,w,h,m?12:16,linear(c,0,0,w,38,'#0b1824ed','#0a151fd9'),edge)
  shade(c,0,0)
  const ix=m?22:29,iy=m?19:25
  disk(c,ix,iy,m?10.7:13,col)
  glyph(c,alert?'alert':g.story?'bolt':g.challenge?'flag':'compass',ix,iy,m?15:19,ink,2.35)
  const k=g.story?'긴급 복구':g.training?'회수반 07':g.challenge?'현장 의뢰':'테헤란로'
  label(c,k,m?39:51,iy+.75,m?12.8:14.8,col,800)
  if(g.story){
   for(let i=0;i<5;i++){
    const start=w-(m?18:22)-(4-i)*(m?15:19)
    const cy=iy-.25,d=m?5.5:7
    path(c,[start-d-2,cy+3,start-d,cy-3,start+d,cy-3,start+d-2,cy+3],
     i<g.recovered?aqua:i===g.recovered?col:'#e4f8ff38')
   }
  }else{
   const caption=g.training?seconds(Math.max(0,60-Math.floor(g.timer))):g.challenge==='sprint'?seconds(g.timer):g.challenge==='park'?(g.taskPark+1)+' / 3':g.challenge==='survey'?g.photoCount+' / 3':g.state.collected.length+' / 7'
   if(!g.training&&g.challenge!=='sprint'&&g.challenge!=='park')glyph(c,g.challenge==='survey'?'camera':'chip',w-(m?56:72),iy,15,aqua)
   label(c,caption,w-(m?12:18),iy+.45,m?12:14,milk,750,'right')
  }
  const tx=m?13:18
  const missed=g.chase.active?g.reply.feedback(g.chase.time):''
  const ended=missed&&!g.receiver
  label(c,ended?missed:g.taskName,tx,m?41:59,m?19.5:27,ended?'#ffbd59':milk,840,'left',w-2*tx)
  if(this.warning&&!(a?.brake||next)){
   const {car,gap,braking}=this.warning
   const text=(car.transit?'버스 ':'앞차 ')+Math.max(1,Math.round(gap))+' m  ·  '+(braking?'감속 중':this.touch?'제동하세요':'S 키로 제동')
   const cy=m?63:89,size=m?13.2:16.6,color=braking?aqua:'#ffb058'
   glyph(c,'slow',tx+size*.64,cy,size*1.26,color,2.2)
   label(c,text,tx+size*1.65,cy,size,color,780,'left',w-2*tx-size*1.65)
  }else if(a?.boundary&&!g.prompt&&(!hold||light.meters>a.distance)){
   const cy=m?63:89,sz=m?13.2:16.6
   const warn=a.brake&&!a.pressing,color=warn?'#ffae50':a.pressing?aqua:acid
   const text='구역 경계  '+Math.ceil(a.distance)+' m  ·  '+(warn?this.touch?'제동하세요':'S 키로 제동':a.pressing?'감속 중':'회차하세요')
   glyph(c,'alert',tx+sz*.64,cy,sz*1.25,color,2.1)
   label(c,text,tx+sz*1.65,cy,sz,color,780,'left',w-2*tx-sz*1.65)
  }else if(hold){
   const cy=m?63:89,sz=m?13.2:16.6
   const color=light.state==='stop'?'#ff8870':'#ffc050'
   const near=light.meters<4&&g.car.kmh<6
   const kind=light.state==='dark'?'교차 차량':light.state==='amber'?'황색 신호':'적색 신호'
   const tip=near?(light.cross?'교차 차량 통과 중':'신호 대기'):light.brake&&!light.pressing?(this.touch?'제동':'S 키로 제동'):light.pressing?'감속 중':light.name
   const heading=kind+(near?'':'  '+Math.round(light.meters)+' m')+'  ·  '+tip
   disk(c,tx+sz*.63,cy,sz*.48,color)
   disk(c,tx+sz*.63,cy,sz*.69,undefined,color,1.1)
   label(c,heading,tx+sz*1.65,cy,sz,color,770,'left',w-2*tx-sz*1.65)
  }else if(bus){
   const cy=m?63:89,sz=m?13.2:16.6
   const advise=bus.merge&&bus.gap>g.car.speed*1.48+2.1&&g.car.kmh>7
   const color=advise?aqua:'#ffc167'
   const text=advise?'정류장 앞 · 왼쪽 차로 확인':bus.wait?'버스 정차 중 · '+bus.wait+'초':'버스 감속 중 · 거리 유지'
   glyph(c,advise?'left':'slow',tx+sz*.64,cy,sz*1.2,color,2.2)
   label(c,text,tx+sz*1.65,cy,sz,color,770,'left',w-2*tx-sz*1.65)
  }else if(show){
   const color=slowing&&!a.pressing?'#ffb058':a.pressing||next?aqua:acid
   const arrow=a.turn==='left'?'좌회전':'우회전'
   const brake=this.touch?(this.controls.pedals?'제동 페달':'제동 버튼'):'S 키'
   const heading=past?(a.turn?'경로를 다시 확인하세요':'목표를 지났습니다') :
    slowing&&!a.pressing?(a.turn?'감속 후 '+arrow:brake+(this.touch?'을 누르세요':'로 제동하세요')):
    next?(arrow+' · '+a.point.name):a.pressing?(a.turn?'감속 중 · '+arrow:'제동 중 · 정차하세요'):
    steering?Math.round(a.distance)+' m 앞 '+arrow:('곧 정차 · '+brake+' 준비')
   const cy=m?63:89,sz=m?13.2:16.6
   glyph(c,past?'route':slowing||!a.turn?'slow':a.turn==='right'?'arrow':'left',tx+sz*.64,cy,sz*1.26,color,2.2)
   label(c,heading,tx+sz*1.65,cy,sz,color,760,'left',w-2*tx-sz*1.65)
  }else label(c,g.instructions,tx,m?63:89,m?13.2:16.6,'#e2e9ed',565,'left',w-2*tx)
  c.restore()
  this.goalBox=y+h;this.goalRight=x+w;this.selectionRight=0
  if(g.escort.linked){
   const v=g.escort,by=y+h+(m?5:8),bh=m?36:43
   const weak=v.gap>=convoyRange,arrived=v.status==='ready'
   const width=Math.min(w,m?240:291)
   const gauge=weak?1-v.separation/grace:arrived?1:clamp(1-v.gap/convoyRange,0,1)
   const color=arrived?aqua:weak?coral:v.gap>56?'#ffb152':aqua
   const header=arrived?'07호 도착':weak?'감속 · 07호 대기':v.gap>56?'07호 · 속도 낮추기':'07호 동행'
   const suffix=arrived?'공동 복구 대기':weak?(grace-v.separation).toFixed(1)+'초':Math.round(v.gap)+' / '+convoyRange+' m'
   round(c,x,by,width,bh,9,panel,edge)
   glyph(c,arrived?'check':'car',x+19,by+bh*.45,17,color)
   label(c,header,x+35,by+bh*.45,m?12.9:15,milk,760,'left',width-122)
   label(c,suffix,x+width-12,by+bh*.45,m?12.5:14.7,color,760,'right',86)
   round(c,x+11,by+bh-7,width-22,3,1.5,'#526675')
   round(c,x+11,by+bh-7,Math.max(1,(width-22)*gauge),3,1.5,color)
   this.goalBox=by+bh;this.selectionRight=x+width
  }else if(g.receiver){
   const t=g.receiver,by=y+h+(m?5:8),bh=m?32:38
   const width=m?Math.min(w,224):267,left=g.reply.remaining
   const tone=missed||left<3.6?'#ffad60':aqua
   round(c,x,by,width,bh,9,panel,edge)
   glyph(c,'radio',x+20,by+bh/2,18,tone)
   const message=missed||t.name
   label(c,message,x+36,by+bh/2+.5,m?13:15,missed?tone:milk,740,'left',width-98)
   label(c,left.toFixed(1)+'초',x+width-12,by+bh/2+.5,m?13.5:16,tone,800,'right')
   round(c,x+9,by+bh-3,Math.max(1,(width-18)*left/validity),2.4,1,tone)
   this.goalBox=by+bh;this.selectionRight=x+width
  }else if(g.story&&(stage===5||stage===6)){
   const by=y+h+(m?5:8),bh=m?32:38
   const title=names[routeIndex(g.escapeChoice)]
   const rest=routeNames[routeIndex(g.nextEscape)]+(g.nextEscape==='avenue'?'로 변경':'으로 변경')
   const width=m?217:249
   round(c,x,by,width,bh,9,panel,edge)
   glyph(c,'route',x+20,by+bh/2,17,acid)
   label(c,title,x+36,by+bh/2+.5,m?13:15,milk,740)
   if(!this.touch){round(c,x+(m?97:112),by+bh*.5-11,23,22,4,milk);label(c,'Q',x+(m?108.5:123.5),by+bh*.5+.5,14,ink,800,'center')}
   label(c,rest,x+width-12,by+bh/2+.5,m?12.5:14,acid,720,'right')
   this.area(x+width*.5,by+bh*.5,width,bh+4,'route')
   this.goalBox=by+bh;this.selectionRight=x+width
  }
  if(!this.touch&&!this.small&&g.story&&stage===3){
   const s=g.state.sync
   round(c,x,y+h+9,141,32,9,panel)
   glyph(c,'radio',x+19,y+h+25,17,aqua)
   label(c,'송신점   '+s+' / 3',x+36,y+h+25,14,milk,680)
   this.goalBox+=40
  }
 }
 private utility(){
  const c=this.c,m=this.small,p=this.portrait,g=this.g,x=this.end-(m?20:23),y=this.top+(m?20:23),sp=m?48:56,r=m?20:23
  this.button(x,y,r,'pause','pause')
  this.button(x-sp,y,r,g.state.settings.sound?'sound':'mute','mute')
  if(!m||(!p&&this.w>780&&!cockpitActive(g))){
   const min=g.clockMinutes
   const z=x-2*sp-(m?26:33)
   round(c,z-(m?46:56),y-r,m?92:112,r*2,r,glass,edge)
   glyph(c,'sun',z-(m?26:31),y,m?19:23,acid,2.1)
   label(c,decimal(min/60)+':'+decimal(min%60),z+(m?12:14),y+.5,m?16:20,milk,740,'center')
  }
 }
 private mini(){
  const c=this.c,g=this.g,m=this.small,p=this.portrait
  const r=m?(p?51:53):94
  const x=this.edge+r+(m?4:10),y=m?(p?Math.max(this.goalBox+60,this.top+157):this.top+r+5):this.base-r-38
  const spot=g.parking
  if(spot&&spot.distance<25){
   parkingCamera(c,g,spot,x,y,r,m)
   this.area(x,y,r*2,r*2,'map')
   return
  }
  this.atlas.mini(c,g,x,y,r,m)
  this.area(x,y,r*2,r*2,'map')
  const z=y+r+(m?19:25)
  if(!m){
   const street=g.city.closest(g.player.x,g.player.z)?.road.name||'테헤란로'
   const loc=street&&street!==g.area?g.area+'  ·  '+street:g.area
   shade(c,.85,5,1.4)
   label(c,loc,x,z,16,milk,750,'center',205)
   shade(c,0,0)
   const ux=x+r*.8,uy=y+r*.74
   disk(c,ux,uy,15.8,panel,'#cad7dfc9',1)
   glyph(c,'map',ux,uy,17,milk)
   this.area(ux,uy,34,34,'map')
  }else if(!this.touch||g.walking||!g.state.settings.signals||z+13<this.base-245){
   round(c,x-37,z-10,74,20,10,glass)
   label(c,g.area,x,z+.5,12.3,milk,700,'center',69)
  }
 }
 private flanks(cx:number,y:number,span:number){
  const c=this.c,g=this.g,m=this.small
  for(const side of [-1,1] as const){
   const blind=g.blind&(side<0?1:2),lit=g.indicators.phase(g.time,side)
   if(!blind&&!lit)continue
   const x=cx+span*side
   c.save();c.translate(x,y);c.scale(side,1)
   if(blind){
    shade(c,.85,5,1)
    round(c,-1,m?-6:-13,m?3.4:5,m?21:27,2,'#ffab31')
    shade(c,0)
   }
   if(lit){
    const cy=m?-18:-26
    const col=g.indicators.signal===2?'#ff9e4a':aqua
    const r=m?.72:1
    c.translate(0,cy);c.scale(r,r)
    path(c,[8,0,-1,-8,-1,-4,-9,-4,-9,4,-1,4,-1,8],col,ink,1.4)
   }
   c.restore()
  }
 }
 private speed(){
  const c=this.c,g=this.g,car=g.car,m=this.small,walk=g.walking
  const mirror=cockpitActive(g)&&!this.portrait
  const right=this.end-(m?3:9)
  const normal=m?(this.portrait?this.top+154:this.top+(mirror?clamp(this.h*.33,116,144):91)):this.base-34
  const y=this.touch&&!this.controls.pedals?Math.min(normal,this.padTop()-34):normal
  if(walk){
   if(!m){
    shade(c,.76,6,2)
    glyph(c,'run',right-115,y,31,acid)
    label(c,'한이솔',right-85,y-9,22,milk,810)
    label(c,'현장 복구팀',right-85,y+15,15,'#ebf6fb',620)
    shade(c,0,0)
   }
   return
  }
  const speed=car.kmh,gear=car.speed<-.24?'R':'D'
  if(m){
   round(c,right-113,y-29,113,55,13,glass,edge)
   label(c,String(speed),right-49,y-1,43,milk,800,'right',56,true)
   label(c,'km/h',right-38,y+8,12.8,milk,750)
   label(c,gear,right-38,y-10,13,acid,840)
   this.flanks(right-56.5,y,51.5)
   if(this.touch){
    glyph(c,'horn',right-15,y-10,16,milk,1.78)
    this.area(right-56,y,113,55,'horn')
   }
   return
  }
  c.save()
  c.translate(right,y)
  this.flanks(-107,-36,112)
  const W=213
  const a=speed>125?coral:g.boost>0?aqua:acid
  const font=88
  shade(c,.61,12,3)
  label(c,String(speed),-64,-43,font,milk,800,'right',142,true)
  label(c,'km/h',-53,-25,19,milk,730)
  shade(c,0,0)
  round(c,-50,-69,31,25,6,a)
  label(c,gear,-34.5,-55.7,18,ink,870,'center')
  shade(c,.33,5,2)
  const fraction=clamp(speed/[167,223,137][g.state.kind],0,1)
  for(let n=0;n<24;n++){
   const x=-W+n*8.55
   const t=n<1+fraction*23
   path(c,[x,8,x+3.1,0,x+9.25,0,x+6.15,8],t?a:'#ffffff68')
  }
  shade(c,.7,6,2)
  label(c,g.vehicle.name,-13,29,15.7,milk,745,'right')
  if(this.controls.pressed.has('Space'))label(c,'주차 브레이크',-W,29,14.5,coral,760)
  else if(g.boost>0)label(c,'출력 상승',-W,29,14.5,aqua,780)
  else label(c,(g.state.distance*.001).toFixed(2)+' km',-W,29,14.5,'#dcebfa',610)
  c.restore()
 }

 private marker(){
  const g=this.g,t=g.target,c=this.c,m=this.small
  if(!t||g.move||g.fixing||g.listening||g.state.stage===9&&g.story)return
  const d=dist(g.player,t)
  if(d<(g.walking?2.87:4.4))return
  const projected=this.director.projection(t,clamp(1.9+d*.025,1.9,6.4))
  let x=projected.x*this.w,y=projected.y*this.h
  const pad=m?47:60,side=projected.behind||x<pad||x>this.w-pad
  if(side){
   const left=projected.behind?projected.x>.5:projected.x<.5
   x=left?pad:this.w-pad;y=this.h*.44
   if(m&&this.portrait)y=this.h*.457
  }
  const r=m?14:17
  y=clamp(y-(m?18:30),m&&this.portrait?this.h*.32:this.h*.24,this.h*.6)
  if(m&&!this.portrait&&cockpitActive(g)){
   // The speed and door controls occupy the right edge. Maintain space for
   // the distance label without overlapping those controls or the minimap.
   if(x>this.end-143){x=this.end-151;y=clamp(y,this.h*.4,this.h*.49)}
   else if(x<this.edge+121){x=this.edge+136;y=clamp(y,this.h*.4,this.h*.49)}
  }
  if(!side&&m&&this.portrait&&x<this.edge+116&&y<this.goalBox+150)y=this.goalBox+150
  // Wide, short phones put the pursuit selector right under the pin.
  // A horizontal label keeps its whole hit area below the two buttons.
  const stack=m&&!this.portrait&&x<this.goalRight+37&&x>this.edge+110
  const floor=this.selectionRight&&x<this.selectionRight+36?this.goalBox:this.top+77
  const across=stack&&y<floor+49&&x<this.end-216
  if(across)y=Math.max(y,floor+23)
  else if(stack)y=Math.max(y,floor+49)
  if(m&&this.portrait&&g.chase.active&&x>this.end-219)y=Math.max(y,this.top+304)
  // A nearby door prompt moves above the controls on short, narrow
  // screens. Keep the pin's map shortcut above the prompt as well.
  if(this.touch&&!this.controls.pedals&&(this.portrait||this.end-this.edge<620)&&(g.prompt||g.fixing)){
   y=Math.min(y,this.h*.722-64,this.padTop()-101)
  }
  if(g.waiting&&!g.sampled&&!g.canTalk&&g.state.stage===8&&d<70&&g.walking){
   const p=this.director.projection(g.passenger,2.27)
   const u=p.x*this.w,v=p.y*this.h
   if(!p.behind&&u>this.edge+49&&u<this.end-49&&v>this.top+83&&v<this.h*.63&&Math.hypot(u-x,v-y)>97){
    c.save()
    c.translate(u,v)
    round(c,-45,-14,90,29,12,panel,aqua)
    glyph(c,'radio',-29,0,17,aqua)
    label(c,'민서',7,.5,14,milk,730,'center')
    path(c,[-6,15,0,21,6,15],aqua)
    c.restore()
   }
  }
  c.save()
  c.translate(x,y)
  if(!side){
   const v=(m?45:62)
   c.fillStyle=g.receiver?linear(c,0,14,0,v,aqua,aqua+'33'):linear(c,0,14,0,v,'#ecff64fe','#e3ff5533')
   c.fillRect(-1,13,2,v-13)
  }
  shade(c,.47,7,2)
  c.save();c.rotate(PI*.25);round(c,-r*.8,-r*.8,r*1.6,r*1.6,5,g.receiver?aqua:acid,'#091724',1.65);c.restore()
  glyph(c,side?(x<this.w/2?'left':'arrow'):g.receiver?'radio':g.story?'bolt':g.challenge==='chips'?'chip':g.challenge==='survey'?'camera':'flag',0,0,r*1.28,ink,2.35)
  const value=lengthLabel(d),bw=measure(c,value,m?12.5:15,760)+20
  const lx=across?r+5+bw*.5:0,ly=across?0:-r-17
  round(c,lx-bw*.5,ly-12,bw,23,8,panel)
  shade(c,0,0)
  label(c,value,lx,ly,m?12.5:15,milk,760,'center')
  this.area(across?x+bw*.5:x,y,across?bw+45:49,across?38:66,'map')
  c.restore()
 }
 private hints(){
  const c=this.c,g=this.g
  if(this.touch||this.small||g.listening||g.radioTime>0||g.prompt||g.fixing||g.move)return
  const tip=g.driveStarted?(g.walking?'walk':g.chase.active?'pursuit':g.story?'run':'free'):'start'
  if(this.hint!==tip){this.hint=tip;this.timeTip=g.time}
  if(g.driveStarted&&g.time-this.timeTip>7)return
  const list=g.chase.active?[['WASD','운전'],['X','뒤 보기'],['C','시점'],...(g.canListen?[['E','판독률 50%부터 복사']]:[])]
   :g.walking?[['WASD','이동'],['Shift','달리기'],['F','탑승'],['E','사용'],['M','지도']]:[['WASD','운전'],['F','승하차'],['C','시점'],['M','지도'],['G',g.story?'자유 주행':'스토리']]
  const widths=list.map(([k,s])=>measure(c,k,13.5,780)+measure(c,s,15,660)+21)
  const w=widths.reduce((a,b)=>a+b)+(list.length-1)*21
  const y=this.base-8
  let x=(this.w-w)/2
  c.save()
  if(g.driveStarted)c.globalAlpha=clamp(7-(g.time-this.timeTip),0,1)
  for(let i=0;i<list.length;i++){
   const [k,s]=list[i]
   const width=measure(c,k,13.5,780)+12
   shade(c,.54,5,1.5)
   round(c,x,y-11.5,width,23,4.5,'#f3f6f5f5')
   label(c,s,x+width+8,y+.5,15,milk,680)
   shade(c,0,0)
   label(c,k,x+width*.5,y+.6,13.5,ink,810,'center')
   const key=({F:'enter',M:'map',E:'use',C:'camera',G:'mode'} as Record<string,TouchKey>)[k]
   if(key)this.area(x+widths[i]*.5,y,widths[i]+8,38,key)
   x+=widths[i]+21
  }
  c.restore()
 }
 private padTop(){
  return this.base-(this.g.state.settings.signals&&!this.g.walking?210:150)
 }
 private fieldCaption(){
  const g=this.g,q=g.fieldTalk.current
  if(!q||!g.story||g.move||g.listening||g.ride.active||g.chase.active&&this.small)return false
  const c=this.c,m=this.small,p=this.portrait,reply=q.reply
  const accent=reply?acid:aqua
  const size=m?14.5:17.5,tag=m?12:14
  const max=this.end-this.edge-18
  const stacked=p||max<490
  const nameWidth=measure(c,q.speaker,tag,780)
  const left=stacked?16:Math.ceil(nameWidth)+34
  const w=Math.min(max,Math.max(stacked?204:300,Math.ceil(measure(c,q.line,size,650))+left+18))
  const h=stacked?57:44
  const center=g.state.stage===9?(p?this.h*.313:this.h*.254)
   :p?Math.min(this.padTop()-37,this.h*.722)-66
   :m?Math.min(this.h*.645,this.padTop()-14):this.h*.857-69
  c.save()
  c.translate((this.w-w)*.5,center-h*.5)
  c.globalAlpha=clamp(Math.min(g.time-q.start,q.length-(g.time-q.start))*8,0,1)
  round(c,0,0,w,h,12,panel,edge)
  round(c,5,10,3,h-20,2,accent)
  label(c,q.speaker,16,stacked?16:h*.5,tag,accent,780)
  label(c,q.line,left,stacked?38:h*.5,size,milk,650,'left',w-left-12)
  c.restore()
  return true
 }
 private subtitle(){
  const g=this.g,c=this.c,m=this.small,p=this.portrait
  if(!g.radioTime||g.move||g.fixing||g.prompt||g.story&&g.state.stage===9)return
  const a=g.approach
  if(a&&(a.brake||a.pressing&&a.ahead<a.range+10||a.turn&&a.ahead<20))return
  const [name,phrase]=g.radio.split('  /  ')
  if(!phrase)return
  const size=m?13.7:17.5
  const pad=this.touch&&!this.controls.pedals&&!g.listening
  const gap=this.end-this.edge-355
  const above=pad&&(p||gap<182)
  const max=pad?Math.min(420,above?this.end-this.edge-36:gap-30)
   :m?Math.min(p?this.end-this.edge-36:this.w-346,420):Math.min(570,this.w-584)
  const lines:string[]=[]
  let line=''
  for(const w of phrase.split(' ')){
   const next=(line?line+' ':'')+w
   if(measure(c,next,size,620)>max&&line){lines.push(line);line=w}
   else line=next
  }
  if(line)lines.push(line)
  const s=Math.min(max,Math.max(131,...lines.map(t=>measure(c,t,size,620))))
  const ch=m?19:25,w=s+(m?30:44),h=(m?34:47)+ch*lines.length
  const base=above?Math.min(this.padTop()-10,this.h*.717):m&&p?Math.min(this.base-223,this.h*.717):this.base-(m?1:0)
  const cx=pad&&!above?(this.edge+this.end-55)/2:this.w/2
  c.save()
  c.globalAlpha=clamp(g.radioTime*3,0,1)
  c.translate(cx-w/2,base-h)
  round(c,0,0,w,h,m?11:14,panel,edge)
  glyph(c,name==='기록'?'chip':'radio',m?21:28,m?15.5:22,m?14:18,aqua)
  label(c,name,m?34:44,m?16:22.5,m?12.9:15.2,aqua,760)
  lines.forEach((l,i)=>label(c,l,m?14:21,(m?36:49)+ch*i,size,milk,620,'left',max))
  c.restore()
 }
 private context(){
  const g=this.g,c=this.c,m=this.small
  const f=g.fixing,prompt=g.prompt
  if(!f&&!prompt){this.guidance();return}
  const isFinal=g.state.stage===9&&g.story
  const value=f?f.target.action+' 중':prompt!.msg
  const width=measure(c,value,m?15:18,770)+(m?58:83)
  const pad=this.touch&&!this.controls.pedals
  const gap=this.end-this.edge-355
  const above=pad&&(this.portrait||gap<Math.max(width+8,isFinal?322:0))
  const x=pad&&!above?(this.edge+this.end-55)*.5:this.w*.5
  const normal=m?(this.portrait?this.h*(isFinal?.667:.722):this.h*(isFinal?.816:.86)):this.h*(isFinal?.79:.857)
  const y=above?Math.min(normal,this.padTop()-37):normal
  if(isFinal)this.puzzle(x,y-(m?76:93))
  c.save()
  c.translate(x,y)
  shade(c,.38,12,3)
  const h=m?45:53
  round(c,-width/2,-h/2,width,h,14,f?panel:acid,f?edge:'#ffffab')
  shade(c,0,0)
  const ix=-width/2+(m?23:28)
  if(f){
   disk(c,ix,0,12,undefined,edge,3)
   disk(c,ix,0,12,undefined,acid,3,-PI*.5,TAU*f.elapsed/f.total-PI*.5)
  }else{
   if(this.touch)glyph(c,prompt!.key==='F'?'door':'hand',ix,0,21,ink)
   else{
    round(c,ix-14,-14,28,28,6,ink)
    label(c,prompt!.key,ix,.5,17,acid,790,'center')
   }
   this.area(x,y,width+8,h+8,prompt!.key==='F'?'enter':'use')
  }
  label(c,value,ix+(m?15:26),.5,m?15:18,f?milk:ink,770)
  c.restore()
 }
 private guidance(){
  const g=this.g,a=g.approach
  if(!a||a.past)return
  const pressing=a.pressing&&a.ahead<a.range+10
  const corner=a.turn&&a.ahead<20
  if(!a.brake&&!pressing&&!corner)return
  const c=this.c,m=this.small,p=this.portrait
  const turn=a.turn==='left'?'좌회전':'우회전'
  const brake=a.brake&&!a.pressing
  const color=brake?'#ffb34d':aqua
  const indication=brake?(this.touch?'제동':'S  제동'):corner?turn+'  '+Math.round(a.distance)+' m':a.turn?'감속 중':'정차 중'
  const sz=m?14:17,w=measure(c,indication,sz,810)+(m?48:60),h=m?36:43
  // If the turn chip can't fit between the steering pad and pursuit panel,
  // stack them. Use the same logical coordinates as touch hit testing.
  const along=m&&!p&&g.chase.active
  const stack=along&&this.edge+146+w>this.w*.5-106
  const normal=m?(p?Math.min(this.h*.745,this.base-174):this.base-(stack?84:31)):this.base-70
  const y=this.touch&&!this.controls.pedals&&(p||this.w<535)?Math.min(normal,this.padTop()-26):normal
  const x=along&&!stack?this.w*.5-106-w*.5:this.w*.5
  c.save()
  c.translate(x,y)
  shade(c,.44,10,2)
  round(c,-w*.5,-h*.5,w,h,h*.5,brake?color:panel,brake?'#ffe4bb':color,1.2)
  shade(c,0)
  const col=brake?ink:color,center=-w*.5+(m?19:24)
  if(!brake&&corner){
   const side=a.turn==='left'?-1:1
   path(c,[center-side*6,7,center-side*6,-4,center+side*8,-4],undefined,col,2.6,false)
   path(c,[center+side*3,-9,center+side*8,-4,center+side*3,1],undefined,col,2.6,false)
  }else glyph(c,'slow',center,0,m?19:23,col)
  label(c,indication,center+(m?15:18),.5,sz,col,810)
  c.restore()
 }
 private puzzle(x:number,y:number){
  const c=this.c,g=this.g,w=Math.min(this.small?288:404,this.w-100)
  c.save();c.translate(x-w/2,y)
  round(c,-17,-39,w+34,83,14,panel,edge)
  label(c,g.sampled?'녹음으로 동기화':'위상 동기화',1,-17,15.5,g.sampled?aqua:milk,720)
  for(let i=0;i<3;i++)disk(c,w-46+i*20,-17,6,i<g.count?aqua:edge)
  round(c,0,5,w,18,5,'#536977')
  round(c,w*(.5-g.tolerance),5,2*g.tolerance*w,18,2,'#46eba2')
  round(c,g.pulse*w-2.4,1,4.8,27,2,milk,ink)
  c.restore()
 }
 private chase(){
  const g=this.g,c=this.c,q=g.chase,m=this.small,p=this.portrait
  if(!q.active)return
  const f=g.readProgress,v=q.inSight,side=g.escapeChoice==='side',cool=q.cooling>0&&!side
  const u=clamp(side?q.breaks*.5+Math.min(1,q.hidden/2)*.5:q.escape/3,0,1)
  const ready=g.canReply,can=g.canListen
  const col=ready?acid:f>0&&v?coral:q.authorization>0||cool||q.acknowledge?aqua:v?'#ffbd59':aqua
  const h=m?55:67,w=m?185:288
  const x=m&&p?this.end-w:this.w/2-w/2,y=m?(p?this.top+201:this.base-h-2):this.top
  c.save();c.translate(x,y)
  round(c,0,0,w,h,m?12:15,panel,ready?acid:edge,ready?2:1)
  glyph(c,ready||q.acknowledge?'radio':'target',m?18:24,h*.37,m?17:21,col)
  if(can)this.area(x+w*.5,y+h*.5,w+3,h+4,'use')
  const read=f>0&&v
  const message=ready?this.touch?'눌러서 복사':'E · 명령 복사':
   q.acknowledge>0?'복사 완료':q.authorization>0?'인증 · 가속!':read?(f>.75?'포착 임박':can?'판독 중':'재판독 중'):cool?'회수차 과열':v?'추적 중':'시야 차단'
  const text=q.authorization>0?Math.ceil(q.authorization)+'초':read?Math.floor(f*100)+'%':side&&q.remaining>0?'1/2 · '+Math.ceil(q.remaining)+'초':(g.receiver?'07호 ':'')+Math.ceil(q.gap)+' m'+(side?'   '+q.breaks+'/2':'')
  const textW=measure(c,text,m?14:17,820)
  label(c,message,m?33:43,h*.38,m?13.6:16,col,780,'left',w-textW-(m?56:68)-(q.backup?20:0))
  if(q.backup)glyph(c,'bolt',w-22-textW,h*.38,m?14:19,acid,2.4)
  label(c,text,w-15,h*.38,m?14:17,milk,820,'right')
  round(c,15,h-20,w-30,6,3,'#526675')
  if(f||u||q.authorization>0)round(c,15,h-20,Math.max(1,(w-30)*clamp(q.authorization/4.2||f||u,0,1)),6,3,f?coral:aqua)
  if(can){
   const mark=15+(w-30)*threshold
   round(c,mark-1.1,h-23,2.2,12,1,acid)
   if(ready)path(c,[mark+4,h-17,w-17,h-17],undefined,acid,1.75,false)
  }
  if(f>0){
   c.restore();c.save()
   const p=clamp(f*.37,0,.37)
   c.fillStyle=linear(c,0,0,0,this.h*.15,'rgba(255,55,0,'+p+')','rgba(255,55,0,0)')
   c.fillRect(0,0,this.w,this.h*.15)
  }
  c.restore()
 }

 private alerts(){
  const c=this.c,m=this.small,g=this.g,p=this.portrait
  if(g.chase.active&&m)return
  const a=g.badgeQueue[0],n=g.notice
  if((a&&!awards[a])||!a&&!n)return
  const badge=!!a&&!g.chase.active
  const title=badge?'배지 획득':n?.head
  const subtitle=badge?awards[a][0]:n?.body
  if(!title||g.story&&g.state.stage===9&&m)return
  const col=badge?acid:n?.good?aqua:'#ffd070'
  const body=!!subtitle
  const w=clamp(Math.max(measure(c,title,m?13:15,770),measure(c,subtitle||'',m?14:16,680))+(m?57:78),m?130:195,m?248:370)
  const h=body?(m?54:67):(m?42:51)
  let y=m?this.goalBox+8:this.top+59
  let x=m?(p?this.end-w:this.edge+146):this.end-w
  if(m&&p)y=Math.max(this.goalBox+71,this.top+195)
  if(m&&!p&&this.w<716)y=this.goalBox+6
  if(g.listening){
   x=this.edge;y=this.top
   if(this.end-x-w<102)y+=53
  }
  const duration=badge?g.badgeTime:n!.time
  c.save()
  c.globalAlpha=clamp(duration*3.5,0,1)
  c.translate(x,y)
  round(c,0,0,w,h,13,panel,edge)
  glyph(c,badge?'badge':n?.good?'check':'info',m?21:30,h*.5,m?23:29,col)
  label(c,title,m?41:56,body?h*.33:h*.5,m?13:15,col,780,'left',w-(m?49:68))
  if(subtitle)label(c,subtitle,m?41:56,h*.7,m?14:16,milk,680,'left',w-(m?49:68))
  c.restore()
 }
 private circlePad(){
  const g=this.g,c=this.c,u=this.controls
  const x=u.stickCX/this.scale,y=u.stickCY/this.scale,r=u.stickRadius/this.scale
  const down=u.held('stick'),d=Math.hypot(u.stickX,u.stickY)
  const fill='rgba(8,23,33,.64)',stroke='#eefaffb3'
  const reversing=!g.walking&&u.stickY<-.19
  const tint=reversing?'#ffba7d':g.walking?aqua:acid
  disk(c,x,y,r,fill,stroke,1.7)
  disk(c,x,y,r-8,undefined,'#d0eaf02b',1.2)
  if(d>.02){
   const a=Math.atan2(-u.stickY,u.stickX)
   disk(c,x,y,r-1,undefined,tint,3.8,a-.32,a+.32)
   path(c,[x,y,x+44*u.stickX,y-44*u.stickY],undefined,'#ffffff54',8,false)
  }
  for(let i=0;i<4;i++){
   c.save();c.translate(x,y);c.rotate(i*PI*.5)
   const color=g.walking||i%2?milk:i?'#ffd1a3':acid
   path(c,[-6,-47,0,-53,6,-47],undefined,color,2.7,false);c.restore()
  }
  if(!g.walking&&!down){
   label(c,'가속',x,y-34,12,acid,740,'center')
   label(c,g.car.speed>1?'제동':'후진',x,y+35,12,'#ffd1a3',740,'center')
  }
  const px=x+44*u.stickX,py=y-44*u.stickY
  disk(c,px,py,22,down?tint:'#eef8ffe0',milk,1.6)
  disk(c,px,py,6,'#15293745')
  this.area(x,y,2*r,2*r,'stick')

  // Right thumb. Keep the recorder's own lower action unobstructed.
  const right=this.end-41,b=this.base
  const key=(dx:number,dy:number,icon:Icon,op:TouchKey,active=false)=>
   this.button(right-dx,b-dy,25.5,icon,op,active?ink:milk,active?acid:fill)
  if(g.walking){
   this.button(right,b-48,34,'run','sprint',milk,fill)
   key(72,48,'camera','camera')
   if(!g.dawn.active){
    key(0,122,'hand','use',g.prompt?.key==='E')
    key(72,122,'car','enter',g.prompt?.key==='F')
   }
   return
  }
  const brake=u.held('brake'),warn=(g.approach?.brake&&!g.approach.pressing)||(this.warning&&!this.warning.braking)
  disk(c,right,b-49,36,brake?milk:warn?'#ffb34d':acid,milk,1.6)
  glyph(c,'slow',right,b-57,29,ink)
  label(c,'제동',right,b-35,13,ink,820,'center')
  this.area(right,b-49,76,76,'brake')
  key(77,44,'drift','drift')
  key(0,122,'camera','camera')
  key(64,122,'rear','back')
  if(g.canListen)key(128,122,'radio','use',g.canReply)
  else if(!g.training&&!g.chase.active)key(128,122,'door','enter',g.prompt?.key==='F')
  if(g.state.settings.signals)this.signals(right-128,b-182,64,25.5,fill)
  if(!g.driveStarted&&this.portrait&&!g.prompt&&!g.radioTime&&!g.approach?.brake){
   const ty=b-(g.state.settings.signals?239:181)
   round(c,this.w/2-134,ty-16,268,32,11,panel)
   label(c,'왼쪽 원에서 위로 가속 · 아래로 제동과 후진',this.w/2,ty,12.4,milk,680,'center')
  }
 }
 private signals(x:number,y:number,gap:number,r:number,fill:string){
  const g=this.g
  for(const side of [-1,0,1] as const){
   const lit=side?g.indicators.phase(g.time,side):g.indicators.signal===2&&g.indicators.phase(g.time,1)
   const active=side?g.indicators.signal===side:g.indicators.signal===2
   const color=side?aqua:'#ff956c'
   this.button(x+gap*(side+1),y,r,side<0?'left':side>0?'arrow':'alert',side<0?'leftLamp':side>0?'rightLamp':'hazard',
    lit?ink:active?color:milk,lit?color:fill)
  }
 }
 private buttons(){
  const g=this.g,c=this.c,u=this.controls,p=this.portrait
  if(!u.pedals){
   if(g.listening)this.button(this.end-41,this.base-58,28,'close','use')
   else this.circlePad()
   return
  }
  const drive=cockpitActive(g)&&!p&&this.w>=656
  const bx=drive?Math.min(this.w*.265,this.edge+215):this.edge+30
  const x=this.edge+69,y=this.base-69
  const scale=39/(g.walking?Math.max(1,Math.hypot(u.stickX,u.stickY)):1)
  const ax=u.stickX*scale,ay=-u.stickY*scale
  const filling='rgba(10,24,32,.46)',stroke='#ffffffa8'
  disk(c,x,y,60,filling,stroke,1.5)
  if(g.walking){
   for(let i=0;i<4;i++){
    c.save();c.translate(x,y);c.rotate(i*PI*.5)
    path(c,[-5,-44,0,-50,5,-44],undefined,stroke,2.5,false);c.restore()
   }
  }else{
   for(const side of [-1,1]){
    const lx=x+42*side
    path(c,[lx-side*3,y-6,lx+side*4,y,lx-side*3,y+6],undefined,stroke,2.7,false)
   }
  }
  const down=u.held('stick')
  disk(c,x+ax,y+(g.walking?ay:0),25,down?acid:'#eef8ffb5',milk,1.55)
  this.area(x,y,157,160,'stick')
  const r=this.end-4,b=this.base-6
  const pedal=(cx:number,cy:number,w:number,h:number,key:TouchKey,name:Icon,txt:string,primary=false)=>{
   const on=u.held(key)
   const warn=key==='slow'&&((g.approach?.brake&&!g.approach.pressing)||(this.warning&&!this.warning.braking))
   const fill=on?milk:warn?'#ffb34d':primary?'#dfff56d9':filling
   round(c,cx-w/2,cy-h/2,w,h,22,fill,primary?acid:stroke,1.55)
   const col=primary||on||warn?ink:milk
   glyph(c,name,cx,cy-10,key==='gas'?36:31,col)
   label(c,txt,cx,cy+19,13,col,750,'center')
   this.area(cx,cy,w+7,h+9,key)
  }
  if(g.listening){
   this.button(r-33,b-60,28,'close','use',milk,filling)
   return
  }
  if(g.walking){
   this.button(r-33,b-60,32,'run','sprint',milk,filling)
   if(g.dawn.active){this.button(r-96,b-51,22,'camera','camera');return}
   this.button(r-30,b-155,28,'hand','use',acid,filling)
   this.button(r-103,b-86,22,'car','enter',milk,filling)
  }else{
   if(g.state.settings.signals)this.signals(this.edge+25,b-215,50,20,filling)
   pedal(r-34,b-65,65,116,'gas','accelerator','가속',true)
   pedal(r-109,b-47,65,82,'slow','slow',g.car.kmh>3&&g.car.speed>=0?'제동':'후진')
   this.button(r-112,b-129,24,'drift','drift',milk,filling)
   if(g.canListen)this.button(r-30,b-166,25,'radio','use',g.canReply?ink:milk,g.canReply?acid:filling)
   else if(!g.training&&!g.chase.active)this.button(r-30,b-166,24,'door','enter',milk,filling)
   this.button(bx,b-164,21,'rear','back',milk,filling)
  }
  this.button(bx+56,b-164,21,'camera','camera',milk,filling)
  if(!g.driveStarted&&p&&!g.walking){
   const tipY=b-(g.state.settings.signals?274:229)
   round(c,(this.w-262)*.5,tipY-17,262,33,11,panel)
   label(c,'왼쪽 스틱으로 조향 · 오른쪽 페달로 가속',this.w*.5,tipY,12.3,milk,620,'center')
  }
 }
 draw(){
  if(this.controls.mobile!==this.touch)this.resize()
  else if(this.controls.pedals!==this.g.state.settings.pedals)this.padSize()
  const c=this.c,g=this.g,m=this.small,h=this.h,w=this.w
  this.hits.length=0
  c.setTransform(this.ratio,0,0,this.ratio,0,0)
  c.clearRect(0,0,w,h)
  c.lineCap='round';c.lineJoin='round'
  const k=m?Math.min(129,h*.34):214
  c.fillStyle=linear(c,0,h,0,h-k,m?'#0715257a':'#050f1dc9','#06142147','#06142100')
  c.fillRect(0,h-k,w,k)
  c.fillStyle=linear(c,0,0,0,this.h*.21,'#07182b45','#07182b00')
  c.fillRect(0,0,w,h*.21)
  if(g.dawn.road){
   const box={left:this.edge,right:this.end,top:this.top,base:this.base,small:m,portrait:this.portrait,touch:this.touch}
   const panel=tray(c,g,box,this.area.bind(this))
   this.goalBox=panel.bottom;this.goalRight=this.edge+panel.w;this.selectionRight=this.goalRight
   this.utility();this.mini()
   if(!g.dawn.delivery!.begun){briefing(c,box,this.area.bind(this));return}
   this.warning=followingAlert(g)
   this.speed();this.marker();this.alerts()
   if(this.touch)this.buttons()
   this.subtitle();this.context()
   return
  }
  if(g.dawn.active){
   this.utility()
   if(g.dawn.walking){
    this.goalBox=this.top+(g.dawn.carrying?115:70);this.selectionRight=0
    this.mini();this.marker()
    if(this.touch)this.buttons()
   }
   recorder(c,g,{left:this.edge,right:this.end,top:this.top,base:this.base,small:m,portrait:this.portrait,touch:this.touch},this.area.bind(this))
   return
  }
  if(g.ride.active){
   this.utility()
   fare(c,g.ride,{left:this.edge,right:this.end,top:this.top,base:this.base,small:m,touch:this.touch},this.area.bind(this))
   return
  }
  if(g.listening){
   this.utility();this.alerts();this.subtitle()
   if(this.touch)this.buttons()
   return
  }
  this.warning=followingAlert(g)
  this.mission();this.mini();this.speed();this.utility()
  this.marker();this.hints()
  this.alerts();this.chase()
  if(this.touch)this.buttons()
  if(!this.fieldCaption()&&(!m||!g.chase.active))this.subtitle()
  this.context()
 }
}

