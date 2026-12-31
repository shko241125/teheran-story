import {FieldTalk} from './field-talk'
import {advanceStride} from './stride'
import {cameraPosition,composition,lensPose,lookouts,type FramePose} from './lens'
import {rendezvous} from './coda'
import type {Footpath} from './footpath'
import {Trial,playback} from './trial'
import {parkingPosition,HOLD_SECONDS} from './parking'
import {approach} from './advice'
import {Dawn} from './daybreak'
import {Ride,perSide,bound} from './ride'
import {Escort} from './escort'
import {Indicators,blindSpots,LEFT,RIGHT} from './motoring'
import {City,laneOffset,station} from './city'
import type {FleetModel} from './fleet'
import {CARS,Drive} from './drive'
import {Traffic,FootTraffic,carOverlap,nearBody} from './traffic'
import {Pursuit,type ChaseResult} from './pursuit'
import {Reply,stations,routes,routeIndex,names,nextRoute,nextReceiver,readTime,channel,width} from './reply'
import type {Frame} from './controls'
import {awards,type Progress,defaults} from './state'
import {type XZ,type Pose,type Point,PI,HALF,dist,clamp,wrap,offset,extent,blendAngle,ease,yawTo,lerp,toXZ} from './math'
import {Navigation} from './navigation'
import {radio,atStage,type Dispatch} from './radio'
import {chapters,kit,sync,posco,seolleung,alley,center,yeoksam,chips,pullovers,parks,run,type Objective} from './content'

