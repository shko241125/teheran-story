import {freshGame,missionDriver} from './driver'
import {wrap,yawTo} from '../src/math'
import {carOverlap} from '../src/traffic'
import {writeFileSync} from 'node:fs'
const g=await freshGame({kind:+(process.argv[2]||2),choice:'side'})
let risk=0,contact=0
const trajectory:number[][]=[]
for(let i=0;i<16500&&!g.page&&g.state.stage<7;i++){
 const c=g.car,q=g.chase
 g.tick(missionDriver(g,true))
 if(!q.active)continue
 const ray=yawTo(q,c)
 const incidence=Math.abs(wrap(ray-c.yaw))
 const bearing=Math.abs(wrap(ray-q.sensorYaw))
 if(i%6===0){
  const other=g.traffic.all.find(v=>carOverlap(q,2,v,v.kind))
  if(other)contact++
  const line=[g.time,c.x,c.z,c.speed,c.yaw,q.x,q.z,q.speed,q.yaw,q.gap,incidence,bearing,q.hidden,q.breaks,q.alert,other?.kind??-1]
  trajectory.push(line.map(s=>Math.round(s*100)/100))
 }
 risk=Math.max(risk,q.alert)
}
if(process.env.QA_DIR)writeFileSync(process.env.QA_DIR+'/tracker-'+g.state.kind+'.json',JSON.stringify(trajectory))
console.log({state:g.state.stage,route:g.state.routeWin,gap:g.chase.gap,risk,contact})
