import {smooth} from '../math'
import {pronounce} from './syllables'

/** Field recordings in the inspector. The player can replay any line without
 * changing the campaign log. Cue time is local to the current take. */
export const takesIsol=[
 {place:'역삼역',text:'기사님, 들리세요? 신호가 돌아왔어요.',length:2.79},
 {place:'선릉역',text:'또 두 시 십칠 분. 혜진아, 그 명령, 또 왔어.',length:3.38},
 {place:'삼성역',text:'오 번 출구, 노란 단말 맞지? 내가 내려서 볼게.',length:3.13}
] as const

export function dispatch(mood:number,elapsed:number,quiet:boolean,yaw:number){
 const take=takesIsol[mood]
 const t=quiet?0:elapsed
 const speaking=take&&!quiet?smooth(0,.12,t)*(1-smooth(take.length-.18,take.length,t)):0
 const listen=speaking*(1-smooth(.45,1.27,t))
 const relief=quiet?1:smooth(.38,1.85,t)
 const focus=mood===1,call=mood===2
 const gaze=quiet||!take?0:Math.sin(1.9*t)*.037-.42*listen
 return {
  smile:mood===0?.34+.61*relief:call?.23:0,
  brow:(focus?-.84:call?.49:.18)+.19*listen+.1*speaking*Math.sin(5*t),
  squint:focus?.42+.15*listen:.04+.11*listen,
  speech:speaking,
  lookX:take?Math.sin(yaw)*.5+gaze:0,lookY:gaze*.78,
  ...(speaking?pronounce(take.text,t,take.length):{})
 }
}
