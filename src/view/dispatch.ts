import {Euler,Quaternion,type Object3D} from 'three'
import {lerp,smooth} from '../math'
import type {ActorView} from './assets'
import {BlinkLayer} from './locomotion'
import {pronounce} from './syllables'

/** Field recordings in the inspector. The player can replay any line without
 * changing the campaign log. Cue time is local to the current take. */
export const takesIsol=[
 {place:'역삼역',text:'기사님, 들리세요? 신호가 돌아왔어요.',length:2.79},
 {place:'선릉역',text:'또 두 시 십칠 분. 혜진아, 그 명령, 또 왔어.',length:3.38},
 {place:'삼성역',text:'오 번 출구, 노란 단말 맞지? 내가 내려서 볼게.',length:3.13}
] as const

// Phrase breaks in the three subtitles, in seconds. Check the receiver,
// exchange a look with the other person, then respond to the last clause.
const beats=[
 {turn:.54,pause:1.34,reply:1.58,side:-1},
 {turn:1.27,pause:1.96,reply:2.76,side:1},
 {turn:.73,pause:.74,reply:1.97,side:-1}
]
const pulse=(t:number,start:number,peak:number,end:number)=>smooth(start,peak,t)*(1-smooth(peak,end,t))

const followThrough=(t:number,turn:number)=>smooth(.13,.41,t)*(1-smooth(turn+.095,turn+.406,t))

function articulate(text:string,t:number,span:number){
 const shape=pronounce(text,t,span)
 // Leave ㅁ, ㅂ, ㅍ and phrase closures untouched. Else blend a short
 // window around this pose in seconds, independent of display rate.
 if(!shape.aperture)return shape
 const before=pronounce(text,t-.024,span)
 const after=pronounce(text,t+.024,span)
 shape.aperture=.6*shape.aperture+.2*(before.aperture+after.aperture)
 // Begin rounding toward the next vowel while the lips are still open.
 const next=pronounce(text,t+.052,span)
 shape.rounding=lerp(shape.rounding,next.rounding,.36*smooth(0,.15,next.aperture))
 return shape
}

export function dispatch(mood:number,elapsed:number,quiet:boolean,yaw:number){
 const take=takesIsol[mood]
 const t=quiet||!take?0:elapsed
 const speaking=take&&!quiet?smooth(0,.12,t)*(1-smooth(take.length-.18,take.length,t)):0
 const relief=quiet?1:smooth(1.14,2.13,t)
 const focus=mood===1,call=mood===2
 const {turn,reply,side}=beats[mood]??beats[0]
 // Acquire the target quickly, hold it, then let the head catch up.
 const glance=smooth(.038,.094,t)*(1-smooth(turn,turn+.053,t))
 const follow=followThrough(t,turn)
 const question=pulse(t,turn-.23,turn+.06,turn+.49)
 const answer=pulse(t,reply-.125,reply+.15,reply+.52)
 const check=smooth(reply-.22,reply-.17,t)*(1-smooth(reply+.16,reply+.22,t))
 const after=take?Math.max(0,t-take.length):0
 const drift=.098*Math.sin(Math.floor(after*1.52)*3.86)
 return {
  smile:mood===0?.28+.64*relief:call?.19+.19*answer:0,
  brow:(focus?-.73:call?.35:.12)+.3*question-.19*answer,
  emphasis:side*(.86*question-.58*answer),
  squint:focus?.36+.24*glance:.05+.12*check,
  speech:speaking,
  lookX:take?Math.sin(yaw)*.5+side*(.56*glance-.26*follow-.23*check)+drift:0,
  lookY:take?-.57*glance+.22*follow+(focus?-.49:.29)*check:0,
  ...(take?articulate(take.text,t,take.length):{})
 }
}

/** Temporary upper-body layer for radio close-ups. Restore the underlying
 * sample before any mixer update, vehicle preview or full-body animation. */
export class RadioGesture {
 private joints:Object3D[]
 private blink:BlinkLayer
 private saved:Quaternion[]
 private angles=new Euler()
 private delta=new Quaternion()
 private applied=false
 constructor(actor:ActorView){
  this.joints=['Chest','Neck','Head','Tail'].map(n=>actor.skin.getObjectByName(n)!).filter(Boolean)
  this.saved=this.joints.map(()=>new Quaternion())
  this.blink=new BlinkLayer(actor)
 }
 restore(){
  if(!this.applied)return
  for(let i=0;i<this.joints.length;i++)this.joints[i].quaternion.copy(this.saved[i])
  this.blink.restore()
  this.applied=false
 }
 private turn(index:number,x:number,y:number,z:number){
  const q=this.joints[index].quaternion
  this.saved[index].copy(q)
  q.premultiply(this.delta.setFromEuler(this.angles.set(x,y,z,'YXZ'))).normalize()
 }
 apply(mood:number,t:number){
  const {turn,pause,reply,side}=beats[mood]
  const check=followThrough(t,turn)
  const tilt=pulse(t,turn-.14,turn+.16,turn+.63)
  const replyNod=pulse(t,reply,reply+.14,reply+.41)
  const settle=pulse(t,reply+.19,reply+.39,reply+.71)
  const pitch=-.062*check+.031*tilt-(mood===1?.046:.085)*replyNod+.024*settle
  const yaw=side*(-.075*check+.034*replyNod)
  const roll=side*(.049*tilt-.016*check)
  this.turn(0,-.012*check+.005*settle,yaw*.16,roll*.1)
  this.turn(1,pitch*.41,yaw*.38,roll*.38)
  this.turn(2,pitch*.59,yaw*.46,roll*.52)
  if(this.joints[3])this.turn(3,-.45*pitch,-.32*yaw,-.54*roll)
  this.blink.apply(t,pause)
  this.applied=true
 }
}
