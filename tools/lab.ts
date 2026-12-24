import {freshGame,drive,walk,city,missionDriver} from './driver'
import {neutral} from '../src/controls'
import {chips,parks,kit,center,yeoksam,run,sync,posco} from '../src/content'
import {carOverlap,type TrafficCar} from '../src/traffic'
import {rng,lerp,len,dist,extent,along,clamp,lineLength,wrap,yawTo} from '../src/math'
import {CARS} from '../src/drive'
import {Navigation} from '../src/navigation'
import {writeFileSync} from 'node:fs'
const what=process.argv[2]||'inspect'
const rd=rng(2424)
const r=(n:number)=>Number(n.toFixed(2))
function percentiles(samples:number[]){
 const s=samples.sort((a,b)=>a-b)
 return [s[0],s[s.length>>1],s[Math.floor(s.length*.95)],s[Math.floor(s.length*.99)],s.at(-1)!].map(r)
}
if(what==='inspect'){
 const nav=new Navigation(city)
 console.log('network',city.avenue.length,city.data.roads.length,city.data.graph.length,nav.coverage)
 const heights=city.terrain
 console.log('elevations',Math.min(...heights)+17.5,Math.max(...heights)+17.5)
 for(const p of [...chips,...parks,kit,center,yeoksam,...run,...sync,posco]){
  const {x,z}=p
  const close=city.closest(x,z)
  const driven=nav.route({x:1488,z:city.lane(1488)},p)
  console.log(p.name,x,z,'foot',city.blocked(x,z,.36),'car',city.blocked(x,z,1.2),'access',r(close?.d||0),close?.road.name,'path',r(lineLength(driven)))
 }
 for(let kind=0;kind<5;kind++){
  let n=0,block=0,foot=0
  const list:string[]=[]
  for(const road of city.data.roads.filter(r=>r.c===kind)){
   const total=lineLength(road.xy)
   let hit=0
   for(let s=0;s<total;s+=1.5){
    const [x,z]=along(road.xy,s)
    if(extent(x,z)>296)continue
    n++
    if(city.blocked(x,z,1.17)){block++;hit++}
    if(city.blocked(x,z,.42))foot++
   }
   if(hit*1.5>10)list.push(road.name+'-'+road.id+' '+r(hit*1.5))
  }
  console.log('road class',kind,'length',Math.floor(n*1.5),'blocked by 1.17m and .42m',block,foot,list.slice(0,14))
 }
}
if(what==='traffic'){
 const g=await freshGame({mode:'roam',stage:10}),c=g.car
 const positions=[[1488,0],[842,0],[165,0],[-476,10],[-1049,10],[1111,10]]
 const times=[],stats=[]
 for(const [x,k] of positions){
  g.teleport(g.spawnAt(x,2))
  g.state.stage=k
  const before={x:c.x,z:c.z,yaw:c.yaw}
  let overlaps=0,pairs=0,cross=0,stopped=0,carCount=0,nearPlayer=0,visible=0,min=Infinity,blocked=0
  const contacts:{s:number;pos:number[];idx:number[];depth:number;yield:number[];speed:number[]}[]=[]
  const seconds=Number(process.argv[3])||75
  for(let t=0;t<60*seconds;t++){
   const a=performance.now()
   g.tick(neutral())
   times.push(1000*(performance.now()-a))
   if(t%15!==0)continue
   const cars=g.traffic.all.filter(v=>dist(v,c)<142)
   visible+=cars.length
   for(let i=0;i<cars.length;i++){
    const v=cars[i]
    if(city.blocked(v.x,v.z,.86))blocked++
    if(v.speed<1)stopped++
    carCount++
    if(carOverlap(c,g.state.kind,v,v.kind))nearPlayer++
    min=Math.min(min,dist(c,v))
    for(let j=0;j<i;j++){
     const b=cars[j]
     if(Math.hypot(b.x-v.x,b.z-v.z)>6)continue
     pairs++
     const hit=carOverlap(b,b.kind,v,v.kind)
     if(hit&&hit.gap>.2){
      overlaps++
      if(b.idx!==v.idx)cross++
      if(contacts.length<4)contacts.push({s:r(t/60),pos:[v.x,v.z].map(r),idx:[v.idx,b.idx],depth:r(hit.gap),yield:[v.yield,b.yield].map(r),speed:[b.speed,v.speed].map(r)})
     }
    }
   }
  }
  const entry={x,k,drift:r(dist(c,before)),yaw:r(wrap(c.yaw-before.yaw)),visualPerFrame:r(visible/(seconds*4)),carCount,pairs,overlaps,cross,blocked,stopped:r(stopped/carCount),nearPlayer,min:r(min)}
  stats.push({...entry,contacts})
  console.log(JSON.stringify(entry))
 }
 console.log('µs full tick percentiles',percentiles(times))
 if(process.env.QA_DIR)writeFileSync(process.env.QA_DIR+'/traffic.json',JSON.stringify(stats,null,2))
}
if(what==='sprint'){
 for(let kind=0;kind<3;kind++){
  const g=await freshGame({mode:'roam',kind,stage:10})
  g.sideJob('sprint')
  let prev=0,hits=0
  for(let t=0;t<60*240&&g.challenge;t++){
   const target=run[g.goal]??run.at(-1)!
   const f=drive(g,target,kind===2?28:31,false,false)
   if(g.goal!==prev){console.log('gate',g.goal,r(g.timer),g.car.kmh,r(g.car.x),r(g.car.z));prev=g.goal}
   g.tick(f)
   if(g.shake>.18&&t%10===0)hits++
  }
  console.log('sprint',kind,'time',r(g.timer),'hits',hits,'awards',g.state.badges,'x',r(g.car.x),'z',r(g.car.z))
 }
}
if(what==='park'){
 for(let kind=0;kind<3;kind++){
  const g=await freshGame({mode:'roam',kind,stage:10})
  for(let j=0;j<3;j++){
   g.sideJob('park',j)
   const t=parks[j],west=j!==1
   let stuck=0
   for(let k=0;k<60*40&&g.challenge;k++){
    const q=g.car
    const z=lerp(t.z,city.lane(t.x,3,west),clamp((Math.abs(q.x-t.x)-9)/23,0,1))
    const f=drive(g,{...t,z},7.15,true,west)
    if(Math.abs(q.x-t.x)<1.14)f.brake=1
    if(q.speed<.1&&dist(q,t)>2)stuck++
    g.tick(f)
    if(stuck>250)break
   }
   console.log('park',kind,j,g.state.parked.includes(j),r(g.car.x),r(g.car.z),r(g.car.yaw-t.yaw),g.state.badges)
  }
 }
}
if(what==='chaos'){
 for(let kind=0;kind<3;kind++){
  const g=await freshGame({mode:'roam',kind})
  const capture:string[]=[]
  let crashes=0,reset=0,maxGap=0,intersections=0,wrong=0
  const times=[]
  let steer=0,pedal=1
  for(let i=0;i<60*60*(Number(process.argv[3])||10);i++){
   const before={x:g.car.x,z:g.car.z}
   const f=neutral()
   if(i%100===0)steer=rd()>.34?rd()*2-1:0
   if(i%600===0)pedal=rd()>.21?1:-1
   f.turn=steer;f.throttle=pedal;f.touch=i%3600>1800
   f.hand=i%709>643
   if(i%1800===1700)f.tap.add('reset')
   const t=performance.now()
   g.tick(f)
   times.push(1000*(performance.now()-t))
   const l=dist(g.car,before)
   if(l>2){reset++;continue}
   if(g.car.snap[14]>5)crashes++
   if(g.city.blocked(g.car.x,g.car.z,.15))intersections++
   if(!g.car.snap.every(Number.isFinite)||extent(g.car.x,g.car.z)>302.1){
    wrong++
    if(capture.length<4)capture.push([i,g.car.x,g.car.z,g.car.kmh].join(','))
   }
   maxGap=Math.max(maxGap,l)
  }
  console.log('random stress',{kind,frames:times.length,metres:r(g.state.distance),peak:g.state.best,crashes,reset,maxGap:r(maxGap),intersections,wrong,capture,us:percentiles(times)})
  if(wrong>0)process.exitCode=1
 }
}
