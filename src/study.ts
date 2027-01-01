import * as T from 'three'
import {clamp,frameSeconds} from './math'
import {cache,model} from './view/assets'
import {rimTilt} from './view/road-pack'
import {steeringStudy} from './view/motion-study'
import {castList,equip,equipped,outfits,playable} from './view/wardrobe'
import {saveJacket} from './view/activewear'
import {Studio} from './view/studio'

import {vehicleById} from './fleet'
const get=<E extends HTMLElement=HTMLElement>(s:string)=>document.querySelector<E>(s)!
const buttons=(s:string)=>Array.from(document.querySelectorAll<HTMLButtonElement>(s))
const canvas=get<HTMLCanvasElement>('#subject'),loading=get('#loading')
const zoom=get<HTMLInputElement>('.zoom input'),height=get<HTMLInputElement>('.scale input')
const tabs=buttons('nav button'),lights=buttons('.light button')
const clips=['Idle','Walk','Run','Repair']
const walk=['대기','걷기','달리기','수리','급전환','급정지']
const steer=['좌회전','정면','우회전']
// Frame heights in metres. Change the lens instead of pushing the camera
// through the face or the headrest. In the hand view follow the wrist after IK.
const shots=[
 {target:[0,1.572,-.01],h:-2.88,v:.063,d:.75,span:.394,width:.68,pan:.15,choices:['기본','미소','집중','대화'],tip:'화면을 누르면 시선이 따라옵니다.'},
 {target:[0,.86,0],h:-2.79,v:.025,d:2.73,span:2.12,width:.44,pan:.81,choices:walk,tip:'걷기와 달리기를 선택하고 화면을 돌려 자세를 살펴보세요.'},
 {target:[0,1.456,.084],h:-.32,v:.16,d:.72,span:.644,width:.56,pan:.23,choices:walk,tip:'화면을 돌려 머리 모양을 살펴보세요.'},
 {target:[-.018,1.51,.049],h:-.85,v:.16,d:.49,span:.208,width:.84,pan:.13,choices:walk,tip:'귓불 아래부터 옷깃까지 돌려 보세요.'},
 {target:[-.36,.943,.315],h:1.865,v:.16,d:.59,span:.434,width:1.16,pan:.18,choices:[...steer,'가속','제동'],tip:'조향과 가속, 제동에 따른 자세를 살펴보세요.'},
 {target:[-.007,.005,-.047],h:.85,v:.46,d:.397,span:.242,width:1.17,pan:.078,choices:[...steer,'연속'],tip:'연속을 누른 뒤 조향 중에 멈춰 양팔과 손목을 비교하세요.'}
]
const flexAngles=[45,75,90,105,120,135]
const flexShot={target:[0,1.153,-.096],h:-1.77,v:.058,d:1.48,span:.84,width:.89,pan:.45}
const jacketShot={target:[0,1.354,-.054],h:-2.52,v:.032,d:1.33,span:.91,width:.82,pan:.41}
const jacketMoves=['대기','걷기','달리기','질주','급정지']
const sprintShot={target:[0,1.199,-.063],h:-1.87,v:.042,d:1.82,span:1.02,width:1.18,pan:.46}
const backShot={target:[0,1.211,.036],h:-.12,v:.061,d:1.42,span:.84,width:.84,pan:.45}
const armShot={target:[-.36,.722,-.18],h:.61,v:.43,d:.535,span:.655,width:1.36,pan:.23}
const mark=(b:HTMLElement,active:boolean)=>b.setAttribute('aria-pressed',String(active))
function error(reason:unknown){
 console.error(reason)
 loading.textContent='모델을 열 수 없습니다. 연결과 WebGL 2 지원을 확인해 주세요.'
 const retry=document.createElement('a')
 retry.href=location.href;retry.textContent='다시 불러오기';retry.onclick=e=>{e.preventDefault();location.reload()}
 const records=document.createElement('a')
 records.href='/updates.html#pose';records.textContent='촬영한 장면 보기'
 loading.append(retry,records);loading.hidden=false
}

