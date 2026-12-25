/** Minseo's reply at the crossing. The clues are the three original
 * field recordings. Their visible counterparts follow the same clock. */
import type {Frame,Tap} from './controls'
import {rng} from './math'

export const tokens=['내일도','여기서','두 잔'] as const
export const choices=[
 ['먼저 올게요','그럼 전 내일도 창가에 앉을게요.','내일도 몇 시에 올까요?','여섯 시 십칠 분. 오늘이랑 같은 자리요.'],
 ['제가 살게요','내일도 제가 커피 살게요.','오늘도 이솔 씨가 샀잖아요.','그럼 소금빵은 제가, 커피는 민서 씨가 어때요?'],
 ['세 잔 어때요','내일은 세 잔 어때요?','세 잔이요?','태성 기사님도 첫차 끝나고 여기서 쉬신대요.']
] as const
export const padKeys:Tap[]=['wing','shop','bell']
export const signalStates=['intro','listen','input','found','invite','reply','done'] as const
export type SignalPhase=typeof signalStates[number]
export type SignalSave={stage:SignalPhase;seed:number;round:number;filled:number;wrong:number;extra:number;assistance:number;time:number;choice:number;returnToCard:boolean}
export function readSignal(src:unknown):SignalSave|undefined{
 if(!src||typeof src!=='object')return
 const {stage,seed,round,filled,wrong,extra,assistance,time,choice,returnToCard}=src as SignalSave
 const whole=(n:number,max:number)=>Number.isInteger(n)&&n>=0&&n<=max
 if(typeof returnToCard!=='boolean'||assistance>wrong+extra)return
 if(!signalStates.includes(stage)||!whole(seed,0x7fffffff)||!whole(round,2)||!whole(filled,3+round)||
  !whole(wrong,999)||!whole(extra,999)||!whole(assistance,2)||!Number.isFinite(time)||time<0||time>1e6||!whole(choice,2))return
 const last=stage==='reply'||stage==='done'||stage==='invite'
 if(last&&round!==2||stage==='intro'&&(round!==0||filled>0))return
 if((last||stage==='found')!==(filled===3+round))return
 return {stage,seed,round,filled,wrong,extra,assistance,time,choice,returnToCard}
}

/** Every invitation uses all three sounds. Never run identical sounds
 * together, even across a round boundary. */
