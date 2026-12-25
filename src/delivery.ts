import type {Game} from './game'
import {clamp,dist,lerp} from './math'
import type {Frame} from './controls'

export const tastings=[
 {x:744,name:'포스코센터',low:31,high:52,hit:'민서  /  유리벽에서 반사된 햇살이 여기까지 오네요.'},
 {x:11,name:'선릉역',low:23,high:39,hit:'민서  /  그날 기사님이 건널목에서 기다려 주셨잖아요.'},
 {x:-595,name:'센터필드',low:36,high:56,hit:'태성  /  애써 오실 것 없는데… 전 디카페인입니다.'}
] as const
export const drinks=['창가 자리','우산 한 개','다음 정거장'] as const
export const replies=['창가로 갈까요?','비가 와도요?','같이 탈까요?'] as const
const endings=[
 ['창가에 자리 하나 비워 뒀어요.','운전석 말고 창가는 참 오랜만이네요.','오늘은 제가 창밖 이야기를 해 드릴게요.'],
 ['내일 비가 와도 만나요.','그럼 정류장에 우산 하나 챙겨 둘게요.','세 사람이 쓰려면 꽤 큰 우산이어야겠네요.'],
 ['다음엔 셋이 같이 타면 어때요?','마침 내일은 쉬는 날입니다.','좋아요. 이번엔 제가 하차벨 누를게요.']
]
export const deliveryStart=1423
export type Receipt={stamps:number[];seconds:number;hits:number;assisted:boolean;choice:number;begun:boolean}
export function readReceipt(raw:unknown):Receipt|undefined{
 if(!raw||typeof raw!=='object')return
 const {stamps,seconds,hits,assisted,choice,begun}=raw as Receipt
 if(!Array.isArray(stamps)||stamps.length>3||!Array.from(stamps).every(n=>n===0||n===1)||
  !Number.isInteger(hits)||hits<0||hits>999||!Number.isFinite(seconds)||seconds<0||seconds>86400||
  typeof assisted!=='boolean'||typeof begun!=='boolean'||!Number.isInteger(choice)||choice< -1||choice>2)return
 if(!begun&&(stamps.length||hits||seconds||choice!==-1))return
 return {stamps:[...stamps],seconds,hits,assisted,choice,begun}
}

/** Project the change in world velocity onto the car's horizontal axes.
 * The free surface lags behind the vessel. Springs run at the physics
 * tick, independent of display cadence. Reset derivatives on resume. */
