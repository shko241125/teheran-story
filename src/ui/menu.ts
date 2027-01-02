import type {Game} from '../game'
import type {Save} from '../state'
import {duration,passage} from '../coda'
import type {Objective} from '../content'
import {stationAccess} from '../content'
import {colors} from '../drive'
import {dist} from '../math'
import type {Mixer} from '../sound'
import type {Controls,Tap} from '../controls'
import type {HUD} from './hud'
import {Chart} from './chart'
import {AerialMap} from './aerial'
import {svg,lengthLabel} from './paint'
import {Viewfinder} from './viewfinder'
import {prepareInterior} from '../view/passenger'
import {saveInvitation} from './invitation'
import {takesIsol} from '../view/dispatch'
import {cache,model} from '../view/assets'
import {Studio} from '../view/studio'
import {tabs,action,iconBtn,mapPanel,summary,jobs,line,garage,collection,settings,guide,finale,inspect,gallery,type Page} from './panels'

type Showing={back:'ending'|'badges';ready:boolean;t:number;paused:boolean;said:string}
const layouts={story:summary,map:mapPanel,jobs,line,garage,badges:collection,settings,help:guide}
export class Menu {
 open=false
 page:Page='story'
 aerial?:AerialMap
 chart?:Chart
 chosen?:Objective
 studio?:Studio
 galleryOpen=false
 screening?:Showing
 camera?:Viewfinder
 private roomLayout?:ResizeObserver
 private stage=0
 private explanations=false
 resuming=()=>{}
 constructor(readonly root:HTMLElement,readonly g:Game,readonly hud:HUD,readonly audio:Mixer,readonly save:Save,readonly controls:Controls){
  document.addEventListener('fullscreenchange',()=>this.syncScreenButton())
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
   if(this.screening&&e.code==='Space'&&!e.repeat&&!e.altKey&&!e.metaKey&&!e.ctrlKey){
    e.preventDefault()
    this.act('hold');return
   }
   if(this.open&&this.page==='inspect'&&!this.galleryOpen&&this.studio&&!e.ctrlKey&&!e.altKey&&!e.metaKey){
    if(this.stage===3&&this.studio.portrait&&(e.code==='KeyI'||e.code==='KeyK')){
     e.preventDefault()
     if(!e.repeat)this.act(e.code==='KeyI'?'shade':'detail')
     return
    }
    if(this.stage===3&&e.code==='KeyT'){
     e.preventDefault()
     if(!e.repeat)this.act('outfit')
     return
    }
    const dir=['ArrowLeft','ArrowUp','ArrowRight','ArrowDown'].indexOf(e.code)
    if(this.studio.portrait&&(dir>=0&&e.shiftKey||e.code==='Home')){
     e.preventDefault()
     this.studio.directGaze(dir===0?-1:dir===2?1:0,dir===1?1:dir===3?-1:0)
     return
    }
    if(this.studio.seated){
     if(dir>=0&&dir<3){e.preventDefault();if(!e.repeat)this.act('turn-'+dir);return}
    }else if(dir>=0){
     e.preventDefault()
     this.studio.orbit([-.12,0,.12,0][dir],[0,.08,0,-.08][dir])
     root.querySelector('[data-act="spin"]')?.classList.remove('chosen')
     return
    }
   }
   if(this.open&&e.code==='Tab'){
    const focus=[...root.querySelectorAll<HTMLElement>('button:not(:disabled),input,a[href]')].filter(el=>el.getClientRects().length>0)
    if(!focus.length)return
    const active=document.activeElement,x=focus.indexOf(active as HTMLElement)
    if(e.shiftKey&&x<=0){e.preventDefault();focus.at(-1)?.focus()}
    if(!e.shiftKey&&(x<0||x===focus.length-1)){e.preventDefault();focus[0].focus()}
   }
  })
 }
 private tap(key:Tap){
  if(this.chart&&(key==='camera'||this.aerial&&(key==='pause'||key==='map'))){
   this.act(this.aerial?'air-back':'aerial')
   return
  }
  if(key==='mute'){
   this.g.state.settings.sound=!this.g.state.settings.sound
   this.audio.gesture();this.audio.sync(true);this.g.save()
   if(this.open&&!this.camera&&!this.screening&&this.page==='settings')this.show('settings')
   return
  }
  if(this.camera){
   if(key==='pause'||key==='map')this.camera.action('exit')
   if(key==='use')this.camera.action('shot')
   if(key==='camera')this.camera.action('origin')
   if(key==='route')this.camera.action('cycle')
   return
  }
  if(this.screening){
   if(key==='pause'||key==='use')this.act('skip')
   return
  }
  if(!this.open&&key==='camera'&&(this.g.dawn.signal?.stage==='done'||this.g.dawn.phase==='toast'&&this.g.dawn.delivery?.complete&&this.g.dawn.elapsed>8.63)){
   saveInvitation(this.hud.director)
   return
  }
  if(this.open&&this.page==='inspect'&&this.stage===3){
   if(key==='camera'){this.act('face');return}
   if(key==='use'){this.show('story');return}
   const mood=['wing','shop','bell'].indexOf(key)
   if(mood>=0){
    if(!this.studio?.portrait)this.act('face')
    this.act('mood-'+mood);return
   }
   if(key==='route'){
    const active=this.root.querySelector<HTMLElement>('[data-act^="pose-"].chosen')
    this.act('pose-'+((Number(active?.dataset.act?.slice(5)??0)+1)%4))
    return
   }
  }
  if(this.open&&this.page==='inspect'&&this.stage<3&&!this.galleryOpen){
   if(this.stage===1&&key==='use'){this.act('launchgt');return}
   if(this.stage===1&&key==='route'){this.act('aero');return}
   if(key==='camera'){this.act('cabin');return}
   if(key==='enter'){this.act('seat');return}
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
 lookout(index:number,replay=false,free=false){
  if(free&&(!replay||this.g.photoCount<3))return
  if(this.camera||!Number.isInteger(index)||index<0||index>2||this.g.page)return
  if(replay?!this.g.state.photos[index]:this.g.viewfinder!==index)return
  this.open=true;this.controls.paused=true;this.controls.clear()
  this.g.save()
  this.audio.pause(true)
  this.camera=new Viewfinder(this.root,this.hud,index,replay,()=>{
   this.camera?.dispose();this.camera=undefined
   if(replay){this.hud.director.frame(0,true);this.show('badges')}
   else this.close()
  },free)
 }
 private syncScreenButton(){
  const button=this.root.querySelector<HTMLButtonElement>('[data-act="fullscreen"]')
  if(!button)return
  button.hidden=!document.fullscreenEnabled
  button.querySelector('span')!.textContent=document.fullscreenElement?'전체 화면 종료':'전체 화면'
 }
 private async toggleScreen(){
  if(!document.fullscreenEnabled)return
  const status=this.root.querySelector<HTMLElement>('.screen-status')!
  status.textContent=''
  try{
   if(document.fullscreenElement)await document.exitFullscreen()
   else await document.documentElement.requestFullscreen()
  }catch{
   status.textContent='브라우저에서 전체 화면 전환을 허용하지 않았습니다.'
  }
 }
 private syncExplanations(){
  const page=this.root.querySelector('.page-settings')!
  page.classList.toggle('explained',this.explanations)
  const button=page.querySelector('[data-act="explain"]')!
  button.setAttribute('aria-expanded',String(this.explanations))
  button.querySelector('span')!.textContent=this.explanations?'설명 닫기':'설명 보기'
 }
 show(page:Page){
  const g=this.g
  this.aerial?.dispose();this.aerial=undefined
  this.roomLayout?.disconnect();this.roomLayout=undefined
  this.chart?.dispose();this.chart=undefined;this.chosen=undefined
  // Rebuilding an option must not reset a short screen to the first row.
  const refresh=this.open&&page==='settings'&&this.page==='settings'
  const scroll=refresh?this.root.querySelector('.page-settings')?.scrollTop:0
  const focus=refresh?document.activeElement?.closest<HTMLElement>('[data-act]')?.dataset.act:undefined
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
   const vehicle=this.studio.cars[this.stage]
   if(vehicle&&!vehicle.door)this.root.querySelector('[data-act="doors"]')?.remove()
   if(vehicle&&!vehicle.visual.getObjectByName('Aerofoil'))this.root.querySelector('[data-act="aero"]')?.remove()
   const area=this.root.querySelector<HTMLElement>('#turntable')!
   this.studio.control(area)
   const spin=this.root.querySelector('[data-act="spin"]')!
   spin.classList.toggle('chosen',this.studio.spin)
   area.addEventListener('pointerdown',()=>spin.classList.remove('chosen'))
   if(this.stage===3)this.measureRoom(this.studio)
   this.studio.frame(.016)
  }else if(page!=='failed'&&page!=='ending'){
   const title=page==='map'?'테헤란로 지도':page==='line'?'217번 노선표':tabs.find(([a])=>a===page)![1]
   this.root.innerHTML=`<div class="desk ${page==='map'?'wide':''}">
   <header class="desk-top"><div class="brand">${svg('bolt',30)}<h1>테헤란로 <em>블랙아웃</em></h1></div>
   <div class="save ${this.save.available?'':'warn'}">${this.save.available?'이 기기에 저장됨':'저장 공간을 확인하세요'}</div>
   ${action('resume','계속하기','play','resume')}</header>
   <nav aria-label="게임 메뉴">${tabs.map(([k,n,icon])=>action('tab-'+k,n,icon,'',page===k||page==='line'&&k==='jobs')).join('')}</nav>
   <article class="page page-${page}" aria-label="${title}">${layouts[page](g)}</article>
   </div>`
   const nav=this.root.querySelector<HTMLElement>('nav .chosen')
   nav?.scrollIntoView?.({block:'nearest',inline:'center'})
   if(page==='settings'){
    this.syncScreenButton()
    this.syncExplanations()
    this.root.querySelector('.page-settings')!.scrollTop=scroll||0
    if(focus){
     const button=this.root.querySelector<HTMLButtonElement>(`[data-act="${focus}"]`)
     if(button){button.focus({preventScroll:true});return}
    }
   }
   if(page==='map')this.mountMap()
   if(page==='line')prepareInterior()
  }
  this.root.focus({preventScroll:true})
 }
 // Measure only when the controls change, never inside the render loop.
 private measureRoom(studio:Studio){
  const top=this.root.querySelector('.face-controls')!
  const line=this.root.querySelector<HTMLElement>('.transmission')!
  const poses=this.root.querySelector('.studio-tools')!
  const measure=()=>{
   const w=this.root.clientWidth,h=this.root.clientHeight
   if(!w||!h)return
   const rail=w>h&&h<=510
   const start=rail?8:top.getBoundingClientRect().bottom+8
   const end=!line.hidden&&!rail?line:poses
   studio.stageBounds=w<=740||rail?{
    top:start/h,bottom:(end.getBoundingClientRect().top-8)/h,
    center:rail&&w<=740 ? .56 : .5
   }:undefined
  }
  measure()
  this.roomLayout=new ResizeObserver(measure)
  for(const el of [this.root,top,line,poses])this.roomLayout.observe(el)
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
  this.aerial?.dispose();this.aerial=undefined
  this.roomLayout?.disconnect();this.roomLayout=undefined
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
  if(this.camera){
   if(op==='lens')this.camera.action(str)
   return
  }
  if(op==='photo'||op==='vista'){this.lookout(index,true,op==='vista');return}
  if(this.screening){
   if(op==='skip')this.exitFilm()
   if(op==='hold')this.hold(!this.screening.paused)
   return
  }
  if(op==='replay'){
   if(!g.training&&g.state.badges.includes('clear'))void this.playEnding(g.page==='ending'?'ending':'badges')
   return
  }
  if(op==='aerial'&&this.chart&&!this.aerial){
   this.aerial=new AerialMap(this.root,this.hud,this.chart)
   return
  }
  if(op==='air'&&this.aerial){
   if(str==='back'){
    this.aerial.dispose();this.aerial=undefined
    this.hud.director.frame(0,true)
    this.chart?.size()
    this.root.querySelector<HTMLButtonElement>('[data-act=aerial]')?.focus({preventScroll:true})
   }else this.aerial.action(str)
   return
  }
  if(op==='tab'){this.show(str as Page);return}
  if(op==='plus'||op==='minus'){this.chart?.magnify(op==='plus'?1.48:1/1.48);return}
  if(op==='me'){this.chart?.follow();return}
  if(op==='fit'){this.chart?.overview();return}
  if(op==='station'){this.chart?.select(stationAccess[index]);return}
  if(op==='fullscreen'){void this.toggleScreen();return}
  if(op==='explain'){this.explanations=!this.explanations;this.syncExplanations();return}
  if(op==='pad'&&(index===0||index===1)){
   s.pedals=index===1
   this.show('settings')
   return
  }
  if(op==='quality'||op==='view'){
   s[op]=index
   if(op==='quality')this.hud.director.district.detail(index)
   this.show('settings');return
  }
  if(op==='sound'||op==='music'||op==='reduced'||op==='assist'||op==='signals'||op==='ghost'){
   s[op]=!s[op];this.audio.gesture();this.audio.sync(true)
   this.show('settings')
   return
  }
  if(op==='crew'&&g.state.badges.includes('pair')){
   s.crewVan=!s.crewVan;g.save()
   if(s.crewVan){this.stage=2;this.show('inspect')}
   else this.show('garage')
   return
  }
  if(op==='inspect'){this.stage=index;this.show('inspect');return}
  if(op==='side'||op==='avenue'||op==='reply'){g.state.choice=op;this.show('failed');return}
  if(this.page==='inspect'){this.inspectAction(op,index);return}
  switch(op){
   case 'reset':case 'retry':g.reset();break
   case 'after':if(g.training)g.mode(false);else g.page='';break
   case 'drill':g.sideJob('drill',index);break
   case 'morning':if(!g.dawn.start(g))return;break
   case 'delivery':if(!g.dawn.delivery)g.dawn.beginDelivery(g);break
   case 'freshcoffee':g.dawn.beginDelivery(g);break
   case 'signal':if(!g.dawn.signal&&!g.dawn.beginSignal(g))return;break
   case 'ride':if(!g.takeBus(index))return;break
   case 'resume':break
   case 'roam':case 'clear':g.mode(false);break
   case 'story':g.mode(true);break
   case 'drive':if(!g.change(index))return;break
   case 'goto':if(this.chosen)g.setMarker(this.chosen);break
   case 'survey':case 'chips':case 'sprint':g.sideJob(op);break
   case 'park':g.sideJob('park',index);break
   default:return
  }
  this.close()
 }
 private inspectAction(op:string,index:number){
  const view=this.studio!,g=this.g
  if(op==='gallery'||op==='angle'){
   this.galleryOpen=true
   this.root.innerHTML=gallery(this.stage,index||0,g.state.settings.crewVan)
   return
  }
  const toggle=(act:string,on:boolean,name?:string)=>{
   const btn=this.root.querySelector<HTMLButtonElement>('[data-act="'+act+'"]')!
   btn.classList.toggle('chosen',on)
   if(name)btn.querySelector('span')!.textContent=name
  }
  const tools=this.root.querySelector<HTMLElement>('.seat-controls>div')
  const pilot=()=>{
   toggle('wheel',view.rim||view.handView,view.canInspectHands?
    view.handView?'얼굴 보기':'손 보기':view.rim?'외관 보기':'휠 보기')
   toggle('seat',view.seated,view.seated?'이솔 하차':'이솔 탑승')
   if(tools)tools.hidden=!view.seated
   for(let i=0;i<3;i++)toggle('turn-'+i,view.steering===i-1)
   toggle('cabin',view.cabin,view.cabin?'외관 보기':view.seated?'조수석 보기':'실내 보기')
   toggle('spin',view.spin)
  }
  if(this.stage===1&&op==='launchgt'&&!g.garageLocked){
   if(g.story||g.challenge)g.mode(false)
   g.change(1);g.firstMotion()
   g.sideJob('sprint')
   g.message('바람의 기록','출발선부터 80 km/h 이상으로 3초 · 선릉을 지나 감속',true,6.3)
   this.close();return
  }
  if(this.stage===1&&op==='aero'&&this.root.querySelector('[data-act="aero"]')){
   view.spoiler();pilot()
   toggle('aero',view.wing,view.wing?'접기':'스포일러')
  }
  if(op==='outfit'&&this.stage===3){
   if(!cache.has('isol-day')){
    const button=this.root.querySelector<HTMLButtonElement>('[data-act="outfit"]')!
    if(button.disabled)return
    button.disabled=true
    toggle(op,false,'준비 중')
    void model('isol-day').then(()=>{
     if(!button.isConnected)return
     button.disabled=false
     this.inspectAction(op,0)
    }).catch(()=>{
     if(!button.isConnected)return
     button.disabled=false
     toggle(op,false,'다시 시도')
    })
    return
   }
   const {portrait,mood,spin,horizontal,elevation,zoom,focus}=view
   const pose=this.root.querySelector<HTMLElement>('[data-act^="pose-"].chosen')
   const active=Number(pose?.dataset.act?.slice(5)??0)
   const day=!view.offDuty
   view.select(3,day)
   toggle('shade',false,'그늘')
   if(portrait){
    view.mood=mood
    this.inspectAction('face',0)
   }else this.inspectAction('pose',active)
   if(!focus)Object.assign(view,{horizontal,elevation,zoom,spin})
   this.root.querySelector('.studio-hd small')!.textContent=day?'아침 운동':'낮게 묶은 머리'
   toggle('spin',view.spin)
   toggle('pose-3',active===3,day?'인사':'수리')
   toggle(op,day,day?'새 모델':'기존 모델')
  }
  if(op==='wheel'){view.wheel();pilot()}
  const focusButton=()=>{
   const button=this.root.querySelector<HTMLButtonElement>('[data-act="detail"]')!
   button.hidden=!view.portrait||view.offDuty
   toggle('detail',view.focus!==0,['눈가 확대','턱선 보기','머리 보기','기본 구도'][view.focus])
  }
  if(op==='detail'&&view.portrait&&!view.offDuty){
   view.detail();focusButton();toggle('spin',false)
  }
  if(op==='face'){
   view.face()
   focusButton()
   this.root.querySelector<HTMLElement>('.transmission')!.hidden=!view.portrait
   if(view.portrait)this.inspectAction('mood',view.mood)
   toggle('face',view.portrait,view.portrait?'전신 보기':'표정 보기')
   if(tools)tools.hidden=!view.portrait
   for(let j=0;j<4;j++)toggle('pose-'+j,j===0)
   toggle('spin',view.spin)
  }
  if(op==='shade'&&view.portrait){
   view.shade=!view.shade
   toggle('shade',view.shade,view.shade?'햇빛':'그늘')
  }
  if(op==='mood'){
   view.speak(index)
   const take=takesIsol[index]
   this.root.querySelector('.transmission small')!.textContent=take.place+' · 화면을 눌러 시선 이동'
   this.root.querySelector('.transmission p')!.textContent=take.text
   for(let j=0;j<takesIsol.length;j++)toggle('mood-'+j,j===index)
  }
  if(op==='seat'&&tools){view.passenger();pilot()}
  if(op==='turn'&&tools){view.aim(index-1);pilot()}
  if(op==='doors'&&view.cars[this.stage]?.door){view.doors=!view.doors;toggle(op,view.doors,view.doors?'문 닫기':'문 열기')}
  if(op==='cabin'){view.interior();if(tools)pilot()}
  if(op==='in'||op==='out')view.adjustZoom(op==='in'?1.24:.81)
  if(op==='spin'){view.spin=!view.spin;toggle(op,view.spin)}
  if(op==='pose'){
   if(view.portrait)this.inspectAction('face',0)
   const list=['Idle','Walk','Run',view.offDuty?'Salute':'Repair']
   view.animate(list[index]);list.forEach((_,i)=>toggle('pose-'+i,index===i))
  }
  if(op==='standard'&&this.stage===2){
   g.state.settings.crewVan=false;g.save();this.show('inspect');return
  }
  if(op==='paint'){
   g.state.settings.paints[this.stage]=index;g.save()
   this.root.querySelector('.colors small')!.textContent=colors[index].name
   colors.forEach((_,i)=>toggle('paint-'+i,i===index))
  }
  if(op==='return')this.show('inspect')
 }
 async playEnding(back:Showing['back']){
  if(this.screening)return
  const state:Showing={back,t:0,paused:document.hidden,ready:false,said:''}
  this.screening=state;this.open=true;this.page=back
  this.controls.paused=true;this.controls.clear()
  this.g.save();this.audio.pause(true);this.audio.preload()
  this.hud.canvas.hidden=true
  const root=this.root
  root.hidden=false
  root.classList.remove('finale','room');root.classList.add('screening')
  root.innerHTML=`<div class="film-wait" role="status">역삼역 장면을 준비하고 있습니다</div>
   <div class="film-tools">${iconBtn('hold','일시 정지','pause')}${action('skip','건너뛰기','arrow')}</div>
   <div class="film-lines" aria-live="polite" aria-atomic="true"></div>`
  root.focus({preventScroll:true})
  let ok=false
  try{ok=await this.hud.director.prepareEnding()}catch(e){console.warn('장면 로드 실패',e)}
  if(this.screening!==state)return
  if(!ok){this.exitFilm(true);return}
  this.hud.canvas.hidden=false
  root.querySelector('.film-wait')?.remove()
  state.ready=true
  this.hold(state.paused)
  this.frame(0)
 }
 hold(value=true){
  const scene=this.screening
  if(!scene)return
  scene.paused=value
  if(value)this.audio.pause(true)
  else if(scene.ready)this.audio.film(scene.t)
  const button=this.root.querySelector<HTMLButtonElement>('[data-act="hold"]')!
  button.innerHTML=svg(value?'play':'pause',22)
  button.title=value?'재생':'일시 정지'
  button.setAttribute('aria-label',button.title)
  this.root.classList.toggle('held',value)
 }
 private exitFilm(failed=false){
  const state=this.screening
  if(!state)return
  this.screening=undefined
  this.audio.endFilm()
  this.root.classList.remove('screening','held')
  this.hud.director.film?.stop()
  this.hud.director.frame(0,true)
  this.hud.draw()
  this.show(state.back)
  if(failed){
   const retry=this.root.querySelector('[data-act="replay"]')
   retry?.parentElement?.insertAdjacentHTML('beforebegin','<p role="status">영상 자료를 불러오지 못했습니다. 진행 상황은 저장됐습니다. 다시 보기를 눌러 재시도하세요.</p>')
  }
 }
 frame(dt:number){
  if(this.aerial){this.aerial.frame(dt);return}
  if(this.camera){this.camera.frame(dt);return}
  const scene=this.screening
  if(scene){
   if(!scene.ready||scene.paused&&dt>0)return
   scene.t+=dt
   if(scene.t>=duration){this.exitFilm();return}
   this.hud.director.film!.render(scene.t)
   this.hud.subtitles(scene.t)
   if(!scene.paused)this.audio.film(scene.t)
   const subtitle=passage(scene.t,this.g.sampled)
   const text=subtitle?subtitle[2]+' · '+subtitle[3]:''
   if(scene.said!==text){
    scene.said=text
    this.root.querySelector('.film-lines')!.textContent=text
   }
   return
  }
  if(this.page==='inspect'&&!this.galleryOpen)this.studio?.frame(dt)
 }
}