export const DT=1/60
export type Notice={head:string;body:string;time:number;good:boolean}
export type Effect='crosswalk'|'tire'|'impact'|'door'|'horn'|'foot'|'relay'|'radio'|'sensor'|'breaker'|'air'|'latch'|'passcard'|'busbell'
export interface Vehicle extends Pose {kind:number}
export type Challenge='sprint'|'park'|'chips'|'drill'|'survey'|''
type Transfer={from:Point;to:Point;enter:boolean;elapsed:number}
type Heal={target:Objective;elapsed:number;total:number}
export class Game {
 readonly car:Drive
 readonly traffic:Traffic
 readonly people:FootTraffic
 readonly ride:Ride
 readonly dawn=new Dawn()
 readonly passenger:Point
 responding=0
 readonly chase=new Pursuit()
 readonly reply=new Reply()
 readonly escort=new Escort()
 readonly indicators=new Indicators()
 private seenAt=-1
 private sides=0
 get blind(){
  if(this.seenAt!==this.time){this.seenAt=this.time;this.sides=blindSpots(this)}
  return this.sides
 }
 readonly trial=new Trial()
 readonly nav:Navigation
 readonly parked:Vehicle[]
 readonly person:Pose={x:0,z:0,yaw:0}
 walking=false
 footSpeed=0
 footCycle=0
 move:Transfer|null=null
 fixing:Heal|null=null
 door=0
 doorSide=-1
 camYaw=0
 camPitch=0
 camLook=0
 cameraDelay=0
 focus=0
 behind=false
 time=0
 private quiet=0
 private lastSave=0
 private lastSafe=0
 private previousView=0
 private blocked=0
 private unsteady=0
 driveStarted=false
 shake=0
 boost=0
 notice:Notice|null=null
 readonly fieldTalk=new FieldTalk()
 radio=''
 radioTime=0
 badgeQueue:string[]=[]
 badgeTime=0
 page:'failed'|'ending'|''=''
 away=0
 missed=0
 pulse=0
 count=0
 errors=0
 flash=0
 perfectGates=0
 challenge:Challenge=''
 viewfinder=-1
 drillHits=0
 drillBest=false
 drillOutcome:Exclude<ChaseResult,'running'>|'time'|''=''
 get training(){return this.challenge==='drill'}
 get escapeChoice(){
  const route=this.training?this.state.practice:this.state.choice
  return this.chase.active&&this.reply.spent&&!this.reply.target&&route==='reply'?'avenue':route
 }
 get nextEscape(){
  const route=nextRoute(this.escapeChoice)
  return route==='reply'&&this.chase.active&&(this.reply.spent||nextReceiver(this.car.x,this.car.speed)<0)?'avenue':route
 }
 get readProgress(){return clamp(this.chase.alert/readTime(this.training?0:this.state.attempts),0,1)}
 get drillTotal(){return this.chase.time+this.drillHits*3}
 get receiver(){return this.chase.active?this.reply.target:null}
 get canReply(){return this.reply.ready(this.chase,this.readProgress,this.car,this.city)}
 get canListen(){
  return this.chase.active&&!this.reply.spent&&nextReceiver(this.car.x,this.car.speed)>=0&&
   Math.abs(this.car.z-this.city.center(this.car.x))<17
 }
 get escapeTarget(){
  if(this.receiver)return this.receiver
  // The active induction loop is chosen on capture. Until then it is
  // misleading to aim a driver at the final stop half a kilometre away.
  if(this.escapeChoice==='reply'&&this.canListen)return null
  return this.escapeChoice==='side'&&this.away<alley.length?alley[this.away]:center
 }
 get receiverHint(){
  const t=this.receiver,c=this.car
  if(!t)return ''
  const side=c.z-t.z
  const obstructed=side>width*.78&&this.blind&RIGHT||side< -width*.78&&this.blind&LEFT
  if(obstructed)return (side>0?'오른쪽':'왼쪽')+'에 차량 · 간격 확인'
  const hint=Math.abs(side)>width*.78?side>0?'오른쪽으로':'왼쪽으로':channel(c.speed*3.6)==='speed'?'감속':channel(c.speed*3.6)==='slow'?'가속':'차선 유지'
  return hint+' · 시속 30~78km로 통과'
 }
 get escapeHint(){
  if(this.receiver)return this.receiverHint
  if(this.canReply)return '포착되기 전에 명령 복사'
  if(this.escapeChoice==='reply'&&this.canListen)return this.car.kmh>73?'시속 60km로 낮춰 회수차 유인':'판독률 50%부터 명령 복사'
  if(this.escapeChoice==='side'){
   const time=this.chase.remaining
   return time?'다음 모퉁이까지 '+Math.ceil(time)+'초':'모퉁이 두 곳에서 2초씩 숨기'
  }
  if(this.chase.cooling>0)return '회수차 과열 · 지금 거리를 벌리세요'
  return '회수차와 '+(65-(this.training?0:Math.min(3,this.state.attempts))*6)+'m 이상 3초간 유지'
 }
 goal:number=0
 timer=0
 gateTime=0
 taskPark=0
 marker:Objective|null=null
 route:XZ[]=[]
 private routedAt=-100
 private oldGoal=''
 private routeOrigin:Point={x:0,z:0}
 private oldPlayer:Point={x:0,z:0}
 record:(s:Progress)=>void=()=>{}
 sound:(e:Effect,power?:number)=>void=()=>{}
 constructor(readonly city:City,instance:WebAssembly.Instance,public state:Progress,readonly footpaths?:Footpath,readonly demo?:FleetModel){
  this.car=new Drive(city,instance,demo)
  this.nav=new Navigation(city)
  this.passenger=rendezvous(city)
  this.traffic=new Traffic(city);this.people=new FootTraffic(city)
  this.ride=new Ride(city,this.traffic)
  this.parked=parks.map(p=>({x:p.x+p.side*8.6,z:p.z,yaw:p.yaw,kind:p.kind}))
  this.traffic.onBusDoor=(p,open)=>{
   const d=dist(p,this.player)
   if(d<37)this.sound(open?'air':'latch',Math.min(1,(37-d)/31)*(this.walking?.89:.49))
  }
  const volatile=state.stage===6||state.stage===9
  if(state.stage===6)state.stage=5
  if(state.stage===9)state.stage=8
  if(state.stage===10)state.mode='roam'
  if(state.spares?.length===parks.length)for(let i=0;i<state.spares.length;i++){
   const p=state.spares[i]
   if(!city.blocked(p.x,p.z,.94))this.parked[i]={...p}
  }
  const c=state.car,w=state.walk
  if(!volatile&&c&&extent(c.x,c.z)<298&&!city.blocked(c.x,c.z,1.04)){
   this.teleport(c)
   if(w&&!city.blocked(w.x,w.z,.31)){
    this.walking=true;Object.assign(this.person,w);this.camYaw=w.yaw
   }else if(this.story&&state.stage===2)this.setStage(3)
  }else this.checkpoint()
  if(state.convoy)this.escort.restore(this,state.convoy)
  this.away=state.corner||0
  this.perfectGates=Math.min(state.sync,state.perfect)
  if(!this.story){
   if(state.activity==='drill')this.sideJob('drill',routeIndex(state.practice))
   else if(state.activity==='sprint')this.sideJob('sprint')
   else if(state.activity==='survey'&&this.photoCount<3)this.challenge='survey'
   else if(state.activity==='park'||state.activity==='chips'){
    this.challenge=state.activity;this.taskPark=state.bay||0
   }else if(state.destination&&extent(state.destination.x,state.destination.z)<300){
    this.marker={...state.destination,name:station(state.destination.x)+' 부근'}
   }
  }
  if(!this.story&&!this.challenge&&state.ticket&&this.ride.restore(this,state.ticket)){
   this.driveStarted=true
   this.marker=null
   this.secureBays()
  }
  if(!this.story&&!this.challenge&&state.dawn)this.dawn.restore(this,state.dawn)
  this.oldPlayer=this.player
  this.updateRoute()
 }
 get chapter(){return chapters[this.state.stage]}
 get story(){return this.state.mode==='story'&&this.state.stage!==10}
 get service(){
  return this.chase.active?this.chase:this.escort.visible?this.escort:null
 }
 get objects(){return this.service?[...this.parked,this.service]:this.parked}
 get player():Pose{return this.walking?this.person:this.car}
 get vehicle(){return this.demo?.kind===this.state.kind?this.demo:CARS[this.state.kind]}
 get area(){return station(this.player.x)}
 private frontier(stage:number){
  return stage===10?-2500:stage>=8?-834:stage>=7?-282:stage>=5?37:stage>=2?1033:1578
 }
 private restoredFrom=0
 private restoredAt=-20
 get voltage(){
  const end=this.frontier(this.state.stage)
  const duration=this.state.stage===10?.5:2.1
  const t=clamp((this.time-this.restoredAt)/duration,0,1)
  return t<1?lerp(this.restoredFrom,end,t):end
 }
 get wave(){return clamp((this.time-this.restoredAt)/2.1,0,1)}
 get approach(){return approach(this)}
 get ghost(){
  const p=this.state.pace
  return this.challenge==='sprint'&&this.goal&&p&&this.state.settings.ghost?playback(p,this.timer):null
 }
 get parking(){return this.challenge==='park'&&!this.walking?parkingPosition(this.car,this.taskPark):null}
 get recovered(){return this.state.stage===10?5:this.chapter.act}
 get challengeObjective():Objective|null{
  if(this.training)return this.chase.active?this.escapeTarget:seolleung
  if(this.challenge==='sprint')return run[this.goal]||null
  if(this.challenge==='park')return parks[this.taskPark]
  if(this.challenge==='survey'){
   const point=lookouts[this.nextLookout]?.terminal
   if(!point)return null
   if(this.walking){
    if(dist(this.person,point)>186&&dist(this.person,this.car)<146)return {...this.carPose(),name:'내 차'}
    return point
   }
   const west=this.car.x>point.x-24
   const x=point.x+(west?2.5:-5)
   return {x,z:this.city.lane(x,3,west),name:point.name+' · 하차 지점'}
  }
  if(this.challenge==='chips'){
   const chip=this.nearestChip()
   if(!chip)return null
   if(this.walking){
    if(dist(this.person,chip)>166&&dist(this.person,this.car)<140)return {...this.carPose(),name:'내 차'}
    return chip
   }
   const i=chips.indexOf(chip)
   const west=this.car.x>pullovers[i]-26
   const center=this.city.center(this.car.x)
   if(Math.abs(this.car.z-center)>25&&dist(this.car,chip)<137)return chip
   const x=west?pullovers[i]:(i===1||i===6?chip.x-9:pullovers[i]-19)
   return {x,z:this.city.lane(x,3,west),name:chip.name+' · 하차 지점'}
  }
  return this.marker
 }
 get target():Objective|null{
  if(this.dawn.active)return this.dawn.objective(this)
  if(this.ride.active)return null
  if(!this.story)return this.challengeObjective
  if(this.walking&&(this.state.stage>=2&&this.state.stage<=6||this.state.stage===8&&dist(this.person,yeoksam)>80) && !this.fixing)return {...this.carPose(),name:'내 차'}
  switch(this.state.stage){
   case 0:case 1:return kit
   case 2:return {...this.carPose(),name:'내 차'}
   case 3:return sync[this.state.sync]||posco
   case 4:return posco
   case 5:return seolleung
   case 6:return this.escapeTarget
   case 7:if(this.state.routeWin==='corner'&&this.away<4&&this.car.z< -31&&!this.walking)return alley[this.away]
    return center
   case 8:case 9:return yeoksam
   default:return null
  }
 }
 get testingGT(){return this.challenge==='sprint'&&this.state.kind===1}
 get taskName(){
  if(this.testingGT)return this.goal?'GT  /  '+this.trial.air.status(this.goal):'바람의 기록'
  if(this.dawn.active)return this.dawn.face
  if(this.ride.active)return '217번 · '+bound(this.ride.platform)
  if(this.story)return this.chapter.title
  if(this.challenge==='survey')return '세 장의 서울'
  if(this.training)return names[routeIndex(this.escapeChoice)]
  return this.challenge==='sprint'?'동쪽 급송':this.challenge==='park'?'주차 의뢰':this.challenge==='chips'?'숨은 주파수':'자유 주행'
 }
 get instructions(){
  if(this.dawn.road)return this.dawn.delivery!.hint(this)
  if(this.dawn.active)return this.dawn.nudge
  if(this.ride.active)return this.ride.phase==='wait'?'승강장 대기 중':this.ride.target!.short+' · '+(this.ride.request>=0?'하차 예정':'하차벨로 정류장 선택')
  if(this.challenge==='survey'){
   if(this.walking&&this.target?.name==='내 차')return '차량으로 돌아가 다음 역으로 이동'
   const next=lookouts[this.nextLookout]
   return next?next.station+'역에서 '+(this.walking?'옥상 카메라 연결':'정차 후 보도 단말 찾기'):'복구 사진 기록 완료'
  }
  if(this.walking&&!this.story&&this.challenge!=='chips'&&this.marker===null){
   for(const road of this.people.crossings){
    if(Math.abs(road.x-this.player.x)>5.6||Math.abs(this.player.z-road.z)>24)continue
    const light=this.traffic.pedestrian(road.j,this.voltage,false)
    if(light<0)return '신호등 정전 · 차량을 확인하세요'
    if(!light)return '보행 신호 대기 · 차도 앞에서 멈추세요'
    return light<6?'보행 신호 종료 임박 · '+light+'초':'보행 신호 · '+light+'초 남음'
   }
   return '차량으로 돌아가거나 주변을 탐색하세요'
  }
  if(!this.story){
   if(this.training)return this.chase.active?this.escapeHint:this.escapeChoice==='reply'?'선릉역부터 시속 60km 유지':'선릉역 표식을 지나면 추격 시작'
   if(this.challenge==='sprint')return this.goal?(this.car.x>run[this.goal].x+5?'놓친 지점으로 돌아가세요':run[this.goal].name+'  ·  '+(this.goal+1)+' / 7'):'역삼역 동쪽 차선에서 출발'
   if(this.challenge==='park')return this.parking?.tip||'표시된 칸에 평행 주차'
   if(this.challenge==='chips')return this.walking?(this.target?.name==='내 차'?'차량으로 돌아가 다음 기록 찾기':'보행 안내선을 따라 기록 칩 회수'):'표시 근처에서 내려 기록 칩 찾기'
   return this.marker?this.marker.name:'지도에서 목적지와 의뢰 선택'
  }
  if(this.walking&&([2,3,4,5,6].includes(this.state.stage)||this.state.stage===8&&dist(this.person,yeoksam)>80))return '가까운 차량에 탑승'
  switch(this.state.stage){
   case 0:return this.walking?'5번 출구 비상 단말까지 이동':dist(this.player,kit)<21?'표시 근처에 정차하세요':this.chapter.text
   case 1:return this.walking?'단말까지 걸어서 비상 모듈 회수':'차에서 내려 비상 모듈 회수'
   case 3:return '송신점 통과 · 시속 25~85km 보너스'
   case 4:return dist(this.player,posco)<18?'정차한 뒤 무선 신호 전송':'포스코사거리 앞에 정차'
   case 5:return this.car.x<40?'선릉역 신호까지 되돌아가세요':this.state.choice==='reply'?'선릉역부터 시속 60km 유지':'선릉역으로 이동 · '+names[routeIndex(this.state.choice)]
   case 6:return this.escapeHint
   case 7:case 8:return this.walking?this.chapter.text:this.target===center||this.target===yeoksam?this.target!.name+' 앞 하차':this.target!.name+' 방면으로 복귀'
   default:return this.chapter.text
  }
 }
 private carPose():Pose{return {x:this.car.x,z:this.car.z,yaw:this.car.yaw}}
 private nearestChip(){
  const list=chips.filter((_,i)=>!this.state.collected.includes(i))
  return list.sort((a,b)=>dist(this.player,a)-dist(this.player,b))[0]||null
 }
 get photoCount(){return this.state.photos.filter(Boolean).length}
 get nextLookout(){
  let best=-1,range=Infinity
  for(let i=0;i<lookouts.length;i++){
   if(this.state.photos[i])continue
   const d=dist(this.player,lookouts[i].terminal)
   if(d<range){range=d;best=i}
  }
  return best
 }
 get canSurvey(){
  const i=this.nextLookout
  return this.challenge==='survey'&&i>=0&&this.walking&&dist(this.player,lookouts[i].terminal)<2.58
 }
 recordPhoto(i:number,frame:FramePose,aspect:number){
  if(i!==this.viewfinder||i!==this.nextLookout||!this.canSurvey||!Number.isFinite(aspect)||aspect<=0)return false
  const pose=lensPose(frame)
  if(!pose||!composition(cameraPosition(this.city,i),lookouts[i],pose,aspect).ready)return false
  this.state.photos[i]=pose
  this.viewfinder=-1
  if(this.photoCount>=3){
   this.challenge='';this.award('skyline')
   this.message('세 장의 서울','배지 메뉴에 사진첩과 옥상 자유 촬영이 열렸습니다',true,5.2)
  }else this.message(lookouts[i].shot+' 촬영 완료','다음 단말로 이동하세요  ·  '+this.photoCount+' / 3',true)
  this.say('혜진  /  '+lookouts[i].note+(this.photoCount===3?' 이제 세 장을 시간 순서로 놓아 볼게.':''),this.photoCount===3?7.4:5.6)
  this.updateRoute(true);this.save()
  return true
 }
 get nearChip(){
  const index=chips.findIndex((c,i)=>!this.state.collected.includes(i)&&dist(this.player,c)<3.1)
  return index
 }
 // Test drives retain their assigned vehicle when parked. Measure boarding
 // distance from the front cab, which can be 4.7 m from the bus centre.
 private entryDistance(v:Vehicle){
  const seat=this.car.spec?.seat
  return dist(this.person,seat?offset(v,0,-seat[2]):v)
 }
 get nearCar(){
  const current=this.carPose()
  const vehicle={...current,kind:this.state.kind}
  if(this.escort.linked||this.car.spec)return vehicle
  const all=[vehicle,...this.parked]
  return all.sort((a,b)=>dist(a,this.player)-dist(b,this.player))[0]
 }
 get waiting(){return this.story&&this.state.stage>=8}
 get listening(){
  return this.waiting&&this.walking&&this.state.stage===8&&this.responding>0&&!this.state.settings.reduced
 }
 get clockMinutes(){
  if(this.dawn.active)return 377+Math.floor(Math.min(1199,this.dawn.clock)/60)
  if(this.story)return 14*60+17
  const repaired=this.state.stage===10
  return (14*60+(repaired?18:17)+Math.floor((this.time-(repaired?Math.max(0,this.restoredAt):0))/60))%1440
 }
 get sampled(){return this.state.received.includes('sample')}
 get canTalk(){
  return this.waiting&&this.state.stage===8&&!this.sampled&&this.walking&&dist(this.person,this.passenger)<3.23
 }
 get nearPlatform(){
  return this.walking&&!this.ride.active&&!this.dawn.active&&!this.story&&!this.challenge&&!this.move&&!this.fixing?this.ride.nearby(this.person):undefined
 }
 get prompt(){
  if(this.dawn.road)return !this.move&&this.dawn.delivery!.parked(this)&&this.car.kmh<=7?{key:'F',msg:'커피 들고 내리기'}:null
  if(this.dawn.active)return this.dawn.close(this)?{key:'E',msg:this.dawn.need}:null
  if(this.move||this.fixing||this.page||this.ride.active)return null
  const t=this.target
  if(this.story&&this.state.stage===9)return {key:'E',msg:'동기화'}
  if(this.canTalk)return {key:'E',msg:'민서의 녹음 받기'}
  if(this.canSurvey)return {key:'E',msg:'옥상 카메라 연결'}
  if(this.walking&&this.nearChip>=0)return {key:'E',msg:'기록 칩 회수'}
  const stop=this.nearPlatform
  if(stop)return {key:'E',msg:'217번 · '+bound(stop)+' 탑승'}
  if(t&&this.story&&t.action&&this.canUse(t))return {key:'E',msg:this.escort.status==='ready'?'07호와 공동 복구':this.escort.linked?'단독 복구 · 07호 이동 중':t.action}
  if(this.walking){
   const v=this.nearCar
   const headedToTask=this.story&&[0,1,7,8].includes(this.state.stage)&&!!t&&dist(this.person,t)<32&&t.name!=='내 차'||!this.story&&(this.challenge==='chips'||this.challenge==='survey')&&t&&t.name!=='내 차'&&dist(this.person,t)<22
   if(!headedToTask&&this.entryDistance(v)<4.6)return {key:'F',msg:(this.demo?.kind===v.kind?this.demo:CARS[v.kind]).name+' 탑승'}
  }else if(this.car.kmh<7 && this.state.stage!==6 && (this.story&&[1,7,8].includes(this.state.stage)&&t&&dist(t,this.car)<23||(this.challenge==='chips'||this.challenge==='survey')&&t&&dist(t,this.car)<16))return {key:'F',msg:'차에서 내리기'}
  return null
 }
 get pulseDistance(){return Math.abs(this.pulse-.5)}
 get tolerance(){return Math.min(.27,(this.sampled?.174:.112)+this.errors*.03)}
 get homePose(){
  const x=this.story?[1488,1344,1344,1243,851,194,194,-575,-1098,-1098,-1110][this.state.stage]:1488
  return this.spawnAt(x,this.story&&[1,2,7,8].includes(this.state.stage)?3:2)
 }
 spawnAt(x:number,lane=2,west=true):Pose{
  return {x,z:this.city.lane(x,lane,west),yaw:this.city.avenueYaw(x,west)}
 }
 teleport(pos:Pose,speed=0){
  this.escort.clear();this.indicators.clear();this.seenAt=-1
  this.car.place(this.state.kind,pos,speed)
  this.traffic.clear(pos.x,pos.z,this.car.spec?.id==='bus'?14:7.5)
  this.camYaw=pos.yaw;this.camPitch=0;this.camLook=0;this.cameraDelay=0;this.focus=0
  this.walking=false;this.move=null;this.fixing=null;this.door=0;this.footSpeed=0
  this.roadGrip=1;this.stopHeld=false;this.oldGoal='';this.routedAt=-10;this.lastSafe=0
  this.shake=0;this.unsteady=0;this.blocked=0;this.frozen=false
  this.previousView=this.state.settings.view
 }
 checkpoint(){
  this.chase.active=false;this.reply.reset();this.page='';this.boost=0
  if(this.story&&this.state.stage===6)this.state.stage=5
  if(this.story&&this.state.stage===9)this.state.stage=8
  this.away=0;this.count=0;this.errors=0;this.pulse=0
  const rejoin=this.story&&this.state.routeWin==='reply'&&this.state.stage===7&&this.state.rejoin
  if(rejoin){
   // A deliberate reset starts the optional convoy again, from rest at
   // the reader that accepted the dispatch. A normal reload uses the
   // actual positions and any time already spent outside radio range.
   const {index,lane}=rejoin,x=stations[index].x
   this.teleport(this.spawnAt(x,lane))
   this.escort.restore(this,{...this.spawnAt(x+19,lane),separation:0})
  }else this.teleport(this.homePose)
  if(this.story && this.state.stage===2)this.setStage(3)
 }
 save(){
  const state=this.state
  state.ticket=this.ride.snapshot()
  state.dawn=this.dawn.snapshot()
  state.convoy=this.story&&state.stage===7?this.escort.snapshot():undefined
  state.spares=this.parked.map(v=>({...v}))
  state.corner=this.away
  state.activity=this.story?undefined:this.challenge||undefined
  state.bay=this.taskPark
  state.destination=this.marker?{x:this.marker.x,z:this.marker.z}:undefined
  if(this.training||this.story&&[6,9].includes(state.stage)){delete state.car;delete state.walk}
  else if(!this.city.blocked(this.car.x,this.car.z,1.03)&&this.car.snap[30]>.91){
   state.car=this.carPose()
   state.walk=this.walking&&!this.move?{...this.person}:undefined
  }
  if(this.dawn.active&&this.walking)state.walk={...this.person}
  if(this.ride.active){
   const {x,z}=this.ride.platform
   state.walk={x,z,yaw:this.ride.platform.dir<0?PI:0}
  }
  this.lastSave=this.time;this.record(this.state)
 }
 firstMotion(){
  if(this.driveStarted)return
  this.driveStarted=true
  if(this.story)this.transmit(this.state.stage===7&&this.state.routeWin==='reply'&&!this.escort.linked?'solo':atStage(this.state.stage,this.state.routeWin))
 }
 private transmit(key:Dispatch,duration=5.4){
  const [source,text]=radio[key]
  if(!this.state.received.includes(key))this.state.received.push(key)
  this.say(source+'  /  '+text,duration)
 }
 private extraRadio(){
  if(!this.driveStarted||this.walking||this.radioTime>0||this.fixing||this.move||this.prompt)return
  const {stage,received}=this.state,x=this.car.x
  const once=(key:Dispatch)=>{if(!received.includes(key))this.transmit(key,6.4)}
  if(stage===3&&x<1235&&x>1004||stage===5&&x>678)once('waiting')
  if(stage===5&&x<=678&&x>388)once('loop')
  if(stage===5&&x<=388&&x>140)once(this.escapeChoice==='reply'?'listen':'sight')
  if(stage===8&&x<-700&&x>-1025)once('here')
 }
 say(line:string,duration=5.4){this.radio=line;this.radioTime=duration;if(this.driveStarted)this.sound('radio')}
 message(head:string,body='',good=false,seconds=3.2){this.notice={head,body,good,time:seconds}}
 award(id:string){
  if(!awards[id]||this.state.badges.includes(id))return
  this.state.badges.push(id);this.badgeQueue.push(id)
  if(!this.badgeTime)this.badgeTime=3.9
 }
 setStage(k:number){
  if(this.frontier(k)<this.frontier(this.state.stage)){
   this.restoredFrom=this.voltage;this.restoredAt=this.time
  }
  if(k!==7)this.state.rejoin=undefined
  this.state.stage=k;this.oldGoal='';this.routedAt=-10
  const paired=k===8&&this.escort.status==='ready'
  if(k===8&&this.escort.linked)this.escort.status=paired?'done':'lost'
  this.transmit(paired?'pair':atStage(k,this.state.routeWin),k===10?7:5.4)
  if(k===10&&this.state.collected.length===chips.length)this.revealArchive()
  if([2,5,8,10].includes(k))this.sound('breaker',k===10?1:.86)
  if(k===2||k===8)this.focus=.95
  if(k===2){this.award('field');this.message('삼성 구간 복구','비상 모듈을 차량에 연결하세요',true)}
  if(k===3){this.state.sync=0;this.perfectGates=0;this.state.perfect=0}
  if(k===5){this.award('posco');this.message('신호 연결 완료',this.state.perfect===3?'예비 인증 1회 · 포착을 한 번 막습니다':'선릉역까지 초록불이 켜집니다',true)}
  if(k===6){
   this.sound('sensor')
   this.away=0
   this.reply.reset()
   this.chase.start(this.car,this.city,this.traffic.all,this.state.perfect===3)
   if(this.escapeChoice==='reply'){
    this.transmit('listen',5.7)
    this.message('회수차 접근','판독률 50%부터 명령을 복사하세요',false,4)
   }else this.message('회수차 접근','대로에서 거리를 벌리거나 골목으로 숨으세요',false,4)
  }
  if(k===8){this.award('backup');this.message('예비 회선 가동','역삼역의 수동 단말로 이동하세요',true)}
  if(paired){
   this.award('pair')
   this.message('07호 합류','차고에서 이음 V의 회수반 사양을 선택할 수 있습니다',true,6)
  }
  if(k===9){this.count=0;this.errors=0;this.pulse=0;this.flash=0}
  if(k===10){
   this.award('clear');if(!this.errors)this.award('perfect')
   if(!this.state.bestRun||this.state.elapsed<this.state.bestRun)this.state.bestRun=this.state.elapsed
   this.state.mode='roam';this.page='ending'
  }
  this.save()
 }
 mode(goStory:boolean){
  const dawn=this.dawn.active
  if(dawn)this.dawn.clear()
  if(this.ride.active)this.endTrip(false)
  this.escort.clear();this.marker=null;this.challenge='';this.viewfinder=-1;this.goal=0;this.timer=0;this.gateTime=0
  this.chase.active=false;this.page='';this.fixing=null
  if(this.state.stage===6)this.state.stage=5
  if(this.state.stage===9)this.state.stage=8
  if(goStory){
   this.state.mode='story'
   if(this.state.stage===10){
    this.restoredAt=-20;this.state.stage=0;this.state.sync=0;this.state.elapsed=0;this.state.perfect=0;this.state.attempts=0;this.state.routeWin='';this.state.received=this.state.received.filter(k=>k==='echo')
   }
   this.checkpoint();this.transmit(atStage(this.state.stage,this.state.routeWin))
  }else{
   this.state.mode='roam'
   if(dawn){
    this.teleport(this.spawnAt(clamp(this.player.x,-1268,1482),2))
    this.message('자유 주행','낮의 테헤란로로 돌아왔습니다',true)
   }else this.message('자유 주행','지도에서 목적지 또는 의뢰를 선택하세요',true)
  }
  this.updateRoute(true);this.save()
 }
 get garageLocked(){
  return this.dawn.active||this.ride.active||this.challenge==='sprint'&&this.goal>0||this.chase.active||this.escort.linked||!!this.fixing||!!this.move||this.story&&this.state.stage===9
 }
 change(kind:number){
  if(this.garageLocked||kind===this.state.kind||!Number.isInteger(kind)||!CARS[kind])return false
  const pos=this.carPose(),old=this.state.kind
  if(this.city.blocked(pos.x,pos.z,1.35))Object.assign(pos,this.spawnAt(clamp(pos.x,-1300,1610)))
  this.state.kind=kind
  this.teleport(pos)
  if(this.story&&this.state.stage===2)this.setStage(3)
  this.updateRoute(true)
  this.message(this.vehicle.name,this.demo?.kind===kind?'차량 시승':CARS[kind].type+' · 차량 교체',true)
  this.save()
  return old!==kind
 }
 sideJob(type:Challenge,park=0){
  if(this.dawn.active)this.mode(false)
  if(this.ride.active)this.endTrip(false)
  if(this.story)this.mode(false)
  if(this.training)this.chase.active=false
  this.viewfinder=-1;this.challenge=type;this.timer=0;this.goal=0;this.gateTime=0;this.taskPark=type==='park'?park:0
  this.marker=null
  if(type==='survey'){
   if(this.photoCount===3){this.challenge='';this.message('세 장의 서울','촬영 기록은 배지 메뉴에서 확인하세요',true)}
   else{
    this.message('세 장의 서울',this.walking?'보도 단말에서 옥상 카메라를 연결하세요':'표시된 역의 보도 단말에서 카메라를 연결하세요',true,4.5)
    this.say('혜진  /  옥상 카메라가 제멋대로 돌아갔어. 역마다 단말이 있어. 탑을 찾아 한 장씩 찍어 줘.',6.4)
   }
  }
  if(type==='drill'){
   this.state.practice=routes[park]||'avenue'
   this.page='';this.away=0;this.drillHits=0;this.drillBest=false;this.drillOutcome=''
   this.chase.active=false;this.chase.time=0;this.reply.reset()
   this.teleport(this.spawnAt(194,2))
   this.message('모의 추격 · '+this.taskName,'충격 1회마다 3초 추가',true,3.4)
   this.say('혜진  /  '+(park===2?radio.listen[1]:park===1?'두 모퉁이에서 시야를 끊어 봐. 첫 골목은 선릉을 지나서 오른쪽이야.':'선릉을 지나면 회수차가 붙어. 65m를 벌리고 3초만 버텨!'))
  }
  if(type==='sprint'){
   this.trial.reset()
   this.teleport(this.spawnAt(-1068,2,false))
   if(this.testingGT)this.say('혜진  /  예비 시계를 싣고 출발해. 스포일러를 3초간 열어 봐. 선릉에서 다시 부를게.',7)
   else this.say('혜진  /  삼성역까지 예비 시계를 배달해 줘. 첫 게이트부터 잴게. 충격에 약하니까 조심해.')
  }
  if(type==='park'){
   this.teleport(this.spawnAt(parks[park].x+(park===1?-59:59),3,park!==1))
   this.say('이솔  /  표시된 칸 안에 차를 평행하게 세우고 잠시 기다리면 돼.')
  }
  if(type==='chips'&&this.state.collected.length>=chips.length){
   this.challenge='';this.message('기록 칩 수집 완료','배지 메뉴에서 기록을 읽을 수 있습니다.',true)
  }
  this.updateRoute(true);this.save()
 }
 setMarker(point:Objective){
  if(this.story||this.training||this.ride.active||this.dawn.active)this.mode(false)
  this.challenge='';this.marker=point;this.updateRoute(true);this.save()
 }
 reset(){
  if(this.dawn.active){
   if(this.ride.active)this.dawn.start(this)
   else{this.dawn.resetFoot(this);this.save()}
   return
  }
  if(this.ride.active){this.endTrip(false);return}
  if(this.story)this.checkpoint()
  else if(this.training)this.sideJob('drill',routeIndex(this.state.practice))
  else if(this.challenge==='park'||this.challenge==='sprint')this.sideJob(this.challenge,this.taskPark)
  else {
   const p=this.player,road=this.city.closest(p.x,p.z,2)
   if(road&&!this.city.blocked(road.x,road.z,2)){
    const d=road.road.w>14?6.5:1.58
    this.teleport({x:road.x-road.dz*d*road.side,z:road.z+road.dx*d*road.side,yaw:road.yaw})
   }else this.teleport(this.spawnAt(clamp(p.x,-1300,1590)))
  }
  if(this.escort.linked)this.message('07호 동행 재시작','센터필드까지 72m 이내로 함께 주행하세요',true,3.2)
  else this.message('주행 위치 복귀','',true,1.8)
  this.save()
 }