async function start(){
 const coarse=matchMedia('(pointer: coarse)').matches
 const picker=get<HTMLSelectElement>('#actor'),apply=get<HTMLButtonElement>('#equip')
 const query=new URL(location.href)
 const testCar=vehicleById(query.searchParams.get('vehicle'))??vehicleById('sport')!
 if(query.searchParams.has('vehicle')){
  const link=get<HTMLAnchorElement>('.back')
  link.href='/fleet.html'
  link.textContent='차량 시승장'
 }
 const id=query.searchParams.get('actor')??''
 for(const [name,options] of [['한이솔 · 게임 의상',outfits],['관찰 전용',castList]] as const){
  const group=document.createElement('optgroup')
  group.label=name
  for(const [key,label] of options)group.append(new Option(playable(key)?'한이솔 · '+label:label,key))
  picker.append(group)
 }
 picker.value=playable(id)||castList.some(([key])=>key===id)?id:equipped()
 const selected=picker.value
 document.title=picker.selectedOptions[0].text+' · '+document.title
 picker.onchange=()=>{
  // One WebGL context and one cast member per visit, even on small phones.
  const dest=new URL(location.href)
  dest.searchParams.set('actor',picker.value)
  location.replace(dest.href)
 }
 cache.set('isol',await model(selected))
 if(playable(selected)){
  apply.hidden=false
  const state=()=>{
   apply.disabled=equipped()===selected
   apply.textContent=apply.disabled?'게임 적용 중':'게임에 적용'
  }
  apply.onclick=()=>{if(equip(selected))state();else apply.textContent='저장 불가'}
  state()
 }
 const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true,powerPreference:'high-performance'})
 renderer.toneMapping=T.ACESFilmicToneMapping
 renderer.toneMappingExposure=.88
 renderer.shadowMap.enabled=true
 renderer.shadowMap.type=T.PCFShadowMap
 const s=new Studio({renderer})
 const wrists=['HandR','HandL'].map(key=>s.actor.skin.getObjectByName(key)!)
 const padCenter=new T.Vector3(),orbit=new T.Vector3(),axis=new T.Vector3(1,0,0)
 const swap=get<HTMLButtonElement>('#swap'),target=new T.Vector3()
 const arms=get<HTMLButtonElement>('#arms')
 const lever=get<HTMLButtonElement>('#lever')
 lever.onclick=()=>{
  s.brakeDemand=s.brakeDemand?0:1
  mark(lever,!!s.brakeDemand)
  pause(false)
 }
 const effort=get<HTMLButtonElement>('#effort')
 effort.onclick=()=>{
  s.showEffort=!s.showEffort
  mark(effort,s.showEffort)
  get('#effort span').textContent=s.showEffort?'켬':'끔'
  dirty=true
 }
 let left=false,both=false
 let back=false,sprint=false,flex=false,jacket=false
 const garment=get('#jacketFocus'),fits=buttons('#fits button')
 garment.onclick=()=>{location.hash=jacket?'body':'jacket'}
 function showFit(){
  fits.forEach((b,i)=>mark(b,!!i===!!s.actor.activewear?.training))
 }
 fits.forEach((b,i)=>b.onclick=()=>{
  const cloth=s.actor.activewear
  if(!cloth)return
  cloth.training=!!i
  saveJacket(cloth.training)
  showFit()
  dirty=true
 })
 const lens=()=>jacket?jacketShot:both?armShot:flex?flexShot:back?backShot:sprint?sprintShot:shots[view]
 const focus=get<HTMLButtonElement>('#backFocus')
 const flexFocus=get<HTMLButtonElement>('#flexFocus')
 flexFocus.onclick=()=>{location.hash='flex'}
 const layers=buttons('#layers button')
 function stage(n:0|1|2|3){
  s.surfaceStage=n
  layers.forEach((b,i)=>mark(b,i===n))
  dirty=true
 }
 layers.forEach((b,i)=>b.onclick=()=>stage(i as 0|1|2|3))
 focus.onclick=()=>{location.hash=flex?'sprint':back?'body':'back'}
 function showBoth(active:boolean){
  both=active
  // The GLB exporter puts all cabin panels on the body node. In the
  // hand lens isolate its steering sibling, restoring the full vehicle
  // for the two-arm view and the driver's seat.
  const car=s.cars[1]
  if(car?.visual.userData.roadModel&&!car.scooter){
   for(const part of car.visual.children)
    if(part!==car.steering)part.visible=view!==5||both
  }
  get('#focusTools').hidden=view!==1&&!both
  garment.hidden=view!==1
  mark(garment,jacket)
  garment.textContent=jacket?'전신 보기':s.actor.activewear?'재킷':'의상'
  get('#fits').hidden=!s.actor.activewear||!jacket&&view!==4
  showFit()
  flexFocus.hidden=view!==1||flex||back||sprint||jacket
  focus.hidden=view!==1
  focus.textContent=flex?'달리기':back?'전신 보기':'등·어깨'
  focus.title=flex?'달리기 관찰로 돌아가기':back?'전신으로 돌아가기':'등과 어깨 가까이 보기'
  get('#layers').hidden=!!s.actor.skin.userData.roadModel||!back&&!both&&!sprint&&!flex
  stage(3)
  mark(arms,active)
  swap.hidden=view!==5||both
  arms.hidden=view!==5
  arms.title=both?'손 가까이 보기':'양팔을 함께 보기'
 }
 arms.onclick=()=>{
  showBoth(!both)
  reset()
 }
 swap.onclick=()=>{
  left=!left
  s.horizontal=-s.horizontal
  swap.textContent=left?'오른손 보기':'왼손 보기'
  dirty=true
 }
 s.control(canvas)
 let view=-1,choice=0,token=0,lighting=0,dirty=true,slow=false,spin=false,clock=0,step=0
 let paused=matchMedia('(prefers-reduced-motion: reduce)').matches
 let w=1,h=1,pad=0,previous=0
 function resize(){
  w=Math.max(1,canvas.clientWidth);h=Math.max(1,canvas.clientHeight)
  // Portrait controls sit outside the stage. In landscape reserve the
  // measured overlay height, including changes to the safe area.
  const overlap=canvas.getBoundingClientRect().bottom-get('.dock').getBoundingClientRect().top
  pad=clamp(overlap/h,0,.38)
  renderer.setPixelRatio(Math.min(devicePixelRatio,2,Math.sqrt((coarse?1180000:3200000)/(w*h))))
  renderer.setSize(w,h,false)
  dirty=true
 }
 function setSpin(active:boolean){
  spin=active;mark(get('#spin'),spin);clock=0
 }
 function sync(){
  zoom.value=String(Math.round(s.zoom*100/1.48))
  dirty=true
 }
 function reset(){
  setSpin(false)
  const shot=lens()
  s.horizontal=view===5&&!both&&left?-shot.h:shot.h;s.elevation=shot.v;s.zoom=1.48;s.spin=false
  height.value='0'
  s.directGaze(0,0)
  sync()
 }
 function light(n:number){
  lighting=n;s.shade=n===2;s.backlight=n===1
  lights.forEach((b,i)=>mark(b,i===n));dirty=true
 }
 function pause(active:boolean){
  paused=active
  const b=get('#play')
  b.dataset.paused=String(paused)
  b.setAttribute('aria-label',paused?'재생':'일시 정지')
  b.title=(paused?'재생':'일시 정지')+' (Space)'
  dirty=true
 }
 let cycle=0
 function action(n:number,initial=false){
  cycle=0
  choice=n
  if(flex){
   if(initial){
    s.strides.stop(s.actor)
    s.runningStudy=false
    s.actor.play('Idle',1,0)
   }
   s.elbows.degrees=flexAngles[n]
   dirty=true
  }else if(jacket){
   s.strides.stop(s.actor)
   s.runningStudy=s.stopStudy=n===4
   if(!s.runningStudy)s.actor.play(['Idle','Walk','Run','Sprint'][n],1,initial?0:.15)
  }else if(view===0)s.speak(n-1)
  else if(view<=3){
   s.strides.stop(s.actor)
   s.runningStudy=n>=4
   s.stopStudy=n===5
   if(!s.runningStudy)s.actor.play(clips[n],1,initial?0:.16)
  }
  else{
   if(view===4)s.brakeDemand=0
   s.steering=n<3?n-1:0
   s.seatLoad=view===4?(n===3?7:n===4?-6:0):0
  }
  buttons('#poses button').forEach((b,i)=>mark(b,i===n))
  if(!initial&&!flex)pause(false)
 }
 async function choose(n:number){
  const job=++token
  try{
   if(n>=4&&!s.cars[1]){
    loading.hidden=false;loading.textContent='운전석을 불러오는 중'
    await model(testCar.id)
    if(job!==token)return
    s.addCar(1,testCar)
   }
   // Changing the lens should preserve a paused running stride or
   // steering angle. Only a different rig needs to rebind the actor.
   const fromJacket=jacket
   const sameWalk=view>=1&&view<=3&&n>=1&&n<=3
   const sameSeat=view>=4&&n>=4
   const shot=shots[n]
   if(!sameWalk&&!sameSeat){
    s.select(n>=4?1:3)
    if(n===0)s.face()
    if(n>=4){s.passenger();s.interior()}
   }
   if(sameSeat&&choice>=3&&view!==n)action(1,true)
   if(flex){s.elbows.restore();s.elbows.degrees=0;choice=0}
   view=n
   jacket=n===1&&location.hash==='#jacket'
   flex=n===1&&(location.hash==='#flex'||location.hash==='#flex-135')
   back=n===1&&location.hash==='#back'
   sprint=n===1&&location.hash==='#sprint'
   effort.hidden=!!s.actor.skin.userData.roadModel||n!==1&&n<4
   lever.hidden=n!==5||testCar.id!=='scooter'
   s.brakeDemand=0
   mark(lever,false)
   showBoth(n===5&&query.searchParams.has('vehicle'))
   reset();light(lighting)
   get('#tip').textContent=jacket?(s.actor.activewear?'동작을 고르고 두 재킷을 비교하세요. 게임에 적용한 의상은 다음에 게임을 열 때 반영됩니다.':'동작을 고르고 상체와 옷의 움직임을 확인하세요.'):flex?'양쪽 팔꿈치를 같은 각도로 굽힙니다. 각도를 바꾸고 화면을 돌려 윤곽을 확인하세요.':sprint?'일시 정지 후 한 프레임씩 넘겨 팔꿈치와 어깨의 윤곽을 살펴보세요.':back?'화면을 돌려 등과 어깨를 살펴보세요.':shot.tip
   if(view===5)get('#tip').textContent='양팔을 눌러 운전대와 손만 가까이 보세요. 좌우 조향 중에도 손을 바꿔 볼 수 있습니다.'
   if(!lever.hidden)get('#tip').textContent='제동 또는 B로 양쪽 레버를 잡고 놓습니다. 좌우 조향과 함께 확인하세요.'
   const choices=jacket?jacketMoves:flex?flexAngles.map(a=>a+'°'):shot.choices
   get('#poses').setAttribute('aria-label',flex?'팔꿈치 굽힘 각도':'표정과 동작')
   get('#poses').replaceChildren(...choices.map((text,i)=>{
    const b=document.createElement('button')
    if(flex)b.title='양팔 '+text+' 굽히기'
    b.textContent=text;b.onclick=()=>action(i)
    return b
   }))
   if(jacket)action(2,true)
   else if(flex)action(location.hash==='#flex-135'?flexAngles.length-1:2,true)
   else if(sprint){
    action(2,true)
    slow=true;mark(get('#slow'),slow)
   }else if((sameWalk&&!fromJacket)||sameSeat){
    buttons('#poses button').forEach((b,i)=>mark(b,i===choice))
   }else action(n>=4?1:0,true)
   tabs.forEach((b,i)=>mark(b,n===i))
   loading.hidden=true
  }catch(reason){if(job===token)error(reason)}
 }
 function compose(camera:T.PerspectiveCamera){
  const a=w/h,shot=lens()
  camera.aspect=a
  // Keep the wrists clear of the height slider and side rail on short phones.
  const margin=coarse&&view===5&&!both&&w>h&&innerHeight<=490 ? 1.12 : 1
  const span=shot.span*Math.max(margin,shot.width/a)*1.48/(s.zoom*(1-pad))
  const [x,base,z]=shot.target
  const mirror=view===5&&!both&&left
  if(view===5&&!both&&s.actor.skin.userData.roadModel){
   // Orbit the grip in steering space so the lens follows a reversal.
   const car=s.cars[1],bar=car.scooter,side=mirror?-1:1
   const distance=bar?.206:.16
   padCenter.set(side*(bar?.296:.161),bar?.012:.082,bar?.033:-.003)
   const angle=s.horizontal+side*(bar?1.42:1.26)
   const v=s.elevation-(bar?.22:.28),d=distance*Math.cos(v)
   orbit.set(d*Math.sin(angle),distance*Math.sin(v),d*Math.cos(angle))
   if(!bar){
    padCenter.applyAxisAngle(axis,-rimTilt)
    orbit.applyAxisAngle(axis,-rimTilt)
   }
   car.steering.localToWorld(padCenter)
   orbit.transformDirection(car.steering.matrixWorld).multiplyScalar(distance)
   padCenter.y+=shot.pan*Number(height.value)/100
   camera.position.copy(padCenter).add(orbit)
   camera.lookAt(padCenter)
   camera.fov=360/Math.PI*Math.atan(.5*span*(bar?.87:.70)/distance)
   camera.setViewOffset(w,h,0,h*pad*.46,w,h)
   return
  }
  if(view===5&&!both)wrists[mirror?1:0].getWorldPosition(target)
  else if(view>=4){
   target.copy(s.cars[1].driverOrigin)
   target.x+=.36;target.y+=testCar.id==='scooter'?.39:.175;target.z-=.238
  }else target.set(0,0,0)
  target.x+=mirror?-x:x;target.y+=base+shot.pan*Number(height.value)/100;target.z+=z
  // The door glass is close to the driver's left hand.
  const distance=mirror?.248:shot.d
  const d=distance*Math.cos(s.elevation),angle=s.horizontal
  camera.position.set(d*Math.sin(angle),distance*Math.sin(s.elevation),d*Math.cos(angle)).add(target)
  camera.lookAt(target)
  camera.fov=360/Math.PI*Math.atan(.5*span/distance)
  camera.setViewOffset(w,h,0,h*pad*.46,w,h)
 }
 function bound(){
  if(both){
   s.horizontal=clamp(s.horizontal,1.02,1.92)
   s.elevation=clamp(s.elevation,.05,.54)
  }else if(view===4){
   s.horizontal=clamp(s.horizontal,1.17,2.29)
   s.elevation=clamp(s.elevation,-.24,.415)
  }else if(view===5){
   s.horizontal=left?clamp(s.horizontal,-1.79,.06):clamp(s.horizontal,-.06,1.79)
   s.elevation=clamp(s.elevation,-.21,.93)
  }
 }
 function render(now:number){
  const dt=frameSeconds(now,previous,.05)
  previous=Math.max(previous,now)
  if(view>=0&&!document.hidden&&(dirty||!paused||spin||step)){
   if(spin){
    clock+=dt*.85
    if(both)s.horizontal=1.47+.44*Math.sin(clock)
    else if(view>=4)s.horizontal=view===4?1.73+.52*Math.sin(clock):(left?-1:1)*(.85+.78*Math.sin(clock))
    else s.horizontal+=dt*.39
   }
   bound()
   const elapsed=step||(paused?0:dt*(slow?.5:1))
   if(view===4&&choice>=3){
    cycle+=elapsed
    const t=cycle%2.4
    s.seatLoad=(choice===3?6:-7)*Math.sin(Math.PI*Math.min(t/.68,1))
    s.brakeDemand=choice===4&&t<1.18?1:0
   }
   if(view===5&&choice===3)s.steering=steeringStudy(cycle+=elapsed)
   s.frame(elapsed,compose)
   step=0;dirty=false
  }
  requestAnimationFrame(render)
 }
 function scale(factor:number){s.adjustZoom(factor);sync()}
 function frame(){pause(true);step+=1/60}
 const fromHash=()=>['#jacket','#back','#sprint','#flex','#flex-135'].includes(location.hash)?1:Math.max(0,tabs.findIndex(t=>t.dataset.view===location.hash.slice(1)))
 tabs.forEach((b,i)=>b.onclick=()=>{
  if(i===view&&location.hash==='#'+b.dataset.view)void choose(i)
  else location.hash=b.dataset.view!
 })
 addEventListener('hashchange',()=>void choose(fromHash()))
 lights.forEach((b,i)=>b.onclick=()=>light(i))
 get('#play').onclick=()=>pause(!paused)
 get('#step').onclick=frame
 get('#spin').onclick=()=>setSpin(!spin)
 get('#slow').onclick=()=>{slow=!slow;mark(get('#slow'),slow)}
 get('#reset').onclick=reset
 get('#less').onclick=()=>scale(1/1.21)
 get('#more').onclick=()=>scale(1.21)
 height.oninput=()=>{dirty=true}
 zoom.oninput=()=>{s.zoom=Number(zoom.value)*.0148;dirty=true}
 canvas.ondblclick=reset
 canvas.addEventListener('pointerdown',()=>setSpin(false))
 for(const type of ['pointermove','pointerup','wheel'])canvas.addEventListener(type,sync,{passive:true})
 addEventListener('keydown',e=>{
  if(e.altKey||e.ctrlKey||e.metaKey||e.target===picker||e.target instanceof HTMLInputElement)return
  if(e.key===' '&&(e.target as HTMLElement)?.tagName==='BUTTON'&&document.activeElement?.matches(':focus-visible'))return
  if(e.key===' ')pause(!paused)
  else if(e.key==='.')frame()
  else if(e.code==='KeyB'&&!lever.hidden){if(!e.repeat)lever.click()}
  else if(e.code==='KeyR')reset()
  else if(e.key==='+'||e.key==='=')scale(1.12)
  else if(e.key==='-')scale(1/1.12)
  else if(/^[1-6]$/.test(e.key))tabs[Number(e.key)-1].click()
  else if(e.key.startsWith('Arrow')){
   setSpin(false)
   s.orbit(e.key==='ArrowLeft'?-.1:e.key==='ArrowRight'?.1:0,e.key==='ArrowUp'?.07:e.key==='ArrowDown'?-.07:0)
   dirty=true
  }else return
  e.preventDefault()
 })
 const layout=new ResizeObserver(resize)
 layout.observe(canvas)
 layout.observe(get('.dock'))
 resize();pause(paused)
 await choose(fromHash())
 render(performance.now())
}
start().catch(error)
