/** The same corner entry and failed run across different traffic phases.
 * Begin at an actual safe recovery checkpoint, then vary only the waiting
 * time. There is no intervention after departure. */
import {freshGame,missionDriver} from './driver'
import {carOverlap} from '../src/traffic'
import {neutral} from '../src/controls'
import {writeFileSync} from 'node:fs'
const runs=[]
const delays=process.argv[2]?process.argv[2].split(',').map(Number):[0,5,11,17,24]
for(const kind of [0,1,2]){
 for(const wait of delays){
  const g=await freshGame({kind,stage:5,choice:'side'})
  const frame=neutral()
  let hit=0,overlap=0,max=0,turns=0,min=99,started=false,saw=false
  g.sound=e=>{if(e==='impact')hit++}
  for(let i=0;i<Math.round(wait*60);i++)g.tick(frame)
  for(let i=0;i<3300&&!g.page&&g.state.stage!==7;i++){
   const f=missionDriver(g,true)
   g.tick(f)
   if(g.chase.active){
    started=true
    min=Math.min(min,g.chase.gap)
    max=Math.max(max,g.chase.alert)
    turns=Math.max(turns,g.chase.breaks)
    if(!g.chase.inSight)saw=true
    if(i%5===0){
     const other=g.traffic.all.find(v=>carOverlap(g.chase,2,v,v.kind))
     if(other){
      if(process.env.TRACE&&overlap%8===0)console.log('body',g.time.toFixed(2),g.chase.x.toFixed(1),g.chase.z.toFixed(1),g.chase.speed.toFixed(1),other.idx,other.lane,other.x.toFixed(1),other.z.toFixed(1),other.speed.toFixed(1),other.yield.toFixed(2))
      overlap++
     }
    }
   }
  }
  const run={kind,wait,hit,start:started,at:[~~g.car.x,~~g.car.z],out:g.state.routeWin||g.page||'timeout',min:+min.toFixed(1),risk:+max.toFixed(2),turns,saw,overlap}
  console.log(JSON.stringify(run))
  runs.push(run)
 }
 const slow=await freshGame({kind,stage:5,choice:'side'})
 for(let i=0;i<60*27&&!slow.page;i++){
  const f=slow.chase.active?neutral():missionDriver(slow,true)
  if(slow.chase.active)f.brake=1
  slow.tick(f)
 }
 console.log('braking',kind,slow.page)
 if(slow.page!=='failed')process.exitCode=1
}
console.log('escaped',runs.filter(r=>r.out==='corner').length,runs.length)
if(process.env.QA_DIR)writeFileSync(process.env.QA_DIR+'/chase.json',JSON.stringify(runs,null,2))