 private secureBays(){
  // Spares normally stay in the out-of-lane parallel bays. A previous
  // car swap mustn't leave a solid van permanently obstructing a stop.
  this.parked.forEach((v,i)=>{
   const p=parks[i]
   if(Math.abs(v.z-this.city.center(v.x))<17.75)Object.assign(v,{x:p.x+p.side*8.6,z:p.z,yaw:p.yaw})
  })
 }
 takeBus(id:number){
  const p=this.ride.line[id]
  if(!p||p.terminal||!Number.isInteger(id))return false
  if(this.story||this.challenge||this.ride.active||this.dawn.active)this.mode(false)
  this.escort.clear();this.indicators.clear()
  this.marker=null;this.radioTime=0;this.notice=null
  this.secureBays();this.firstMotion()
  if(!this.ride.begin(p))return false
  this.ride.place(this,p)
  this.save()
  return true
 }
 endTrip(arrived:boolean){
  const r=this.ride
  if(!r.active)return
  const p=r.platform,exit=arrived?p.exit:p
  const stamp=arrived&&r.here!==r.from
  const covered=Math.round(Math.abs(p.bay-r.line[r.from].bay))
  const list=this.state.stamps
  if(stamp){
   this.award('passenger')
   if(!list.includes(p.id))list.push(p.id)
   if([0,1].every(k=>list.filter(n=>Math.floor(n/perSide)===k).length>=2))this.award('regular')
  }
  r.clear()
  // A recovery vehicle is dispatched nearby on the inside lane. Keep
  // the curb lane and the doors of the 11 m passenger bus clear.
  const x=p.bay+p.dir*(extent(p.bay+p.dir*24,p.z)>287?-23:23)
  this.teleport(this.spawnAt(x,2,p.dir<0))
  r.place(this,p)
  Object.assign(this.person,exit)
  if(this.dawn.line){
   if(stamp&&p.id===7){this.dawn.land(this);this.save();return}
   this.dawn.clear()
  }
  this.person.yaw=this.camYaw=yawTo(this.person,this.car)
  this.marker={x:this.car.x,z:this.car.z,name:'지원 차량'}
  this.message(stamp?p.short+' 하차':'217번 탑승 종료',(stamp?covered+' m 이동 · ':'')+'앞쪽에 지원 차량이 있습니다',true,4.2)
  this.updateRoute(true);this.save()
 }
 private board(){
  if(this.move||this.fixing||this.state.stage===9)return
  if(!this.walking){
   if(this.training){this.message('추격 훈련 중','자유 주행에서 의뢰를 끝내면 내릴 수 있습니다.');return}
   if(this.chase.active){this.message('추격 중','추격에서 벗어난 뒤 하차할 수 있습니다');return}
   if(this.car.kmh>7){this.message('속도를 줄이세요','시속 7km 이하에서 내릴 수 있습니다');return}
   const p=this.carPose()
   const t=this.target
   const prefer=t&&dist(p,t)<38&&dist(offset(p,1.5,0),t)<dist(offset(p,-1.5,0),t)?1:-1
   this.doorSide=prefer
   const cab=this.car.spec
   const front=cab?-cab.seat[2]:.22,side=cab?cab.w*.5+.55:1.49
   let exitPoint=offset(p,prefer*side,front+.1)
   const shelter=(q:Point)=>!this.traffic.all.some(v=>nearBody(q,v,v.kind,.53))&&!this.objects.some(v=>nearBody(q,v,v.kind,.37))
   for(const [r,f] of [[prefer*side,front],[prefer*(side+.24),front-1.1],[-prefer*(side+.11),front-.03],[-prefer*(side+.25),front-1.21],[0,cab?-(cab.l*.5+.65):-3.1]]){
    const q=offset(p,r,f)
    if(!this.city.blocked(q.x,q.z,.42)&&shelter(q)){exitPoint=q;this.doorSide=Math.sign(r)||-1;break}
   }
   if(this.city.blocked(exitPoint.x,exitPoint.z,.32)||!shelter(exitPoint)){this.message('문을 열 공간이 없어요','차량 위치를 조금 옮겨 주세요');return}
   this.car.place(this.state.kind,p,0)
   this.move={enter:false,elapsed:0,from:offset(p,this.doorSide*.38,front-.05),to:exitPoint}
   Object.assign(this.person,this.move.from,{yaw:p.yaw})
   this.camYaw=p.yaw
   this.sound('door')
  }else{
   const v=this.nearCar
   if(this.entryDistance(v)>4.6){this.message('차량에 가까이 가세요',Math.ceil(this.entryDistance(v))+'m 앞 · '+(this.car.spec??CARS[v.kind]).name);return}
   const index=this.parked.indexOf(v)
   if(index!==-1){
    this.trial.air.ticks=this.trial.air.final=0;this.trial.air.closed=false
    this.parked[index]={...this.carPose(),kind:this.state.kind}
    this.state.kind=v.kind;this.car.place(v.kind,v)
   }
   const from={x:this.person.x,z:this.person.z}
   this.doorSide=dist(from,offset(v,1.5,0))<dist(from,offset(v,-1.5,0))?1:-1
   this.move={enter:true,elapsed:0,from,to:offset(v,this.doorSide*.38,this.car.spec?-this.car.spec.seat[2]:.16)}
   this.person.yaw=v.yaw
  }
 }
 private transition(){
  const m=this.move!
  m.elapsed+=DT
  const t=clamp(m.elapsed/1.2,0,1)
  const u=m.enter?clamp(t/.79,0,1):clamp((t-.16)/.7,0,1)
  const a=u*u*(3-2*u)
  this.door=Math.min(1,Math.sin(t*PI)*1.44)
  this.person.x=lerp(m.from.x,m.to.x,a);this.person.z=lerp(m.from.z,m.to.z,a)
  this.person.yaw=blendAngle(this.person.yaw,this.car.yaw,DT*9)
  if(m.enter&&m.elapsed>=.67&&m.elapsed<.67+DT)this.sound('door')
  if(t>=1){
   this.walking=!m.enter;this.move=null;this.door=0
   this.footSpeed=0;this.camYaw=this.car.yaw;this.camLook=0
   if(!this.walking&&this.story&&this.state.stage===2)this.setStage(3)
   if(this.walking&&this.dawn.road)this.dawn.unload(this)
   if(this.walking&&this.target&&dist(this.target,this.person)<152){
    this.updateRoute(true)
    const q=this.route.find(([x,z])=>Math.hypot(x-this.person.x,z-this.person.z)>2)
    this.camYaw=q?yawTo(this.person,{x:q[0],z:q[1]}):yawTo(this.person,this.target)
    this.person.yaw=this.camYaw
   }
   this.save()
  }
 }
 private canUse(target:Objective){
  if(this.state.stage===4)return !this.walking&&dist(this.car,target)<17.5&&this.car.kmh<8
  return this.walking&&!this.chase.active&&dist(this.person,target)<3.0&&[1,7,8].includes(this.state.stage)
 }
 private revealArchive(){
  if(!this.state.received.includes('echo'))this.state.received.push('echo')
  this.message('마지막 무전 복원','배지 메뉴에서 14시 16분의 기록을 읽어 보세요',true,9)
 }
 private interact(){
  if(this.fixing||this.move)return
  if(this.chase.active){
   if(this.reply.copy(this.chase,this.readProgress,this.car,this.city,this.traffic.all)){
    this.sound('relay')
    this.message('회수 명령 복사','14초 안에 반송 중계기를 통과하세요',true,2.54)
    if(this.story)this.transmit('copy',4.5)
    this.updateRoute(true)
   }else if(this.canListen)this.message('신호 대기','판독률이 50%에 닿으면 누르세요',false,1)
   return
  }
  if(this.state.stage===9&&this.story){
   if(this.flash>.0)return
   if(this.pulseDistance<=this.tolerance){
    this.count++;this.flash=.26;this.pulse=0;this.sound('relay')
    if(this.count>=3)this.setStage(10)
   }else{
    this.errors++;this.flash=.25;this.pulse=0
    this.message('한 번 더','바늘이 초록색 구간에 들어오면 눌러 주세요',false,1.9)
   }
   return
  }
  if(this.canTalk){
   this.responding=4.85;this.footSpeed=0;this.focus=0
   this.transmit('sample',6.6)
   this.sound('crosswalk',.81)
   this.award('sample')
   this.person.yaw=yawTo(this.person,this.passenger)
   this.message('녹음 받음','동기화할 때 초록색 구간이 넓어집니다',true,6.1)
   this.save();return
  }
  if(this.canSurvey){
   this.viewfinder=this.nextLookout
   this.footSpeed=0;this.focus=0
   this.sound('relay');this.save();return
  }
  const collect=this.nearChip
  if(this.walking&&collect>=0){
   const c=chips[collect];this.state.collected.push(collect)
   this.sound('relay');this.message('기록 칩 '+this.state.collected.length+'/7',c.name,true)
   this.say('기록  /  '+c.text,6.2)
   if(this.state.collected.length===chips.length){
    this.award('all')
    if(this.challenge==='chips')this.challenge=''
    if(this.state.stage===10)this.revealArchive()
   }
   this.save();return
  }
  const stop=this.nearPlatform
  if(stop){this.takeBus(stop.id);return}
  const t=this.target
  if(this.story&&t&&this.canUse(t)){
   this.fixing={target:t,elapsed:0,total:this.state.stage===4?1.77:2.08}
   this.sound('relay')
   if(this.walking){
    this.footSpeed=0;this.person.yaw=yawTo(this.person,t)
   }
   return
  }
  if(this.walking&&this.entryDistance(this.nearCar)<4.6){this.board();return}
  if(!this.walking&&this.car.kmh<7&&t&&dist(t,this.car)<18&&this.state.stage!==4){this.board();return}
  this.message('상호작용',t?'표시된 위치에 더 가까이 가세요':'기록 칩을 찾거나 차량에 접근하세요',false,1.75)
 }
 private repair(){
  const m=this.fixing!
  const t=clamp((m.elapsed+=DT)/m.total,0,1)
  if(this.walking){
   const target=m.target
   const toward=target.z<0?1:-1
   const x=target.x,z=target.z+toward*1.03
   this.person.yaw=blendAngle(this.person.yaw,toward===1?0:PI,ease(11,DT))
   this.person.x=lerp(this.person.x,x,ease(10,DT));this.person.z=lerp(this.person.z,z,ease(10,DT))
  }
  if(t>=1){
   this.fixing=null
   const k=this.state.stage
   if(k===4)this.setStage(5)
   else if(k===1||k===7||k===8)this.setStage(k+1)
  }
 }
 private foot(input:Frame){
  const forward=input.throttle,side=input.turn
  const strength=Math.min(1,Math.hypot(forward,side))
  const speed=strength*this.dawn.pace(input)
  const aim=strength>.06?this.camYaw+Math.atan2(-side,forward):undefined
  advanceStride(this,speed,aim,DT)
  const dx=-Math.sin(this.person.yaw)*this.footSpeed*DT,dz=-Math.cos(this.person.yaw)*this.footSpeed*DT
  const before={...this.person}
  this.city.slide(this.person,dx,dz,.36)
  nearBody(this.person,this.car,this.state.kind,.26,true)
  for(const v of this.objects)nearBody(this.person,v,v.kind,.27,true)
  for(const v of this.traffic.all)nearBody(this.person,v,v.kind,.29,true)
  if(this.waiting){
   const p=this.person,q=this.passenger,r=dist(p,q)
   if(r<.69){
    if(r<.001)p.x=q.x+.69
    else {p.x=q.x+(p.x-q.x)*.69/r;p.z=q.z+(p.z-q.z)*.69/r}
   }
  }
  if(this.city.blocked(this.person.x,this.person.z,.302))Object.assign(this.person,before)
  if(this.dawn.walking){
   this.dawn.separate(this,before)
   this.dawn.afterStep(this,before,DT)
  }
  this.footCycle+=dist(before,this.person)
  const stride=input.sprint&&!this.dawn.carrying?1.42:.74
  if(this.footCycle>=stride){
   this.footCycle-=stride;this.sound('foot',input.sprint?.72:.56)
  }
  if(extent(this.person.x,this.person.z)>295&&this.quiet<=0){
   this.message('복구 구역 경계','테헤란로 쪽으로 돌아오세요');this.quiet=4
  }
 }
 private stopHeld=false
 private roadGrip=1
 private frozen=false
 private drive(input:Frame){
  const car=this.car,c=this.city
  const assist=input.touch&&this.state.settings.assist
  const vel=car.speed
  // A held brake in the mission area should give the player time to press
  // F/E. Releasing it and pressing again always engages reverse.
  if(input.throttle>=0)this.stopHeld=false
  else if(vel>2.5)this.stopHeld=true
  const t=this.target
  const hold=this.stopHeld&&vel<1.2&&t&&dist(t,car)<24&&(
   this.dawn.road||this.story&&[0,1,4,7,8].includes(this.state.stage)||this.challenge==='chips'||this.challenge==='survey'||this.challenge==='park')
  const brake=this.fixing||hold?1:input.brake
  let turn=input.turn*this.state.settings.steer
  if(assist){
   turn=Math.sign(turn)*Math.pow(Math.abs(turn),1.23)
   if(Math.abs(turn)<.09&&Math.abs(vel)>4&&Math.abs(car.z-c.center(car.x))<16){
    const west=Math.sin(car.yaw)>0
    const diff=wrap(car.yaw-c.avenueYaw(car.x,west))
    if(Math.abs(diff)<.24)turn+=clamp(diff*.78,-.085,.085)
   }
  }
  const pos=this.carPose(),on=c.onRoad(car.x,car.z)
  this.roadGrip=lerp(this.roadGrip,on?1:.81,.087)
  const s=car.step(hold?0:input.throttle,turn,brake,input.hand,this.roadGrip,this.boost>0?1:0,assist)
  if(!Number.isFinite(car.x)||extent(car.x,car.z)>304||car.y<c.height(car.x,car.z)-1.7){
   this.reset();return
  }
  this.unsteady=s[30]<.38?this.unsteady+DT:0
  if(this.unsteady>1.8){this.reset();return}
  let hit=Math.max(s[14],this.traffic.contact(car,this.state.kind))
  for(const v of this.objects){
   const overlap=carOverlap(car,this.state.kind,v,v.kind)
   if(!overlap)continue
   const {nx,nz,gap}=overlap,vn=s[8]*nx+s[10]*nz
   const moving='speed' in v?v.speed*(Math.sin(v.yaw)*nx+Math.cos(v.yaw)*nz):0
   hit=Math.max(hit,car.separate(nx,nz,gap,vn+moving))
  }
  if(hit>2.25&&this.shake<.06){
   if(this.challenge==='sprint'&&this.goal>0)this.trial.impacts++
   if(this.training&&this.chase.active)this.drillHits++
   if(this.dawn.road)this.dawn.delivery!.hit(this)
   this.shake=clamp(hit*.045,.07,.47)
   this.sound('impact',clamp(hit/10,.36,1))
  }
  if(extent(car.x,car.z)>285&&this.quiet<=0){
   this.message('복구 구역 경계','방향을 바꾸거나 주행 위치로 복귀하세요');this.quiet=5
  }
  if(input.throttle>.82&&Math.abs(vel)<.6){
   this.blocked+=DT
   if(this.blocked>3){
    this.message('이동이 어렵다면','위치 복귀로 가까운 도로에서 다시 출발하세요');this.blocked=-6
   }
  }else this.blocked=0
  const step=dist(car,pos)
  if(step<1.4)this.state.distance+=step
  if(this.state.distance>10000)this.award('ten')
  if(car.kmh>9){this.state.zone|=1<<this.state.kind;if(this.state.zone===7)this.award('fleet')}
  if(car.kmh>this.state.best)this.state.best=car.kmh
 }

