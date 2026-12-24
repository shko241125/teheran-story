/** Collect all seven records using vehicle controls, then walk the same
 * navigable polyline as drawn on the HUD. No reposition or checkpoint. */
import {freshGame,drive,walk} from './driver'
import type {Game} from '../src/game'
import {neutral} from '../src/controls'
import {dist,len,lineLength,toPoint,toXZ} from '../src/math'
import {nearBody} from '../src/traffic'
import {VEHICLES} from '../src/transit'
import {signalAhead} from '../src/advice'
import {writeFileSync} from 'node:fs'
/** Use the approach display plus moving bumper clearance to obey lights.
 * The original route-only controller remains available for comparison. */
function limit(g:Game){
 let target=16.2
 const cue=signalAhead(g)
 if(cue?.stop)target=Math.min(target,Math.sqrt(8.8*Math.max(0,cue.meters-1.2)))
 const a=g.car,si=-Math.sin(a.yaw),co=-Math.cos(a.yaw)
 for(const b of g.traffic.all){
  const x=b.x-a.x,z=b.z-a.z,d=x*si+z*co
  if(d<=0||d>55||Math.cos(a.yaw-b.yaw)<.65)continue
  const body=VEHICLES[b.kind]
  if(Math.abs(x*co-z*si)>(g.vehicle.w+body.w)*.5+.36)continue
  const free=d-(g.vehicle.l+body.l)*.5-2.25
  target=Math.min(target,Math.sqrt(Math.max(0,b.speed*b.speed*.81+7*free)),Math.max(0,b.speed+.72*free))
 }
 return target
}
export function aroundTown(g:Game,pilot=false){
 const f=neutral()
 if(g.move)return f
 const goal=g.target
 if(!goal)return f
 if(!g.walking){
  if(dist(g.car,goal)<6&&g.car.kmh<5)f.tap.add('enter')
  else return drive(g,goal,pilot?limit(g):16.2,true,goal.x<g.car.x+1.5)
  return f
 }
 if(g.nearChip>=0){f.tap.add('use');return f}
 if(goal.name==='내 차'&&dist(g.car,g.person)<4.3){f.tap.add('enter');return f}
 const q=g.route.find(([x,z])=>Math.hypot(x-g.person.x,z-g.person.z)>.52)
 const w=walk(g,q?toPoint(q):goal,.13)
 return w
}
const kind=Number(process.argv[2])||0
const g=await freshGame({kind,mode:'roam',stage:10})
const path:number[][]=[]
const sample=(n:number)=>+n.toFixed(2)
let same=0,prior=toXZ(g.player),old='',bumps=0,impacts=0
g.sound=e=>{if(e==='impact')impacts++}
const pilot=!!process.env.PILOT
g.sideJob('chips')
for(let n=0;n<60*(Number(process.argv[3])||0);n++)g.tick(neutral())
for(let i=0;i<60*650&&g.challenge;i++){
 const before=performance.now()
 g.tick(aroundTown(g,pilot))
 const ms=performance.now()-before,p=g.player
 if(i%12===0)path.push([g.time,p.x,p.z,+g.walking,g.state.collected.length,ms].map(sample))
 if(i%30===0){
  if(g.walking&&g.traffic.all.some(v=>nearBody(p,v,v.kind,.05)))bumps++
  if(!g.move&&len(prior,toXZ(p))<.13)same++
  else same=0
  prior=toXZ(p)
  if(same>(pilot&&!g.walking?75:10)){
   console.log('stuck',g.target,g.route.slice(0,6),g.car.kmh,g.car.x,g.car.z,p.x,p.z,g.prompt)
   break
  }
 }
 const status=[g.state.collected.length,g.walking,g.target?.name].join(' ')
 if(old!==status){
  const line=g.route.map(v=>v.map(sample))
  console.log(sample(g.time),status,sample(p.x),sample(p.z),'points',line.length,'length',sample(lineLength(g.route)))
  if(process.env.TRACE&&g.walking)console.log(JSON.stringify(line))
  old=status
 }
}
const costs=path.map(v=>v[5]).sort((a,b)=>a-b)
console.log('result',kind,'walking contacts',bumps,'driving impacts',impacts,'collected',g.state.collected,'awards',g.state.badges,'ms',costs[~~(costs.length*.5)],costs[~~(costs.length*.99)],costs[costs.length-1])
if(process.env.QA_DIR)writeFileSync(process.env.QA_DIR+'/collect-'+kind+'.json',JSON.stringify(path))
if(g.challenge)process.exitCode=1
