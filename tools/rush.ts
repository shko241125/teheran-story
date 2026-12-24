/** Linear racing line with no obstacle look-ahead. Track both actual
 * impulse events and the surrounding traffic, separately from car speed. */
import {RaceDriver} from './race-driver'
import {run} from '../src/content'
import {drive,freshGame} from './driver'
import {dist} from '../src/math'
import {carOverlap} from '../src/traffic'
import {neutral} from '../src/controls'
import {writeFileSync} from 'node:fs'
const out=[]
const delays=(process.argv[2]||'0,6,12,20').split(',').map(Number)
const stage=Number(process.argv[3]??10)
const r=(x:number)=>Math.round(x*100)/100
for(let kind=0;kind<3;kind++)for(const delay of delays){
 const g=await freshGame({mode:'roam',kind,stage})
 g.sideJob('sprint')
 const pilot=new RaceDriver()
 if(process.env.CAP)pilot.cap=Number(process.env.CAP)
 const paired=new Set<string>()
 let worst=0
 const hits:any[]=[]
 let overlap=0
 const cars=g.traffic.all
 g.sound=(fx)=>{
  if(fx!=='impact')return
  const on=cars.filter(v=>dist(v,g.car)<13).sort((a,b)=>dist(a,g.car)-dist(b,g.car))
  const v=on[0],at=g.car
  hits.push({x:r(at.x),z:r(at.z),kmh:at.kmh,kind:v?.kind,idx:v?.idx,other:v&&{x:r(v.x),z:r(v.z),gap:r(dist(v,at)),lane:v.lane,speed:r(v.speed),yield:r(v.yield),stop:v.stop}})
 }
 for(let t=0;t<60*delay;t++)g.tick(neutral())
 for(let t=0;t<60*170&&g.challenge&&!g.page;t++){
  const target=run[g.goal]||run.at(-1)!
  g.tick(process.env.PILOT?pilot.action(g):drive(g,target,kind===2?28:31,false,false))
  if(t%6===0){
   const nearby=cars.filter(v=>Math.abs(v.x-g.car.x)<78&&Math.abs(v.z)<32)
   for(let i=0;i<nearby.length;i++)for(let j=i+1;j<nearby.length;j++){
    const a=nearby[i],b=nearby[j]
    const o=carOverlap(a,a.kind,b,b.kind)
    if(o&&o.gap>.01){
     worst=Math.max(o.gap,worst)
     const pair=cars.indexOf(a)+'-'+cars.indexOf(b)
     if(process.env.TRACE&&!paired.has(pair))console.log('overlap',pair,r(g.time),...[a,b].map(c=>[r(c.x),r(c.z),c.idx,c.lane,r(c.speed),r(c.yield)]))
     paired.add(pair)
     overlap++
    }
   }
  }
 }
 const result={kind,delay,stage,shifts:pilot.switches,ghost:g.state.pace?.data.length,awards:g.state.badges,complete:g.challenge==='',time:r(g.timer),impacts:hits.length,overlap,pairs:paired.size,worst:r(worst),hits}
 console.log(JSON.stringify(result))
 out.push(result)
 if(g.state.pace&&process.env.QA_DIR)writeFileSync(process.env.QA_DIR+'/best-'+kind+'-'+delay+'.json',JSON.stringify(g.state.pace))
}
if(process.env.QA_DIR)writeFileSync(process.env.QA_DIR+'/rush-'+stage+'.json',JSON.stringify(out,null,2))
console.log('total',out.length,'gold',out.filter(v=>v.complete&&v.time<=115).length,'clean',out.filter(v=>v.complete&&!v.impacts).length,
'impacts',out.reduce((sum,r)=>sum+r.impacts,0),'NPC pairs',out.reduce((sum,r)=>sum+r.pairs,0))
