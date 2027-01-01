import * as T from 'three'
import {illumination} from './photometry'
import {clamp,ease,lerp,PI,TAU} from '../math'
import {Attention} from './attention'
import {rig} from './dialogue'
import {dispatch,RadioGesture} from './dispatch'
import {CARS,STEERING_LIMIT} from '../drive'
import type {Game} from '../game'
import {Recovery} from './recovery'
import {ExhibitPanels} from './dashboard'
import {ElbowStudy} from './elbow-study'
import {MotionStudy} from './motion-study'
import {columnAxis} from './road-pack'
import type {FleetModel} from '../fleet'
import {DriverGrip} from './grip'
import {Seatbelt} from './restraint'
import {ActorView,CarView} from './assets'
import type {District} from './environment'
import {Draw,lambert} from './mesh'

/** High dynamic range strip lights photographed by the material reflections.
 * The environment, floor, and inspection rig share the game's GL context. */
function lightRoom(){
 const width=512,height=256,data=new Uint16Array(width*height*4)
 const half=T.DataUtils.toHalfFloat
 for(let i=0;i<height;i++)for(let j=0;j<width;j++){
  const phi=(.5-i/height)*Math.PI,theta=j/width*TAU
  const ribbon=Math.abs(Math.sin(theta*2.5+.2))
  const window=phi>-.07&&phi<.59&&ribbon<.6
  const bars=Math.abs(phi-.92)<.056||Math.abs(phi-.75)<.034
  const bright=phi>.24&&phi<.65&&theta>1.13&&theta<2.8
  const power=bright?7.4:bars?10:window?2.35:phi<-.05?.083:.21
  const k=((height-i-1)*width+j)*4
  data[k]=half(power*(theta>PI?.87:1.08));data[k+1]=half(power);data[k+2]=half(power*(theta>PI?1.23:.89));data[k+3]=half(1)
 }
 const grid=new T.DataTexture(data,width,height,T.RGBAFormat,T.HalfFloatType)
 grid.mapping=T.EquirectangularReflectionMapping;grid.needsUpdate=true
 return grid
}

// Orbit centres measured from the on-foot mesh in the inspection room.
// h and v are initial angles. Drag, pinch and keyboard zoom remain live.
const frames=[
 {y:1.57,z:0,span:0,h:-2.68,v:.054},
 {y:1.596,z:-.054,span:.105,h:-3.08,v:.018},
 {y:1.513,z:-.028,span:.193,h:-2.25,v:-.112},
 {y:1.427,z:.094,span:.515,h:.27,v:.073}
]
type StageBounds={top:number;bottom:number;center:number}
type Exhibit=Pick<Studio,'subject'|'horizontal'|'elevation'|'seated'|'zoom'|'cabin'>&{focus?:number;portrait?:boolean;stageBounds?:StageBounds}

