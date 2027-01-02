import {AerialLens} from '../aerial'
import {stationAccess} from '../content'
import {clamp,dist,type Point} from '../math'
import type {Chart} from './chart'
import type {HUD} from './hud'
import {NORTH,stations} from './map'
import {action,iconBtn} from './panels'
import {acid,aqua,ink,milk,round,disk,label,measure,glyph,lengthLabel} from './paint'

type XY={x:number;y:number}
const keys=['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','KeyW','KeyA','KeyS','KeyD','KeyQ','KeyE','Equal','Minus','NumpadAdd','NumpadSubtract']
const pair=(touches:Map<number,XY>)=>{
 const [a,b]=touches.values()
 return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,d:Math.max(12,Math.hypot(a.x-b.x,a.y-b.y))}
}

export class AerialMap{
 private lens:AerialLens
 private panel=document.createElement('section')
 private touches=new Map<number,XY>()
 private pressed=new Set<string>()
 private hitStations:{x:number;y:number;id:number}[]=[]
 private dirty=true
 private moved=false
 private start:XY={x:0,y:0}
 private station=-1
 private preview?:Point[]
 private readonly menuLabel:string
 private get<T extends HTMLElement=HTMLElement>(selector:string){return this.panel.querySelector<T>(selector)!}
 constructor(private root:HTMLElement,private hud:HUD,private chart:Chart){
  this.lens=new AerialLens(hud.g.city,chart.center,innerWidth,innerHeight)
  this.panel.className='air-panel'
  this.panel.setAttribute('aria-label','테헤란로 항공뷰')
  this.panel.innerHTML=`
   <div class="air-field" role="region" aria-label="3D 항공 지도. 드래그하거나 방향키로 이동하고 지도를 눌러 목적지를 선택하세요."></div>
   <header>
    ${action('air-back','지도','left')}
    <div class="air-height"><strong>항공뷰</strong><span></span></div>
    ${action('resume','계속하기','play','resume')}
   </header>
   <div class="air-tools" role="group" aria-label="항공 카메라">
    <button type="button" data-act="air-north" title="지도 방향으로 정렬" aria-label="지도 방향으로 정렬"><b>N</b><i></i></button>
    ${iconBtn('air-turn','시점 회전 (Q · E)','back')}
    ${iconBtn('air-in','확대 (+)','add')}${iconBtn('air-out','축소 (−)','minus')}
    ${iconBtn('air-me','내 위치','target')}
   </div>
   <footer>
    <div class="air-location" hidden><output></output>${action('goto','안내 시작','arrow','primary')}</div>
    <div class="air-dock">
     ${action('air-all','전체','map')}
     ${[2,1,0].map(i=>action('air-'+i,stations[i][2])).join('')}
     ${action('air-tilt','수직 보기','layers')}
    </div>
    <div class="air-credit"><span>드래그로 이동 · 휠 또는 두 손가락으로 확대 · Q / E 회전</span>
    <a href="/credits.html#geo" target="_blank" rel="noopener">© OpenStreetMap contributors · 서울특별시 · Mapzen · USGS</a></div>
   </footer>`
  this.menuLabel=root.getAttribute('aria-label')??''
  root.classList.add('aerial')
  root.querySelector<HTMLElement>('.desk')!.hidden=true
  root.append(this.panel)
  root.setAttribute('aria-label','테헤란로 항공뷰')
  root.focus({preventScroll:true})
  hud.canvas.hidden=false
  if(chart.selection)this.info()
  const field=this.get('.air-field')
  field.addEventListener('contextmenu',e=>e.preventDefault())
  field.addEventListener('pointerdown',e=>{
   if(e.button!==0||this.touches.size>=2)return
   try{field.setPointerCapture(e.pointerId)}catch{return}
   const p={x:e.clientX,y:e.clientY}
   this.start=p
   this.moved=this.touches.size>0
   this.touches.set(e.pointerId,p)
  })
  field.addEventListener('pointermove',e=>{
   const old=this.touches.get(e.pointerId)
   if(!old)return
   const p={x:e.clientX,y:e.clientY}
   if(!this.moved&&Math.hypot(p.x-this.start.x,p.y-this.start.y)<5)return
   this.moved=true
   if(this.touches.size===2){
    const a=pair(this.touches)
    this.touches.set(e.pointerId,p)
    const b=pair(this.touches)
    this.lens.drag(a.x,a.y,b.x,b.y,b.d/a.d)
   }else{
    this.touches.set(e.pointerId,p)
    this.lens.drag(old.x,old.y,p.x,p.y)
   }
   this.station=-1
   this.dirty=true
  })
  field.addEventListener('pointerup',e=>{
   if(this.touches.delete(e.pointerId)&&!this.moved)this.pick(e.clientX,e.clientY)
  })
  for(const type of ['pointercancel','lostpointercapture'] as const)
   field.addEventListener(type,e=>this.touches.delete(e.pointerId))
  field.addEventListener('wheel',e=>{
   e.preventDefault()
   this.lens.drag(e.clientX,e.clientY,e.clientX,e.clientY,Math.exp(-clamp(e.deltaY,-180,180)*.002))
   this.dirty=true
  },{passive:false})
  window.addEventListener('keydown',this.down)
  window.addEventListener('keyup',this.up)
  window.addEventListener('blur',this.clear)
  this.frame(0)
 }
 private down=(e:KeyboardEvent)=>{
  if(e.metaKey||e.ctrlKey||e.altKey)return
  if(keys.includes(e.code)){e.preventDefault();this.pressed.add(e.code)}
  else if(!e.repeat&&e.code==='KeyT')this.action('tilt')
  else if(!e.repeat&&e.code==='Home')this.action('all')
 }
 private up=(e:KeyboardEvent)=>this.pressed.delete(e.code)
 private clear=()=>{this.touches.clear();this.pressed.clear()}
 dispose(){
  this.clear()
  window.removeEventListener('keydown',this.down)
  window.removeEventListener('keyup',this.up)
  window.removeEventListener('blur',this.clear)
  this.panel.remove()
  this.root.classList.remove('aerial')
  this.root.querySelector<HTMLElement>('.desk')!.hidden=false
  this.root.setAttribute('aria-label',this.menuLabel)
  this.hud.canvas.hidden=true
 }
 action(key:string){
  const lens=this.lens
  if(key==='all'){this.station=-1;lens.fit()}
  else if(key==='me'){this.station=-1;lens.visit(this.hud.g.player)}
  else if(key==='turn')lens.rotate(Math.PI/4)
  else if(key==='north')lens.rotate(-lens.heading)
  else if(key==='tilt')lens.pitch()
  else if(key==='in'||key==='out')lens.zoom(key==='in'?1.36:1/1.36)
  else if(/^[012]$/.test(key)){
   this.station=Number(key)
   const p=stationAccess[this.station]
   this.chart.select(p)
   lens.visit(p)
   this.info()
  }
  this.dirty=true
 }
 private info(){
  const p=this.chart.selection
  const g=this.hud.g
  this.preview=p?g.nav.route(g.player,p).map(([x,z])=>({x,z})):undefined
  this.get('.air-location').hidden=false
  this.get('[data-act=goto]').hidden=!p
  this.get('[data-act=goto]').title='자유 주행으로 안내 시작'
  this.get('output').textContent=p?p.name+' · '+lengthLabel(dist(g.player,p)):'점선 안쪽을 선택하세요'
 }
 private pick(x:number,y:number){
  const mark=this.hitStations.find(p=>Math.abs(p.x-x)<34&&Math.abs(p.y-y)<19)
  if(mark){this.action(String(mark.id));return}
  const p=this.lens.groundAt(x,y)
  if(!p)return
  this.chart.choose(p.x,p.z,this.lens.height/this.lens.altitude)
  this.station=stationAccess.findIndex(s=>s===this.chart.selection)
  this.info()
  this.overlay()
 }
 frame(dt:number){
  const l=this.lens
  if(this.pressed.size){
   const held=(a:string,b='')=>Number(this.pressed.has(a)||this.pressed.has(b))
   const h=held('ArrowRight','KeyD')-held('ArrowLeft','KeyA')
   const v=held('ArrowDown','KeyS')-held('ArrowUp','KeyW')
   const spin=held('KeyE')-held('KeyQ'),zoom=held('Equal','NumpadAdd')-held('Minus','NumpadSubtract')
   const step=l.altitude*dt*.61
   if(h||v){l.move(h*step,v*step);this.station=-1}
   if(spin)l.rotate(spin*dt*1.3)
   if(zoom)l.zoom(Math.exp(zoom*dt*1.15))
   this.dirty=true
  }
  if(l.width!==innerWidth||l.height!==innerHeight||dt===0){
   l.resize(innerWidth,innerHeight);this.dirty=true
  }
  if(!this.dirty)return
  this.hud.director.district.drawMap(l.camera)
  this.overlay()
  this.dirty=false
 }
 private overlay(){
  const l=this.lens,{width:w,height:h}=l,{g,canvas,c}=this.hud
  this.get('.air-height span').textContent='고도 '+Math.round(l.altitude).toLocaleString('ko-KR')+' m'
  this.get('.air-tools i').style.transform='rotate('+(NORTH-l.heading)+'rad)'
  this.get('[data-act=air-tilt] span').textContent=l.tilt?'수직 보기':'사선 보기'
  this.get('[data-act=air-tilt]').title='시점 변경 (T)'
  for(const b of this.panel.querySelectorAll<HTMLButtonElement>('.air-dock button')){
   const id=b.dataset.act
   b.classList.toggle('chosen',id==='air-all'?l.overview:this.station>=0&&id==='air-'+this.station)
  }
  c.save()
  c.setTransform(canvas.width/w,0,0,canvas.height/h,0,0)
  c.clearRect(0,0,w,h)
  const path=(points:Point[],fill:string,stroke:string,weight:number)=>{
   c.beginPath()
   let start=true
   for(const p of points){
    const {x,y,visible}=l.project(p)
    if(!visible){start=true;continue}
    if(start)c.moveTo(x,y)
    else c.lineTo(x,y)
    start=false
   }
   c.lineJoin='round';c.lineCap='round'
   c.strokeStyle=stroke;c.lineWidth=weight+2;c.stroke()
   c.strokeStyle=fill;c.lineWidth=weight;c.stroke()
  }
  // Project the navigable road corridor and the current route onto the terrain.
  const boundary:Point[]=[]
  for(let i=0;i<=64;i++){
   const a=Math.PI*(i/32-.5)
   boundary.push({x:(i<=32?1422:-1113)+300*Math.cos(a),z:300*Math.sin(a)})
  }
  boundary.push(boundary[0])
  c.setLineDash([6,7]);path(boundary,'#ffffffe0','#15273489',1);c.setLineDash([])
  path(this.preview??g.route.map(([x,z])=>({x,z})),this.preview||g.receiver?aqua:acid,'#15262cce',3)
  const here=l.project(g.player)
  const dest=this.chart.selection??g.target
  const pin=dest&&l.project(dest)
  const tools=this.get('.air-tools').getBoundingClientRect()
  const top=this.get('header').getBoundingClientRect().bottom+17
  const bottom=this.get('footer').getBoundingClientRect().top-17
  this.hitStations=[]
  for(const [id,[u,v,name]] of stations.entries()){
   const p=l.project({x:u,z:v})
   if(!p.visible||p.x<0||p.x>w||p.y<0||p.y>h)continue
   // Keep labels clear of the destination pin, other stations and the
   // actual toolbar bounds, including phone safe-area insets.
   const x=clamp(p.x,38,tools.left-40)
   const y=[-40,-66,36,61].map(offset=>p.y+offset).find(v=>
    v>=top&&v<=bottom&&
    !(pin?.visible&&Math.abs(x-pin.x)<45&&v>pin.y-47&&v<pin.y+27)&&
    !(here.visible&&Math.abs(x-here.x)<52&&Math.abs(v-here.y)<31)&&
    !this.hitStations.some(m=>Math.abs(x-m.x)<72&&Math.abs(v-m.y)<32))
   if(y===undefined||p.x-x>118)continue
   c.beginPath();c.moveTo(p.x,p.y);c.lineTo(x,y);c.strokeStyle='#142733';c.lineWidth=2;c.stroke()
   disk(c,p.x,p.y,4,milk,ink,1.4)
   round(c,x-34,y-13,68,26,13,'#0b1a24ee','#e3f1fa8c',1)
   disk(c,x-21,y,9,'#03935b');label(c,'2',x-21,y,12,milk,780,'center')
   label(c,name,x+10,y,13,milk,750,'center')
   this.hitStations.push({x,y,id})
  }
  if(here.visible){
   disk(c,here.x,here.y,13,'#00d6b545',milk,1.6)
   disk(c,here.x,here.y,6,'#00d6b5',ink,2)
  }
  if(dest&&pin?.visible){
   const p=pin
   disk(c,p.x,p.y,6,acid,ink,2)
   glyph(c,'solidpin',p.x,p.y-14,29,acid)
   const size=measure(c,dest.name,12,690)+16
   if(!this.chart.selection&&p.x>size/2&&p.x<tools.left-size/2&&p.y+22<bottom&&p.y>top&&
      !this.hitStations.some(m=>Math.abs(m.x-p.x)<size/2+38&&Math.abs(m.y-p.y-22)<28)){
    round(c,p.x-size/2,p.y+10,size,23,6,'#091620ed')
    label(c,dest.name,p.x,p.y+22,12,acid,690,'center')
   }
  }
  c.restore()
 }
}
