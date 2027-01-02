import './ui/shell.css'
import {Footpath} from './footpath'
import {City} from './city'
import {compileDrive} from './drive'
import {District} from './view/environment'
import {Director} from './view/director'
import {modelFor} from './view/residents'
import {model} from './view/assets'
import {guideModel} from './view/field-guide'
import {vehicleById} from './fleet'
import {loadFleet} from './view/cast'
import {cast217} from './view/crossing'
import {Game,DT} from './game'
import {frameSeconds} from './math'
import {Controls} from './controls'
import {Menu} from './ui/menu'
import {Mixer} from './sound'
import {HUD} from './ui/hud'
import {prepareInterior} from './view/passenger'
import {prepareDay} from './view/dawn'
import {Save} from './state'
import {avenueState,fittingState,fittingView,guideState} from './fitting'
const boot=document.querySelector<HTMLElement>('#boot')!
const progress=(label:string,percent:number)=>{
 const meter=boot.querySelector('output')
 if(meter)meter.textContent=percent+'%'
 const s=boot.querySelector('span')
 if(s)s.textContent=label
 boot.style.setProperty('--progress',String(percent/100))
}
async function get(path:string){
 const r=await fetch(path)
 if(!r.ok)throw new Error(path+' '+r.status)
 return r
}
const nextTask=()=>new Promise<void>(resolve=>setTimeout(resolve,0))
function recovery(message:string){
 boot.hidden=false
 const label=boot.querySelector('span')
 if(label)label.textContent=message
 const retry=boot.querySelector<HTMLElement>('.retry')
 if(retry)retry.hidden=false
 boot.querySelectorAll('output,.meter').forEach(el=>(el as HTMLElement).hidden=true)
}
async function start(){
 progress('도시와 차량을 준비하는 중',9)
 if(typeof WebAssembly==='undefined')throw Error('WebAssembly')
 const query=new URLSearchParams(window.location.search)
 const demo=vehicleById(query.get('vehicle'))
 const param=demo?'han-drive':query.get('episode')
 const fit=fittingView(param),direct=fit??param
 const episode=direct==='gt'?'gt':direct==='delivery'?'delivery':direct==='signal'?'signal':direct==='morning'
 const avenue=fit==='crosswalk'||fit==='street'||fit==='center-team'||fit==='yeoksam-team'
 const guest=fit==='crosswalk'?'pack':fit==='street'?'coat':fit==='center-team'?'utility':fit==='yeoksam-team'?'host':fit==='ss05'?'station':undefined
 const save=new Save(demo?'fleet':avenue?'avenue':fit==='ss05'?'ss05':fit?'fitting':episode)
 const fonts=Promise.all([document.fonts?.load('800 18px THRKR'),document.fonts?.load('italic 800 55px Barlow')])
 const vehicles=Promise.all([loadFleet(demo?.id==='scooter'),fit==='crosswalk'?model(modelFor('host')):undefined,guest?model(modelFor(guest)):undefined,fit==='ss05'?model(guideModel):undefined,direct==='rose'?model('isol-day'):undefined])
 const [data,traffic,ground,instance,saved,walk,horizon,canopies,venues,decks]=await Promise.all([
  get('/city/world.json').then(r=>r.json()),get('/city/cits.json').then(r=>r.json()),
  get('/city/ground.bin').then(r=>r.arrayBuffer()),compileDrive(),save.read(),get('/city/walk.bin').then(r=>r.arrayBuffer()),
  get('/city/horizon.bin').then(r=>r.arrayBuffer()),get('/city/woodland.bin').then(r=>r.arrayBuffer()),
  get('/city/venues.json').then(r=>r.json()),get('/city/decks.bin').then(r=>r.arrayBuffer())])
 progress('테헤란로 지형을 불러오는 중',38)
 const state=avenue?avenueState(saved.settings,fit,innerHeight>innerWidth):fit==='ss05'?guideState(saved.settings):fit?fittingState(saved.settings,fit==='drive'):saved
 const city=new City(data,traffic)
 if(demo){
  state.kind=demo.kind
  state.car={x:1344,z:city.lane(1344,2,true),yaw:city.avenueYaw(1344,true)}
  state.settings.paints[demo.kind]=0
  state.settings.crewVan=false
 }
 const canvas=document.querySelector<HTMLCanvasElement>('#game')!
 const district=new District(canvas,city)
 if(episode==='signal'&&state.dawn?.phase!=='signal'&&!state.dawn?.delivery||episode==='delivery'&&!state.dawn?.delivery){
  state.dawn=state.ticket=state.activity=undefined
 }
 if(episode==='gt'){
  state.dawn=state.ticket=state.activity=undefined
  state.kind=1
 }
 if(episode&&!state.dawn){
  state.mode='roam'
  state.stage=10
 }
 const game=new Game(city,instance,state,new Footpath(new Uint8Array(walk)),demo)
 if(avenue||fit==='walk'||fit==='drive'||fit==='ss05')game.firstMotion()
 if(demo)game.message(demo.name+' 시승','일시 정지 → 차고에서 다른 차량 선택',true)
 const controls=new Controls(document.querySelector<HTMLElement>('#ui')!)
 game.record=s=>save.write(s)
 if(episode&&episode!=='gt'&&!game.dawn.active){
  if(episode==='delivery')game.dawn.beginDelivery(game)
  else if(episode==='signal')game.dawn.beginSignal(game,true)
  else game.dawn.start(game)
 }
 district.detail(state.settings.quality)
 progress('건물과 도로를 배치하는 중',52)
 await nextTask()
 await Promise.all([district.build(ground,horizon,canopies,venues,decks),vehicles,fonts])
 if(game.dawn.active){
  progress('첫차와 아침 거리를 불러오는 중',77)
  if(game.dawn.line)prepareInterior()
  await Promise.all([prepareDay(),district.lighting.sunrise(),cast217()])
 }
 progress('신호와 차량을 연결하는 중',83)
 await nextTask()
 const director=new Director(district,game)
 const hud=new HUD(document.querySelector<HTMLCanvasElement>('#hud')!,game,director,controls)
 const audio=new Mixer(game)
 const menu=new Menu(document.querySelector<HTMLElement>('#menu')!,game,hud,audio,save,controls)
 const car=game.car
 const render=(orbit=0,h=2.32,back=5.97,pitch=.106)=>{
  game.camLook=orbit;game.camPitch=pitch-.106
  director.frame(0,true);hud.draw()
  return {...district.renderer.info.render}
 }
 const spawn=(x=1488,lane=2)=>{
  game.teleport(game.spawnAt(x,lane))
  game.updateRoute(true)
 }
 const resized=()=>{
  district.resize();hud.resize()
  if(menu.aerial||menu.camera||menu.screening||menu.open&&menu.page==='inspect'){menu.frame(0);return}
  director.frame(0,true);hud.draw()
 }
 window.addEventListener('resize',resized)
 progress('서울의 첫 장면을 그리는 중',94)
 await nextTask()
 render()
 canvas.addEventListener('webglcontextlost',e=>{
  e.preventDefault();game.save();menu.hold()
  if(!menu.open)menu.show('story')
  recovery('그래픽 연결이 끊겼습니다. 진행 상황을 저장했습니다.')
 })
 canvas.addEventListener('webglcontextrestored',()=>{
  boot.hidden=true
  resized()
 })
 window.addEventListener('pagehide',()=>game.save())
 let last=performance.now(),budget=0
 menu.resuming=()=>{last=performance.now();budget=0}
 document.addEventListener('visibilitychange',()=>{
  if(document.hidden){
   controls.clear();game.save();menu.hold()
   if(!menu.open&&game.driveStarted)menu.show('story')
   audio.pause(true)
  }else if(!menu.open)audio.pause(false)
 })
 window.addEventListener('blur',()=>{
  menu.camera?.clear()
  menu.hold()
  if(game.driveStarted&&!menu.open){controls.clear();menu.show('story')}
 })
 let endingRequested=false
 const raf=(now:number)=>{
  const elapsed=frameSeconds(now,last)
  last=Math.max(last,now)
  if(menu.open){menu.frame(elapsed);requestAnimationFrame(raf);return}
  budget+=elapsed
  while(budget>=DT){
   game.tick(controls.read(game.walking))
   budget-=DT
  }
  director.frame(elapsed);hud.draw();audio.sync()
  if(game.story&&game.state.stage>=7){
   if(!endingRequested){endingRequested=true;void cast217()}
   audio.preload()
  }
  if(game.viewfinder>=0)menu.lookout(game.viewfinder)
  else if(game.page==='ending'&&!game.training&&!game.state.settings.reduced)void menu.playEnding('ending')
  else if(game.page)menu.show(game.page)
  requestAnimationFrame(raf)
 }
 if(import.meta.env.DEV)Object.assign(window,{qa:{game,district,car,city,render,spawn,controls,director,hud,menu,audio}})
 progress('출발 준비 완료',100)
 boot.hidden=true
 if(query.get('view')==='aerial'&&!game.page&&!demo&&!param){
  menu.show('map')
  menu.act('aerial')
 }else if(direct==='groom'&&!game.page){
  menu.act('inspect-3')
  if(menu.studio?.spin)menu.act('spin')
  if(!game.state.settings.reduced)menu.act('pose-1')
  menu.studio?.hairView()
 }else if(direct==='isol'&&!game.page){
  menu.act('inspect-3')
  menu.act('face')
  menu.act('mood-2')
 }else if(direct==='rose'&&!game.page){
  menu.act('inspect-3')
  menu.act('outfit')
 }else if((direct==='driver'||direct==='hands')&&!game.page){
  menu.act('inspect-1')
  menu.act('seat')
  menu.act('cabin')
  if(direct==='hands')menu.act('wheel')
  else menu.studio?.driverPortrait()
 }else if(direct==='ev'&&!game.page)menu.act('inspect-0')
 else if(episode==='gt')menu.act('inspect-1')
 else if(game.dawn.active&&!game.dawn.signal&&!game.dawn.delivery)menu.show('story')
 requestAnimationFrame(raf)
}
start().catch(e=>{
 console.error(e)
 const problem=String(e?.message||e)
 recovery(/WebGL|context/i.test(problem)?'이 게임에는 WebGL 2가 필요합니다. 브라우저의 그래픽 가속을 확인해 주세요.':
  /wasm|WebAssembly/i.test(problem)?'차량 물리를 불러올 수 없습니다. WebAssembly를 지원하는 브라우저에서 열어 주세요.':
  '일부 게임 자료를 불러오지 못했습니다. 연결을 확인하고 다시 시도해 주세요.')
})