export function studioProjection(camera:T.PerspectiveCamera,aspect:number,state:Exhibit){
  const driver=state.subject===3,info=CARS[state.subject]
  const h=state.horizontal,v=state.elevation
  // Zoom out around the orbit pivot when toolbars reduce the usable height.
  // Offsets are fractions of a full frame and reset when switching exhibits.
  if(driver&&state.stageBounds){
   const {top,bottom,center}=state.stageBounds
   const scale=clamp((bottom-top)/(state.portrait ? .81 : .72),.3,1)
   const focusY=state.portrait&&!state.focus ? .432 : .5
   camera.setViewOffset(aspect,1,aspect*(.5-center/scale),focusY-(top+bottom)*.5/scale,aspect/scale,1/scale)
  }else if(camera.view?.enabled)camera.clearViewOffset()
  camera.aspect=aspect
  const portrait=clamp((1.24-aspect)/.79,0,1)
  if(driver&&state.focus){
   const crop=frames[state.focus]
   const span=crop.span*Math.max(1,.95/aspect)*6.32/state.zoom
   const radius=Math.max(.63,span*1.13)
   camera.fov=360/PI*Math.atan(.5*span/radius)
   camera.updateProjectionMatrix()
   camera.position.set(Math.sin(h)*Math.cos(v)*radius,crop.y+Math.sin(v)*radius,crop.z+Math.cos(h)*Math.cos(v)*radius)
   camera.lookAt(0,crop.y,crop.z)
   return
  }
  const wide=state.seated?portrait*36:0
  const wanted=(driver?3.79:info.l*1.285)*(driver?Math.max(1,.62/aspect):Math.max(1,1.82/aspect))/state.zoom
  // The showroom walls are only eight metres from the turntable. For
  // tall screens keep the lens *inside* and widen its vertical angle.
  // Use a longer lens for the last part of a portrait zoom. Moving
  // the camera any closer distorts the nose and crops the hair.
  const r=clamp(wanted,driver?.59:0,7.33)
  const framing=360/PI*Math.atan(Math.tan(39*PI/360)*wanted/r)
  camera.fov=state.cabin?clamp((68+wide)/state.zoom,33,116):framing
  camera.updateProjectionMatrix()
  if(state.cabin){
   const [x,y,z]=info.seat
   if(state.seated)camera.position.set(-x-.041+portrait*.162,y+.617,z-.17-portrait*.054)
   else camera.position.set(x+.155,y+.685,z-.018)
   camera.rotation.set(-v,state.seated?h+portrait*.164:h,0,'YXZ')
  }else{
   const y=driver?.91+clamp((state.zoom-1)*.43,0,.66):info.h*.49
   camera.position.set(Math.sin(h)*Math.cos(v)*r,Math.sin(v)*r+y,Math.cos(h)*Math.cos(v)*r)
   camera.lookAt(0,y,0)
  }
}

