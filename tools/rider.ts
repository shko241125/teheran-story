/** Stand at public stops, use the same key and clock commands as the HUD.
 * Check the traffic vehicle, door interlock, real arrival and saved trip. */
import {freshGame,city,walk} from './driver'
import {copyState} from '../src/state'
import {neutral} from '../src/controls'
import {nearBody,carOverlap} from '../src/traffic'
import {dist,extent} from '../src/math'
import {perSide,platforms} from '../src/ride'
import {writeFile} from 'node:fs/promises'
import type {Game} from '../src/game'

const stops=platforms(city)
const r=(v:number)=>+v.toFixed(3)
export async function journey(id:number,stage=10,length=1,delay=0,reload='',late=false,trace=false){
 let g=await freshGame({mode:'roam',stage})
 const p=stops[id],target=Math.min(p.id+length,id-id%perSide+perSide-1)
 const f=neutral()
 for(let j=0;j<delay*60;j++)g.traffic.advance(1/60,g.voltage)
 g.takeBus(id)
 const start=g.traffic.time
 let boarded=0,transfer=0,early=0,intersect=0,wrong=0,slow=0,top=0
 let last=-1,previous=0,request=0,card=0,changed=false
 const log=(game:Game)=>{
  game.sound=(fx)=>{if(fx==='passcard')card++;if(fx==='busbell')request++}
 }
 log(g)
 let step=0,wait=0,ride=0
 for(;step<260*60&&g.ride.active;step++){
  f.tap.clear()
  const line=g.ride,q=line.bus!,s=q.transit!
  if(line.seated){
   if(!line.fast&&line.canSkip&&line.distance>40&&(!line.request||line.request<0))f.tap.add('route')
   if((late?line.halt&&line.elapsed>1&&s.dwell<2.03:line.target?.id===target&&line.here!==target&&line.distance<88)&&
      line.request<0&&target!==line.destination.id)f.tap.add('use')
   if(line.request>=0&&!line.fast&&line.canSkip&&line.distance>23)f.tap.add('route')
  }
  if(line.phase==='wait')wait++
  if(line.phase==='travel')ride++
  if(line.elapsed<.02||last!==line.here||trace&&step%180===0){
   last=line.here
   if(trace)console.log(step/60,line.phase,line.here,line.target?.id,line.request,...[q.coord,q.speed,line.distance,s.doors,s.dwell,g.traffic.time].map(r))
  }
  if(line.phase==='enter'||line.phase==='alight'){
   if(s.doors<.8||q.speed>.01)early++
   if(!boarded)boarded=g.traffic.time-start
  }
  if(!changed&&reload&&((reload==='trip'&&line.seated&&q.speed>8&&line.distance>35&&!s.serving)||
   (reload==='request'&&line.request>=0&&line.seated)||(reload===line.phase&&line.elapsed>1.02))){
   g.save()
   const ticket=g.state.ticket
   const newGame=await freshGame(copyState(JSON.parse(JSON.stringify(g.state))))
   if(!newGame.ride.active){
    console.error('bad ticket',ticket)
    wrong++;break
   }
   if(ticket&&!ticket.wait&&Math.abs(newGame.ride.bus!.x-q.x)>.001)wrong++
   transfer+=g.traffic.time-newGame.traffic.time
   g=newGame;log(g);changed=true
   continue
  }
  if(line.riding){
   if(step%9===0&&g.traffic.all.some(v=>v!==q&&carOverlap(q,q.kind,v,v.kind)))intersect++
   const k=dist(g.person,g.car)
   if(k>top)top=k
   if(extent(q.x,q.z)>300)wrong++
   if(line.seated&&Math.abs(previous-q.x)<.00001&&!s.serving)slow++
  }
  previous=q.coord
  g.tick(f)
 }
 const pp=stops[target]
 const ok=g.walking&&dist(g.person,pp.exit)<.1&&g.state.stamps.includes(target)
 if(city.blocked(g.person.x,g.person.z,.32)||city.onRoad(g.person.x,g.person.z,.15)||extent(g.car.x,g.car.z)>=300)wrong++
 return {ok,id,stage,length,delay,reload,late,changed,target,wait:r(wait/60),ride:r(ride/60),boarded:r(boarded),
  total:r(g.traffic.time-start+transfer),elapsed:r(step/60),request,card,slow:r(slow/60),early,intersect,wrong,loc:[r(g.person.x),r(g.person.z)]}
}

/** Close the last 24 metres on the opposite side of the kerb. A saved
 * on-foot player must be able to board the dispatched car with F. */
async function rejoin(sprint:boolean){
 for(const p of stops){
  if(!p.index)continue
  const g=await freshGame({mode:'roam',stage:10})
  const waiting={here:p.id,from:p.id-1,wait:false,next:p.index,coord:p.bay,curb:p.shift,speed:0,dwell:5.54,request:p.id,view:1}
  if(!g.ride.restore(g,waiting))throw Error('Invalid stop')
  const f=neutral()
  for(let i=0;i<300&&g.ride.active;i++)g.tick(f)
  const resumed=await freshGame(copyState(JSON.parse(JSON.stringify(g.state))))
  const drift=dist(resumed.player,g.player)+dist(resumed.car,g.car)
  let steps=0,hits=0
  while(steps<18*60&&dist(g.player,g.car)>3.86){
   const q=walk(g,g.car,1)
   q.sprint=sprint
   g.tick(q);steps++
   if(g.traffic.all.some(v=>nearBody(g.player,v,v.kind,.28)))hits++
  }
  f.tap.add('enter');g.tick(f);f.tap.clear()
  for(let i=0;i<80;i++)g.tick(f)
  if(g.walking||drift>.02||hits)throw Error('Car out of reach at '+p.name)
  console.log(p.id,p.name,sprint?'sprint':'walk',r(steps/60),'seconds',r(drift),'drift',hits,'contacts')
 }
}

if(process.argv[2]==='rejoin'){
 for(const sprint of [true,false])await rejoin(sprint)
}else if(process.argv[1]?.split(/[\\/]/).pop()==='rider.ts'){
 const args=(n:number,fallback:string)=>(process.argv[n]||fallback).split(',')
 const rows=[]
 const ids=args(2,'all')
 const listed=ids[0]==='all'?stops.filter(p=>!p.terminal).map(p=>p.id):ids.map(Number)
 for(const stage of args(3,'10').map(Number))for(const length of args(4,'1').map(Number))
 for(const delay of args(5,'0').map(Number))for(const name of args(6,'direct'))for(const id of listed){
  const report=await journey(id,stage,length,delay,name==='direct'?'':name,!!process.env.LATE,!!process.env.TRACE)
  console.log(JSON.stringify(report));rows.push(report)
 }
 if(process.env.QA_DIR)await writeFile(process.env.QA_DIR+'/journeys.json',JSON.stringify(rows))
 if(rows.some(q=>!q.ok||q.intersect||q.early||q.wrong||q.card!==2||q.reload&&!q.changed))process.exitCode=1
}
