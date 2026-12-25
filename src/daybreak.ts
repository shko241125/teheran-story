/** A second morning on route 217. The passenger bus stays in the active
 * traffic stream. The recorder samples the relative window position. */
import {Delivery,deliveryStart,readReceipt,type Receipt} from './delivery'
import {readSignal,Signal,padKeys,type SignalSave} from './signal'
import type {Game} from './game'
import type {Ticket,Ride} from './ride'
import type {Frame} from './controls'
import type {Objective} from './content'
import {clamp,dist,ease,lerp,wrap,smooth,yawTo,offset,toPoint,type Point} from './math'

export const takes=[
 {x:-65,z:-20.37,fx:'wings',name:'날갯짓',place:'선릉역 서쪽',text:'화단 옆 비둘기가 날아올라요.',cue:'푸드덕, 날개가 공기를 밀어내는 소리'},
 {x:-610,z:-24.57,fx:'storefront',name:'셔터',place:'첫빛제과',text:'빨간 차양 아래 셔터가 올라가요.',cue:'철컥, 골목의 첫 가게가 문을 여는 소리'},
 {x:-925.7,z:-18.79,fx:'cyclebell',name:'자전거 벨',place:'역삼역 동쪽',text:'신문을 실은 초록 자전거가 지나가요.',cue:'따릉, 따릉, 벨이 두 번 울리는 소리'}
] as const
export const cafe={x:-1179,z:-23.39}
export const counter={x:cafe.x,z:cafe.z+1.88,yaw:0,name:'잔빛커피'}
export const serving=(g:Game)=>({...offset({...g.passenger,yaw:0},0,-.956),yaw:0,name:'민서'})
export const cupTime=2.2,passTime=3.4
export const orderSets=[[0,1,2],[1,2,0],[2,0,1],[0,2,1],[1,0,2],[2,1,0]]
// The listener's note depends on how the player cuts the three takes.
export const letters=[
 ['아침 배달','벨이 두 번이네요. 한 번은 이솔 씨 몫인가 봐요.'],
 ['빈 벤치','마지막 새가 날아갈 때, 벤치에 우리 둘만 남았네요.'],
 ['빵집 앞에서','셔터가 열리니까 빵 냄새까지 나는 것 같아요.'],
 ['첫 손님','새보다 일찍 왔는데, 자전거가 먼저 줄을 섰네요.'],
 ['출발 신호','저 종소리 기억나요. 어제도 딱 이때 신호가 켜졌죠.'],
 ['아무 일 없는 날','내일도 이 소리로 깨면 좋겠어요. 커피는 제가 살게요.']
] as const
export const recordRadius=5.6
export const centre=5.1
export const crisp=1.03
export const events=['','bus','buffer','coffee','collect','carry','serve','edit','play','post','signal','road','toast'] as const
type Phase=typeof events[number]
export type MorningSave={
 phase:Phase;elapsed:number;clock:number;walkTime:number;cursor:number;scores:number[];take:number
 index:number;order:number;balance:number;manual:boolean;signal?:SignalSave;delivery?:Receipt
}
export const listen=(i:number)=>orderSets[i]||orderSets[0]
export function readMorning(src:unknown,t?:Ticket):MorningSave|undefined{
 if(!src||typeof src!=='object')return
 const a=src as MorningSave
 const integer=(n:number,l:number,h:number)=>Number.isInteger(n)&&n>=l&&n<=h
 const valid=(n:number,max:number)=>Number.isFinite(n)&&n>=0&&n<=max
 if(!a.phase||!events.includes(a.phase)||!valid(a.elapsed,1e6)||!valid(a.clock,1e6)||!valid(a.walkTime,1e6)||!integer(a.order,0,5)||!integer(a.cursor,0,3)||!valid(a.balance,1))return
 if(!Array.isArray(a.scores)||a.scores.length!==3||!a.scores.every(v=>integer(v,0,3)))return
 const signal=readSignal(a.signal)
 if((a.phase==='signal')!==!!signal)return
 const delivery=readReceipt(a.delivery)
 const road=a.phase==='road',toast=a.phase==='toast'
 if(a.delivery!==undefined&&!delivery||(road||toast)&&!delivery)return
 if(delivery){
  if(!road&&!toast&&a.phase!=='carry'&&a.phase!=='serve'||!toast&&delivery.choice!==-1||
   !road&&delivery.stamps.length!==3||a.scores.some(Boolean))return
 }
 const bus=a.phase==='bus'
 if(bus?(!t||t.from!==4||t.here>7||t.request>=0&&t.request!==7):!!t)return
 if(!integer(a.take,0,3)||!integer(a.index,0,2)||!bus&&a.cursor!==3||a.take>0&&(!bus||a.elapsed>=4.017||a.cursor!==a.index))return
 const scores=Array.from(a.scores)
 if(!bus&&!delivery&&a.phase!=='buffer'&&(!signal||signal.returnToCard)&&!scores.every(Boolean))return
 if(bus&&scores.some((v,i)=>i>=a.cursor&&v))return
 return {phase:a.phase,elapsed:a.elapsed,clock:a.clock,walkTime:a.walkTime,cursor:a.cursor,scores,take:a.take,index:a.index,
  order:a.order,balance:a.balance,manual:a.manual===true,...signal?{signal}:{},...delivery?{delivery}:{}}
}