export function invitation(seed:number){
 const r=rng(seed+41)
 const result:number[][]=[]
 let last=-1
 for(let n=3;n<=5;n++){
  const seq:number[]=[]
  for(let i=0;i<n;i++){
   const keys=[0,1,2].filter(j=>j!==last&&(i>=3||!seq.includes(j)))
   last=keys[Math.floor(r()*keys.length)]
   seq.push(last)
  }
  result.push(seq)
 }
 return result
}
const offsets=[.798,.635,.892]
export class Signal {
 stage:SignalPhase='intro'
 time=0
 round=0
 filled=0
 wrong=0
 extra=0
 choice=0
 flash=-1
 miss=false
 age=99
 assistance=0
 private rows:number[][]
 constructor(readonly seed:number,readonly returnToCard=false){
  this.rows=invitation(seed)
 }
 static restore(data:SignalSave){
  const s=Object.assign(new Signal(data.seed,data.returnToCard),data)
  // A player rejoining in the middle of a sound gets to hear the full row.
  if(data.stage==='listen')s.time=0
  return s
 }
 snapshot():SignalSave{
  const {stage,seed,round,filled,wrong,extra,assistance,time,choice,returnToCard}=this
  return {stage,seed,round,filled,wrong,extra,assistance,time,choice,returnToCard}
 }
 get row(){return this.rows[this.round]}
 get ready(){return this.stage==='input'}
 get speed(){return (this.assistance>0?1.31:1.083)-.046*this.round}
 get beat(){return Math.floor((this.time-.68)/this.speed)}
 get focus(){
  if(this.stage==='listen'&&this.beat>=0&&this.beat<this.row.length&&this.time-.68-this.beat*this.speed<this.speed-.154)return this.row[this.beat]
  return (this.ready||this.stage==='found')&&this.age<.42?this.flash:-1
 }
 get hint(){return this.ready&&this.assistance>=2?this.row[this.filled]:-1}
 get tape(){
  const id=this.focus
  if(id<0)return null
  const t=this.stage==='listen'?this.time-.68-this.beat*this.speed:this.age
  if(t>.798)return null
  return {id,time:offsets[id]+t,stage:'signal'}
 }
 get found(){return this.round+Number(!['intro','listen','input'].includes(this.stage))}
 get line():[string,string]{
  const c=choices[this.choice]
  switch(this.stage){
   case 'intro':return ['민서',this.time<3.4?'오늘 담은 세 소리로 암호를 만들었어요.':'순서대로 돌려주면 제 쪽지가 열려요.']
   case 'listen':return ['민서',this.beat<0?'잘 들어 봐요.':'불이 들어오는 순서를 기억하세요.']
   case 'input':return this.miss&&this.age<2.13?['민서','괜찮아요. 맞힌 데까지는 남아 있어요.']:['이솔',this.filled?'다음 소리는…':'이 순서였지?']
   case 'found':return ['민서',['첫 마디는 “내일도”예요.','“여기서”. 어디인지는 알죠?','끝은 “두 잔”. 자, 이어 볼까요?'][this.round]]
   case 'invite':return ['민서','내일도 여기서 두 잔, 어때요?']
   case 'reply':return this.time<2.6?['이솔',c[1]]:this.time<5.45?['민서',c[2]]:[this.choice===0?'민서':'이솔',c[3]]
   case 'done':return ['민서',['늦으면 먼저 한 모금 마실게요.','좋아요. 커피는 제가 사 올게요.','그럼 한 잔은 꼭 디카페인으로요.'][this.choice]]
  }
 }
 get speakingTime(){
  const t=this.time
  if(this.stage==='reply')return t<2.6?t:t<5.45?t-2.6:t-5.45
  if(this.stage==='intro'&&t>3.4)return t-3.4
  if(this.ready)return this.age
  return this.stage==='listen'?99:t
 }
 private enter(stage:SignalPhase){
  this.stage=stage;this.time=0;this.age=99;this.flash=-1;this.miss=false
  return 'save' as const
 }
 tick(f:Frame,dt:number):'save'|'won'|'exit'|'restart'|undefined{
  this.time+=dt;this.age+=dt
  if(f.tap.has('enter'))return 'exit'
  const use=f.tap.has('use'),again=f.tap.has('route')
  const pad=padKeys.findIndex(k=>f.tap.has(k))
  if(this.stage==='intro'){
   if(use)return this.enter('listen')
  }else if(this.stage==='listen'){
   if(this.time>=.68+this.row.length*this.speed)return this.enter('input')
  }else if(this.ready){
   if(again){
    this.extra=Math.min(999,this.extra+1);this.assistance=Math.min(2,this.assistance+1)
    return this.enter('listen')
   }
   if(pad<0)return
   this.miss=this.row[this.filled]!==pad
   this.flash=pad;this.age=0
   if(this.miss){
    this.wrong=Math.min(999,this.wrong+1);this.assistance=Math.min(2,this.assistance+1)
   }else if(++this.filled===this.row.length){
    this.enter('found');this.flash=pad;this.age=0
   }
   return 'save'
  }else if(this.stage==='found'){
   if(this.time>=2.74||use&&this.time>.455){
    if(this.round===2)return this.enter('invite')
    this.round++;this.filled=this.assistance=0
    return this.enter('listen')
   }
  }else if(this.stage==='invite'&&pad>=0){
   this.choice=pad
   return this.enter('reply')
  }else if(this.stage==='reply'&&(this.time>=8.8||use)){
   this.enter('done')
   return 'won'
  }else if(this.stage==='done'&&again)return 'restart'
 }
}
