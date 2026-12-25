import * as T from 'three'
import {clamp,lerp,smooth,type Pose} from '../math'
import type {Game} from '../game'
import {bound,type Ride} from '../ride'
import {windowShot} from './dawn'
import {BusView} from './bus'
import {model,cache,mats,ActorView} from './assets'

const cabin='haru-cabin'
export const interiorReady=()=>cache.has(cabin)&&cache.has('taeseong')
let loading=false
let retry=0
export function prepareInterior(){
 if(interiorReady()||loading||performance.now()<retry)return
 loading=true
 Promise.all([model(cabin),model('taeseong')]).catch(()=>{
  retry=performance.now()+4800
 }).finally(()=>loading=false)
}

function cabinSurface(mat:T.MeshStandardMaterial){
 const seat=mat.name==='Seat'
 mat.envMapIntensity=1.04
 mat.customProgramCacheKey=()=>seat?'trim_fibres':'interior_217'
 mat.onBeforeCompile=shader=>{
  shader.vertexShader='varying vec3 coachPos;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n coachPos=position;')
  const pattern=seat?weave:rubber
  shader.fragmentShader='varying vec3 coachPos;\n'+shader.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\n'+pattern)
 }
}
const weave=`
 vec2 fabric=vec2(coachPos.x,coachPos.y-coachPos.z);
 vec2 row=fabric*vec2(35.,24.);
 float sel=step(.5,fract(row.y*.5));
 float S=fract(row.x-.5*sel);
 float T=fract(row.y+row.x*.38);
 float stitch=step(.81,T)*step(.55,S);
 float fibre=1.-smoothstep(.32,1.22,max(length(dFdx(row)),length(dFdy(row))));
 diffuseColor.rgb*=mix(.94, .83+.22*sel+.28*stitch,fibre);
 diffuseColor.rgb+=vec3(.076,.098,.125)*fibre*stitch;
`
const rubber=`
 if(abs(coachPos.x)<1.15 && (abs(coachPos.y-.3765)<.002||abs(coachPos.y-.821)<.002)){
  vec2 plate=coachPos.xz*67.;
  float grain=fract(dot(fract(floor(plate)*vec2(.1031,.0973)),vec2(18.322,47.951)));
  float grad=length(fwidth(plate));
  vec2 cell=abs(fract(plate)-.5);
  float nub=smoothstep(.28,.39,length(cell));
  diffuseColor.rgb*=mix(.728,.71+.22*grain-.17*nub,1.-smoothstep(.52,1.,grad));
 }
 float baseShade=.75+.25*smoothstep(.41,1.09,coachPos.y);
 float closeShade=.82+.18*smoothstep(.0,.24,1.13-abs(coachPos.x));
 diffuseColor.rgb*=baseShade*closeShade;
`
function passengerTexture(){
 const canvas=document.createElement('canvas')
 canvas.width=1024;canvas.height=256
 const map=new T.CanvasTexture(canvas)
 map.colorSpace=T.SRGBColorSpace
 map.anisotropy=4
 const panel=new T.Mesh(new T.PlaneGeometry(1.135,.27),new T.MeshBasicMaterial({map,toneMapped:false}))
 panel.position.set(.055,2.185,1.839-5.47)
 let old=''
 return {panel,draw:(r:Ride)=>{
  const stop=r.target
  if(!stop)return
  const waiting=!r.seated
  const meters=Math.ceil(r.distance/25)*25
  const request=r.request>=0
  const key=[waiting,stop.id,meters,request,r.atStop].join(':')
  if(old===key)return
  old=key
  const c=canvas.getContext('2d')!
  const text=(s:string,x:number,y:number,size:number,w:number,color:string)=>{
   c.fillStyle=color;c.font='790 '+size+'px THRKR,sans-serif'
   c.fillText(s,x,y,w)
  }
  c.fillStyle='#0a1927';c.fillRect(0,0,1024,256)
  c.fillStyle='#1055bc';c.fillRect(0,0,205,256)
  text('217',14,121,106,178,'#f2fffe')
  text(bound(stop),22,199,46,163,'#e9f5ff')
  text(waiting?'정류장':r.atStop?'이번 정류장':'다음 정류장',247,73,55,375,'#72f3d1')
  text(request?'하차 요청':waiting||r.atStop?'출입문 열림':meters+' m',777,73,47,213,request?'#ff9072':'#ffd66b')
  text(stop.name.replace('.',' · '),241,207,102,755,'#f4f9fa')
  map.needsUpdate=true
 }}
}
export class CoachView extends BusView{
 private passengers:ActorView[]=[]
 private isol:ActorView
 private sign=passengerTexture()
 private approved=new T.Mesh(new T.BoxGeometry(.132,.018,.072),new T.MeshBasicMaterial({color:0x52ffac,toneMapped:false}))
 private stop=new T.Mesh(new T.BoxGeometry(.334,.032,.013),new T.MeshBasicMaterial({color:0xff3322,toneMapped:false}))
 constructor(readonly offDuty=false){
  super(cabin)
  mats(this.root,(o,m)=>{
   o.castShadow=!m.transparent
   if(m.transparent){
    m.depthWrite=false;m.side=T.DoubleSide;m.forceSinglePass=true
    m.opacity=m.name==='Sheet'?.193:.295
   }
   if(m.name==='Cabin'||m.name==='Seat')cabinSurface(m)
  })
  this.root.add(this.sign.panel,this.stop,this.approved)
  this.stop.position.set(.043,2.012,1.845-5.47)
  const add=(id:string,x:number,q:number,h:number,flip=false,scale=1)=>{
   const p=new ActorView(id)
   this.root.add(p.root)
   p.play(id==='taeseong'?'Drive':'Ride',1,0)
   p.shadow.visible=false
   p.root.scale.setScalar(scale)
   p.root.rotation.y=flip?Math.PI:0
   p.root.position.set(x,h-.932*scale,q-5.47)
   p.mixer.update(.642*this.passengers.length+.032)
   this.passengers.push(p)
   mats(p.skin,m=>{m.frustumCulled=false;m.castShadow=!id.startsWith('isol')&&id!=='taeseong'})
   return p
  }
  add('taeseong',-.635,1.215,1.013)
  add('citizen_f',-.887,2.903,1.373,true,.947)
  add('citizen',.435,7.181,1.323)
  add('courier',-.435,9.35,1.306,false,.972)
  add('citizen_f',.903,10.186,1.287,false,.918)
  this.isol=add(offDuty?'isol-day':'isol',.897,4.043,.879)
 }
 update(g:Game,dt:number){
  const r=g.ride,b=r.bus
  this.root.visible=!!b&&r.active&&r.distance<1050
  if(!this.root.visible||!b)return
  this.pose(g.city,b)
  this.sign.draw(r)
  this.stop.visible=r.request>=0
  this.approved.visible=r.scanning
  if(r.scanning)this.approved.position.set(.912,1.715,(r.phase==='enter'?1.527:4.63)-5.47)
  this.isol.root.visible=r.seated&&r.view!==0
  for(const p of this.passengers)p.mixer.update(dt)
 }
}