export class Dawn{
 signal?:Signal
 delivery?:Delivery
 phase:Phase=''
 elapsed=0
 clock=0
 walkTime=0
 cursor=0
 scores=[0,0,0]
 take=0
 index=0
 order=0
 balance=1
 manual=false
 auto=false
 gap=1e3
 warm=0
 drift=0
 private vx=0
 private vz=0
 private kx=0
 private kz=0
 private dx=0
 private dz=0
 private stuck=0
 private pressed=false
 private seed=0
 private lensHold=0
 private flashTime=0
 caption=''
 captionTime=0
 get active(){return !!this.phase}
 get road(){return this.phase==='road'}
 get walking(){return this.phase==='coffee'||this.phase==='carry'}
 get carrying(){return this.phase==='carry'}
 get table(){return this.phase==='toast'||this.phase==='signal'||this.phase==='edit'||this.phase==='play'||this.phase==='post'}
 get handoff(){return this.phase==='serve'||this.table}
 get partner(){return this.carrying||this.handoff}
 get count(){return this.scores.filter(v=>v>0).length}
 get sharp(){return this.scores.filter(v=>v===3).length}
 get original(){return this.scores.filter(v=>v>=2).length}
 get album(){return listen(this.order)}
 get line(){return this.phase==='bus'}
 get buffer(){return this.phase==='buffer'}
 get lit(){return this.flashTime>0}
 get recording(){return this.line&&this.take>0}
 get shot(){return this.cursor<3?takes[this.cursor]:undefined}
 get locked(){return this.recording||this.line&&this.gap<27&&this.cursor<3}
 get release(){return this.line&&this.cursor>0&&!this.take&&this.scores[this.cursor-1]&&this.warm>0?1-smooth(0,1.26,this.elapsed):0}
 get position(){return clamp(.5-(this.gap-centre)/(recordRadius*2),0,1)}
 get sampleNow(){return this.line&&!this.take&&this.cursor<3&&Math.abs(this.gap-centre)<=recordRadius}
 get progress(){return this.recording?this.elapsed/4:0}
 get remaining(){return this.phase==='play'?Math.max(0,12-this.elapsed):0}
 get at(){return this.album[clamp(Math.floor(this.elapsed/4),0,2)]}
 get aim(){
  return this.buffer?(this.elapsed%3.8)/3.8:this.position
 }
 get tape(){
  if(this.signal)return this.signal.tape
  if(this.recording&&this.elapsed<4)return {id:this.cursor,time:this.elapsed,stage:'bus'}
  if(this.phase==='play'&&this.elapsed<12)return {id:this.at,time:this.elapsed%4,stage:'play'}
  if(this.buffer&&this.elapsed>=0)return {id:this.index,time:this.elapsed%3.8,stage:'buffer'}
  return null
 }
 get need(){
  return this.phase==='coffee'?'주문대에서 두 잔 받기':this.carrying?'민서에게 커피 전하기':''
 }
 get face(){
  if(this.delivery)return '세 번째 잔'
  if(this.signal)return '우리만의 신호'
  return this.phase==='coffee'?'따뜻한 두 잔':this.carrying?'커피가 식기 전에':'첫차의 두 잔'
 }
 get nudge(){
  return this.phase==='coffee'?'보도를 따라 잔빛커피로':this.carrying?'민서에게 두 잔을 흔들리지 않게 배달':'도시가 깨어나는 12초를 담으세요'
 }
 objective(g:Game):Objective|null{
  if(this.road)return this.delivery!.goal(g)
  if(!this.walking)return null
  return this.carrying?serving(g):counter
 }
 close(g:Game){
  const p=this.objective(g)
  return !!p&&dist(g.person,p)<(this.carrying?2.56:2.28)&&g.person.z>(this.carrying?g.passenger.z-1.7:cafe.z+1.37)
 }
 private say(text:string,sec=3.15){this.caption=text;this.captionTime=sec}
 private change(phase:Phase){
  this.phase=phase
  this.elapsed=0
  this.auto=false
  this.stuck=this.kx=this.kz=this.vx=this.vz=this.dx=this.dz=this.drift=0
 }
 clear(){
  Object.assign(this,new Dawn())
 }
 start(g:Game){
  if(g.state.stage!==10&&!g.state.badges.includes('clear'))return false
  if(!g.takeBus(4))return false
  this.clear()
  this.change('bus')
  this.say(g.sampled?'민서  /  이솔 씨, 어제 약속 기억하죠?':'태성  /  이솔 씨, 첫차죠? 창가에 자리 비었어요.',5)
  g.page=''
  g.save()
  return true
 }
 snapshot():MorningSave|undefined{
  if(!this.active)return
  const {phase,elapsed,clock,walkTime,cursor,take,index,order,balance,manual}=this
  return {phase,elapsed,clock,walkTime,cursor,take,index,order,balance,manual,scores:this.scores.slice(),...this.signal?{signal:this.signal.snapshot()}:{},...this.delivery?{delivery:this.delivery.snapshot()}:{}}
 }
 restore(g:Game,m:MorningSave){
  if((m.phase==='bus')!==g.ride.active)return
  Object.assign(this,m,{scores:m.scores.slice(),signal:m.signal?Signal.restore(m.signal):undefined,delivery:m.delivery?Delivery.restore(m.delivery,g.car.x):undefined})
  g.marker=null;g.walking=!this.road;g.driveStarted=true
  if(this.road){
   if(!g.state.car||Math.abs(g.car.z-g.city.center(g.car.x))>300)this.retryRoad(g)
   return
  }
  if(this.line){
   if(this.take&&g.ride.phase!=='travel')this.take=0
   this.measure(g.ride)
   if(!this.take&&this.gap<centre-recordRadius)this.skip(g,false)
   return
  }
  if(this.buffer){
   if(this.count===3)this.change('coffee')
   else this.index=this.scores.indexOf(0)
  }
  if(this.phase==='collect'||this.handoff)this.pose(g)
  else if(!g.state.walk||dist(g.person,g.passenger)>390||g.city.blocked(g.person.x,g.person.z,.31)){
   this.resetFoot(g)
  }
  if(this.walking)this.faceNext(g)
 }
 private faceNext(g:Game){
  const t=this.objective(g)
  if(t)g.person.yaw=g.camYaw=yawTo(g.person,t)
  g.camPitch=g.camLook=0
  g.updateRoute(true)
 }
 private measure(r:Ride){
  this.gap=this.shot&&r.bus&&r.seated?r.bus.x-1.433-this.shot.x:1e3
 }