export class Cup {
 lateral=0
 fore=0
 private dx=0
 private dy=0
 private previous?:[number,number]
 move(vx:number,vz:number,yaw:number,dt:number){
  const p=this.previous??[vx,vz]
  const x=clamp((vx-p[0])/dt,-17,17),z=clamp((vz-p[1])/dt,-17,17)
  p[0]=vx;p[1]=vz;this.previous=p
  const s=Math.sin(yaw),c=Math.cos(yaw)
  this.dx+=((z*s-x*c-9.81*this.lateral)*12-10.2*this.dx)*dt
  this.dy+=((z*c+x*s-9.81*this.fore)*12-10.2*this.dy)*dt
  this.lateral=clamp(this.lateral+dt*this.dx,-1.65,1.65)
  this.fore=clamp(this.fore+dt*this.dy,-1.65,1.65)
  return this.slope
 }
 get slope(){return Math.hypot(this.lateral,this.fore)}
}
export class Delivery {
 stamps:number[]=[]
 seconds=0
 hits=0
 assisted=true
 begun=false
 choice=-1
 cup=new Cup()
 lastStamp=-10
 private fromX=deliveryStart
 private lastSpeed=0
 private cooling=0
 static restore(data:Receipt,x:number){
  const job=new Delivery()
  Object.assign(job,data,{stamps:data.stamps.slice(),fromX:x})
  return job
 }
 snapshot():Receipt{
  const {stamps,seconds,hits,assisted,begun,choice}=this
  return {stamps:stamps.slice(),seconds,hits,assisted,choice,begun}
 }
 get target(){return tastings[this.stamps.length]}
 get marks(){return this.stamps.reduce((a,b)=>a+b,0)}
 score(balance:number){return this.marks*100+Math.round(balance*700)}
 get complete(){return this.choice>=0}
 goal(g:Game){
  const t=this.target,x=t?t.x:g.passenger.x+2
  return {x,z:g.city.lane(x,t?2:3,true),name:t?t.name:'역삼역 하차 지점'}
 }
 parked(g:Game){
  return !this.target&&dist(this.goal(g),g.car)<20&&Math.abs(g.car.z-this.goal(g).z)<9
 }
 hint(g:Game){
  if(!this.begun)return '가속하면 출발합니다'
  if(this.parked(g))return g.car.kmh>7?'커피를 들고 내리려면 제동하세요':'정차 완료 · 내려서 민서에게'
  const t=this.target
  if(!t)return g.car.x<this.goal(g).x-19?'하차 지점으로 돌아가세요':'역삼역 오른쪽 차로에 정차'
  return t.name+'  ·  '+t.low+'~'+t.high+' km/h'
 }
 control(f:Frame,g:Game):Frame{
  if(f.tap.has('route')){
   this.assisted=!this.assisted
   g.message(this.assisted?'완충 모드 켬':'직접 가속',this.assisted?'가속을 부드럽게 · 최고 45 km/h':'다음 구간의 권장 속도를 확인하세요',true,2.36)
   g.save()
  }
  if(!this.begun&&(f.throttle>0||f.tap.has('use'))){
   this.begun=true
   g.say('민서  /  기사님 첫차가 역삼에 도착했대요. 거품이 꺼지기 전에 만나요!',5.1)
   g.save()
  }
  if(!this.begun)return {...f,throttle:0,brake:1}
  if(!this.assisted||f.throttle<=0)return f
  const cap=12.55
  return {...f,throttle:Math.min(f.throttle,clamp((cap-g.car.speed)*.55+.08,0,.58))}
 }
 hit(g:Game){
  if(!this.begun||this.cooling>0)return
  this.hits=Math.min(this.hits+1,999)
  this.cooling=.82
  g.dawn.balance=Math.max(0,g.dawn.balance-.062)
 }
 advance(g:Game,dt:number){
  if(!this.begun)return
  const car=g.car
  this.seconds=Math.min(86400,this.seconds+dt);this.cooling-=dt
  const slope=this.cup.move(car.snap[8],car.snap[10],car.yaw,dt)
  const overflow=clamp(slope-.56,0,.68)
  g.dawn.balance=Math.max(0,g.dawn.balance-dt*.059*overflow)
  const t=this.target
  if(t&&car.x<=t.x&&this.fromX>=t.x){
   const speed=lerp(this.lastSpeed,car.kmh,clamp((this.fromX-t.x)/Math.max(.001,this.fromX-car.x),0,1))
   const ok=speed>=t.low-.5&&speed<t.high+.5&&Math.abs(car.z-this.goal(g).z)<8.8
   this.stamps.push(+ok)
   this.lastStamp=this.seconds
   g.message(t.name+'  ·  '+Math.round(speed)+' km/h',ok?'커피 도장 +100':'도장을 놓쳤어요 · 배달은 계속됩니다',ok,2.6)
   if(ok)g.sound('relay',.56)
   g.say(ok?t.hit:['민서  /  괜찮아요. 다음은 선릉역이에요. 살짝 천천히.','민서  /  다음은 센터필드. 조금 속도를 내도 돼요.','태성  /  역삼역 출구 옆에서 기다릴게요.'][this.stamps.length-1],4.1)
   g.updateRoute(true);g.save()
  }
  this.fromX=car.x;this.lastSpeed=car.kmh
 }
 line(t:number,balance:number):[string,string,number]{
  if(this.complete){
   const i=t<2.48?0:t<5.5?1:2
   return [['이솔','태성','민서'][i],endings[this.choice][i],t-[0,2.48,5.5][i]]
  }
  if(t<3.1)return ['민서',balance>.88?'거품까지 그대로네요. 세 번째 잔은요?':'조금 흔들렸네요. 손은 안 데었어요?',t]
  if(t<6.7)return ['태성','여기 있어요. 디카페인은 제가 먼저 받았습니다.',t-3.1]
  return ['민서','내일 아침엔 뭘 할까요?',t-6.7]
 }
}
