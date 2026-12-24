/** Test the optional pairing, including the regular on-foot repair.
 * Compare a steady driver, a driver who watches the gauge and flat-out
 * acceleration. Every path enters through the Seolleung checkpoint. */
import {freshGame,missionDriver,drive} from './driver'
import {replyDriver} from './reply-driver'
import {neutral} from '../src/controls'
import {followingAlert} from '../src/advice'
import {RIGHT} from '../src/motoring'
import {center} from '../src/content'
import {carOverlap} from '../src/traffic'
import {dist} from '../src/math'
import {range} from '../src/escort'
import type {Game} from '../src/game'
import {writeFile} from 'node:fs/promises'
export function convoyDriver(g:Game,policy='adapt'){
 if(g.walking||g.move||g.fixing||g.state.stage!==7)return missionDriver(g)
 const a=g.car,v=g.escort
 if(dist(a,center)<14&&a.kmh<6){
  if((policy==='adapt'||policy==='careful')&&v.status==='linked'){const f=neutral();f.brake=1;return f}
  return missionDriver(g)
 }
 const spare=range-v.gap
 const base=policy==='fast'?38:policy==='steady'?21:policy==='slow'?13.3:spare<9?9:spare<21?15:20.3
 if(policy==='careful'){
  const z=g.city.lane(center.x,3)
  const wait=a.z-z>2.47&&g.blind&RIGHT
  const aim={x:center.x,z:wait?g.city.lane(center.x,2):z}
  const danger=followingAlert(g)
  const f=drive(g,aim,danger?Math.min(base,danger.car.speed+Math.max(0,danger.gap-6)*.11):base,true)
  if(danger){f.throttle=0;f.brake=Math.min(.89,.2+Math.max(0,a.speed-danger.car.speed)*.155)}
  return f
 }
 return drive(g,{x:center.x,z:g.city.lane(center.x,3)},base,true)
}

export async function attempt(kind:number,delay:number,policy='adapt',trace=false){
 const g=await freshGame({stage:5,choice:'reply',kind,sync:3})
 const v=g.escort,a=g.car
 let gap=0,impacts=0,overlap=0,contacts=0,first=0,arrive=0,blocked=0,maxDelay=0,started=-1
 for(let i=0;i<delay*60;i++)g.tick(neutral())
 const {input}=replyDriver(g)
 g.sound=e=>{
  if(e!=='impact')return
  impacts++
  if(!trace)return
  const vehicles=g.traffic.all.filter(o=>dist(a,o)<12).map(o=>g.traffic.all.indexOf(o)+'-'+[o.x,o.z,o.speed].map(n=>n.toFixed(1)).join('/'))
  console.log('HIT',kind,delay,[a.x,a.z,a.speed,v.x,v.z].map(n=>n.toFixed(1)).join('/'),vehicles.join(' '))
 }
 for(let i=0;i<105*60&&!g.page&&g.state.stage<8;i++){
  g.tick(g.state.stage===7?convoyDriver(g,policy):input())
  if(!v.visible)continue
  if(started===-1){first=a.x;started=g.time}
  if(!arrive&&v.status==='ready')arrive=g.time-started
  if(v.linked)gap=Math.max(gap,v.gap)
  maxDelay=Math.max(maxDelay,v.separation)
  if(v.speed<1&&v.x>-541)blocked++
  if(carOverlap(a,kind,v,2))contacts++
  const other=g.traffic.all.find(o=>carOverlap(o,o.kind,v,2))
  if(other)overlap++
  if(trace&&(i%60===0||other&&overlap<4)){
   const nearby=g.traffic.all.filter(o=>dist(o,v)<14).map(o=>g.traffic.all.indexOf(o)+'-'+[o.x,o.z,o.speed].map(n=>n.toFixed(1)).join('/'))
   console.log([g.time-started,a.x,a.z,a.speed,v.x,v.z,v.speed,v.gap,v.separation].map(n=>+n.toFixed(1)).join(' '),v.status,other?'OVER':'',nearby.join(' '))
  }
 }
 return {kind,delay,policy,route:g.state.routeWin,result:g.state.stage===8?g.state.badges.includes('pair')?'pair':'solo':g.page||'timeout',
  first:Math.round(first),arrive:+arrive.toFixed(2),seconds:+(g.time-started).toFixed(2),lane:v.lane,stop:Math.round(v.x),
  gap:+gap.toFixed(1),maxDelay:+maxDelay.toFixed(2),blocked:+(blocked/60).toFixed(2),overlap,contacts,impacts}
}

if(process.argv[1]?.split(/[\\/]/).pop()==='convoy.ts'){
 const rows=[]
 for(const policy of (process.argv[2]||'adapt,steady,fast').split(','))for(const delay of (process.argv[3]||'0,11,20').split(',').map(Number))for(const kind of (process.argv[4]||'0,1,2').split(',').map(Number)){
  const r=await attempt(kind,delay,policy,!!process.env.TRACE)
  rows.push(r);console.log(JSON.stringify(r))
 }
 if(process.env.QA_DIR)await writeFile(process.env.QA_DIR+'/convoy.json',JSON.stringify(rows))
}
