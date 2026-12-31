import type {Game} from '../game'
import {sweptPaths,HOLD_SECONDS,type Parking} from '../parking'
import {PI,TAU,clamp} from '../math'
import {type Ctx,edge,ink,acid,aqua,milk,path,round,disk,label} from './paint'
import {parks} from '../content'
import {CARS,colors} from '../drive'

export function parkingCamera(c:Ctx,g:Game,pos:Parking,x:number,y:number,r:number,mobile:boolean){
 const {v,u,angle,distance,ready}=pos
 const {w,l}=g.vehicle,car=g.car,t=g.gateTime/HOLD_SECONDS
 const paint=colors[g.state.settings.paints[car.kind]].hex||CARS[car.kind].color
 const scale=r/(Math.max(6.4,distance*.57+4.4))
 c.save();c.translate(x,y)
 round(c,-r,-r,r*2,r*2,r*.21,'#081720ef',edge,1.8)
 c.save()
 c.clip()
 c.scale(scale,scale)
 c.translate(-v*.48,u*.48)
 round(c,2.04,-41,18,82,.01,'#4b626d')
 for(let i=-30;i<=30;i++){
  const z=i*.82
  path(c,[2.04,z,2.48,z],undefined,'#12232a',.077,false)
 }
 path(c,[1.89,-44,1.89,44],undefined,'#ffc344',.12,false)
 c.setLineDash([1.6,2.5])
 path(c,[-5.1,-45,-5.1,45],undefined,'#ebf9ff78',.14,false)
 c.setLineDash([])
 round(c,-1.84,-3.49,3.68,6.98,.16,ready?'#50facc46':'#e3ff5517',ready?aqua:acid,1.65/scale)
 path(c,[-.4,-2.7,0,-3.22,.4,-2.7],undefined,ready?aqua:acid,1.5/scale,false)
 const silhouette=(x:number,y:number,angle:number,w:number,l:number,color:string,player=false)=>{
  c.save();c.translate(x,y);c.rotate(-angle)
  round(c,-w*.5,-l*.5,w,l,w*.2,color,player?milk:'#97adc4',1.1/scale)
  round(c,-w*.43,-l*.272,w*.86,l*.58,w*.15,'#21364b')
  round(c,-w*.38,-l*.117,w*.76,l*.296,w*.09,color)
  round(c,-w*.39,l*.43,w*.78,l*.048,.06,player&&car.snap[27]?'#ff482f':'#90393c')
  if(player)path(c,[-.29,-l*.33,0,-l*.44,.29,-l*.33],undefined,ink,1.4/scale,false)
  c.restore()
 }
 const obstacle=g.parked[g.taskPark]
 if(obstacle){
  const b=g.challengeObjective!
  const sign=parks[g.taskPark].side
  const other=(obstacle.x-b.x)*sign,curb=(obstacle.z-b.z)*sign
  if(Math.abs(other)<21&&Math.abs(curb)<17)silhouette(curb,-other,obstacle.yaw+sign*PI/2,CARS[obstacle.kind].w,CARS[obstacle.kind].l,'#526778')
 }
 if(!ready){
  const steer=.5*(car.snap[25]+car.snap[26])
  const reverse=car.speed<-.24||Math.abs(car.speed)<.24&&u*Math.cos(angle)>1
  const arcs=sweptPaths(pos,steer,car.kind,reverse)
  for(const a of arcs){
   path(c,a,undefined,'#65f2e0bd',1.5/scale,false)
   for(const i of [18,26,34])disk(c,a[i],a[i+1],1.85/scale,aqua)
  }
 }
 silhouette(v,-u,angle,w,l,paint,true)
 c.restore()
 const text=ready?(t?'정차 중':'제동'):Math.abs(u)<1.24?Math.round(Math.asin(Math.abs(Math.sin(angle)))*180/PI)+'°':distance.toFixed(1)+' m'
 const h=mobile?21:27
 const cy=r+(mobile?16:21),cw=mobile?82:113
 round(c,-cw*.5,cy-h*.5,cw,h,h*.5,'#081720f2',ready?aqua:edge)
 label(c,text,0,cy+.5,mobile?12:15,ready?aqua:milk,770,'center')
 if(t){
  const to=clamp(t,0,1)
  disk(c,-cw*.35,cy,h*.24,undefined,'#284341',2)
  disk(c,-cw*.35,cy,h*.24,undefined,aqua,2,-PI*.5,-PI*.5+to*TAU)
 }
 c.restore()
}
