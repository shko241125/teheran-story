/** Read-only acting cues. Street interactions and film clips stay in the
 * same world. All camera and expression offsets are tied to scene time. */
import type {PerspectiveCamera} from 'three'
import type {Game} from '../game'
import type {Attention} from './attention'
import type {ActorView} from './assets'
import {clamp,smooth} from '../math'
import {pronounce} from './syllables'
import {createExpression} from './expression'

const rigs=new WeakMap<ActorView,ReturnType<typeof createExpression>>()
export function rig(person:ActorView){
 let cue=rigs.get(person)
 if(!cue){
  cue=createExpression(person.skin,person.facialMotion)
  rigs.set(person,cue)
 }
 return cue
}

const stress=(t:number,duration:number)=>smooth(0,.11,t)*(1-smooth(duration-.23,duration,t))
export function conversation(g:Game,p:ActorView,dt:number,guest:boolean,driver=false,attention?:Attention){
 const e=g.dawn.signal,d=g.dawn,q=g.state.settings.reduced
 const control=rig(p)
 if(!control.enabled)return
 let smile=0,speech=0,brow=0,lookX=0,lookY=0,squint=0
 let clock=g.time
 let articulation:ReturnType<typeof pronounce>|undefined
 if(d.phase==='toast'){
  clock=d.clock
  const [who,text,t]=d.delivery!.line(d.elapsed,d.balance)
  const active=who===(driver?'태성':guest?'민서':'이솔')
  const sec=clamp(text.replace(/[ !,.?]/g,'').length*.152,.98,2.68)
  speech=active?stress(t,sec):0
  if(active)articulation=pronounce(text,t,sec)
  const waiting=who==='태성'
  const thinking=active?smooth(0,.19,t)*(1-smooth(.42,.79,t)):0
  brow=active?.32+.26*thinking:.14
  smile=d.delivery!.complete?.83:driver?.62:guest?.48:.37
  lookX=driver?waiting?.22:who==='민서'?-.66:.71:waiting?(guest?-.85:.85):active?-.13:.03
  lookY=-.55*thinking
  squint=active?.13:0
 }else if(e){
  const [who,text]=e.line,actor=guest?'민서':'이솔'
  const t=e.speakingTime,active=actor===who
  const pad=e.focus
  clock=d.clock
  const reply=e.stage==='reply',end=e.stage==='done',listen=e.stage==='listen',found=e.stage==='found'
  const asking=e.stage==='invite',wrong=e.miss&&e.age<1.5
  const alive=active&&(!e.ready||wrong)
  const n=text.replace(/[ ?!,.…“”]/g,'').length
  const sec=clamp(n*.151,.73,2.53)
  speech=alive?stress(t,sec)*.96:0
  if(alive)articulation=pronounce(text,t,sec)
  smile=end?.99:asking||found?.79:reply?.61:listen?.11:wrong?guest?.31:.03:guest?.42:.2
  brow=(wrong?(guest?.37:-.45):listen?-.21:asking?.56:found?.62:active?.17:0)
    +speech*.3*Math.sin(clock*6)
  squint=(end?.21:found?.14:listen?.19:0)+.1*speech
  // The listener glances at the recorder, then lifts their eyes to
  // the other person just before the end of a phrase.
  const attending=listen||e.ready&&!wrong
  lookY=attending?guest?-.5:-.9:active?.023:-.08
  lookX=pad>=0?(pad-1)*(guest?-.47:.47):active?.12:-.12
 }else if(d.active){
  clock=d.clock
  if(d.phase==='serve'){
   const t=d.elapsed
   speech=guest?0:stress(t,2.38)
   smile=.23+.42*smooth(1.7,3,t);brow=.35*smooth(.7,2,t)
   lookY=-.68*smooth(.1,.72,t)*(1-smooth(1.86,2.86,t))
  }else if(d.table){
   const playing=d.phase==='play',post=d.phase==='post'
   smile=playing?.17+smooth(6,11,d.elapsed)*.49:post?.88:.37
   lookY=playing?-.53:-.064
   speech=guest&&d.captionTime>0?stress(d.elapsed,post?4.39:3.43):0
   brow=.3*speech+(playing?-.12:.15)
  }else if(guest){
   smile=.34
  }else{
   lookY=d.carrying?-.484:-.13
   brow=-d.drift*.82;squint=d.drift*.34
  }
 }else if(guest){
  const t=4.85-g.responding
  speech=g.responding>0?stress(t,4.4):0
  brow=speech*.47
  smile=g.sampled?.39:.05
 }else{
  const tense=g.chase.active||!!g.fixing
  squint=tense?.53:g.footSpeed>3?.21:.02
  smile=g.sampled&&g.responding>0?.47:0
  brow=tense?-.82:0
  if(!g.walking)lookX=clamp((g.car.snap[25]+g.car.snap[26])*(-.48),-1,1)
 }
 if(!q){
  lookX+=.088*Math.sin(Math.floor(clock*(guest?2.2:1.86))*4.4)
  lookY+=.046*Math.sin(clock*3.1)
 }
 const effort=g.walking?clamp((g.footSpeed-1.2)/4,0,1):0
 const pose={smile,speech:q?0:speech,brow,lookX,lookY,squint,quiet:q,effort,...articulation}
 if(attention&&e&&!q){
  // Follow the last audible pad. Never reveal an unplayed answer unless
  // the puzzle's own hint has already appeared after repeated mistakes.
  const pad=e.focus>=0?e.focus:e.hint
  const deciding=e.ready||e.stage==='listen'
  const x=pad>=0?(pad-1)*.86:deciding?0:.18
  const y=pad>=0?-.83:deciding?-.53:.03
  attention.aim(dt,pose,x,y)
 }else if(attention&&!g.walking&&!g.move&&!d.active){
  attention.drive(dt,pose,clamp(-(g.car.snap[25]+g.car.snap[26])*.83,-1,1),clock,q)
 }else attention?.clear()
 control.update(dt,pose,clock)
}

/** A reverse angle always stays on the east side of the line between
 * the two characters. The opposite shoulder frames the foreground. */
export function replyShot(g:Game,cam:PerspectiveCamera,ground:number){
 const d=g.dawn,e=d.signal
 const still=g.state.settings.reduced
 const vertical=cam.aspect<.87,tight=cam.aspect>2.04
 const {x,z}=g.passenger
 const guest=d.phase==='toast'?d.delivery!.line(d.elapsed,d.balance)[0]==='민서':e?e.stage==='reply'?e.line[0]==='민서':!e.ready:either(d.phase,d.elapsed)
 const sign=guest?1:-1,pz=z+(guest?0:.956)
 const dt=still?0:Math.sin(d.clock*.552)
 const offset=(vertical?.388:.456)+dt*.022
 const approach=(vertical?.891:1.046)+dt*.036
 const eyeHeight=ground+1.568
 cam.position.set(x+offset,eyeHeight+.012*dt,pz+sign*approach)
 const close=!!e&&!guest
 const ty=ground+(close?(vertical?1.464:1.455):vertical?1.433:tight?1.383:1.421)
 cam.lookAt(x+(vertical?.015:.082),ty,pz+sign*.078)
 cam.near=.026
 cam.fov=close?(vertical?clamp(30/Math.max(.57,cam.aspect),44,54):tight?35:32)
                :vertical?clamp(35/Math.max(.57,cam.aspect),50,62):tight?40:38
 cam.updateProjectionMatrix()
}
function either(phase:string,t:number){
 return phase!=='play'||t<4||t>=8
}
