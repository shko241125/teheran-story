import {parks} from './content'
import {type Pose,wrap,clamp} from './math'

export const HOLD_SECONDS=1.46
/** Bay-local coordinates. Positive u is ahead of the centre. Positive v is
 * closer to the curb. A driver can complete the job facing either way. */
export function parkingPosition(p:Pose,index:number){
 const b=parks[index],u=(p.x-b.x)*b.side,v=(p.z-b.z)*b.side
 const angle=wrap(p.yaw-b.yaw),side=Math.abs(v)<.73,long=Math.abs(u)<1.24
 const straight=Math.abs(Math.sin(angle))<.195
 const reverse=Math.cos(angle)<0
 const ready=long&&side&&straight
 const ahead=reverse?u:-u,right=reverse?v:-v
 const distance=Math.hypot(u,v)
 let tip=''
 if(distance>25)tip='표시된 칸에 평행 주차'
 else if(!long)tip=(ahead>0?'앞으로 ':'뒤로 ')+Math.abs(ahead).toFixed(1)+' m'+(!side?(right>0?' · 오른쪽':' · 왼쪽'):'')
 else if(!side)tip=(right>0?'오른쪽으로 ':'왼쪽으로 ')+Math.abs(v).toFixed(1)+' m'
 else if(!straight)tip='차체를 주차선과 나란히'
 else tip='정차 후 1.5초 유지'
 return {u,v,angle,distance,ready,straight,side,long,tip}
}
export type Parking=ReturnType<typeof parkingPosition>
/** Two arcs from the rear wheels. Hold current steer and integrate
 * a local kinematic bicycle, strictly for the graphic. */
export function sweptPaths(p:Parking,steer:number,kind:number,reverse:boolean){
 const wheelbase=[2.56,2.88,3.12][kind],rear=[1.34,1.43,1.525][kind]
 const width=[.753,.8,.83][kind]
 const step=reverse?-.4:.4,turn=Math.tan(clamp(steer,-.66,.66))*step/wheelbase
 const a:number[]=[],b:number[]=[]
 let yaw=p.angle,v=p.v+Math.sin(yaw)*rear,u=p.u-Math.cos(yaw)*rear
 for(let i=0;i<=19;i++){
  const sn=Math.sin(yaw)*width,cs=Math.cos(yaw)*width
  a.push(v-cs,-u+sn);b.push(v+cs,-u-sn)
  yaw+=turn*.5
  v-=Math.sin(yaw)*step;u+=Math.cos(yaw)*step
  yaw+=turn*.5
 }
 return [a,b]
}
