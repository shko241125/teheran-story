import {readMorning,type MorningSave} from './daybreak'
import {lensPose,type FramePose} from './lens'
import {readPace,type PaceRecord} from './trial'
import {restoreMessages,type Dispatch} from './radio'
import {type Pose,wrap,type Point} from './math'
import {readTicket,lastStop,perSide,type Ticket} from './ride'
import {readConvoy,type ConvoySave} from './escort'
import {parseRoute,stations,type RouteChoice} from './reply'
export type GameMode='story'|'roam'
export type {RouteChoice} from './reply'
export type Settings={pedals:boolean;ghost:boolean;signals:boolean;crewVan:boolean;quality:number;sound:boolean;music:boolean;steer:number;assist:boolean;reduced:boolean;view:number;volume:number;paints:number[]}
export type Progress={
 version:number;mode:GameMode;stage:number;choice:RouteChoice;kind:number;
 ticket?:Ticket;stamps:number[];dawn?:MorningSave;firstOrder?:number;bestTakes?:number;postcards?:number[];promises?:number[];outings?:number[];coffeeBest?:number
 convoy?:ConvoySave;rejoin?:{index:number;lane:number};car?:Pose;walk?:Pose;spares?:(Pose&{kind:number})[];corner?:number
 photos:(FramePose|null)[];pace?:PaceRecord;activity?:'park'|'chips'|'sprint'|'drill'|'survey';bay?:number;destination?:Point
 received:Dispatch[];badges:string[];collected:number[];best:number;bestRun:number;challengeBest:number;
 sync:number;perfect:number;attempts:number;elapsed:number;distance:number;routeWin:string;
 practice:RouteChoice;replyBest:number;practiceBest:[number,number]
 parked:number[];settings:Settings;zone:number
}
export const defaults=():Progress=>({
 version:1,mode:'story',stamps:[],stage:0,choice:'avenue',kind:0,photos:[null,null,null],received:[],badges:[],collected:[],best:0,bestRun:0,challengeBest:0,
 sync:0,perfect:0,attempts:0,elapsed:0,distance:0,routeWin:'',parked:[],zone:0,practice:'avenue',replyBest:0,practiceBest:[0,0],
 settings:{pedals:false,ghost:true,signals:false,crewVan:false,quality:2,sound:true,music:true,steer:1,assist:true,reduced:false,view:0,volume:.72,paints:[0,0,0]}
})
export const awards:Record<string,[string,string]>={
 field:['현장 기사','삼성역에서 첫 모듈을 회수하세요.'],
 green:['그린 웨이브','송신점 세 곳을 정확히 통과해 예비 인증을 받으세요.'],
 posco:['신호를 잇는 사람','포스코사거리의 신호를 켜세요.'],
 speed:['시야 밖으로','회수차와 거리를 벌려 추격에서 벗어나세요.'],
 pair:['두 대의 전원','반송 뒤 지원차 07호와 함께 센터필드의 예비 전원을 켜세요. 이음 V의 회수반 사양이 열립니다.'],
 reply:['발신인에게','판독률 50%부터 회수 명령을 복사하고 반송 중계기를 통과하세요.'],
 corner:['골목 설계자','서로 다른 두 모퉁이에서 시야를 끊으세요.'],
 sample:['같은 주파수','역삼역 건널목에서 민서의 녹음을 받으세요.'],
 backup:['예비 전원','센터필드의 대체 전원을 켜세요.'],
 cups:['세 번째 잔','삼성역부터 역삼역까지 커피를 배달하고 셋의 약속을 고르세요.'],
 crema:['거품까지 그대로','도장 3개, 무충격, 안정도 90% 이상으로 커피를 전달하세요.'],
 promise:['우리만의 신호','민서의 소리 암호 세 줄을 풀고 내일의 약속을 정하세요.'],
 perfectEar:['한 번에 들었어요','다시 듣거나 틀리지 않고 민서의 암호를 모두 맞히세요.'],
 morning:['첫차의 두 잔','다음 날 아침, 민서와 12초짜리 소리 엽서를 완성하세요.'],
 clearTape:['잡음 없는 아침','첫차에서 세 소리를 모두 선명하게 녹음하세요.'],
 barista:['한 방울도','커피 안정도를 94% 이상 유지하고 엽서를 완성하세요.'],
 clear:['다시 흐르는 도시','역삼역까지 모든 전력망을 복구하세요.'],
 perfect:['한 치의 오차도 없이','최종 위상 조정을 실수 없이 세 번 맞히세요.'],
 all:['숨은 주파수','거리의 기록 칩 7개를 모두 수집하세요.'],
 aero:['바람의 기록','동쪽 급송에서 선율 GT를 타고 역삼 80 이상 3초, 선릉 이후 46 이하, 포스코 이후 80 이상 2초를 차례로 기록하세요. 충격을 받으면 재측정합니다.'],
 clean:['진동 주의','동쪽 급송을 큰 충격 없이 완주하세요.'],
 passenger:['창가 자리','217번을 타고 다른 정류장에서 내리세요.'],
 regular:['첫차부터 종점까지','217번으로 양방향 두 곳씩, 서로 다른 네 정류장에 내리세요.'],
 trip:['두 번째 출근길','자유 주행에서 동쪽 급송을 완주하세요.'],
 gold:['오후의 기록','동쪽 급송을 115초 안에 끝내세요.'],
 escape:['회수반 07','모의 추격에서 대로 돌파와 골목 잠행 기록을 모두 남기세요.'],
 narrow:['간발의 차','번호판 판독률이 70%를 넘긴 뒤 예비 인증 없이 추격에서 벗어나세요.'],
 parking:['주차의 달인','세 곳의 주차 의뢰를 모두 완료하세요.'],
 fleet:['테헤란로 차고','세 차종을 모두 운전하세요.'],
 skyline:['세 장의 서울','삼성·선릉·역삼 단말로 세 랜드마크를 촬영하세요.'],
 ten:['도시 탐험가','누적 10km를 달리세요.']
}
const KEY='thr:blackout:1'
export function copyState(input:unknown):Progress{
 const p=defaults(),s=input as Partial<Progress>
 if(!s||s.version!==1)return p
 const finite=(val:unknown,value=0,lo=0,hi=1e9)=>typeof val==='number'&&Number.isFinite(val)&&val>=lo&&val<=hi?val:value
 const integer=(val:unknown,high:number,base=0)=>Number.isInteger(val)?finite(val,base,0,high):base
 const pose=(val:Pose|undefined)=>val&&[val.x,val.z,val.yaw].every(Number.isFinite)&&Math.abs(val.x)<=2050&&Math.abs(val.z)<=350?{x:val.x,z:val.z,yaw:wrap(val.yaw)}:undefined
 const list=(values:unknown,high:number)=>Array.isArray(values)?Array.from(new Set<number>(values.filter(v=>Number.isInteger(v)&&v<=high&&v>=0))):[]
 // Rebuild the data from known values. No saved, user-editable field can
 // be interpreted as HTML or an arbitrary resource or array index.
 p.stage=integer(s.stage,10)
 p.mode=s.mode==='roam'||p.stage===10?'roam':'story'
 p.choice=parseRoute(s.choice)
 p.kind=integer(s.kind,2)
 p.car=pose(s.car)
 p.walk=pose(s.walk)
 if(Array.isArray(s.spares)&&s.spares.length===3){
  const vehicles=s.spares.map(v=>({...pose(v),kind:integer(v?.kind,2)}))
  if(vehicles.every(v=>v.x!==undefined))p.spares=vehicles as Progress['spares']
 }
 p.stamps=list(s.stamps,lastStop).filter(i=>i%perSide!==0)
 p.received=restoreMessages(s.received)
 if(Array.isArray(s.photos))p.photos=[0,1,2].map(i=>lensPose(s.photos?.[i]))
 p.badges=Array.isArray(s.badges)?Array.from(new Set(s.badges.filter(v=>typeof v==='string'&&Object.hasOwn(awards,v)))):[]
 p.collected=list(s.collected,6);p.parked=list(s.parked,2)
 p.best=integer(s.best,999)
 p.zone=integer(s.zone,7);p.sync=integer(s.sync,3);p.perfect=integer(s.perfect,3)
 p.attempts=integer(s.attempts,999999)
 p.elapsed=finite(s.elapsed);p.challengeBest=finite(s.challengeBest)
 p.pace=readPace(s.pace,p.challengeBest)
 p.distance=finite(s.distance);p.bestRun=finite(s.bestRun)
 p.routeWin=s.routeWin==='speed'||s.routeWin==='corner'||s.routeWin==='reply'?s.routeWin:''
 if(p.stage===7&&p.routeWin==='reply'){
  if(p.mode==='story')p.convoy=readConvoy(s.convoy)
  if(s.rejoin){
   const index=integer(s.rejoin.index,stations.length-1,-1),lane=integer(s.rejoin.lane,3)
   if(index>=0&&lane>0)p.rejoin={index,lane}
  }
 }
 p.corner=integer(s.corner,4)
 if(s.activity==='park'||s.activity==='sprint'||s.activity==='chips'||s.activity==='drill'||s.activity==='survey')p.activity=s.activity
 if((p.mode==='roam'||p.stage===10)&&!p.activity)p.ticket=readTicket(s.ticket)
 if(p.mode==='roam'&&!p.activity&&(p.badges.includes('clear')||p.stage===10||s.dawn?.delivery)){
  const d=readMorning(s.dawn,p.ticket)
  if(d&&(d.delivery||p.stage===10||p.badges.includes('clear')))p.dawn=d
 }
 if(p.badges.includes('cups')){
  p.outings=list(s.outings,2)
  p.coffeeBest=integer(s.coffeeBest,1000)
 }
 if(p.badges.includes('promise'))p.promises=list(s.promises,2)
 if(p.badges.includes('morning')){
  p.bestTakes=integer(s.bestTakes,3);p.firstOrder=integer(s.firstOrder,5)
  p.postcards=list(s.postcards,5)
  if(!p.postcards.includes(p.firstOrder))p.postcards.push(p.firstOrder)
 }
 p.practice=parseRoute(s.practice)
 p.replyBest=finite(s.replyBest,0,1,1200)
 if(Array.isArray(s.practiceBest))p.practiceBest=[finite(s.practiceBest[0],0,1,1200),finite(s.practiceBest[1],0,1,1200)]
 p.bay=integer(s.bay,2)
 if(s.destination&&Number.isFinite(s.destination.x)&&Number.isFinite(s.destination.z)){
  const {x,z}=s.destination
  if(Math.abs(x)<=1750&&Math.abs(z)<=300)p.destination={x,z}
 }
 const m=s.settings
 if(m&&typeof m==='object'){
  p.settings.crewVan=m.crewVan===true&&p.badges.includes('pair')
  p.settings.view=integer(m.view,3);p.settings.quality=integer(m.quality,2,2)
  p.settings.steer=finite(m.steer,1,.6,1.4)
  p.settings.volume=finite(m.volume,.72,0,1)
  p.settings.paints=[0,1,2].map(i=>integer(m.paints?.[i],6))
  for(const key of ['sound','assist','music','reduced','ghost','signals','pedals'] as const)
   if(typeof m[key]==='boolean')p.settings[key]=m[key]
 }
 return p
}
export class Save {
 constructor(readonly episode:boolean|'signal'|'delivery'|'gt'|'fitting'|'ss05'|'avenue'|'fleet'=false){}
 private get local(){return this.episode==='fleet'?'fleet':this.episode==='avenue'?'avenue':this.episode==='ss05'?'ss05':this.episode==='fitting'?'isol-fitting':this.episode==='gt'?'gt-test':this.episode==='delivery'?'coffee-delivery':this.episode==='signal'?'sound-signal':this.episode?'first-morning':'local'}
 private get key(){return this.episode?KEY+':'+this.local:KEY}
 db:IDBDatabase|null=null
 available=true
 private serial=0
 async read():Promise<Progress>{
  let mirror: {rev:number;data:Progress}|undefined
  try{mirror=JSON.parse(localStorage.getItem(this.key)||'null')}catch{}
  try{
   const db=await new Promise<IDBDatabase>((resolve,reject)=>{
    const q=indexedDB.open('TeheranBlackout',1)
    q.onupgradeneeded=()=>q.result.createObjectStore('profile')
    q.onerror=()=>reject(q.error)
    q.onblocked=()=>reject(new Error('저장소 사용 중'))
    q.onsuccess=()=>resolve(q.result)
   })
   db.onversionchange=()=>{db.close();this.db=null}
   this.db=db
   const backup=await new Promise<typeof mirror>((resolve,reject)=>{
    const q=db.transaction('profile').objectStore('profile').get(this.local)
    q.onsuccess=()=>resolve(q.result);q.onerror=reject
   })
   if(backup && backup.rev>(mirror?.rev||0))mirror=backup
  }catch{
   try{localStorage.setItem(KEY+':probe','1');localStorage.removeItem(KEY+':probe')}catch{this.available=false}
  }
  this.serial=typeof mirror?.rev==='number'&&Number.isSafeInteger(mirror.rev)?mirror.rev:0
  return copyState(mirror?.data)
 }
 write(s:Progress){
  const record={rev:Math.max(Date.now(),this.serial+1),data:s}
  this.serial=record.rev
  let mirror=false
  try{localStorage.setItem(this.key,JSON.stringify(record));mirror=true}catch{}
  try{
   if(this.db){
    const tx=this.db.transaction('profile','readwrite')
    tx.objectStore('profile').put(record,this.local)
    tx.onabort=()=>{if(!mirror)this.available=false}
   }else if(!mirror)this.available=false
  }catch{if(!mirror)this.available=false}
 }
}
