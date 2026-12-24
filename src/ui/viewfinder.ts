import type {HUD} from './hud'
import {clamp,wrap} from '../math'
import {azimuth,vistaPose,vistas,cameraPosition,composition,lookouts,scaleFor,startingPose,maxZoom,type Eye,type FramePose} from '../lens'
import {label,glyph,disk,round,path,acid,aqua,coral,milk,ink,glass,dim,decimal,lengthLabel} from './paint'

const captions={exit:'촬영 종료',shot:'셔터 누르기',zoom:'확대',wide:'축소',origin:'처음 구도',save:'사진 내려받기',next:'돌아가기',cycle:'다음 추천 구도'}
type Button=keyof typeof captions
type Pointer={x:number;y:number}
const gap=(points:Map<number,Pointer>)=>{
 const [a,b]=points.values()
 return a&&b?Math.hypot(a.x-b.x,a.y-b.y):0
}
const held=['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','KeyA','KeyD','KeyW','KeyS','Equal','Minus','NumpadAdd','NumpadSubtract']
export class Viewfinder {
 readonly eye:Eye
 readonly pose:FramePose
 private dirty=true
 private snap=false
 private preset=0
 private moved=false
 private pressed=new Set<string>()
 private touches=new Map<number,Pointer>()
 private controls:HTMLElement
 private shout=''
 private flash=0
 private guideLabel=''
 private disabled=false
 private readonly clip:[number,number]
 private width=0
 private height=0
 constructor(readonly root:HTMLElement,readonly hud:HUD,readonly index:number,readonly replay:boolean,readonly exit:()=>void,readonly free=false){
  const {g,director:r}=hud
  this.clip=[r.district.camera.near,r.district.camera.far]
  this.eye=cameraPosition(g.city,index)
  const saved=g.state.photos[index]
  this.pose=free?vistaPose(this.eye,vistas[index][0]):replay&&saved?{...saved}:startingPose(this.eye,lookouts[index])
  this.snap=replay&&!free
  root.classList.remove('finale','room')
  root.classList.add('viewfinder')
  root.hidden=false
  root.innerHTML=`<div id="lens" aria-label="${lookouts[index].station}역 옥상 카메라" role="region">
    <output aria-live="polite"></output>
    ${Object.entries(captions).map(([id,caption])=>`<button data-act="lens-${id}" aria-label="${caption}"></button>`).join('')}
   </div>`
  const surface=this.controls=root.querySelector('#lens')!
  hud.canvas.hidden=false;hud.hits.length=0
  r.showFilm(true)
  surface.addEventListener('pointerdown',e=>{
   if(this.snap||e.target!==surface)return
   e.preventDefault()
   // Some embedded surfaces decline capture after the first finger.
   // Keep accepting moves dispatched inside the full-screen control.
   try{surface.setPointerCapture?.(e.pointerId)}catch{}
   this.touches.set(e.pointerId,{x:e.clientX,y:e.clientY})
  })
  surface.addEventListener('pointermove',e=>{
   const p=this.touches.get(e.pointerId)
   if(this.snap||!p)return
   e.preventDefault()
   const initial=gap(this.touches)
   if(this.touches.size===1)this.pan((p.x-e.clientX)/innerHeight,(e.clientY-p.y)/innerHeight)
   p.x=e.clientX;p.y=e.clientY
   if(initial>6)this.magnify(gap(this.touches)/initial)
  })
  for(const key of ['pointerup','pointercancel','lostpointercapture'] as const){
   surface.addEventListener(key,e=>this.touches.delete(e.pointerId))
  }
  surface.addEventListener('wheel',e=>{
   e.preventDefault()
   if(!this.snap)this.magnify(Math.exp(-clamp(e.deltaY,-150,150)*.0027))
  },{passive:false})
  window.addEventListener('keydown',this.down)
  window.addEventListener('keyup',this.up)
  window.addEventListener('blur',this.clear)
  root.focus({preventScroll:true})
  this.frame(0)
 }
 private down=(e:KeyboardEvent)=>{
  if(e.metaKey||e.altKey||e.ctrlKey)return
  if(held.includes(e.code)){
   e.preventDefault();this.pressed.add(e.code)
  }else if((e.code==='Space'||e.code==='Enter')&&!e.repeat&&(e.target as Element)?.tagName!=='BUTTON'){
   e.preventDefault();this.action('shot')
  }
 }
 private up=(e:KeyboardEvent)=>this.pressed.delete(e.code)
 clear=()=>{this.touches.clear();this.pressed.clear()}
 dispose(){
  this.disabled=true
  this.clear()
  window.removeEventListener('keydown',this.down)
  window.removeEventListener('keyup',this.up)
  window.removeEventListener('blur',this.clear)
  this.root.classList.remove('viewfinder')
  this.hud.g.viewfinder=-1
  this.hud.director.showFilm(false)
  const camera=this.hud.director.district.camera
  camera.near=this.clip[0];camera.far=this.clip[1]
  camera.updateProjectionMatrix()
 }
 get sight(){return composition(this.eye,lookouts[this.index],this.pose,innerWidth/innerHeight)}
 private pan(h:number,v:number){
  const step=2*scaleFor(this.pose.zoom)
  this.pose.yaw=wrap(this.pose.yaw+h*step)
  this.pose.pitch=clamp(this.pose.pitch+v*step,this.free?-1.042:-.36,this.free?.524:.31)
  if(h||v)this.moved=true
  this.dirty=true
 }
 private magnify(mult:number){
  this.pose.zoom=clamp(this.pose.zoom*mult,1,maxZoom)
  this.dirty=true
 }
 action(name:string){
  if(this.disabled)return
  if(name==='exit'||name==='next'||name==='shot'&&this.snap){this.exit();return}
  if(name==='save'&&this.snap||this.free&&name==='shot'){this.download();return}
  if(this.snap)return
  if(name==='zoom'||name==='wide')this.magnify(name==='zoom'?1.31:1/1.31)
  if(name==='origin'||name==='cycle'&&this.free){
   this.flash=0;this.moved=false
   const choices=vistas[this.index]
   this.preset=name==='origin'?0:(this.preset+1)%choices.length
   Object.assign(this.pose,this.free?vistaPose(this.eye,choices[this.preset]):startingPose(this.eye,lookouts[this.index]))
  }
  if(name==='shot'){
   this.snap=this.hud.g.recordPhoto(this.index,this.pose,innerWidth/innerHeight)
   if(this.snap){
    this.flash=0
    this.hud.g.sound('relay')
    this.clear()
    this.root.focus({preventScroll:true})
   }else{
    this.flash=1.55
    this.shout=this.sight.guide
   }
  }
  this.dirty=true
  this.frame(0)
 }
 frame(dt:number){
  if(this.disabled)return
  if(!this.snap&&this.pressed.size){
   const down=(a:string,b:string)=>Number(this.pressed.has(a)||this.pressed.has(b))
   const dx=down('ArrowRight','KeyD')-down('ArrowLeft','KeyA'),dy=down('ArrowUp','KeyW')-down('ArrowDown','KeyS')
   const dz=down('Equal','NumpadAdd')-down('Minus','NumpadSubtract')
   if(dx||dy)this.pan(dx*.59*dt,dy*.56*dt)
   if(dz)this.magnify(Math.exp(1.56*dt*dz))
  }
  if(this.flash>0){
   this.flash=Math.max(0,this.flash-dt)
   if(this.flash===0)this.dirty=true
  }
  if(this.dirty||this.width!==innerWidth||this.height!==innerHeight||dt===0){
   this.width=innerWidth;this.height=innerHeight
   this.render()
   this.overlay()
   this.dirty=false
  }
 }
 private render(){
  const {x,y,z}=this.eye,{yaw,pitch,zoom}=this.pose
  const district=this.hud.director.district,cam=district.camera
  cam.near=3.75;cam.far=48000
  cam.fov=2*Math.atan(scaleFor(zoom))*180/Math.PI
  cam.position.set(x,y,z)
  cam.lookAt(x+Math.cos(yaw),y+Math.tan(pitch),z+Math.sin(yaw))
  cam.updateProjectionMatrix()
  district.draw(x,z)
 }
 private download(){
  const img=document.createElement('canvas')
  const d=this.hud.director.district,screen=d.canvas
  img.width=screen.width;img.height=screen.height
  const c=img.getContext('2d')
  if(!c)return
  try{
   // WebGL may discard the drawing buffer between frames. Redraw
   // synchronously and omit the viewfinder controls from the still.
   this.render()
   c.drawImage(screen,0,0,img.width,img.height)
   const width=img.width,height=img.height,px=clamp(Math.min(width/820,height/450),.62,3.2)
   c.setTransform(px,0,0,px,0,0)
   const w=width/px,h=height/px
   const fade=c.createLinearGradient(0,h-101,0,h)
   fade.addColorStop(0,'#08172900');fade.addColorStop(1,'#061421e8')
   c.fillStyle=fade;c.fillRect(0,h-101,w,101)
   const point=lookouts[this.index]
   const description=this.free?point.station+'역 옥상  /  '+(this.moved?'자유 촬영':vistas[this.index][this.preset].title):point.station+'역에서 본 '+point.shot
   label(c,'테헤란로 블랙아웃    /    '+description,19,h-42,17,milk,830,'left',w-38)
   label(c,'© OpenStreetMap contributors · 서울특별시 · Mapzen · USGS',19,h-19,12,dim,540,'left',w-38)
   const a=document.createElement('a')
   a.download='Teheran-'+decimal(this.index+1)+'-'+(this.free?point.station+'역-자유촬영-'+azimuth(this.pose.yaw):point.shot)+'.png'
   a.href=img.toDataURL('image/png')
   document.body.appendChild(a);a.click();a.remove()
   this.shout='사진 저장을 요청했습니다'
  }catch{this.shout='이 브라우저에서 저장할 수 없습니다'}
  this.flash=2.5;this.dirty=true
 }

