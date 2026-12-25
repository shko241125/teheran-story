import {takes} from './daybreak'
import {clamp} from './math'
import type {Effect,Game} from './game'
import {cues,duration,extras,type SceneClip} from './coda'
type Layer='drive'|'pursuit'|'motor'|'electric'|'tire'|'city'|'cabin'|'morning'
type FieldEffect='cup'|'sidewalk'|(typeof takes)[number]['fx']
type Sample=Effect|Layer|SceneClip|FieldEffect
type Loop={track:AudioBufferSourceNode;channel:GainNode}
const vol={passcard:.46,busbell:.54,crosswalk:1.21,door:.83,foot:.68,horn:.55,impact:.85,relay:.94,tire:.25,radio:.36,sensor:.64,breaker:.73,air:.85,latch:.86}
const layers:Layer[]=['motor','electric','city','tire','drive','pursuit','cabin']
const samples:Sample[]=['foot','door','relay','impact','horn','radio','sensor','breaker','air','latch','passcard','busbell',...layers]
/** Playback and mixing only. All sources are decoded audio files. */
export class Mixer{
 ctx?:AudioContext
 out?:GainNode
 private loops=new Map<Layer,Loop>()
 private samples=new Map<Sample,AudioBuffer>()
 private last=new Map<Sample,number>()
 private paused=false
 private initialized=false
 private previous=0
 private preloaded=false
 private scene=false
 private preparedDawn=false
 private music?:Loop&{start:number;name:FieldEffect}
 private field?:Loop&{start:number;name:FieldEffect}
 private epoch=-99
 private scheduled=new Map<number,Loop>()
 constructor(readonly g:Game){g.sound=(e,p)=>this.effect(e,p)}
 gesture(){
  if(!this.g.state.settings.sound||typeof AudioContext==='undefined')return
  if(!this.ctx){
   try{
    const ctx=this.ctx=new AudioContext({latencyHint:'interactive'})
    this.out=ctx.createGain();this.out.gain.value=0
    const comp=ctx.createDynamicsCompressor()
    comp.threshold.value=-7;comp.ratio.value=5;comp.attack.value=.008
    this.out.connect(comp);comp.connect(ctx.destination)
   }catch(e){console.warn('Audio context',e);return}
  }
  const ctx=this.ctx
  if(ctx.state!=='running')void ctx.resume().catch(()=>{})
  if(!this.initialized){
   this.initialized=true
   for(const name of samples)void this.load(ctx,name)
  }
  this.sync(true)
 }
 preload(){
  if(!this.ctx||this.preloaded)return
  this.preloaded=true
  for(const name of extras)void this.load(this.ctx,name)
 }
 private async load(ctx:AudioContext,name:Sample){
  try{
   const res=await fetch('/audio/'+name+'.mp3')
   if(!res.ok)throw Error(name)
   const buffer=await ctx.decodeAudioData(await res.arrayBuffer())
   this.samples.set(name,buffer)
   if(layers.includes(name as Layer)||name==='morning'){
    const track=ctx.createBufferSource(),channel=ctx.createGain()
    track.buffer=buffer;track.loop=true;channel.gain.value=0
    track.connect(channel);channel.connect(this.out!)
    track.start()
    this.loops.set(name as Layer,{track,channel})
    this.sync(true)
   }
  }catch(e){console.warn('음원 로드 실패',name,e)}
 }
 private effect(name:Effect,power=1){
  const ctx=this.ctx,buffer=this.samples.get(name)
  if(!ctx||!buffer||this.scene||this.paused||!this.g.state.settings.sound)return
  const t=ctx.currentTime
  if(t-(this.last.get(name)??-1)<(name==='horn'?.42:name==='impact'?.24:.087))return
  this.last.set(name,t)
  const s=ctx.createBufferSource(),node=ctx.createGain()
  s.buffer=buffer
  if(name==='foot')s.playbackRate.value=.97+Math.random()*.16
  node.gain.value=vol[name]*clamp(power,0,1)
  s.connect(node);node.connect(this.out!)
  s.onended=()=>{s.disconnect();node.disconnect()}
  s.start()
 }
 private unschedule(){
  const t=this.ctx?.currentTime??0
  for(const {track,channel} of this.scheduled.values()){
   channel.gain.cancelScheduledValues(t)
   channel.gain.setTargetAtTime(0,t,.009)
   try{track.stop(t+.045)}catch{}
  }
  this.scheduled.clear()
  this.epoch=-99
 }
 pause(value:boolean){
  if(this.scene&&value)this.unschedule()
  this.paused=value;this.sync(true)
 }
 endFilm(){
  this.unschedule()
  this.scene=false
  this.pause(true)
 }
 film(time:number){
  const first=!this.scene||this.paused
  this.scene=true;this.paused=false
  const ctx=this.ctx,out=this.out
  if(!ctx||!out)return
  if(first)this.sync(true)
  const s=this.g.state.settings
  if(!s.sound){
   if(this.scheduled.size)this.unschedule()
   return
  }
  this.preload()
  const now=ctx.currentTime
  if(Math.abs(now-this.epoch-time)>.17){
   this.unschedule()
   this.epoch=now-time
  }
  for(let i=0;i<cues.length;i++){
   if(this.scheduled.has(i))continue
   const [start,name,gain,trim=0,span=duration]=cues[i]
   if(!s.music&&name==='reprise')continue
   const sample=this.samples.get(name)
   if(!sample)continue
   const offset=Math.max(0,now-this.epoch-start)
   const length=Math.min(span,sample.duration-trim,duration-start)-offset
   if(length<.023)continue
   const track=ctx.createBufferSource(),channel=ctx.createGain()
   track.buffer=sample
   track.connect(channel);channel.connect(out)
   const at=Math.max(now,this.epoch+start)
   channel.gain.value=0
   channel.gain.setValueAtTime(0,at)
   channel.gain.linearRampToValueAtTime(gain,at+.009)
   const fade=Math.min(length*.36,name==='shuttle'?.33:.068)
   channel.gain.setValueAtTime(gain,at+length-fade)
   channel.gain.linearRampToValueAtTime(0,at+length)
   this.scheduled.set(i,{track,channel})
   track.onended=()=>{track.disconnect();channel.disconnect()}
   track.start(at,trim+offset,length)
  }
 }
 /** Play recordings against the simulation clock. If the tab is
  * suspended, resume the current take at its saved sample offset. */
 private follow(key:'music'|'field',time=0,name?:FieldEffect,gain=1){
  const ctx=this.ctx!
  const now=ctx.currentTime,old=this[key]
  if(old){
   if(old.name===name&&Math.abs(now-old.start-time)<(key==='field'?.147:.44)){
    old.channel.gain.setTargetAtTime(gain,now,.06)
    return
   }
   old.channel.gain.cancelScheduledValues(now)
   old.channel.gain.setTargetAtTime(0,now,.011)
   try{old.track.stop(now+.065)}catch{}
   this[key]=undefined
  }
  if(!name||time<0)return
  const b=this.samples.get(name)
  if(!b||time>b.duration-.024)return
  const track=ctx.createBufferSource(),channel=ctx.createGain()
  track.buffer=b;channel.gain.value=0
  track.connect(channel);channel.connect(this.out!)
  channel.gain.setValueAtTime(0,now)
  channel.gain.linearRampToValueAtTime(gain,now+.014)
  track.onended=()=>{
   track.disconnect();channel.disconnect()
   if(this[key]?.track===track)this[key]=undefined
  }
  this[key]={track,channel,name,start:now-time}
  track.start(now,time)
 }
 private streetScore(enabled:boolean){
  const d=this.g.dawn
  if(!enabled||!d?.active||this.scene){
   if(this.field)this.follow('field')
   if(this.music)this.follow('music')
   return
  }
  if(!this.preparedDawn){
   this.preparedDawn=true
   for(const fx of ['morning','wings','storefront','cyclebell','cup','sidewalk'] as const)void this.load(this.ctx!,fx)
  }
  const play=this.g.state.settings.music&&d.walkTime>0&&(d.walking||d.phase==='collect'||d.phase==='serve')
  this.follow('music',d.walkTime,play?'sidewalk':undefined,.355*(d.phase==='serve'?clamp(1-d.elapsed*.62,0,1):1))
  const tape=d.tape
  if(tape)this.follow('field',tape.time,takes[tape.id].fx,[1.03,.795,1.19][tape.id])
  else if(d.phase==='collect'||d.phase==='serve')this.follow('field',d.elapsed,'cup',.77)
  else this.follow('field')
 }
 sync(force=false){
  const g=this.g,c=this.ctx
  if(!c||!this.out)return
  const t=c.currentTime
  if(!force&&t-this.previous<.038)return
  this.previous=t
  const s=g.state.settings,master=s.sound&&!this.paused?clamp(s.volume,0,1):0
  const target=(v:AudioParam,value:number,fade=.075)=>{
   if(force||Math.abs(v.value-value)>.0001)v.setTargetAtTime(value,t,fade)
  }
  if(force)target(this.out.gain,master,.06)
  this.streetScore(master>0)
  if(!master)return
  const loop=(name:Layer,volume:number,rate=1,fade=.09)=>{
   const l=this.loops.get(name)
   if(!l)return
   target(l.channel.gain,volume,fade)
   if(name==='electric'||name==='motor'||name==='tire'||name==='cabin')target(l.track.playbackRate,rate,.055)
  }
  if(this.scene){
   loop('morning',0)
   for(const k of layers)loop(k,k==='city'?.087:0,1,.055)
   return
  }
  const a=g.car,n=Math.abs(a.speed),ev=g.state.kind===0
  const rpm=clamp(n/38,0,1),load=Math.abs(a.snap[15])
  const drift=clamp((Math.abs(a.slip)-1.23)*.22,0,1)
  const braking=a.snap[27]*clamp((n-8)/45,0,.4)
  const dawn=g.dawn?.active,recording=dawn&&!!g.dawn.tape
  loop('morning',dawn?recording?.032:g.ride?.riding?.115:.229:0,1,.26)
  const score=s.music&&g.driveStarted&&!dawn?(g.radioTime?.154:.235):0
  const riding=g.ride?.riding
  const motion=riding?clamp((g.ride.bus?.speed||0)/10.8,0,1):0
  loop('cabin',riding?(recording?.056:(.33+.5*motion)*(dawn?.51:1)):0,.86+motion*.17,.13)
  loop('drive',g.chase.active?0:riding?score*.47:score,1,.5)
  loop('pursuit',g.chase.active?score*1.48:0,1,.32)
  loop('city',dawn?0:riding?.096:g.walking?.29:.16)
  const throttle=g.walking?0:.085+load*.26+rpm*.16
  loop('electric',ev?throttle*1.52:0,.68+rpm*.96+load*.14)
  loop('motor',ev?0:throttle,(.68+rpm*.64+load*.19)*(g.state.kind===2?.86:1))
  loop('tire',g.walking?0:.23*Math.max(drift,braking),.92+rpm*.16)
 }
}
