import {clamp} from './math'
import type {Effect,Game} from './game'
type Layer='drive'|'pursuit'|'motor'|'electric'|'tire'|'city'
type Sample=Effect|Layer
type Loop={track:AudioBufferSourceNode;channel:GainNode}
const vol={door:.83,foot:.68,horn:.55,impact:.85,relay:.94,tire:.25,radio:.36,sensor:.64,breaker:.73,air:.85,latch:.86}
const layers:Layer[]=['motor','electric','city','tire','drive','pursuit']
const samples:Sample[]=['foot','door','relay','impact','horn','radio','sensor','breaker','air','latch',...layers]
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
 private async load(ctx:AudioContext,name:Sample){
  try{
   const res=await fetch('/audio/'+name+'.mp3')
   if(!res.ok)throw Error(name)
   const buffer=await ctx.decodeAudioData(await res.arrayBuffer())
   this.samples.set(name,buffer)
   if(layers.includes(name as Layer)){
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
  if(!ctx||!buffer||this.paused||!this.g.state.settings.sound)return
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
 pause(value:boolean){
  this.paused=value;this.sync(true)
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
  if(!master)return
  const loop=(name:Layer,volume:number,rate=1,fade=.09)=>{
   const l=this.loops.get(name)
   if(!l)return
   target(l.channel.gain,volume,fade)
   if(name==='electric'||name==='motor'||name==='tire')target(l.track.playbackRate,rate,.055)
  }
  const a=g.car,n=Math.abs(a.speed),ev=g.state.kind===0
  const rpm=clamp(n/38,0,1),load=Math.abs(a.snap[15])
  const drift=clamp((Math.abs(a.slip)-1.23)*.22,0,1)
  const braking=a.snap[27]*clamp((n-8)/45,0,.4)
  const score=s.music&&g.driveStarted?(g.radioTime?.154:.235):0
  loop('drive',g.chase.active?0:score,1,.5)
  loop('pursuit',g.chase.active?score*1.48:0,1,.32)
  loop('city',g.walking?.29:.16)
  const throttle=g.walking?0:.085+load*.26+rpm*.16
  loop('electric',ev?throttle*1.52:0,.68+rpm*.96+load*.14)
  loop('motor',ev?0:throttle,(.68+rpm*.64+load*.19)*(g.state.kind===2?.86:1))
  loop('tire',g.walking?0:.23*Math.max(drift,braking),.92+rpm*.16)
 }
}