 /** Preserve full-rate controls and sound while compressing the quiet
  * parts of the trip. Within the take, ease down to ~2.2 m/s of travel. */
 laps(r:Ride){
  if(!r.seated)return r.multiplier
  if(this.locked||this.manual||r.platform.terminal||this.warm>0)return 1
  if(this.gap<41)return 1
  if(this.gap<65)return 3
  if(r.atStop)return r.halt?4:1
  if(r.distance<10)return 1
  return r.distance<30?3:6
 }
 rate(r:Ride){
  if(!this.line||!r.seated||!this.locked&&!this.release)return 1
  const speed=r.bus?.speed||0
  return lerp(1,clamp(2.21/Math.max(1,speed),.156,1),this.release||smooth(27,14,this.gap))
 }
 private skip(g:Game,saving=true){
  const missed=this.shot
  if(!missed)return
  this.index=this.cursor++
  this.take=0;this.elapsed=0;this.warm=1.25
  this.say('태성  /  '+missed.name+' 소리, 도착하면 예비 녹음에서 찾아봐요.',4)
  this.measure(g.ride)
  if(saving)g.save()
 }
 private tickTime(dt:number){
  this.clock+=dt
  this.elapsed+=dt
  this.captionTime=Math.max(0,this.captionTime-dt)
  this.flashTime=Math.max(0,this.flashTime-dt)
  this.warm=Math.max(0,this.warm-dt)
 }
 busInput(g:Game,f:Frame,dt:number){
  const r=g.ride
  this.tickTime(dt)
  this.measure(r)
  if(!r.seated){
   if(r.phase==='wait'&&f.tap.has('route'))r.fast=!r.fast
   if(r.phase==='enter'&&r.elapsed<dt*1.1)this.say('민서  /  어제 무전이 들어온 건 정전 12초 전이었대요.',4.55)
   if(r.phase==='alight'&&r.elapsed<dt*1.1)this.say('태성  /  역삼역입니다. 잔빛커피는 내려서 왼쪽이에요.',4)
   return
  }
  if(!this.seed){
   this.seed=1
   if(this.cursor===0&&this.gap>60)this.say('민서  /  오늘은 그 12초를 아침 소리로 채워볼까요?',5)
  }
  if(f.tap.has('route')&&!this.locked)this.manual=!this.manual
  const focus=this.locked
  if(!this.recording&&this.cursor<3&&this.gap<centre-recordRadius){
   this.skip(g);return
  }
  if(f.tap.has('camera')){
   r.view=focus?0:(r.view+1)%4
   r.pan=r.tilt=this.lensHold=0
  }
  if(focus&&r.view!==0){
   r.view=0;r.pan=r.tilt=0
  }
  if(f.lookX||f.lookY||f.turn||f.throttle){
   r.pan=wrap(r.pan-f.lookX*.0034-f.turn*dt*1.54)
   r.tilt=clamp(r.tilt+f.lookY*.0028-f.throttle*dt*.69,-.82,.73)
   this.lensHold=.58
  }else this.lensHold-=dt
  if(focus){
   r.pan=clamp(r.pan,-.52,.52)
   r.tilt=clamp(r.tilt,-.41,.36)
   if(this.lensHold<=0){
    const k=Math.exp(-5.1*dt)
    r.pan*=k;r.tilt*=k
   }
  }
  if(this.recording){
   if(this.elapsed>=4){
    this.scores[this.cursor]=this.take
    this.index=this.cursor++
    this.take=0;this.elapsed=0;this.warm=1.46
    this.say((this.scores[this.index]===3?'선명한 소리':'녹음 완료')+'  ·  '+takes[this.index].name+'  4초',2.35)
    this.flashTime=.96
    this.measure(r);g.save()
   }
   return
  }
  if(f.tap.has('use')||f.tap.has('enter')){
   if(this.sampleNow){
    const sweet=crisp*(g.state.settings.reduced?1.6:f.touch?1.25:1)
    this.take=Math.abs(this.gap-centre)<sweet&&Math.hypot(r.pan,r.tilt)<.31?3:2
    this.index=this.cursor
    this.elapsed=0;this.captionTime=0
    g.save()
   }else if(this.shot)this.say('표시가 녹음 구간에 들어오면 한 번 눌러요.',1.86)
  }
 }
 land(g:Game){
  this.cursor=3;this.take=0;this.seed=0
  const i=this.scores.indexOf(0)
  this.change(i>=0?'buffer':'coffee')
  this.index=Math.max(0,i)
  g.marker=null;g.notice=null
  if(this.buffer)this.say('태성  /  제 녹음도 남아 있어요. 소리가 난 지점을 짚어 보세요.',5)
  else this.say('이솔  /  열두 초 다 담았다. 커피부터 찾으러 가자.',4)
  this.faceNext(g)
 }
 private recover(g:Game,f:Frame){
  if(!f.tap.has('use')&&!f.tap.has('enter'))return
  // Recover the matching transient from the driver's backup.
  const delta=Math.abs(this.aim-this.marker)
  const ok=delta<this.width
  if(!ok){
   this.warm=Math.min(1.8,this.warm+.9)
   this.say('파형의 밝은 칸에서 눌러요. 다음 바퀴에는 구간이 넓어집니다.',2.83)
   this.seed++;return
  }
  this.scores[this.index]=1
  this.elapsed=0;this.flashTime=.92;this.seed=0
  const i=this.scores.indexOf(0)
  if(i>=0){this.index=i;this.say('한 조각을 찾았어요. 다음 파형을 맞춰 보세요.',2.61)}
  else{
   this.change('coffee');this.say('태성  /  12초를 채웠네요. 커피 잘 전해 주세요.',3.6)
   this.faceNext(g)
  }
  g.save()
 }
 get marker(){return [.987,1.178,2.214][this.index]/3.8}
 get width(){return Math.min(.99,.133+.091*Math.floor(this.elapsed/3)+this.seed*.056)}
 private pose(g:Game){
  const p=this.phase==='collect'?counter:serving(g)
  g.footSpeed=0;g.focus=0;g.behind=false
  Object.assign(g.person,{x:p.x,z:p.z,yaw:p.yaw})
 }
 private pick(g:Game){
  if(!this.close(g))return false
  this.change(this.carrying?'serve':'collect')
  this.pose(g)
  this.say(this.phase==='serve'?'이솔  /  민서 씨, 여기요. 왼손에 드릴게요.':'주문하신 커피 두 잔 나왔습니다.',2.59)
  g.route=[]
  g.save()
  return true
 }
 private beginTape(g:Game){
  this.change('play')
  this.captionTime=0
  g.save()
 }
 private finish(g:Game){
  this.change('post')
  this.say('민서  /  '+letters[this.order][1],7)
  const library=g.state.postcards??=[]
  if(!library.includes(this.order))library.push(this.order)
  g.award('morning')
  if(this.sharp===3)g.award('clearTape')
  if(this.balance>=.94)g.award('barista')
  g.state.firstOrder=this.order
  g.state.bestTakes=Math.max(g.state.bestTakes||0,this.sharp)
  g.save()
 }
 beginDelivery(g:Game){
  if(this.active||g.ride.active||g.story||g.challenge)g.mode(false)
  this.clear();this.change('road')
  this.delivery=new Delivery()
  this.cursor=3
  g.driveStarted=true;g.marker=null;g.page='';g.radioTime=0;g.notice=null
  g.teleport(g.spawnAt(deliveryStart,2))
  g.updateRoute(true);g.save()
 }
 retryRoad(g:Game){
  const job=this.delivery!
  const x=job.target?Math.min(deliveryStart,job.target.x+Math.max(95,Math.min(g.car.x-job.target.x,550))):g.passenger.x+84
  g.teleport(g.spawnAt(Number.isFinite(x)?x:deliveryStart,2))
  this.delivery=Delivery.restore(job.snapshot(),g.car.x)
  g.updateRoute(true);g.save()
 }
 unload(g:Game){
  this.change('carry')
  this.say('민서에게 두 잔을 건네세요. 태성 기사님은 이미 와 계세요.',4.5)
  this.faceNext(g)
 }
 private reply(g:Game,f:Frame){
  const job=this.delivery!
  if(!job.complete){
   if(f.tap.has('use'))this.elapsed=Math.max(this.elapsed,7)
   const index=padKeys.findIndex(k=>f.tap.has(k))
   if(this.elapsed>=6.7&&index>=0){
    job.choice=index
    this.elapsed=0
    const list=g.state.outings??=[]
    if(!list.includes(index))list.push(index)
    g.state.coffeeBest=Math.max(g.state.coffeeBest||0,job.score(this.balance))
    g.award('cups')
    if(job.marks===3&&!job.hits&&this.balance>=.9)g.award('crema')
    g.save()
   }
  }else if(f.tap.has('use'))this.elapsed=Math.max(this.elapsed,9)
  else if(f.tap.has('enter'))g.mode(false)
  else if(f.tap.has('route'))this.beginDelivery(g)
 }
 beginSignal(g:Game,standalone=false,seed=Math.floor(Math.random()*0x80000000)){
  const back=this.phase==='post'||!!this.signal?.returnToCard
  if(!standalone&&!back&&!g.state.badges.includes('morning'))return false
  if(!back){
   if(g.story||g.ride.active||g.challenge||this.active)g.mode(false)
   this.clear()
   g.walking=g.driveStarted=true;g.marker=null;g.page='';g.move=null
   this.cursor=3
  }
  this.captionTime=0
  this.change('signal')
  this.pose(g)
  this.signal=new Signal(seed,back)
  g.route=[];g.save()
  return true
 }
 private playSignal(g:Game,f:Frame,dt:number){
  const challenge=this.signal!
  if(challenge.stage==='done'&&f.tap.has('use')){this.beginDelivery(g);return}
  const event=challenge.tick(f,dt)
  if(!event)return
  if(event==='won'){
   const library=g.state.promises??=[]
   if(!library.includes(challenge.choice))library.push(challenge.choice)
   g.award('promise')
   if(!challenge.wrong&&!challenge.extra)g.award('perfectEar')
  }
  if(event==='restart'){
   this.beginSignal(g,true)
   return
  }
  if(event==='exit'){
   if(!challenge.returnToCard){g.mode(false);return}
   this.signal=undefined
   this.change('post')
  }
  g.save()
 }
 private choose(g:Game,f:Frame){
  if(this.phase==='post'&&f.tap.has('camera')){this.beginSignal(g);return}
  const perform=f.tap.has('use')
  if(this.phase==='play'){
   if(this.elapsed>=12)this.finish(g)
   else if(f.tap.has('camera')){
    this.change('edit');g.save()
   }
   return
  }
  const side=f.turn
  const add=f.tap.has('route')||f.tap.has('rightLamp')||(!this.pressed&&side>.4)
  const prev=f.tap.has('leftLamp')||(!this.pressed&&side<-.4)
  this.pressed=Math.abs(side)>.25
  if(add||prev){
   this.order=(this.order+orderSets.length+(add?1:-1))%orderSets.length
   this.change('edit');this.captionTime=0;g.save()
  }else if(perform)this.beginTape(g)
  else if(f.tap.has('enter')&&this.phase==='post')g.mode(false)
 }

