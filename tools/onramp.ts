/** Standardized, fallible driver for approach/braking checks. No teleports,
 * resets or looking into the future. 'late' reacts to the waypoint alone.
 * 'prompt' reacts to the same action cue as the HUD. */
import {freshGame} from './driver'
import {neutral} from '../src/controls'
import {kit,posco} from '../src/content'
import {dist,wrap} from '../src/math'
import type {Game} from '../src/game'
const mode=process.argv[2]||'late'
const delay=Number(process.argv[3])||.38
type Aim='kit'|'junction'
function shouldBrake(g:Game,d:number){
 if(mode==='late')return d<=25
 if(mode==='limit')return d<=40
 if(mode==='prompt')return g.approach?.brake
 return d<=Number(mode)
}
export async function onramp(kind:number,touch:boolean,aim:Aim,reaction:number){
 const stage=aim==='kit'?0:3
 const goal=stage===0?kit:posco
 const g=await freshGame({kind,stage,choice:'side'})
 let first=-1,impact=0,reached=false,near=1e4,at=0,kmh=0
 const f=neutral();f.touch=touch;f.throttle=1
 g.sound=e=>{
  if(e!=='impact')return
  impact++
  if(process.env.TRACE&& !touch)console.error('hit',aim,kind,g.time.toFixed(2),Math.round(g.car.x),g.car.z.toFixed(2),g.car.kmh,
   g.traffic.all.filter(v=>dist(g.car,v)<7.8).map(v=>[v.idx,v.lane,~~v.x,v.z.toFixed(1),v.yield.toFixed(1),v.speed.toFixed(1)]))
 }
 for(let i=0;i<60*40;i++){
  const d=dist(g.car,goal)
  near=Math.min(d,near)
  if(first<0&&shouldBrake(g,d)){first=i;at=Math.round(d);kmh=g.car.kmh}
  if(first>=0&&i-first>reaction*60){f.throttle=-1;if(g.car.kmh<2)f.throttle=0}
  // On this stretch, only press a steering key for a clear departure from the road.
  if(i%10===0){
   const diff=wrap(g.car.yaw-g.city.avenueYaw(g.car.x))
   const lateral=g.car.z-g.city.lane(g.car.x,2)
   const err=diff+lateral*.048
   f.turn=Math.abs(err)>.069?Math.sign(err)*.72:0
  }
  g.tick(f)
  reached=stage===0?g.state.stage===1:g.state.stage===4&&g.prompt?.key==='E'
  if(reached||g.car.x<goal.x-100||first>0&&i-first>60*6||first>0&&i-first>reaction*60&&g.car.kmh===0)break
 }
 const round=(v:number)=>Math.round(v*10)/10
 return {kind,touch,aim,reaction,cue:at,kmh,dx:round(g.car.x-goal.x),lateral:round(g.car.z-goal.z),closest:round(near),impact,reached:!!reached}
}
if(process.argv[1]?.endsWith('onramp.ts')){
 const data=[]
 for(const aim of ['kit','junction'] as const)for(const kind of [0,1,2])for(const touch of [false,true])for(const r of (process.argv[3]==='all'?[.18,.34,.48,.62]:[delay])){
  data.push(await onramp(kind,touch,aim,r))
 }
 console.log(JSON.stringify({mode,reached:data.filter(v=>v.reached).length,total:data.length,impacts:data.reduce((n,d)=>n+d.impact,0),data},null,1))
}