export class Studio {
 scene=new T.Scene()
 camera=new T.PerspectiveCamera(38,1,.025,88)
 private clock=0
 shade=false
 private eyeDirection=new T.Vector3()
 private incident=new T.Vector3()
 cars:CarView[]=[]
 backlight=false
 actor=new ActorView('isol')
 private gesture=new RadioGesture(this.actor)
 private attention=new Attention(this.actor.skin)
 private fixation?:[number,number]
 private tap?:{id:number;x:number;y:number}
 directGaze(x:number,y:number){
  if(!this.portrait)return
  this.fixation=Math.hypot(x,y)<.16?undefined:[clamp(x,-1,1),clamp(y,-1,1)]
 }
 private readonly belt=new Seatbelt()
 private readonly uniform=this.actor
 private day?:ActorView
 private readonly grip=new DriverGrip(this.actor)
 seated=false
 readonly strides=new MotionStudy()
 readonly elbows=new ElbowStudy(this.actor.skin)
 private previousBend=0
 showEffort=true
 surfaceStage:import('./shoulder-shell').SurfaceStage=3
 runningStudy=false
 stopStudy=false
 steering=0
 brakeDemand=0
 seatLoad=0
 subject=0
 spin=true
 horizontal=-2.43
 elevation=.27
 zoom=1
 focus=0
 portrait=false
 rim=false
 handView=false
 private readonly fingers=this.actor.skin.getObjectByName('TipsR')
 private readonly handCenter=new T.Vector3()
 private readonly handOffset=new T.Vector3()
 get canInspectHands(){
  return !!this.fingers&&this.seated&&this.cabin&&this.subject===1
 }
 wing=false
 private extension=0
 mood=0
 private takeTime=0
 speak(index:number){this.directGaze(0,0);this.mood=index;this.takeTime=0}
 doors=false
 cabin=false
 private readonly keyLight=new T.DirectionalLight(0xffedcf,2.59)
 private readonly edgeLight=new T.DirectionalLight(0xb6ddff,2.9)
 private readonly fillLight=new T.HemisphereLight(0xfafcff,0xa5b4bd,1.16)
 private readonly panels=new ExhibitPanels()
 private open=0
 private points=new Map<number,[number,number]>()
 stageBounds?:StageBounds
 private readonly standalone:boolean
 private get reduced(){return this.game?.state.settings.reduced??false}
 // The standalone study needs only Isol until the first interior shot.
 addCar(index:number,spec?:FleetModel){
  if(this.cars[index])return
  const car=this.cars[index]=spec?new CarView(spec.kind,undefined,spec):index===2?new Recovery(true):new CarView(index)
  car.shadow.position.y=.018
  this.scene.add(car.root)
 }
 constructor(readonly view:Pick<District,'renderer'>,readonly game?:Game){
  this.standalone=!game
  const scene=this.scene
  scene.environment=lightRoom()
  scene.environmentIntensity=.69
  const sun=this.keyLight
  sun.position.set(-4.4,7,-1.2);sun.castShadow=true
  Object.assign(sun.shadow.camera,{left:-4,right:4,top:4,bottom:-4,near:1,far:20})
  sun.shadow.mapSize.setScalar(1024);sun.shadow.normalBias=.012;sun.shadow.bias=-.00006
  sun.shadow.camera.updateProjectionMatrix()
  const rim=this.edgeLight
  rim.position.set(1.8,1.9,4.1)
  scene.add(sun,this.fillLight,rim)
  if(game){
   this.room(scene)
   CARS.forEach((_,i)=>this.addCar(i))
  }else if(matchMedia('(pointer: coarse)').matches)sun.shadow.mapSize.setScalar(512)
  this.actor.root.position.y=.012;scene.add(this.actor.root)
 }
 private room(scene:T.Scene){
  scene.background=new T.Color(0x192732)
  scene.fog=new T.FogExp2(0x192d39,.044)
  const floor=new T.Mesh(new T.CylinderGeometry(24,24,.25,80),new T.MeshStandardMaterial({color:0x33424d,metalness:.21,roughness:.44}))
  floor.position.y=-.225;floor.receiveShadow=true;scene.add(floor)
  const pedestal=new T.Mesh(new T.CylinderGeometry(3.66,3.66,.18,100),new T.MeshStandardMaterial({color:0x586975,roughness:.37,metalness:.26}))
  pedestal.receiveShadow=true;pedestal.position.y=-.093;scene.add(pedestal)
  const ring=new T.MeshBasicMaterial({color:0xe3ff59,toneMapped:false})
  const luminous=new T.MeshBasicMaterial({color:0xedfcff,toneMapped:false})
  const stripe=new T.MeshBasicMaterial({color:0x637e8d})
  for(const [r,y,d,mat] of [[3.67,-.047,.012,ring],[3.4,.002,.006,stripe],[7.7,4.02,.031,luminous],[7.7,4.19,.027,stripe],[8.1,.04,.029,luminous]] as const){
   const arc=new T.Mesh(new T.TorusGeometry(r,d,6,176).rotateX(-Math.PI/2),mat);arc.position.y=y;scene.add(arc)
  }
  const walls=new Draw(),lit=new Draw(),lines=new Draw()
  for(let i=0;i<48;i++){
   const a=TAU*i/48,cs=Math.sin(a),sn=Math.cos(a)
   walls.box(cs*8.72,3,sn*8.72,1.125,7.4,.5,[0x1d2d36,0x2c3f4a,0x23313e][i%3],-a)
   walls.box(cs*8.2,.49,sn*8.2,1.064,.97,.4,0x334550,-a)
   if(i%4===0)lit.box(cs*8.31,2.48,sn*8.31,.068,2.87,.095,0xffffff,-a)
   lines.box(cs*3.28,.002,sn*3.28,.035,.004,i%4===0?.16:.085,0xcafcfa,-a)
  }
  scene.add(walls.mesh(lambert({side:T.DoubleSide})),lit.mesh(luminous),lines.mesh(stripe))
 }
 get offDuty(){return this.actor!==this.uniform}
 select(index:number,offDuty=false){
  this.elbows.restore()
  this.elbows.degrees=0
  this.strides.stop(this.actor)
  this.runningStudy=false
  this.fixation=this.tap=undefined
  this.attention.clear()
  this.gesture.restore()
  this.grip.restore()
  this.grip.release()
  this.actor.drivingLids?.restore()
  this.seated=false;this.brakeDemand=this.seatLoad=0;this.steering=0;this.belt.visible=false
  const next=index===3&&offDuty?(this.day??=new ActorView('isol-day')):this.uniform
  if(next!==this.actor){
   this.actor.root.removeFromParent()
   this.actor=next
   this.gesture=new RadioGesture(next)
   this.attention=new Attention(next.skin)
  }
  this.scene.add(this.actor.root)
  this.actor.root.position.set(0,.012,0);this.actor.root.rotation.set(0,0,0)
  this.shade=false
  this.handView=this.portrait=this.rim=false;this.mood=0
  this.wing=false;this.extension=0
  rig(this.actor).reset()
  this.subject=index
  this.actor.root.visible=index===3
  this.cars.forEach((car,i)=>car.root.visible=i===index)
  this.open=0;this.doors=false;this.cabin=false
  this.spin=!this.reduced
  this.horizontal=index===3?-2.94:-2.43;this.elevation=index===3?.1:.27
  if(index!==3)this.stageBounds=undefined
  this.zoom=index===1?1.19:1;this.focus=0
  if(index===1)this.elevation=.17
  this.actor.play('Idle',1,0)
  if(index<3)this.turn(this.cars[index],0)
 }
 spoiler(){
  this.wing=!this.wing
  this.rim=this.cabin=this.spin=false
  this.horizontal=this.wing?.655:-2.43
  this.elevation=this.wing?.234:.17
  this.zoom=1.19
 }
 animate(name:string){this.actor.play(name)}
 hairView(){
  const crop=frames[3]
  this.focus=3
  this.horizontal=crop.h;this.elevation=crop.v;this.zoom=5.85
 }
 detail(){
  if(!this.portrait||this.offDuty)return
  this.focus=(this.focus+1)%frames.length
  const crop=frames[this.focus]
  this.horizontal=crop.h;this.elevation=crop.v
  this.spin=false;this.zoom=6.32
 }
 face(){
  this.focus=0
  this.fixation=this.tap=undefined
  this.attention.clear()
  this.gesture.restore()
  this.portrait=!this.portrait;this.takeTime=0
  this.spin=false
  const still=this.portrait&&this.reduced
  this.actor.play('Idle',1,still?0:.12)
  if(still)this.actor.actions.get('Idle')!.time=0
  this.horizontal=this.portrait?-2.68:-2.94
  this.elevation=this.portrait?.054:.1;this.zoom=this.portrait?6.32:1
 }
 wheel(){
  if(this.canInspectHands){
   this.spin=false
   this.handView=!this.handView
   if(this.handView){this.horizontal=.182;this.elevation=.105;this.zoom=1}
   else this.driverPortrait()
   return
  }
  this.rim=!this.rim
  if(this.rim){
   this.cabin=false;this.spin=false;this.zoom=1;this.elevation=.135;this.horizontal=.29
  }else this.composition()
 }
 orbit(dx:number,dy:number){
  this.spin=false
  this.horizontal+=dx
  if(this.handView){
   this.horizontal=clamp(this.horizontal,-.12,1.42)
   this.elevation=clamp(this.elevation+dy,-.44,.75)
   return
  }
  if(this.rim)this.horizontal=clamp(this.horizontal,-.77,.99)
  this.elevation=clamp(this.elevation+dy,-(this.cabin?.85:this.standalone?.68:.012),1.33)
 }
 control(area:HTMLElement){
  area.addEventListener('pointerdown',e=>{
   this.spin=false
   area.setPointerCapture?.(e.pointerId)
   this.tap=this.portrait&&!this.points.size?{id:e.pointerId,x:e.clientX,y:e.clientY}:undefined
   this.points.set(e.pointerId,[e.clientX,e.clientY])
  })
  area.addEventListener('pointermove',e=>{
   const old=this.points.get(e.pointerId)
   if(!old)return
   const x=e.clientX,y=e.clientY
   if(this.tap){
    if(Math.hypot(this.tap.x-x,this.tap.y-y)<7)return
    this.tap=undefined
   }
   if(this.points.size===2){
    const [a,b]=Array.from(this.points.values()).find(p=>p!==old)!
    this.adjustZoom(Math.hypot(a-x,b-y)/Math.max(12,Math.hypot(a-old[0],b-old[1])))
   }else{
    this.orbit((old[0]-x)*.008,(y-old[1])*.006)
   }
   this.points.set(e.pointerId,[x,y])
  })
  const up=(e:PointerEvent)=>{
   if(!this.points.delete(e.pointerId))return
   if(e.type==='pointerup'&&this.tap?.id===e.pointerId&&Math.hypot(e.clientX-this.tap.x,e.clientY-this.tap.y)<7){
    const box=area.getBoundingClientRect()
    this.directGaze(((e.clientX-box.left)/Math.max(1,box.width)-.5)*2.7,
                    (.5-(e.clientY-box.top)/Math.max(1,box.height))*2.7)
   }
   this.tap=undefined
  }
  area.addEventListener('pointerup',up);area.addEventListener('pointercancel',up);area.addEventListener('lostpointercapture',up)
  area.addEventListener('wheel',e=>{e.preventDefault();this.adjustZoom(Math.exp(-e.deltaY*.0014))},{passive:false})
 }
 adjustZoom(factor:number){this.zoom=clamp(this.zoom*factor,.73,this.standalone?7:this.portrait?10.32:this.subject===3?6.24:2.33)}
 private turn(car:CarView,v:number){
  car.angle=v*STEERING_LIMIT
  if(car.scooter){
   car.steering.rotation.y=-v*.34
   car.wheels[0].rotation.y=-v*.5
   return
  }
  car.steering.quaternion.setFromAxisAngle(columnAxis,car.angle)
  for(let j=0;j<2;j++)car.wheels[j].rotation.y=-v*(.5+v*(j?.05:-.05))
 }
 passenger(){
  const car=this.cars[this.subject]
  if(!car)return
  this.actor.drivingLids?.restore()
  this.attention.clear()
  this.grip.restore()
  this.seated=!this.seated;this.steering=0;this.spin=false
  this.actor.root.visible=this.seated
  this.belt.buckle(car.root,car.kind,this.seated&&!car.scooter)
  if(this.actor.skin.userData.roadModel&&this.seated)this.belt.position.copy(car.driverOrigin).y+=.5
  if(this.seated)this.actor.setDriver(car)
  else{
   this.actor.play('Idle',1,0);this.turn(car,0)
  }
  this.composition()
 }
 aim(dir:number){
  if(!this.seated)return
  this.steering=dir===this.steering?0:dir
 }
 private composition(){
  this.handView=this.rim=false
  this.zoom=1;this.spin=false
  this.horizontal=this.cabin?this.seated?1.355:-.31:this.seated?-1.167:-2.43
  this.elevation=this.cabin?this.seated?.218:.39:this.seated?.155:.27
  if(!this.cabin&&this.seated)this.zoom=1.198
 }
 driverPortrait(){
  if(!this.seated||!this.cabin)return
  this.handView=false
  // Frame the driver between the steering controls and the zoom buttons.
  const narrow=clamp((1.24-innerWidth/innerHeight)/.79,0,1)
  this.horizontal=1.692-.012*narrow
  this.elevation=.115+.056*narrow
  this.zoom=1.82-.06*narrow
 }
 interior(){
  this.cabin=!this.cabin
  this.composition()
 }
 frame(dt:number,compose?:(camera:T.PerspectiveCamera)=>void){
  this.elbows.restore()
  const {subject:i,camera,scene}=this
  const driver=i===3,car=this.cars[i],aspect=innerWidth/innerHeight
  // A short macro focus range keeps nearby dashboard trim outside the frame.
  camera.near=this.handView?.109:.025
  this.clock+=dt
  if(this.spin&&!this.rim&&!this.handView)this.horizontal+=dt*.238
  if(this.rim){
   const wheel=car.wheels[0].position
   const a=this.spin?.72*Math.sin(.66*this.clock):this.horizontal
   const b=clamp(this.elevation,.01,.53)
   const length=1.17*Math.max(1,.95/aspect)/clamp(this.zoom,.73,1.55)
   camera.aspect=aspect;camera.fov=47
   camera.position.set(wheel.x-length*Math.cos(a),wheel.y+length*Math.sin(b),wheel.z-length*Math.sin(a))
   camera.lookAt(wheel.x-.104,wheel.y,wheel.z);camera.updateProjectionMatrix()
  }else{
   studioProjection(camera,aspect,this)
   if(!driver&&this.cabin&&car.visual.userData.roadModel){
    const [x,y,z]=CARS[this.subject].seat
    camera.position.x+=(this.seated?-1:1)*(car.driverOrigin.x-x)
    camera.position.y+=car.driverOrigin.y+.5-y
    camera.position.z+=car.driverOrigin.z-z
   }
  }
  if(driver){
   this.attention.restore()
   this.gesture.restore()
   const quiet=this.reduced
   if(this.runningStudy)this.strides.sample(this.actor,dt,this.stopStudy)
   else this.actor.mixer.update(this.portrait&&quiet?0:dt)
   this.elbows.apply()
   const m=this.portrait?this.mood:-1
   this.takeTime+=dt
   const pose={...dispatch(m,this.takeTime,quiet,this.horizontal),quiet}
   if(this.portrait&&m>=0&&!quiet)this.gesture.apply(m,this.takeTime)
   if(this.fixation)this.attention.aim(dt,pose,...this.fixation,quiet)
   else if(this.portrait&&!quiet)this.attention.release(dt)
   rig(this.actor).update(dt,pose,this.clock)
  }else{
   if(this.seated){
    this.attention.restore()
    this.grip.restore()
    this.actor.drivingLids?.restore()
    this.actor.mixer.update(dt)
    if(!this.reduced)this.actor.drivingLids?.apply(this.clock,2.13)
    const smooth=this.reduced?1:ease(8.8,dt)
    const next=lerp(car.angle/STEERING_LIMIT,this.steering,smooth)
    this.turn(car,Math.abs(next-this.steering)<.0002?this.steering:next)
    car.levers?.update(this.brakeDemand,dt,this.reduced)
    this.grip.pose(car,dt,this.reduced)
    // Sample the solved hand *after* steering IK. Move around the rim
    // with it while keeping the horizon level for small touch screens.
    if(this.handView&&this.fingers){
     this.fingers.getWorldPosition(this.handCenter)
     const a=this.spin?.58+.63*Math.sin(.81*this.clock):this.horizontal
     const v=this.elevation,d=.16*Math.cos(v)
     this.handOffset.set(d*Math.sin(a),.16*Math.sin(v),-d*Math.cos(a))
     this.handOffset.applyAxisAngle(columnAxis,car.angle)
     camera.position.copy(this.handCenter).add(this.handOffset)
     this.handCenter.add(this.handOffset.set(-.012,.010,.002).applyAxisAngle(columnAxis,car.angle))
     camera.lookAt(this.handCenter)
     camera.fov=360/Math.PI*Math.atan(.398*Math.max(1,1.04/aspect)/this.zoom)
     camera.updateProjectionMatrix()
    }
    const pose={smile:.082,speech:0,brow:.06,squint:.08,quiet:this.reduced}
    this.attention.drive(dt,pose,car.angle,this.clock,this.reduced)
    rig(this.actor).update(dt,pose,this.clock)
   }
   if(this.game&&car instanceof Recovery)car.outfit(this.game,this.clock)
   if(i===1){
    this.extension=lerp(this.extension,+this.wing,this.reduced?1:ease(4.6,dt))
    car.deploy(this.extension)
   }
   if(this.game){
    car.color(this.game.state.settings.paints[i])
    this.panels.show(car,this.game)
   }
   this.open=lerp(this.open,this.doors?1:0,ease(6,dt))
   if(car.door)car.door.rotation.y=-1.082*this.open
   if(car.rightDoor)car.rightDoor.rotation.y=1.082*this.open
  }
  if(driver||this.seated){
   // A new angle is a discrete pose cut, even on a paused turntable.
   const fittedTime=this.previousBend===this.elbows.degrees?dt:.25
   this.previousBend=this.elbows.degrees
   this.actor.activewear?.update(dt,this.seated,this.reduced,this.seated?this.seatLoad:this.runningStudy?-6*this.strides.brake:0)
   this.grip.support?.()
   this.grip.effort?.update(fittedTime,this.showEffort,this.runningStudy?this.strides.brake:0)
   this.grip.shell?.update(fittedTime,this.surfaceStage,this.showEffort)
  }
  if(driver||this.seated)this.actor.hair?.update(dt,this.seated,this.reduced,undefined,0,this.seated?this.seatLoad:undefined)
  // Reuse the turntable lights. A lower key in portrait mode reaches
  // the eyes and avoids a hot specular strip at the bridge of the nose.
  const windowSeat=this.seated&&this.cabin
  if(windowSeat)this.keyLight.position.set(4.18,2.51,-3.25)
  else if(this.portrait)this.keyLight.position.set(-4.8,4.15,-4.2)
  else this.keyLight.position.set(-4.4,7,-1.2)
  this.keyLight.intensity=windowSeat?2.16:this.portrait?1.96:2.59
  this.edgeLight.intensity=this.portrait?1.89:2.9
  this.fillLight.intensity=windowSeat?1.47:this.portrait?.97:1.16
  scene.environmentIntensity=windowSeat?.42:this.portrait?.30:.69
  if(this.backlight){
   this.keyLight.position.set(-3.8*Math.sin(this.horizontal)+.45,2.4,-3.8*Math.cos(this.horizontal))
   this.keyLight.intensity=3.9
   this.edgeLight.intensity=.36
  }
  if((this.portrait||this.standalone)&&this.shade){
   this.keyLight.intensity*=.14
   this.fillLight.intensity*=.36
   this.edgeLight.intensity*=.51
   scene.environmentIntensity*=.49
  }
  const {pupils,eyeHead}=this.actor
  if((driver||this.seated)&&pupils&&eyeHead){
   eyeHead.updateWorldMatrix(true,false)
   this.eyeDirection.set(0,0,-1).transformDirection(eyeHead.matrixWorld)
   this.incident.copy(this.keyLight.position).normalize()
   pupils.update(dt,illumination(1,1,this.fillLight.intensity,this.keyLight.intensity,
    this.actor.glass,this.eyeDirection.dot(this.incident)))
  }
  if(scene.fog instanceof T.FogExp2)scene.fog.density=this.portrait?.159:.044
  // The supplied atlas already contains broad daylight. Keep highlight
  // detail under the showroom window and restore the road exposure even
  // if a frame is interrupted while inspecting the driver.
  const renderer=this.view.renderer,exposure=renderer.toneMappingExposure
  if((windowSeat||this.portrait)&&this.actor.skin.getObjectByName('Han_Isol')){
   renderer.toneMappingExposure*=windowSeat?.64:.75
  }
  compose?.(camera)
  try{renderer.render(scene,camera)}
  finally{renderer.toneMappingExposure=exposure}
 }
}
