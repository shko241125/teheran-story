import type {Game} from './game'
import {clamp,dist} from './math'
import {assignments} from './residents'

type Post=typeof assignments[number]
type Role=Post['look']
type Beat=[line:string,gesture:string]
type Script={name:string;opening:string;reply:string;hint:Beat;working:Beat;done:string}
const scripts:Record<Role,Script>={
 station:{name:'정비반 태욱',opening:'이솔 씨, 모듈 하나 살렸어요!',reply:'제가 역삼까지 가져갈게요.',
  hint:['노란 원 안에서 모듈을 꺼내세요.','pointing_forward'],working:['잠금 풀었어요. 지금이요!','head_nod_yes'],done:'받았죠? 이제 차로 돌아가세요.'},
 rider:{name:'유도원 서연',opening:'앞은 열렸어요. 뒤를 조심해요!',reply:'확인했어요. 바로 빠질게요.',
  hint:['선릉역 신호를 지나세요.','two_hand_wave'],working:['이쪽이에요!','pointing_forward'],done:'회수차예요! 거리를 벌려요.'},
 utility:{name:'복구 기사 수진',opening:'여기요! 예비 전원은 제가 잡을게요.',reply:'좋아요. 신호는 제가 이을게요.',
  hint:['단말 옆 노란 원에서 연결해요.','pointing_forward'],working:['전압 안정됐어요. 그대로!','acknowledging'],done:'불 들어왔어요! 다음은 역삼이에요.'},
 host:{name:'역삼역 지윤',opening:'건널목 앞에 사람들이 기다려요.',reply:'제가 신호부터 살릴게요.',
  hint:['여기 단말부터 고쳐 주세요.','acknowledging'],working:['신호가 잡혀요!','excited'],done:'초록 칸에 맞춰 주세요.'}
}

// Gameplay owns the cue clock. Animation LOD, missing assets, pauses and
// camera cuts cannot retrigger a line or change a repair outcome.
export class FieldTalk {
 current?:{job:Post;speaker:string;line:string;gesture:string;start:number;length:number;reply:boolean;success:boolean}
 private job?:Post
 private start=0
 private beat=-1
 private say(job:Post,time:number,beat:number,words:Beat,length:number){
  if(this.beat===beat)return
  this.beat=beat
  this.current={job,speaker:beat===1?'이솔':scripts[job.look].name,line:words[0],gesture:words[1],
   start:time,length,reply:beat===1,success:beat===4}
 }
 update(g:Game){
  const {stage}=g.state,now=g.time
  if(this.current&&now>=this.current.start+this.current.length)this.current=undefined
  if(this.job&&(!g.story||stage<this.job.stage||stage>this.job.stage+1||
     dist(g.player,this.job)>(this.job.stage===5?50:15)||!g.walking&&this.job.stage!==5)){
   this.job=this.current=undefined;this.beat=-1
  }
  if(!g.story)return
  if(!this.job){
   const job=assignments.find(p=>p.stage===stage&&(g.walking||p.stage===5)&&dist(g.player,p)<(p.stage===5?32:8))
   if(!job)return
   this.job=job;this.start=now
  }
  const job=this.job,script=scripts[job.look],elapsed=now-this.start
  if(stage>job.stage)this.say(job,now,4,[script.done,job.success],3.15)
  else if(g.fixing?.target===job.post)this.say(job,now,3,script.working,2.1)
  else if(elapsed<2.9)this.say(job,now,0,[script.opening,job.arrival],2.9)
  else if(elapsed<5.4)this.say(job,now,1,[script.reply,'head_nod_yes'],2.5)
  else if(elapsed<9)this.say(job,now,2,script.hint,3.6)
 }
}

// Syllable pulses approximate the rhythm of unvoiced subtitles. Punctuation
// creates a pause, and a listener never mouths the player's answer.
export function expressionAt(talk:FieldTalk,role:string,time:number,reduced:boolean){
 if(reduced)return [0,0,0,0]
 const cue=talk.current,active=cue?.job.look===role
 const elapsed=cue?time-cue.start:0
 const envelope=active?clamp(Math.min(elapsed,cue.length-elapsed)*5,0,1):0
 let speech=0
 if(cue&&active&&!cue.reply&&envelope>0){
  const u=elapsed/cue.length*cue.line.length
  const ch=cue.line[Math.floor(u)]??''
  if(/[가-힣]/.test(ch))speech=(.55+.34*Math.sin(Math.PI*(u%1)))*(.71+.29*Math.sin(u*2.4))*envelope
 }
 const period=3.41+(role.length%4)*.37
 const blink=Math.max(0,1-Math.abs((time+role.length*.41)%period-.13)/.10)
 return [speech,active&&cue.success?.85*envelope:envelope*.19,active?envelope*(.38+.19*Math.cos(6*elapsed)):0,blink]
}
