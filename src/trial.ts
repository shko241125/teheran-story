import {AirTest} from './aero'
import {lerp,blendAngle,type Pose} from './math'

/** Replay data contains integers only, in local centimetres and milliradians.
 * Store six samples per second for at most five minutes, locally. */
const stride=10,limit=60*300
export type PaceRecord={kind:number;ticks:number;data:number[];splits:number[]}
export function readPace(p:unknown,best:number):PaceRecord|undefined{
 if(!p||!best)return
 const {kind,ticks,data,splits}=p as PaceRecord
 if(!Number.isInteger(kind)||kind<0||kind>2||!Number.isInteger(ticks)||ticks<=0||ticks>limit||Math.abs(ticks/60-best)>.011)return
 if(!Array.isArray(splits)||splits.length!==7||splits[0]!==0||splits.at(-1)!==ticks)return
 for(let i=1;i<7;i++)if(!Number.isInteger(splits[i])||splits[i]<=splits[i-1])return
 if(!Array.isArray(data)||data.length!==(Math.ceil(ticks/stride)+1)*3)return
 for(let i=0;i<data.length;i++){
  if(!Number.isInteger(data[i])||Math.abs(data[i])>[180000,31000,3142][i%3])return
 }
 return {kind,ticks,data:data.slice(),splits:splits.slice()}
}
export function playback(p:PaceRecord,seconds:number):Pose|null{
 const time=seconds*60
 if(time>p.ticks||time<0||!Number.isFinite(time))return null
 const i=Math.min(p.data.length-6,Math.floor(time/stride)*3)
 const origin=(i/3)*stride,f=(time-origin)/Math.min(stride,p.ticks-origin)
 const d=p.data
 return {x:lerp(d[i],d[i+3],f)*.01,z:lerp(d[i+1],d[i+4],f)*.01,yaw:blendAngle(d[i+2]*.001,d[i+5]*.001,f)}
}
export class Trial{
 private ticks=0
 private frames:number[]=[]
 private checks:number[]=[]
 air=new AirTest()
 impacts=0
 delta:number|null=null
 reset(){
  this.air=new AirTest()
  this.ticks=0;this.frames=[];this.checks=[];this.impacts=0;this.delta=null
 }
 private sample(p:Pose){
  this.frames.push(Math.round(p.x*100),Math.round(p.z*100),Math.round(p.yaw*1000))
 }
 step(p:Pose){
  this.ticks++
  if(this.ticks<=limit&&this.ticks%stride===0)this.sample(p)
  return this.ticks/60
 }
 gate(p:Pose,best?:PaceRecord){
  const i=this.checks.length
  this.checks.push(this.ticks)
  if(!i)this.sample(p)
  if(i&&best)this.delta=(this.ticks-best.splits[i])/60
  return this.delta
 }
 finish(p:Pose,kind:number):PaceRecord|undefined{
  if(this.ticks>limit)return
  if(this.ticks%stride)this.sample(p)
  return {kind,ticks:this.ticks,data:this.frames,splits:this.checks}
 }
}
