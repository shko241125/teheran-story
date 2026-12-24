import type {City} from './city'
import {wrap} from './math'
import type {Objective} from './content'

export type FramePose={yaw:number;pitch:number;zoom:number}
export interface Lookout {
 station:string
 terminal:Objective
 camera:[number,number,number] // local x, height over ground, local z
 focus:[number,number,number] // x, elevation over datum, z
 shot:string
 clue:string
 note:string
 height:number
 offset:number
}
export const lookouts:Lookout[]=[
 {
  station:'삼성',terminal:{x:1379.87,z:-24.34,name:'삼성역 광장 단말'},
  camera:[1294,248,-221],focus:[4830,306,862],height:520,offset:-.413,
  shot:'롯데월드타워',clue:'탄천 너머, 끝이 둘로 갈라진 탑',note:'잠실 쪽 전파는 멀쩡해. 끊긴 건 테헤란로 안쪽이야.'
 },
 {
  station:'선릉',terminal:{x:-16.48,z:-18.23,name:'선릉역 북쪽 단말'},
  camera:[-34,119,26],focus:[-3083,352,-6762],height:237,offset:.337,
  shot:'남산서울타워',clue:'한강 건너, 산 위의 줄무늬 안테나',note:'산 위의 시계는 그대로 갔어. 여기서 잃어버린 1분이 보여.'
 },
 {
  station:'역삼',terminal:{x:-1089.71,z:-18.08,name:'역삼역 건널목 단말'},
  camera:[-1096,224,52],focus:[1286,143,-223],height:203,offset:.528,
  shot:'트레이드타워',clue:'대로 끝, 계단처럼 좁아지는 지붕',note:'우리 신호가 출발지까지 돌아왔어.'
 }
]
export const maxZoom=24
export const scaleFor=(zoom:number)=>Math.tan(26*Math.PI/180)/zoom
export function cameraPosition(city:City,index:number){
 const [x,h,z]=lookouts[index].camera
 return {x,y:city.height(x,z)+h,z}
}
export type Eye=ReturnType<typeof cameraPosition>
export function bearing(cam:Eye,point:Lookout){
 const [x,y,z]=point.focus
 const distance=Math.hypot(x-cam.x,z-cam.z)
 return {yaw:Math.atan2(z-cam.z,x-cam.x),pitch:Math.atan2(y-cam.y,distance),distance}
}
export function startingPose(cam:Eye,point:Lookout):FramePose{
 const target=bearing(cam,point)
 return {yaw:wrap(target.yaw+point.offset),pitch:target.pitch-.132,zoom:1.24}
}

// Project the actual world landmark, independent of resolution and of
// the orientation of a phone. A station records a successful picture
// only when the target is large enough and close to the optical axis.
export function composition(cam:Eye,point:Lookout,pose:FramePose,aspect:number){
 const target=bearing(cam,point)
 const angle=wrap(target.yaw-pose.yaw)
 const dz=target.distance*Math.cos(angle),dx=target.distance*Math.sin(angle)
 const h=point.focus[1]-cam.y,s=Math.sin(pose.pitch),c=Math.cos(pose.pitch)
 const z=dz*c+h*s,tan=scaleFor(pose.zoom)
 const x=dx/(Math.max(.01,z)*2*tan*aspect),y=-(h*c-dz*s)/(Math.max(.01,z)*2*tan)
 const visible=z>0&&Math.abs(x)<.47&&Math.abs(y)<.44
 const coverage=point.height/(2*Math.hypot(target.distance,h)*tan)
 const centred=visible&&Math.abs(x)<Math.min(.148,.134/aspect)&&Math.abs(y)<.105
 const ready=centred&&coverage>=.298&&coverage<=.624
 const guide=!visible?z>0&&Math.abs(x*aspect)<Math.abs(y)?y>0?'아래로 내리세요':'위로 올리세요':angle<0?'왼쪽으로 돌리세요':'오른쪽으로 돌리세요':
  !centred?Math.abs(x*aspect)>Math.abs(y)?x>0?'조금 오른쪽으로':'조금 왼쪽으로':y>0?'조금 아래로':'조금 위로':
  coverage<.298?'조금 더 확대하세요':coverage>.624?'조금 더 축소하세요':'셔터를 누르세요'
 return {angle,x,y,coverage,visible,centred,ready,guide,distance:target.distance}
}
export function lensPose(raw:unknown):FramePose|null{
 const f=raw as Partial<FramePose>
 if(!f||typeof f!=='object')return null
 const {yaw,pitch,zoom}=f
 if(typeof yaw!=='number'||typeof pitch!=='number'||typeof zoom!=='number'||![yaw,pitch,zoom].every(Number.isFinite))return null
 if(Math.abs(pitch)>.5||zoom<1||zoom>maxZoom)return null
 return {yaw:wrap(yaw),pitch,zoom}
}

// Optional postcards. A free camera never changes an accepted mission
// pose, and these suggested directions do not count as survey records.
export type Vista={title:string;focus:[number,number,number];zoom:number}
export const vistas:Vista[][]=[
 [
  {title:'탄천과 잠실',focus:[2370,44,-199],zoom:2.21},
  {title:'잠실야구장',focus:[2269,20,-73],zoom:5.22},
  {title:'올림픽주경기장',focus:[2490,34,-424],zoom:4.46},
  {title:'잠실의 하늘다리',focus:[4830,508,862],zoom:21.54},
  {title:'테헤란로 서쪽',focus:[-1129,141,70],zoom:4.11}
 ],[
  {title:'남산의 능선',focus:[-3083,277,-6762],zoom:4.13},
  {title:'역삼의 빌딩 숲',focus:[-1129,144,70],zoom:2.68},
  {title:'삼성역 너머',focus:[1286,145,-223],zoom:2.81},
  {title:'선정릉의 숲',focus:[203,33,-440],zoom:1.6},
  {title:'역삼 방면 차로',focus:[-490,31,-66],zoom:1.6}
 ],[
  {title:'대로를 따라',focus:[635,84,-16],zoom:1.91},
  {title:'무역센터 너머',focus:[1331,147,-192],zoom:4.96},
  {title:'서울의 북쪽',focus:[-3083,342,-6762],zoom:9.9},
  {title:'테헤란로와 잠실',focus:[4830,285,862],zoom:5.18}
 ]
]
export function vistaPose(eye:Eye,v:Vista):FramePose{
 const [x,y,z]=v.focus
 return {yaw:Math.atan2(z-eye.z,x-eye.x),pitch:Math.atan2(y-eye.y,Math.hypot(x-eye.x,z-eye.z)),zoom:v.zoom}
}
export function azimuth(yaw:number){
 return Math.round(360+(yaw+Math.atan2(.93367,.35813))*180/Math.PI)%360
}
