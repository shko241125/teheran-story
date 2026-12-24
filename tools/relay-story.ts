/** Play the third path from Samseong without touching the progress
 * counters. At Yeoksam walk up to Minseo and bring her recording to the
 * terminal. Optional reload uses the same sanitiser as both save stores. */
import {freshGame,missionDriver,drive,walk} from './driver'
import {replyDriver} from './reply-driver'
import {convoyDriver} from './convoy'
import {copyState} from '../src/state'
import {neutral} from '../src/controls'
import {busAhead,followingAlert} from '../src/advice'
import {RIGHT} from '../src/motoring'
import {dist} from '../src/math'
import {carOverlap} from '../src/traffic'
import type {Game} from '../src/game'
import {writeFile} from 'node:fs/promises'

export function visitMinseo(g:Game){
 if(g.state.stage!==8||g.sampled||g.move||g.fixing)return missionDriver(g)
 const t=g.passenger,a=g.car
 if(g.walking){
  if(dist(t,g.person)>59)return missionDriver(g)
  if(!g.canTalk)return walk(g,t,1.89)
  const f=neutral();f.tap.add('use');return f
 }
 if(a.kmh<6&&dist(a,t)<12){
  const f=neutral();f.tap.add('enter');return f
 }
 const bus=busAhead(g),danger=followingAlert(g)
 const merge=bus?.merge&&bus.gap>a.speed*1.48+2.1&&a.kmh>7
 const left=a.z>g.city.lane(a.x,3)+1.35
 const stay=left&&(!!(g.blind&RIGHT)||g.traffic.all.some(v=>v.transit&&v.direction<0&&v.x-a.x<19&&a.x-v.x<108))
 const f=drive(g,{x:t.x+3.7,z:g.city.lane(t.x,merge||stay?2:3)},19,true)
 if(danger){
  f.throttle=0
  f.brake=Math.max(f.brake,Math.min(.91,.22+Math.max(0,a.speed-danger.car.speed)*.155))
 }
 return f
}
export async function deliver(kind:number,reload='',trace=false){
 let g=await freshGame({kind,choice:'reply'})
 const {input,log}=replyDriver(g)
 let impacts=0,overlaps=0,meet=0,changed=false
 const listen=()=>g.sound=e=>{if(e==='impact'){impacts++;if(trace)console.log('HIT',g.state.stage,Math.round(g.car.x),g.car.z.toFixed(1))}}
 listen()
 let k=-1,at=0
 const path:number[][]=[]
 for(let i=0;i<60*400&&!g.page;i++){
  if(k!==g.state.stage){k=g.state.stage;at=i}
  let f=k===6?input():k===7?convoyDriver(g,'careful'):k===8?visitMinseo(g):missionDriver(g)
  g.tick(f)
  const v=g.escort,p=g.player
  if(v.linked&&g.traffic.all.some(c=>carOverlap(c,c.kind,v,2)))overlaps++
  if(g.canTalk)meet++
  if(i%30===0)path.push([i/60,p.x,p.z,g.car.speed,g.state.stage,g.chase.alert,v.x,v.z,v.gap])
  if(trace&&(i%300===0||k!==g.state.stage||f.tap.size&&i%60===0))console.log(i/60,g.state.stage,[p.x,p.z,g.car.speed,g.chase.alert].map(n=>n.toFixed(2)).join(' '),g.state.routeWin,g.walking,v.status,g.prompt?.msg)
  if(!changed&&k===7&&g.escort.linked&&((reload==='convoy'&&g.car.x< -317)||(reload==='walk'&&g.walking&&!g.move))){
   g.save()
   g=await freshGame(copyState(JSON.parse(JSON.stringify(g.state))))
   if(!g.escort.linked)throw Error('Van absent after '+reload)
   listen();changed=true
  }
  if(i-at>60*110)break
 }
 const s=g.state
 const ok=g.page==='ending'&&s.routeWin==='reply'&&s.stage===10&&s.received.includes('sample')&&s.badges.includes('pair')&&(!reload||changed)
 const result={kind,reload,ok,seconds:+s.elapsed.toFixed(2),impacts,overlaps,meet,changed,stage:s.stage,route:s.routeWin,endpoint:[g.player.x,g.player.z],...log(),badges:s.badges,radio:s.received}
 if(process.env.QA_DIR)await writeFile(process.env.QA_DIR+'/trip-'+kind+'-'+reload+'.json',JSON.stringify({result,path}))
 return result
}
if(process.argv[1]?.split(/[\\/]/).pop()==='relay-story.ts'){
 for(const reload of (process.argv[2]||'direct').split(','))for(const kind of (process.argv[3]||'0,1,2').split(',').map(Number)){
  const r=await deliver(kind,reload==='direct'?'':reload,!!process.env.TRACE)
  console.log(JSON.stringify(r))
  if(!r.ok||r.overlaps)process.exitCode=1
 }
}
