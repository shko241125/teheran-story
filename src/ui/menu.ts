import type {Game} from '../game'
import type {Save} from '../state'
import type {Objective} from '../content'
import {stationAccess} from '../content'
import {colors} from '../drive'
import {dist} from '../math'
import type {Mixer} from '../sound'
import type {Controls,Tap} from '../controls'
import type {HUD} from './hud'
import {Chart} from './chart'
import {svg,lengthLabel} from './paint'
import {Studio} from '../view/studio'
import {tabs,action,iconBtn,mapPanel,summary,jobs,garage,collection,settings,guide,finale,inspect,gallery,type Page} from './panels'

const layouts={story:summary,map:mapPanel,jobs,garage,badges:collection,settings,help:guide}
export class Menu {
 open=false
 page:Page='story'
 chart?:Chart
 chosen?:Objective
 studio?:Studio
 galleryOpen=false
 private stage=0
 resuming=()=>{}
 constructor(readonly root:HTMLElement,readonly g:Game,readonly hud:HUD,readonly audio:Mixer,readonly save:Save,readonly controls:Controls){
  controls.onInteraction=()=>audio.gesture()
  controls.onTap=(key:Tap)=>this.tap(key)
  root.addEventListener('click',e=>{
   const button=(e.target as HTMLElement).closest<HTMLButtonElement>('[data-act]')
   if(!button||button.disabled)return
   this.audio.gesture()
   this.act(button.dataset.act!)
  })
  root.addEventListener('input',e=>{
   const slider=e.target as HTMLInputElement,key=slider.id
   if(key==='steer'||key==='volume'){
    const v=Number(slider.value)
    this.g.state.settings[key]=v/100
    const out=slider.parentElement!.querySelector('output')
    if(out)out.textContent=v+'%'
    this.audio.sync(true)
   }
  })
  root.addEventListener('change',()=>g.save())
  window.addEventListener('keydown',e=>{
   if(this.open&&e.code==='Tab'){
    const focus=[...root.querySelectorAll<HTMLElement>('button:not(:disabled),input,a[href]')]
    if(!focus.length)return
    const active=document.activeElement,x=focus.indexOf(active as HTMLElement)
    if(e.shiftKey&&x<=0){e.preventDefault();focus.at(-1)?.focus()}
    if(!e.shiftKey&&(x<0||x===focus.length-1)){e.preventDefault();focus[0].focus()}
   }
  })
 }
 private tap(key:Tap){
  if(key==='mute'){
   this.g.state.settings.sound=!this.g.state.settings.sound
   this.audio.gesture();this.audio.sync(true);this.g.save()
   if(this.open&&this.page==='settings')this.show('settings')
   return
  }
  if(key==='pause'){
   if(!this.open)this.show('story')
   else if(this.galleryOpen)this.show('inspect')
   else if(this.page==='inspect')this.show('garage')
   else if(this.page==='failed')this.act('retry')
   else if(this.page==='ending')this.act('after')
   else this.close()
  }else if(key==='map'&&!this.g.page){
   if(this.open&&this.page==='map')this.close()
   else this.show('map')
  }else if(!this.open)this.controls.taps.add(key)
  else if(key==='reset'&&this.page==='failed')this.act('retry')
 }
 show(page:Page){
  const g=this.g
  this.chart?.dispose();this.chart=undefined;this.chosen=undefined
  const prior=this.page
  this.page=g.page||page
  this.open=true;this.controls.paused=true;this.controls.clear();this.audio.pause(true)
  this.galleryOpen=false
  g.save()
  this.root.hidden=false
  this.hud.canvas.hidden=true
  this.root.classList.toggle('room',this.page==='inspect')
  this.root.classList.toggle('finale',!!g.page)
  if(prior==='inspect'&&this.page!=='inspect')this.hud.director.frame(0,true)
  if(g.page){
   this.root.innerHTML=finale(g)
  }else if(page==='inspect'){
   if(!this.studio)this.studio=new Studio(this.hud.director.district,this.g)
   this.root.innerHTML=inspect(g,this.stage)
   this.studio.select(this.stage)
   this.studio.control(this.root.querySelector('#turntable')!)
   this.studio.frame(.016)
  }else if(page!=='failed'&&page!=='ending'){
   const title=page==='map'?'테헤란로 지도':tabs.find(([a])=>a===page)![1]
   this.root.innerHTML=`<div class="desk ${page==='map'?'wide':''}">
   <header class="desk-top"><div class="brand">${svg('bolt',30)}<h1>테헤란로 <em>블랙아웃</em></h1></div>
   <div class="save ${this.save.available?'':'warn'}">${this.save.available?'이 기기에 저장됨':'저장 공간을 확인하세요'}</div>
   ${action('resume','계속하기','play','resume')}</header>
   <nav aria-label="게임 메뉴">${tabs.map(([k,n,icon])=>action('tab-'+k,n,icon,'',page===k)).join('')}</nav>
   <article class="page page-${page}" aria-label="${title}">${layouts[page](g)}</article>
   </div>`
   const nav=this.root.querySelector<HTMLElement>('nav .chosen')
   nav?.scrollIntoView?.({block:'nearest',inline:'center'})
   if(page==='map')this.mountMap()
  }
  this.root.focus({preventScroll:true})
 }
 private mountMap(){
  const g=this.g
  const chart=this.chart=new Chart(this.root.querySelector('#chart')!,this.hud.atlas,g)
  chart.onSelect=(p)=>{
   const text=this.root.querySelector<HTMLElement>('#pin')!
   this.chosen=p||undefined
   if(p){
    text.innerHTML=`<div><b></b><small>${g.story?'스토리 저장 후 자유 주행':'자유 주행 안내 시작'}</small></div>${action('goto','안내 시작','arrow','primary')}`
    text.querySelector('b')!.textContent=p.name+' · '+lengthLabel(dist(g.player,p))
   }else text.innerHTML='<b>이동 가능 구역 밖입니다</b><small>점선 안쪽을 선택하세요.</small>'
  }
 }
 close(){
  this.chart?.dispose();this.chart=undefined
  this.open=false;this.root.hidden=true;this.root.replaceChildren()
  this.controls.paused=false;this.controls.clear()
  this.audio.pause(false)
  this.hud.canvas.hidden=false
  this.g.updateRoute(true);this.g.save()
  this.hud.director.frame(0,true);this.hud.draw();this.resuming()
 }
 act(key:string){
  const g=this.g,s=g.state.settings
  const [op,str]=key.split('-'),index=Number(str)
  if(op==='tab'){this.show(str as Page);return}
  if(op==='plus'||op==='minus'){this.chart?.magnify(op==='plus'?1.48:1/1.48);return}
  if(op==='me'){this.chart?.follow();return}
  if(op==='fit'){this.chart?.overview();return}
  if(op==='station'){this.chart?.select(stationAccess[index]);return}
  if(op==='quality'||op==='view'){
   s[op]=index
   if(op==='quality')this.hud.director.district.detail(index)
   this.show('settings');return
  }
  if(op==='sound'||op==='music'||op==='reduced'||op==='assist'||op==='ghost'){
   const scroll=this.root.querySelector('.page')?.scrollTop||0
   s[op]=!s[op];this.audio.gesture();this.audio.sync(true)
   this.show('settings')
   this.root.querySelector('.page')!.scrollTop=scroll
   return
  }
  if(op==='inspect'){this.stage=index;this.show('inspect');return}
  if(op==='side'||op==='avenue'){g.state.choice=op;this.show('failed');return}
  if(this.page==='inspect'){this.inspectAction(op,index);return}
  switch(op){
   case 'reset':case 'retry':g.reset();break
   case 'after':if(g.training)g.mode(false);else g.page='';break
   case 'drill':g.sideJob('drill',index);break
   case 'resume':break
   case 'roam':case 'clear':g.mode(false);break
   case 'story':g.mode(true);break
   case 'drive':if(!g.change(index))return;break
   case 'goto':if(this.chosen)g.setMarker(this.chosen);break
   case 'chips':case 'sprint':g.sideJob(op);break
   case 'park':g.sideJob('park',index);break
   default:return
  }
  this.close()
 }
 private inspectAction(op:string,index:number){
  const view=this.studio!,g=this.g
  const toggle=(act:string,on:boolean,name?:string)=>{
   const btn=this.root.querySelector<HTMLButtonElement>('[data-act="'+act+'"]')!
   btn.classList.toggle('chosen',on)
   if(name)btn.querySelector('span')!.textContent=name
  }
  if(op==='doors'){view.doors=!view.doors;toggle(op,view.doors,view.doors?'문 닫기':'문 열기')}
  if(op==='cabin'){view.interior();toggle(op,view.cabin,view.cabin?'외관 보기':'실내 보기');toggle('spin',view.spin)}
  if(op==='in'||op==='out')view.adjustZoom(op==='in'?1.24:.81)
  if(op==='spin'){view.spin=!view.spin;toggle(op,view.spin)}
  if(op==='pose'){
   const list=['Idle','Walk','Run','Repair']
   view.animate(list[index]);list.forEach((_,i)=>toggle('pose-'+i,index===i))
  }
  if(op==='paint'){
   g.state.settings.paints[this.stage]=index;g.save()
   this.root.querySelector('.colors small')!.textContent=colors[index].name
   colors.forEach((_,i)=>toggle('paint-'+i,i===index))
  }
  if(op==='gallery'||op==='photo'){
   this.galleryOpen=true;this.root.innerHTML=gallery(this.stage,index||0)
  }
  if(op==='return')this.show('inspect')
 }
 frame(dt:number){
  if(this.page==='inspect'&&!this.galleryOpen)this.studio?.frame(dt)
 }
}
