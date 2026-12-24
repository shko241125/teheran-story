/** A replayable set of inputs for the third escape, from the same
 * checkpoint as pursuit-play. No teleports or stage changes are used. */
import {drive,freshGame,missionDriver} from './driver'
import {neutral} from '../src/controls'
import {carOverlap} from '../src/traffic'
import type {Game} from '../src/game'
import {writeFile} from 'node:fs/promises'

export type Response='copy'|'idle'|'brake'|'pass'|'sprint'|'retry'|'early'
export function replyDriver(g:Game,response:Response='copy',speed=16.75,reaction=.52){
 let delay=-1,pressed=false
 let first=-1,lane=-1,at=0,read=0,x=0,cross=0,miss=''
 const q=g.chase
 const input=()=>{
  if(!q.active)return missionDriver(g)
  const station=g.receiver
  if(station&&first<0){first=station.index;lane=station.lane}
  if(station&&station.index!==first)miss=g.reply.miss
  if(delay<0&&g.canReply)delay=q.time
  const normal={x:-830,z:g.city.lane(-830,2)}
  const skip=station&&(response==='pass'||response==='retry'&&station.index===first)
  const other={x:-830,z:g.city.lane(-830,station?.lane===2?1:2)}
  const aim=station?skip?other:station:normal
  const target=response==='brake'?0:response==='sprint'&&station?36:station?miss&&response==='retry'?20.8:Math.min(20,Math.max(speed,16.75)):speed
  const f=target?drive(g,aim,target):neutral()
  if(!target)f.brake=1
  const tryNow=response==='early'?g.readProgress>.15:delay>=0&&q.time-delay>=reaction
  if(!pressed&&response!=='idle'&&tryNow){
   pressed=true
   f.tap.add('use');x=g.car.x;read=g.readProgress;at=q.time
  }
  if(station)cross=q.time
  return f
 }
 return {input,log:()=>({first,lane,x,at,read,cross,miss:miss||g.reply.miss})}
}
export async function simulate(kind:number,delay:number,response:Response,speed:number,reaction:number,practice=false,attempts=0){
 const g=await freshGame({stage:5,choice:'reply',kind,attempts})
 if(practice)g.sideJob('drill',2)
 const {input,log}=replyDriver(g,response,speed,reaction)
 for(let i=0;i<Math.round(delay*60);i++)g.tick(neutral())
 let hits=0,bump=0,over=0,peak=0
 g.sound=e=>{if(e==='impact')hits++}
 for(let i=0;i<74*60&&!g.page&&g.state.stage!==7;i++){
  g.tick(input())
  if(!g.chase.active)continue
  peak=Math.max(peak,g.readProgress)
  if(carOverlap(g.chase,2,g.car,kind))bump++
  if(i%5===0&&g.traffic.all.some(v=>carOverlap(v,v.kind,g.chase,2)))over++
 }
 const result=g.drillOutcome||g.state.routeWin||g.page||'timeout'
 return {result,kind,delay,response,speed,reaction,practice,attempts,...log(),t:g.chase.time,peak,hits,bump,over}
}
if(process.argv[1]?.split(/[\\/]/).pop()==='reply-driver.ts'){
 const list=(n:number,s:string)=>(process.argv[n]||s).split(',')
 const rows=[]
 for(const response of list(2,'copy') as Response[])for(const delay of list(3,'0,11,20').map(Number))
 for(const speed of list(4,'16.75').map(Number))for(const reaction of list(5,'.52').map(Number))
 for(const attempts of list(6,'0').map(Number))for(const kind of [0,1,2]){
  const row=await simulate(kind,delay,response,speed,reaction,!!process.env.DRILL,attempts)
  const formatted=JSON.stringify(row,(_,v)=>typeof v==='number'?Math.round(v*1000)/1000:v)
  console.log(formatted);rows.push(JSON.parse(formatted))
 }
 if(process.env.QA_DIR)await writeFile(process.env.QA_DIR+'/reply.json',JSON.stringify(rows))
}
