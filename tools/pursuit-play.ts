/** Run a fixed-step suite from the pre-chase recovery point.
 * Each profile sends steering, accelerator and brake through the same
 * interface as a player, including a deliberate delay at the merge. */
import {freshGame,missionDriver,drive} from './driver'
import {neutral} from '../src/controls'
import {writeFile} from 'node:fs/promises'
import {carOverlap} from '../src/traffic'

const groups=process.argv[2]?.split(',')||['avenue','alley','cruise','lift','stop','hesitate']
const offsets=process.argv[3]?.split(',').map(Number)||[0,8,16]
const results=[]
for(const profile of groups)for(const delay of offsets)for(const kind of [0,1,2]){
 const side=profile==='alley'||profile==='hesitate'
 const g=await freshGame({kind,stage:5,choice:side?'side':'avenue',sync:3,perfect:profile==='reserve'?3:0})
 const q=g.chase
 let minimum=Infinity,maximum=0,track=0,near=0,blocked=0,damage=0,contact=0,wall=0
 let c0=0,used=false,peak=0,cool=false
 const log:number[][]=[]
 const neutralFrame=neutral()
 for(let i=0;i<Math.round(delay*60);i++)g.tick(neutralFrame)
 g.sound=e=>{if(e==='impact')damage++}
 for(let i=0;i<60*74&&g.state.stage!==7&&!g.page;i++){
  let f=missionDriver(g,side)
  if(q.active){
   if(profile==='pace')f=drive(g,{x:-900,z:g.city.lane(-900,2)},25.4)
   if(profile==='cruise')f=drive(g,{x:-900,z:g.city.lane(-900,2)},18)
   if(profile==='stop'||profile==='reserve'){f=neutral();f.brake=1}
   if(profile==='hesitate'&&q.time>7&&q.time<8.5)f=neutral()
   if(profile==='lift'&&q.time>1&&q.time<4){f=neutral();f.brake=.37}
  }
  g.tick(f)
  if(!q.active)continue
  minimum=Math.min(minimum,q.gap);maximum=Math.max(maximum,q.alert)
  if(q.inSight)track++
  if(q.gap<20)near++
  if(q.authorization>0)used=true
  if(q.cooling>0)cool=true
  if(q.speed<1.1)blocked++
  if(q.time>c0){c0+=.5;log.push([q.time,g.car.x,g.car.z,g.car.kmh,q.x,q.z,q.speed,q.gap,Number(q.inSight),q.alert,q.breaks].map(v=>Math.round(v*100)/100))}
  if(carOverlap(q,2,g.car,kind))contact++
  if(i%5===0&&g.traffic.all.some(o=>carOverlap(o,o.kind,q,2)))wall++
  peak=Math.max(peak,g.car.kmh)
 }
 const round=(v:number)=>Math.round(v*100)/100
 const result={profile,kind,delay,outcome:g.state.routeWin||g.page||'timeout',t:round(q.time),min:round(minimum),lock:round(maximum),close:round(near/60),visible:round(track/60),held:round(blocked/60),used,cool,peak,damage,contact,overlap:wall,x:Math.round(g.car.x)}
 results.push(result);console.log(JSON.stringify(result))
 if(process.env.QA_DIR)await writeFile(process.env.QA_DIR+'/track-'+profile+'-'+kind+'-'+delay+'.json',JSON.stringify(log))
}
if(process.env.QA_DIR)await writeFile(process.env.QA_DIR+'/games.json',JSON.stringify(results,null,2))