 private overlay(){
  const c=this.hud.c,canvas=this.hud.canvas
  const scale=clamp(Math.min(innerWidth,innerHeight)/512,.81,1.38)
  const w=innerWidth/scale,h=innerHeight/scale
  const screen=typeof getComputedStyle==='function'?getComputedStyle(document.documentElement):null
  const inset=(v:string)=>screen?parseFloat(screen.getPropertyValue('--safe-'+v))/scale||0:0
  const left=inset('l')+18,right=w-inset('r')-18
  const top=inset('t')+19,bottom=h-inset('b')-17
  const short=h<485,narrow=w<520
  const active=new Set<Button>()
  const region=(key:Button,x:number,y:number,width:number,height:number)=>{
   const el=this.controls.querySelector<HTMLElement>('[data-act="lens-'+key+'"]')!
   el.style.left=(x-width*.5)*scale+'px';el.style.top=(y-height*.5)*scale+'px'
   el.style.width=width*scale+'px';el.style.height=height*scale+'px'
   active.add(key)
  }
  const point=lookouts[this.index],s=this.sight
  const {zoom}=this.pose,{mobile}=this.hud.controls
  const center=w*.5,row=bottom-(short?34:47)
  const small=w<775
  const color=this.snap||s.ready?acid:this.flash>0?coral:milk
  c.save()
  c.setTransform(canvas.width/w,0,0,canvas.height/h,0,0)
  c.clearRect(0,0,w,h)
  const shade=(base:number,toward:number)=>{
   const g=c.createLinearGradient(0,base,0,toward)
   g.addColorStop(0,'#06131cee');g.addColorStop(.54,'#0a162592');g.addColorStop(1,'#08172300')
   c.fillStyle=g;c.fillRect(0,base,w,toward-base)
  }
  shade(0,top+(short?98:131));shade(h,row-(short?82:140))
  const tint=this.snap||this.free?aqua:acid
  const cx=right-25,cy=top+23
  disk(c,cx,cy,23,glass,'#ffffff54',1);glyph(c,'close',cx,cy,22)
  region('exit',cx,cy,54,54)
  const index=decimal(this.index+1)
  round(c,left,top,41,45,7,tint)
  label(c,index,left+20.5,top+23,28,ink,800,'center',35,true)
  const az=azimuth(this.pose.yaw)
  const direction=['북','북동','동','남동','남','남서','서','북서'][Math.round(az/45)%8]
  const viewTitle=this.free?this.moved?'자유 촬영':vistas[this.index][this.preset].title:point.shot
  const lead=this.free?'자유 촬영    /    '+point.station+'역    ·    '+direction+' '+az+'°':'세 장의 서울    /    '+point.station+'역   ·   '+lengthLabel(s.distance)
  label(c,lead,left+53,top+8.5,13.5,tint,730,'left',right-left-115)
  label(c,viewTitle,left+53,top+34,short?22:24,milk,820,'left',right-left-115)
  if(this.free){
   const text=mobile?'다음 추천 구도':'Q   다음 추천 구도'
   round(c,left,top+58,163,40,18,glass,'#c7ddeb77')
   label(c,text,left+15,top+78,14.5,milk,760,'left',122)
   glyph(c,'arrow',left+143,top+78,17,aqua)
   region('cycle',left+81.5,top+78,163,47)
  }else if(!short)label(c,point.clue,left,top+67,16,milk,620,'left',right-left-42)
  if(!small){
   const state=this.free?'셔터로 PNG 저장':this.snap?'촬영 기록':this.hud.g.photoCount+' / 3  기록'
   label(c,state,cx-46,cy,16,milk,670,'right')
  }
  const msg=this.flash>0?this.shout:this.free?'셔터로 사진 저장':this.snap?this.replay?'촬영 기록':'새 사진을 기록했습니다':s.guide
  const spoken=viewTitle+' · '+msg+' · '+zoom.toFixed(1)+'배'
  if(spoken!==this.guideLabel){
   this.guideLabel=spoken
   this.controls.querySelector('output')!.textContent=spoken
  }
  if(this.snap){
   label(c,msg,center,row-48,17,tint,760,'center',w-44)
   const wid=Math.min(168,(right-left-18)*.5)
   for(const [i,key] of (['save','next'] as const).entries()){
    const x=center+(i?1:-1)*(wid/2+6)
    round(c,x-wid/2,row-24,wid,48,12,i?acid:glass,i?acid:'#ebf9ff77')
    const action=this.replay?'배지로 돌아가기':this.hud.g.photoCount>=3?'의뢰 마치기':'다음 단말로'
    label(c,i?action:'사진 저장',x,row,16.5,i?ink:milk,800,'center',wid-17)
    region(key,x,row,wid,52)
   }
  }else{
   if(this.free){
    if(this.flash>0||small){
     const h=short?row-58:row-78
     round(c,center-113,h-17,226,34,17,glass)
     label(c,msg,center,h,14.7,aqua,700,'center',206)
    }
   }else{
    // Full-height guide rails with a discreet optical centre.
    const u=Math.min(w*.157,h*.144),v=h*(short?.165:.235)
    c.lineJoin='round';c.lineCap='round'
    for(const i of [-1,1])for(const j of [-1,1]){
     const x=center+u*i,y=h*.5+v*j
     const p=[x-i*18,y,x,y,x,y-j*18]
     path(c,p,undefined,'#0c1a25ac',4,false)
     path(c,p,undefined,color,2.2,false)
    }
    disk(c,center,h*.5,3.2,color,'#0c172a96',1.5)
    const tx=center+s.x*w,ty=h*.5+s.y*h
    if(!s.centred&&s.visible){
     disk(c,tx,ty,13,'#07152057','#071520ad',4)
     disk(c,tx,ty,13,undefined,acid,2)
     disk(c,tx,ty,2.1,acid)
    }
    const hintY=short?row-52:row-77
    const aid=!s.centred
    const ht=short?30:38
    round(c,center-103,hintY-ht/2,206,ht,ht*.5,s.ready?acid:'#081421dc',s.ready?acid:'#d5f2ff46')
    if(aid){
     const turn=msg.includes('왼쪽')?Math.PI:msg.includes('아래')?Math.PI/2:msg.includes('위로')?-Math.PI/2:0
     c.save();c.translate(center-76,hintY);c.rotate(turn)
     glyph(c,'arrow',0,0,18,acid,2.5);c.restore()
    }else if(s.ready)glyph(c,'check',center-72,hintY,20,ink,2.6)
    label(c,msg,center+(s.ready||aid?8:0),hintY,short?14.7:16,s.ready?ink:color,790,'center',156)
   }
   // Large, individually keyboard-focusable hit areas follow safe insets.
   disk(c,center,row,short?31:36,'#071924bb',milk,2.1)
   disk(c,center,row,short?25:30,this.free?aqua:s.ready?acid:milk)
   glyph(c,'camera',center,row,short?23:27,ink,2.3)
   region('shot',center,row,72,72)
   const stride=Math.min(96,(right-left)*.216)
   for(const j of [-1,1]){
    const x=center+j*stride
    disk(c,x,row,23,glass,'#d7eaff75')
    glyph(c,j<0?'minus':'add',x,row,23,milk,2.5)
    region(j<0?'wide':'zoom',x,row,54,54)
   }
   const resetX=narrow?right-25:right-36
   disk(c,resetX,row,22,glass)
   glyph(c,'back',resetX,row,22)
   region('origin',resetX,row,53,53)
   label(c,zoom.toFixed(1)+'×',left+(narrow?0:8),row,23,milk,800,'left',narrow?54:97,true)
   if(!narrow&&!short)label(c,mobile?'드래그로 조준   ·   두 손가락으로 확대':'방향키로 조준   ·   + / − 확대   ·   E 촬영   ·   C 처음 구도',center,bottom+4,13.7,dim,650,'center',right-left)
   else if(narrow)label(c,mobile?'드래그로 조준   ·   두 손가락으로 확대':'방향키   ·   + / − 확대   ·   E 촬영',center,bottom+3,13.9,dim,620,'center',right-left)
  }
  for(const key of Object.keys(captions) as Button[]){
   this.controls.querySelector<HTMLElement>('[data-act="lens-'+key+'"]')!.hidden=!active.has(key)
  }
  c.restore()
 }
}
