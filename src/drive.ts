import type {FleetModel} from './fleet'
import type {City} from './city'
import {clamp,type Pose} from './math'
// Steering column travel in radians for the cockpit and character viewer.
export const STEERING_LIMIT=.93
export const CARS=[
 {id:'hatch',name:'온새 EV',color:'#ffac16',type:'전기 해치백',w:1.77,l:4.08,h:1.5,r:.325,seat:[-.39,.505,-.07]},
 {id:'sport',name:'선율 GT',color:'#1362c5',type:'스포츠 세단',w:1.88,l:4.78,h:1.43,r:.35,seat:[-.41,.465,-.045]},
 {id:'van',name:'이음 V',color:'#e8edea',type:'현장 지원차',w:1.95,l:5.05,h:2.02,r:.36,seat:[-.445,.805,-.765]}
] as const
export const colors=[
 {name:'기본 도장',hex:''},{name:'유자',hex:'#ffd028'},{name:'고추 레드',hex:'#bd192c'},
 {name:'청자',hex:'#18a695'},{name:'잉크',hex:'#152139'},{name:'눈꽃',hex:'#f2f5f9'},{name:'오로라',hex:'#7866cc'}
]
type F=(...p:number[])=>number
interface Api {
 memory:WebAssembly.Memory;reserve:F;ground:F;scenery:F;place:F;drive:F;deflect:F
}
export class Drive {
 private api:Api
 private ptr=0
 snap=new Float32Array(32)
 brakeDemand=0
 kind=0
 constructor(private city:City,instance:WebAssembly.Instance,private demo?:FleetModel){
  const api=this.api=instance.exports as unknown as Api
  const t=city.data.terrain
  const upload=(array:ArrayLike<number>)=>{
   const offset=api.reserve(array.length)
   new Float32Array(api.memory.buffer,offset,array.length).set(array)
  }
  upload(city.terrain)
  api.ground(city.nx,city.nz,t.x,t.z,t.step)
  upload(city.wallBuffer)
  api.scenery()
  api.reserve(0)
 }
 private update(ptr:number){
  if(ptr!==this.ptr||this.snap.buffer!==this.api.memory.buffer){
   this.ptr=ptr
   this.snap=new Float32Array(this.api.memory.buffer,ptr,32)
  }
  return this.snap
 }
 get spec(){return this.demo?.kind===this.kind?this.demo:undefined}
 place(kind:number,p:Pose,speed=0){
  this.kind=kind;this.brakeDemand=0
  const {x,z,yaw}=p,{pitch,roll}=this.city.grade(x,z,yaw)
  return this.update(this.api.place(this.spec?.physics??kind,x,this.city.height(x,z),z,yaw,pitch,roll,speed))
 }
 step(pedal:number,turn:number,brake=0,hand=false,grip=1,boost=0,assist=false){
  const counter=pedal*this.speed<-.36
  const s=this.update(this.api.drive(pedal,turn,brake,+hand,grip,boost,+assist))
  // Use pedal pressure only when WASM treats the opposite direction as
  // braking. Release the levers once reverse gear actually engages.
  this.brakeDemand=hand?1:Math.max(brake,s[27]&&(counter||pedal*s[28]<0)?Math.abs(pedal):0)
  return s
 }
 bump(x:number,z:number,spin=0,dx=0,dz=0){this.api.deflect(x,z,spin,dx,dz)}
 /** Contact with a vehicle on a guided lane. Remove just the closing
  * component. Tangential tyre motion, wheel phase and suspension persist. */
 separate(nx:number,nz:number,gap:number,relative:number){
  const impulse=clamp(-relative*(relative< -5?1.064:1.008),0,68)
  const correction=clamp(gap+.008,0,1.12)
  const spin=clamp((nx*Math.cos(this.yaw)-nz*Math.sin(this.yaw))*impulse*.021,-.38,.38)
  this.bump(nx*impulse,nz*impulse,spin,nx*correction,nz*correction)
  return impulse
 }
 get x(){return this.snap[0]}
 get y(){return this.snap[1]}
 get z(){return this.snap[2]}
 get yaw(){return this.snap[7]}
 get speed(){return this.snap[11]}
 get slip(){return this.snap[12]}
 get kmh(){return Math.round(Math.hypot(this.snap[8],this.snap[10])*3.6)}
}
export async function compileDrive(){
 const r=await fetch('/drive.wasm')
 if(!r.ok)throw new Error('차량 시뮬레이션 로드 실패')
 const {instance}=await WebAssembly.instantiate(await r.arrayBuffer())
 return instance
}