 private gateCrossed(t:Point,width:number){
  if(Math.abs(this.player.x-t.x)<3&&Math.abs(this.player.z-t.z)<width)return true
  if((t.x-this.player.x)*(t.x-this.oldPlayer.x)>0||Math.abs(this.player.x-this.oldPlayer.x)>2)return false
  return Math.abs(this.player.z-t.z)<width
 }
 private mission(){
  const s=this.state,car=this.car
  if(this.driveStarted)s.elapsed+=DT
  if(s.stage===3||s.stage===5||s.stage===8)this.extraRadio()
  if(s.stage===0&&!this.move){
   if(dist(this.player,kit)<19&&(this.walking||car.kmh<8))this.setStage(1)
  }else if(s.stage===3&&!this.walking){
   const goal=sync[s.sync]
   if(!goal){this.setStage(4);return}
   if(this.gateCrossed(goal,16.75)||car.x<goal.x-20){
    const hit=Math.abs(car.z-goal.z)<2.85 && Math.abs(car.x-goal.x)<4 && car.kmh>=25 && car.kmh<=85
    s.sync++
    if(hit){
     this.perfectGates++;s.perfect=this.perfectGates;this.message('동기화 '+s.sync+'/3','정확한 속도와 위치',true,1.82)
     this.sound('relay',.59)
    }else this.message('송신점 '+s.sync+'/3','다음에는 표시 안에서 시속 25~85km를 유지하세요',false,1.85)
    if(s.sync>=sync.length){
     if(this.perfectGates===3)this.award('green')
     s.perfect=this.perfectGates
     this.setStage(4)
    }
   }
  }else if(s.stage===5&&!this.walking){
   if((car.x<111&&car.x>40&&Math.abs(car.z)<22)||dist(car,seolleung)<15)this.setStage(6)
  }else if(s.stage===6){
   this.evade()
  }else if(s.stage===7&&s.routeWin==='corner'&&this.away<4){
   if(dist(car,alley[this.away])<12||car.z>-30)this.away++
  }else if(s.stage===9){
   this.pulse=(this.pulse+DT*(.55+this.count*.09))%1
   this.flash=Math.max(0,this.flash-DT)
  }
 }
 private evade(){
  const s=this.state,q=this.chase,car=this.car
  if(this.away<alley.length&&dist(car,alley[this.away])<12)this.away++
  if(car.x<4&&car.x>-450&&car.z<-32&&this.escapeChoice!=='side'&&!this.receiver){
   if(this.training)s.practice='side'
   else s.choice='side'
   this.away=Math.max(1,this.away)
   this.message('골목 진입','모퉁이를 이용해 시야를 끊으세요',true,1.8)
  }
  const prev=q.breaks,protectedNow=q.backup,hot=q.cooling>0,side=!this.receiver&&this.escapeChoice==='side',risk=this.readProgress
  let result=q.step(car,this.city,DT,this.training?0:s.attempts,this.traffic.all,side)
  const loop=this.receiver
  const reply=this.reply.step(this.city,q.time,this.oldPlayer,car,this.traffic.all)
  if(reply==='done'&&result!=='caught')result='reply'
  else if(reply&&reply!=='done'&&result==='running'){
   this.message((reply==='expired'?'반송 ':'중계기 ')+this.reply.cause,this.receiver?'다음 중계기를 노리세요':'거리를 벌리거나 골목으로 피하세요',false,2.8)
   this.sound('sensor',.45)
  }
  if(risk<.5&&this.readProgress>=.5)this.sound('sensor',.6)
  if(protectedNow&&!q.backup){
   this.transmit('blocked',4.2)
   this.message('예비 인증 사용','지금 가속하세요',true,3.6);this.sound('relay')
  }
  if(result==='running'&&!q.authorization){
   if(prev<q.breaks){
    this.message('시야 차단 1/2','22초 안에 다음 모퉁이로',true,2.32)
    if(side&&this.away===1&&!this.training)this.transmit('second',3.7)
   }else if(!hot&&q.cooling>0&&!side&&!this.training&&!this.receiver)this.transmit('cooling',4.1)
  }
  if(this.training)this.timer=q.time
  if(result==='running'&&(!this.training||q.time<60))return
  q.active=false
  const escaped=result==='corner'||result==='speed'||result==='reply'
  if(escaped&&q.peak>=.7&&!q.spent)this.award('narrow')
  if(result==='reply')this.award('reply')
  if(this.training){
   this.drillOutcome=result==='running'?'time':result
   this.page=escaped?'ending':'failed'
   if(escaped){
    // Score the actual manoeuvre, independently of the suggested route.
    const key=result==='corner'?1:0
    const best=result==='reply'?s.replyBest:s.practiceBest[key]
    this.drillBest=!best||this.drillTotal<best
    if(this.drillBest){
     if(result==='reply')s.replyBest=this.drillTotal
     else s.practiceBest[key]=this.drillTotal
    }
    if(s.practiceBest.every(t=>t>0))this.award('escape')
    this.sound('relay')
   }
   this.save();return
  }
  if(result==='caught'){s.attempts++;this.page='failed';this.save();return}
  if(result==='running')return
  s.routeWin=result
  this.award(result)
  if(result==='reply'&&loop){
   s.rejoin={index:loop.index,lane:loop.lane}
   this.sound('relay');this.escort.begin(this,q,q.speed)
  }
  this.message('추격 해제',result==='reply'?'07호 지원 합류 · 72m 이내로 함께 주행':result==='speed'?'회수차의 통신 범위를 벗어났습니다':'골목에서 회수차를 따돌렸습니다',true,4)
  this.boost=4.1;this.setStage(7)
 }
 private roam(){
  if(this.training){
   if(this.chase.active){this.evade();return}
   const a=this.car
   if(!this.walking&&!this.move&&a.x<111&&a.x>40&&Math.abs(a.z-this.city.center(a.x))<22){
    this.away=0;this.sound('sensor')
    this.chase.start(a,this.city,this.traffic.all,false)
    this.message('기록 시작','제한 시간 60초',true,1.6)
   }
  }else if(this.challenge==='sprint'){
   if(this.goal>0){
    this.timer=this.trial.step(this.car)
    if(this.testingGT&&!this.walking&&!this.move){
     const detail=this.trial.air.read(Math.max(0,this.car.speed)*3.6,this.trial.impacts,this.goal)
     if(detail){
      this.message('GT  /  바람의 기록',detail,this.trial.air.open,3.3)
      if(this.trial.air.open)this.sound('relay',.47)
     }
    }
   }
   const t=run[this.goal]
   if(!this.walking&&!this.move&&this.car.z>this.city.center(this.car.x)+.65&&this.gateCrossed(t,10.66)){
    const delta=this.trial.gate(this.car,this.state.pace)
    this.sound('relay',.6);this.goal++
    if(this.goal===run.length){
     if(this.testingGT){
      if(this.trial.air.verified){
       this.award('aero')
       this.say('혜진  /  두 곡선이 딱 맞아. 예비 시계도 잘 받았어. 이제 첫차가 출발할 수 있어!',6)
      }else this.say('혜진  /  시계는 잘 받았어. 스포일러 검사는 다시 해 보자. 선릉을 지나 접고 포스코에서 다시 펴는 거야.',6)
     }
     this.award('trip');if(this.timer<=115)this.award('gold')
     if(!this.trial.impacts)this.award('clean')
     const improved=!this.state.challengeBest||this.timer<this.state.challengeBest
     if(improved){
      this.state.challengeBest=this.timer
      this.state.pace=this.trial.finish(this.car,this.state.kind)
     }
     const clean=this.trial.impacts?'충격 '+this.trial.impacts+'회':'무충격'
     this.message(improved?'급송 최고 기록':'급송 완료',this.timer.toFixed(2)+'초   ·   '+clean,true,6)
     this.challenge='';this.save()
    }else{
     if(this.testingGT){
      const air=this.trial.air
      if(this.goal===3&&air.open)this.say('혜진  /  선릉 신호 잡았어. 앞차와 간격을 두고 46까지 줄여 줘. 날개가 접히는지 볼게.',6)
      if(this.goal===5&&air.closed)this.say('혜진  /  이제 마지막이야. 80 이상으로 2초만 더. 역삼에서 찍힌 값이랑 비교해 볼게.',6)
     }
     const detail=delta===null?this.goal+' / '+run.length:(delta<0?'−':'+')+Math.abs(delta).toFixed(2)+'초  ·  이전 최고 대비'
     this.message(this.goal===1?'기록 시작':'구간 통과',detail,delta===null||delta<=0,2.34)
    }
   }
  }else if(this.challenge==='park'){
   const t=parks[this.taskPark]
   this.gateTime=this.parking?.ready&&this.car.kmh<3&&!this.move?this.gateTime+DT:0
   if(this.gateTime>=HOLD_SECONDS){
    if(!this.state.parked.includes(this.taskPark))this.state.parked.push(this.taskPark)
    if(this.state.parked.length===parks.length)this.award('parking')
    this.message('주차 완료',t.name+'  ·  '+this.state.parked.length+'/3',true)
    this.sound('relay');this.challenge='';this.save()
   }
  }else if(!this.challenge&&this.marker&&dist(this.marker,this.player)<8){
   this.message('도착했습니다',this.marker.name,true);this.marker=null
  }
 }
 updateRoute(force=false){
  const p=this.player,t=this.target
  if(!t){this.route=[];this.oldGoal='';return}
  const name=t.name+this.escapeChoice+(this.walking?'foot':'car')
  if(!force&&name===this.oldGoal&&(this.time-this.routedAt<(this.walking?.33:.53)||dist(p,this.routeOrigin)<.27)){
   if(this.route.length)this.route[0]=toXZ(p)
   return
  }
  this.routeOrigin={x:p.x,z:p.z}
  this.routedAt=this.time;this.oldGoal=name
  if(this.walking&&this.footpaths){
   const vehicles=[...this.objects,{...this.carPose(),kind:this.state.kind}]
   const path=this.footpaths.route(p,t,vehicles,t.name==='내 차'?3.65:1.48)
   if(path){this.route=path;return}
  }
  if(dist(p,t)<36||this.walking&&dist(p,t)<90&&this.city.ray(p.x,p.z,t.x,t.z)>.995){
   this.route=[toXZ(p),toXZ(t)]
  }else if(this.receiver){
   this.route=[[p.x,p.z]]
   const lane=this.receiver.lane
   for(let x=p.x-8;x>t.x;x-=8){
    const u=clamp((p.x-x)/52,0,1)
    this.route.push([x,lerp(p.z+this.city.center(x)-this.city.center(p.x),this.city.lane(x,lane),u*u*(3-2*u))])
   }
   this.route.push(toXZ(t))
  }else if(this.chase.active&&this.escapeChoice==='side'){
   this.route=[toXZ(p),...alley.slice(this.away).map(toXZ),toXZ(center)]
  }else{
   this.route=this.nav.route(p,t)
   const dir=t.x<p.x?-1:1
   const lane=this.challenge==='sprint'?t.z-this.city.center(t.x):dir*laneOffset(2)
   this.route=this.route.map(([x,z],i)=>{
    if(i===0||i===this.route.length-1)return [x,z]
    const middle=this.city.center(x)
    return [x,Math.abs(z-middle)<.75?middle+lane:z]
   })
  }
 }
 tick(input:Frame){
  if(this.page||this.viewfinder>=0)return
  this.time+=DT;this.shake=Math.max(0,this.shake-DT)
  this.quiet-=DT;this.boost=Math.max(0,this.boost-DT)
  if(this.notice&&(this.notice.time-=DT)<0)this.notice=null
  this.radioTime=Math.max(0,this.radioTime-DT)
  const dismiss=this.listening&&input.tap.has('use')
  if(dismiss)this.radioTime=0
  this.responding=input.throttle||input.turn||input.lookX||input.lookY||input.tap.size?0:Math.max(0,this.responding-DT)
  if(this.badgeTime>0&&(this.badgeTime-=DT)<=0){this.badgeQueue.shift();this.badgeTime=this.badgeQueue.length?3.8:0}
  if(input.turn||input.throttle||input.tap.has('enter')||input.tap.has('use'))this.firstMotion()
  if(input.tap.has('reset')){this.reset();return}
  if(input.tap.has('mode')){this.mode(!this.story&&!this.dawn.active);return}
  if(this.ride.active){
   this.ride.step(this,input,DT)
   if(this.time-this.lastSave>8)this.save()
   return
  }
  if(this.dawn.active){
   this.dawn.step(this,input,DT)
   if(!this.dawn.active)return
   if(this.dawn.road){
    const job=this.dawn.delivery!
    input=job.control(input,this)
    if(input.tap.has('enter')&&!this.move){
     if(job.parked(this))this.board()
     else this.message('역삼역 하차','표시된 하차 지점까지 운전하세요')
    }
   }else if(!this.dawn.walking){
    this.traffic.advance(DT,this.voltage,this.car,false,this.person,0,this.objects)
    this.people.step(DT,this.player,this.traffic,this.voltage,this.walking||!this.story&&!this.challenge&&!this.dawn.active)
    if(this.time-this.lastSave>6)this.save()
    return
   }
   input=this.dawn.guide(this,input,DT)
  }
  if(input.tap.has('camera')&&this.walking){
   this.focus=1;this.camPitch=0
  }else if(input.tap.has('camera')){
   this.state.settings.view=(this.state.settings.view+1)%4
   this.message(['추적 시점','원거리 시점','보닛 시점','운전석 시점'][this.state.settings.view],'',true,1.4)
  }
  if(input.tap.has('route')&&!this.receiver&&this.story&&(this.state.stage===5||this.state.stage===6)){
   this.state.choice=this.nextEscape
   this.message(names[routeIndex(this.state.choice)],this.state.choice==='reply'?'판독률 50%부터 복사':this.state.choice==='side'?'두 번의 시야 차단':(65-6*Math.min(3,this.state.attempts))+'m 이상 거리 확보',true)
  }
  if(!this.walking&&!this.move){
   const signal=input.tap.has('hazard')?2:input.tap.has('leftLamp')?-1:input.tap.has('rightLamp')?1:0
   if(signal)this.indicators.choose(this.time,this.car.yaw,signal)
  }
  if(input.tap.has('horn')&&!this.walking){this.sound('horn');this.traffic.honk=2.8}
  if(!this.dawn.active){
   if(input.tap.has('enter'))this.board()
   else if(input.tap.has('use')&&!dismiss)this.interact()
  }
  if(this.viewfinder>=0||this.ride.active)return
  this.behind=input.back
  if(input.lookX||input.lookY){
   this.focus=0
   if(this.walking)this.camYaw=wrap(this.camYaw-input.lookX*.005)
   else{
    const heading=this.camLook-input.lookX*.0044
    this.camLook=this.state.settings.view===3?clamp(heading,-1.47,1.47):wrap(heading)
   }
   this.camPitch=clamp(this.camPitch+input.lookY*.003,-.235,.55);this.cameraDelay=1.9
  }else if((this.cameraDelay-=DT)<0&&!this.walking){
   this.camLook=blendAngle(this.camLook,0,ease(4.8,DT));this.camPitch=lerp(this.camPitch,0,ease(4.8,DT))
  }
  if(this.walking&&this.focus>0){
   if(input.turn||input.throttle)this.focus=0
   else{
    this.focus-=DT
    const angle=this.target?yawTo(this.person,this.target):this.person.yaw
    this.camYaw=blendAngle(this.camYaw,angle,ease(5.8,DT))
    this.person.yaw=blendAngle(this.person.yaw,angle,ease(6.8,DT))
   }
  }
  if(!this.walking)this.camYaw=blendAngle(this.camYaw,this.car.yaw,ease(10.6,DT))
  this.oldPlayer={x:this.player.x,z:this.player.z}
  this.traffic.advance(DT,this.voltage,this.car,!this.walking&&(this.story||this.challenge==='sprint'||this.training||this.dawn.road),
   this.move?{...this.move.to,yaw:this.person.yaw}:this.walking?this.person:undefined,this.footSpeed,this.objects,this.escort.linked?this.escort:undefined)
  this.people.step(DT,this.player,this.traffic,this.voltage,this.walking||!this.story&&!this.challenge&&!this.dawn.active)
  if(this.move)this.transition()
  else if(this.fixing)this.repair()
  else if(this.state.stage!==9){
   if(this.walking)this.foot(input)
   else {
    this.drive(input)
    if(this.dawn.road)this.dawn.delivery!.advance(this,DT)
   }
  }
  if(this.escort.visible){
   const van=this.escort,old=van.status,wasWeak=van.separation>0
   van.step(this,DT)
   if(old==='linked'&&van.status==='ready'){
    this.sound('relay',.74)
    this.message('07호 도착','센터필드 단말을 연결하면 공동 복구에 성공합니다',true,3.6)
   }else if(van.status==='lost'&&old!=='lost'){
    this.transmit('solo',4.6)
    this.message('07호 연결 종료','혼자 복구하거나 임무 메뉴에서 동행을 재시작하세요',false,5)
   }
   else if(van.linked&&!wasWeak&&van.separation>0&&!this.state.received.includes('weak'))this.transmit('weak',3.7)
  }
  if(this.story)this.mission()
  else if(!this.dawn.active)this.roam()
  this.fieldTalk.update(this)
  this.indicators.update(this,DT,!this.state.settings.signals)
  this.updateRoute()
  if(this.time-this.lastSave>8&&this.driveStarted)this.save()
 }
}