 resetFoot(g:Game){
  if(this.road){this.retryRoad(g);return}
  if(this.delivery&&this.carrying){
   Object.assign(g.person,g.ride.line[7].exit)
   g.footSpeed=0;this.auto=false;this.faceNext(g)
   return
  }
  if(this.table||this.phase==='serve'){this.pose(g);return}
  const carrying=this.carrying||this.phase==='collect'
  this.change(this.buffer?'buffer':carrying?'carry':'coffee')
  const p=carrying?counter:g.ride.line[7].exit
  Object.assign(g.person,{x:p.x,z:p.z})
  g.footSpeed=0
  this.faceNext(g)
 }
 step(g:Game,f:Frame,dt:number){
  this.tickTime(dt)
  if(this.walking||this.phase==='collect'||this.phase==='serve')this.walkTime+=dt
  if(this.road)return
  if(this.phase==='toast')this.reply(g,f)
  else if(this.signal)this.playSignal(g,f,dt)
  else if(this.buffer)this.recover(g,f)
  else if(this.walking){
   if(f.tap.has('route')){
    this.auto=!this.auto
    this.stuck=0
    if(this.auto)this.say('보행 안내 시작  ·  직접 움직이면 해제됩니다.',2.26)
   }
   if(this.auto&&(f.turn||f.throttle))this.auto=false
   if(f.tap.has('use')||f.tap.has('enter')){
    if(!this.pick(g))this.say(this.nudge,2.26)
   }
  }else if(this.phase==='collect'){
   this.pose(g)
   if(this.elapsed>=cupTime){
    this.change('carry')
    this.say('두 잔을 손에 들었어요. 급하게 방향을 바꾸면 흔들립니다.',4.6)
    this.faceNext(g);g.save()
   }
  }else if(this.phase==='serve'){
   this.pose(g)
   if(this.elapsed>=passTime){
    if(this.delivery){
     this.change('toast')
     this.captionTime=0;g.save();return
    }
    this.change('edit')
    this.say(g.sampled?'민서  /  어제는 신호가 끊긴 12초였죠. 오늘은 어떤 소리부터 들어볼까요?':
     '민서  /  커피 향이 나네요. 우리, 어떤 소리부터 들어볼까요?',5)
    g.save()
   }
  }else if(this.table)this.choose(g,f)
 }
 /** Follow the same sidewalk graph as the compass. There is no teleport
  * if an obstacle blocks an edge. Direct input always takes control. */
 guide(g:Game,f:Frame,dt:number):Frame{
  if(!this.auto||!this.walking)return f
  const target=this.objective(g)!
  const p=g.person,d=dist(p,target)
  if(this.close(g)&&d<1.57||this.stuck>2.16){
   if(this.stuck>2.16)this.say('길이 막혔어요. 조금 이동한 뒤 다시 눌러 주세요.',3)
   this.auto=false;this.stuck=0
   return f
  }
  const path=g.route
  let q=target as Point
  for(let i=1;i<path.length;i++){
   const t=toPoint(path[i])
   if(dist(p,t)>.91){q=t;break}
  }
  const angle=yawTo(p,q)
  const err=wrap(angle-g.camYaw)
  if(!f.lookX&&!f.lookY){
   g.camYaw=wrap(g.camYaw+clamp(err,-1.61,1.61)*ease(2.95,dt))
   g.camPitch=lerp(g.camPitch,.038,ease(2,dt))
  }
  const amp=clamp(d*.373,.29,1)
  return {...f,turn:amp*Math.sin(g.camYaw-angle),throttle:amp*Math.cos(g.camYaw-angle),sprint:!this.carrying&&d>5.2}
 }
 pace(f:Frame){
  // Foot travel also scales by stick displacement. Ease the stride rate
  // through the walk/run boundary, including when carrying both cups.
  const run=f.runBlend??Number(f.sprint)
  return this.carrying?lerp(1.92,3.47,run):lerp(1.94,5.5,run)
 }
 separate(g:Game,before:Point){
  if(!this.walking)return
  const p=g.person
  for(const b of [cafe,takes[1]]){
   const rx=b===cafe?2.491:2.997
   const rz=b===cafe?1.809:1.858
   const dx=p.x-b.x,dz=p.z-b.z
   const a=rx-Math.abs(dx),h=rz-Math.abs(dz)
   if(a<=0||h<=0)continue
   if(a<h)p.x=b.x+rx*(dx<0?-1:1)
   else p.z=b.z+rz*(dz<0?-1:1)
  }
  const dx=p.x-g.passenger.x,dz=p.z-g.passenger.z,r=Math.hypot(dx,dz)
  if(r<.77){
   p.x=g.passenger.x+.77*(r>.01?dx/r:1)
   p.z=g.passenger.z+.77*(r>.01?dz/r:0)
  }
  if(g.city.blocked(p.x,p.z,.302))Object.assign(p,before)
 }
 afterStep(g:Game,before:Point,dt:number){
  if(!this.walking)return
  const p=g.person,vx=(p.x-before.x)/dt,vz=(p.z-before.z)/dt
  const speed=Math.hypot(vx,vz)
  if(this.auto){
   this.stuck=speed<.204?this.stuck+dt:0
   if(this.stuck>.71)g.updateRoute(true)
  }
  if(!this.carrying)return
  // Damped oscillator driven by changes in actual velocity. Ignore the
  // door hand-off and any correction of a large overlap after loading.
  // A fast reversal throws liquid over the rim even if the next turn
  // cancels the visible oscillation. A straight stop has no lateral cost.
  const prior=Math.hypot(this.vx,this.vz)
  if(speed<5.8&&prior<5.8){
   const corner=Math.sqrt(Math.max(0,2*(speed*prior-vx*this.vx-vz*this.vz)))
   const spill=smooth(.48,2.18,corner)*smooth(1.98,3.35,Math.min(speed,prior))
   this.balance=Math.max(0,this.balance-.019*spill)
   this.kx+=clamp((vx-this.vx)*2.32,-4.84,4.84)
   this.kz+=clamp((vz-this.vz)*2.32,-4.84,4.84)
  }
  this.kx-=(73*this.dx+7.6*this.kx)*dt
  this.kz-=(73*this.dz+7.6*this.kz)*dt
  this.dx+=this.kx*dt;this.dz+=this.kz*dt
  this.vx=vx;this.vz=vz
  const tilt=Math.hypot(this.dx,this.dz)
  this.drift=clamp(tilt*1.46+smooth(2,3.71,speed)*.28,0,1)
  this.balance=Math.max(0,this.balance-dt*.885*Math.max(0,this.drift-.676))
 }
 get sway(){return [this.dx,this.dz] as const}
}