const eye=new T.Vector3(),aim=new T.Vector3()
const local=new T.Quaternion(),basis=new T.Quaternion(),rotation=new T.Euler()
export function busLens(g:Game,cam:T.PerspectiveCamera){
 const r=g.ride,b=r.bus,p=r.platform
 if(!p||!b)return
 const tall=cam.aspect<.88
 const origin:Pose=r.phase==='wait'?{x:p.bay,z:g.city.lane(p.bay,3,p.dir<0)+p.dir*p.shift,yaw:g.city.avenueYaw(p.bay,p.dir<0)}:b
 const grade=g.city.grade(origin.x,origin.z,origin.yaw)
 basis.setFromEuler(rotation.set(grade.pitch,origin.yaw,grade.roll,'YXZ'))
 const ground=g.city.height(origin.x,origin.z)+.01
 const inside=interiorReady()
 const at=(v:T.Vector3,right:number,up:number,front:number)=>{
  v.set(right,up,-front).applyQuaternion(basis)
  v.x+=origin.x;v.y+=ground;v.z+=origin.z
 }
 const seated=r.seated
 if((g.dawn.locked||g.dawn.release&&r.view===0)&&seated){
  eye.set(origin.x,ground,origin.z)
  if(windowShot(g,cam,eye,basis))return
 }
 const active=seated&&r.view<3&&inside
 const quiet=g.state.settings.reduced
 const actionShot=inside&&!seated
 const bySeat=actionShot&&(r.phase==='enter'&&r.elapsed>(quiet?1.42:2.63)||r.phase==='alight'&&r.elapsed<1.935)
 const insideDoor=actionShot&&(r.phase==='enter'&&r.elapsed>(quiet?1.42:1.393)||r.phase==='alight')
 cam.near=(active||insideDoor)?.041:.104
 if(active){
  const sway=g.state.settings.reduced?0:clamp(b.speed/13,0,1)*Math.sin(g.time*3.12)
  const q=r.view
  if(q===0)at(eye,.912,1.805+sway*.007,1.433)
  if(q===1)at(eye,.044,1.781+sway*.009,-.526)
  if(q===2)at(eye,.326,1.855+sway*.008,3.531)
  const yaw=(q===0?-1.13:q===2?.123:0)+r.pan
  const pitch=(q===0?-.09:q===2?-.13:-.063)-r.tilt
  cam.quaternion.copy(basis).multiply(local.setFromEuler(rotation.set(pitch,yaw,0,'YXZ')))
  cam.fov=tall?86:q===1?73:68
 }else{
  if(seated){
   const a=r.pan,d=tall?15.4:13.23,up=clamp(5+r.tilt*5.89,1.75,10.3)
   at(eye,-d*Math.sin(a),up,-d*Math.cos(a))
   at(aim,0,1.57,0)
  }else if(bySeat){
   at(eye,-.239,1.67,.068)
   at(aim,.658,1.344,1.625)
  }else if(insideDoor&&r.phase==='alight'){
   const t=quiet?.43:smooth(1.935,3.82,r.elapsed)
   at(eye,quiet?-.941:-.864,1.725,.424)
   at(aim,lerp(.234,2.741,t),quiet?1.618:lerp(1.625,1.114,t),quiet?.83:lerp(1.087,.237,smooth(1.935,2.628,r.elapsed)))
  }else if(r.phase==='alight'){
   at(eye,2.943,1.91,-3.941)
   at(aim,2.144,1.07,.14)
  }else if(insideDoor&&!quiet){
   const t=smooth(.986,2.31,r.elapsed)
   at(eye,-.056,1.742,lerp(3.832,.253,t))
   at(aim,lerp(1.054,.098,smooth(1.07,1.792,r.elapsed)),1.675-.1*t,lerp(4.248,3.21,smooth(1.61,2.41,r.elapsed)))
  }else{
   at(eye,3.918,1.834,7.791)
   if(r.phase==='wait')at(aim,tall?2.63:1.66,1.14,tall?4.06:3.575)
   else at(aim,1.25,1.14,3.575)
  }
  cam.position.copy(eye);cam.lookAt(aim)
  cam.fov=insideDoor?tall?88:quiet?83:74:tall?80:seated?56:65
 }
 cam.position.copy(eye)
 cam.updateProjectionMatrix()
}
