/** Closed-loop playtest. The driver only observes pose & speed and emits
 * the same normalized analog/keyboard commands consumed by the client. */
import {readFileSync} from 'node:fs'
import {City} from '../src/city'
import {Footpath} from '../src/footpath'
import {Game} from '../src/game'
import {defaults,type Progress} from '../src/state'
import {neutral,type Frame} from '../src/controls'
import {type Point,dist,clamp,wrap,yawTo,lerp} from '../src/math'
import {kit,sync,center,yeoksam,alley,posco,run} from '../src/content'
const read=(path:string)=>JSON.parse(readFileSync(path,'utf8'))
export const city=new City(read('public/city/world.json'),read('public/city/cits.json'))
const walkable=new Footpath(readFileSync('public/city/walk.bin'))
const module=await WebAssembly.compile(readFileSync('public/drive.wasm'))
export async function freshGame(overrides:Partial<Progress>={}){
 const instance=await WebAssembly.instantiate(module)
 return new Game(city,instance,{...defaults(),...overrides},walkable)
}
export function walk(g:Game,p:Point,rad=.95){
 const f=neutral(),dd=dist(g.person,p)
 if(dd<rad)return f
 const diff=g.camYaw-yawTo(g.person,p)
 f.turn=Math.sin(diff);f.throttle=Math.cos(diff);f.sprint=dd>4
 return f
}
export function drive(g:Game,p:Point,target:number,finish=false,west=true,alley=false){
 const car=g.car,c=g.city,d=dist(car,p)
 const sign=west?-1:1
 const speed=car.speed
 const look=alley?clamp(speed*.64,4,9):clamp(speed*.94,8,27)
 const ratio=clamp(look/Math.max(1,d),.26,1)
 const x=alley?lerp(car.x,p.x,ratio):car.x+sign*look
 const z=alley?lerp(car.z,p.z,ratio):c.center(x)+p.z-c.center(p.x)
 const turnDelta=wrap(car.yaw-yawTo(car,{x,z}))
 const f=neutral()
 f.turn=clamp(turnDelta*(alley?2.05:3.95),-1,1)
 if(finish)target=Math.min(target,Math.sqrt(2*5.15*Math.max(0,(p.x-car.x)*sign-.85)))
 const err=target-speed
 if(target<.4)f.brake=1
 else if(err<-.42)f.brake=clamp(-err*.39,0,1)
 else if(err>.16)f.throttle=clamp(err*.5+.21,.18,1)
 return f
}
export function missionDriver(g:Game,side=false){
 const k=g.training?(g.chase.active?6:5):g.state.stage
 if(g.move||g.fixing)return neutral()
 const f=neutral()
 if(k===9){
  if(g.pulseDistance<.035)f.tap.add('use')
  return f
 }
 if(g.walking){
  const t=[kit,kit,g.car,kit,posco,posco,center,center,yeoksam][k]
  if(k===2 || k===8&&dist(g.person,yeoksam)>50){
   if(dist(g.person,g.car)<4.45)f.tap.add('enter')
   else return walk(g,g.car,3.6)
  }else if(t&&dist(g.person,t)<2.16)f.tap.add('use')
  else if(t)return walk(g,t)
  return f
 }
 const c=g.city,a=g.car
 const returning=side&&k===7&&a.z< -16&&a.x> -400
 if((k===0||k===1||k===7||k===8)&&!returning){
  const t=k===7?center:k===8?yeoksam:kit
  const target={x:t.x,z:c.lane(t.x,3)}
  if(a.kmh<6&&dist(a,t)<14&&k>0)f.tap.add('enter')
  else return drive(g,target,21,true)
 }else if(k===3){
  const t=sync[g.state.sync]
  return drive(g,t,17.3)
 }else if(k===4){
  if(a.kmh<7&&dist(a,posco)<16)f.tap.add('use')
  else return drive(g,posco,15.3,true)
 }else if(k===5){
  return drive(g,{x:100,z:c.lane(100,side?3:2)},side?17:24)
 }else if(k===6||returning){
  if(side){
   const points=[{x:-88,z:-12},{x:-92.5,z:-101.5},{x:-363,z:-100.25},{x:-361,z:-11}]
   let current=g.away
   if(current>0){
    const prev=points[current-1],next=points[current]
    const passed=current===1?a.x<prev.x+5.7:current===2?a.z<prev.z+5.3:current===3?a.x<prev.x+5.5:a.z>prev.z-6
    if(!passed)current--
   }
   const p=points[current]
   if(current===0)return drive(g,p,clamp(Math.sqrt(10*Math.max(0,a.x-p.x-7)),6.4,16))
   if(p)return drive(g,p,clamp(Math.sqrt(8*Math.max(0,dist(a,p)-7)),5.25,12.7),false,true,true)
  }
  return drive(g,{x:-900,z:c.lane(-900,2)},33)
 }
 return f
}
export async function story(b:boolean,kind=0,log=true){
 const g=await freshGame({kind,choice:b?'side':'avenue'})
 let old='',from=0
 const path:number[][]=[]
 for(let i=0;i<60*410&&!g.page;i++){
  const before=g.state.stage
  const f=missionDriver(g,b)
  g.tick(f)
  if(i%30===0)path.push([g.time,g.player.x,g.player.z,g.car.kmh,g.state.stage,g.chase.gap,g.chase.breaks,g.chase.hidden])
  const status=[g.state.stage,g.state.sync,g.walking?1:0,g.away,g.chase.breaks].join('/')
  if(log&&(status!==old||i%600===0||(g.chase.active&&i%120===0))){
   console.log(g.time.toFixed(2),status,Math.round(g.player.x),g.player.z.toFixed(1),g.car.kmh,g.chase.active?['gap',g.chase.gap.toFixed(0),'LOS',g.chase.inSight,g.chase.hidden.toFixed(1),~~g.chase.x,~~g.chase.z,g.chase.yaw.toFixed(1)]:g.notice?.head||'')
  }
  old=status
  if(before!==g.state.stage)from=i
  if(i-from>60*85)break
 }
 if(log)console.log({outcome:g.page,attempt:g.state.attempts,t:g.time,badges:g.state.badges})
 return {g,path}
}
if(process.argv[1]?.split(/[\\/]/).pop()==='driver.ts'){
 const {g}=await story(process.argv.includes('--side'),Number(process.argv[2])||0)
 if(g.page!=='ending')process.exitCode=1
}
