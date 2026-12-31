import * as T from 'three'
import {inCabin,cockpitActive} from './pilot'
import {Portrait} from './portrait'
import {greeting} from './dawn'
import {busLens} from './passenger'
import {Dashboard} from './dashboard'
import type {Atlas} from '../ui/map'
import {Game} from '../game'
import {type Point, type XZ, clamp,dist,ease,lerp,smooth,wrap,blendAngle,len,yawTo} from '../math'
import {type Objective,chips,kit,posco,sync,yeoksam,center,parks} from '../content'
import {District} from './environment'
import {Cast} from './cast'
import {FieldGuide} from './field-guide'
import {Street} from './street'
import {Crossing,cast217,castReady} from './crossing'
import {Draw} from './mesh'
const lime=0xe6fa4b,cyan=0x57f4db
const solid=(color:number,opacity=1)=>new T.MeshBasicMaterial({color,toneMapped:false,side:T.DoubleSide,transparent:opacity<1,opacity,depthWrite:opacity>=1})
const glowMat=(color:number,a=.62)=>new T.MeshBasicMaterial({color,side:T.DoubleSide,transparent:true,opacity:a,toneMapped:false,depthWrite:false,blending:T.AdditiveBlending})
function signalRing(){
 const obj=new T.Group()
 const floor=new T.Mesh(new T.RingGeometry(.93,1,64).rotateX(-Math.PI/2),solid(lime,.88));obj.add(floor)
 const core=new T.Mesh(new T.RingGeometry(.87,.89,64).rotateX(-Math.PI/2),solid(lime,.8));obj.add(core)
 const g=new T.CylinderGeometry(1,1,.8,48,1,true)
 const m=new T.ShaderMaterial({
  vertexShader:'varying vec2 t;void main(){t=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:'varying vec2 t;void main(){gl_FragColor=vec4(0.90,0.98,0.22,(1.-t.y)*(1.-t.y)*.53);}',
  transparent:true,side:T.DoubleSide,depthWrite:false
 })
 const tube=new T.Mesh(g,m);tube.position.y=.396;obj.add(tube)
 return obj
}
class Goals {
 readonly group=new T.Group()
 private target=signalRing()
 private records:T.Group[]=[]
 private arrows:T.InstancedMesh
 private frame=new T.Group()
 constructor(private view:District,private g:Game){
  const scene=this.group
  view.scene.add(scene)
  scene.add(this.target,this.frame)
  const outer=solid(0x12242e),inner=solid(cyan)
  for(const p of chips){
   const obj=new T.Group()
   const box=new T.Mesh(new T.BoxGeometry(.37,.48,.14),outer)
   const face=new T.Mesh(new T.BoxGeometry(.294,.374,.164),inner)
   const glass=new T.Mesh(new T.BoxGeometry(.175,.205,.17),outer)
   const rim=new T.Mesh(new T.TorusGeometry(.42,.016,5,24),solid(cyan,.7))
   obj.add(box,face,glass,rim)
   obj.position.set(p.x,g.city.surface(p.x,p.z)+1.06,p.z)
   scene.add(obj);this.records.push(obj)
  }
  const mat=solid(lime)
  for(const [x,y,z,w,h,d] of [[-3.49,.05,0,.104,.08,3.77],[3.49,.05,0,.104,.08,3.77],[0,.05,-1.84,6.92,.08,.11],[0,.05,1.84,6.92,.08,.11]]){
   const mesh=new T.Mesh(new T.BoxGeometry(w,h,d),mat);mesh.position.set(x,y,z);this.frame.add(mesh)
  }
  const arrow=new T.BufferGeometry()
  arrow.setAttribute('position',new T.Float32BufferAttribute([-.81,0,.44, 0,0,-.48, .81,0,.44, .81,0,.083, 0,0,-.86,-.81,0,.083],3))
  arrow.setIndex([0,1,4,0,4,5,1,2,3,1,3,4])
  this.arrows=new T.InstancedMesh(arrow,solid(cyan,.73),20)
  this.arrows.frustumCulled=false;scene.add(this.arrows)
 }
 update(){
  const g=this.g,t=g.target
  this.records.forEach((obj,i)=>{
   obj.visible=!g.dawn.active&&!g.state.collected.includes(i)&&dist(g.player,chips[i])<83
   if(obj.visible){
    obj.rotation.y=g.time*1.67+i
    obj.position.y=g.city.surface(obj.position.x,obj.position.z)+1.18+Math.sin(g.time*2.1+i)*.09
   }
  })
  this.frame.visible=false
  this.target.visible=!!t&&!g.receiver&&dist(g.player,t)<160&&!(g.walking&&dist(g.player,t)<1.85)
  if(t){
   const y=g.city.surface(t.x,t.z)
   this.target.position.set(t.x,y+.065,t.z)
   const {pitch,roll}=g.city.grade(t.x,t.z,0)
   this.target.rotation.set(pitch,0,roll)
   const radius=g.walking?1.27:g.state.stage===4?5.66:sync.includes(t)?2.78:g.challenge==='sprint'?4.42:2.05
   this.target.scale.set(radius,.68+Math.sin(g.time*3)*.1,radius)
   if(g.challenge==='park'&&!g.story){
    this.target.visible=false;this.frame.visible=true
    this.frame.position.set(t.x,y+.04,t.z);this.frame.rotation.copy(this.target.rotation)
   }
  }
  const tmp=new T.Object3D()
  const path=g.route
  let count=0,next=g.walking?1.63:12
  if(t && (g.driveStarted||g.walking) && g.state.stage!==9){
   let length=0
   for(let i=1;i<path.length&&count<14&&length<109;i++){
    const p=path[i-1],q=path[i],d=len(p,q)
    if(d<.12)continue
    const yaw=Math.atan2(p[0]-q[0],p[1]-q[1])
    for(;next<length+d&&next<(g.walking?18:103)&&count<14;next+=g.walking?2.4:14){
     const ratio=clamp((next-length)/d,0,1),x=lerp(p[0],q[0],ratio),z=lerp(p[1],q[1],ratio)
     if(Math.hypot(x-t.x,z-t.z)<3.3)continue
     const {pitch,roll}=g.city.grade(x,z,yaw)
     tmp.position.set(x,g.city.surface(x,z)+.06,z);tmp.scale.setScalar(g.walking?.3:.89)
     tmp.rotation.set(pitch,yaw,roll,'YXZ');tmp.updateMatrix()
     this.arrows.setMatrixAt(count++,tmp.matrix)
    }
    length+=d
   }
  }
  this.arrows.count=count;this.arrows.instanceMatrix.needsUpdate=true
 }
}
export class Director {
 private guide:FieldGuide
 cast:Cast
 street:Street
 goals:Goals
 private booth?:Portrait
 private closeup=()=>{
  const booth=this.booth??=new Portrait(this.district)
  const {guest,day,driver}=this.cast.dawn!
  booth.render(guest.root,day.root,driver.root)
 }
 private cockpit?:Dashboard
 atlas?:Atlas
 private back=6
 private height=2.39
 private clearance=0
 private oblique=0
 private raised=0
 private last:Point={x:-5000,z:-5000}
 private playerYaw=0
 private previousCamera=-1
 private target=new T.Vector3()
 private eye=new T.Vector3()
 constructor(readonly district:District,readonly game:Game){
  this.cast=new Cast(district,game)
  this.street=new Street(district,game)
  this.goals=new Goals(district,game)
  this.guide=new FieldGuide(this.goals.group,district)
  district.lighting.bind(district.scene)
 }
 private angleToRecorder=0
 private frameRecorder(enter:boolean){
  const g=this.game,p=g.passenger,cam=this.district.camera
  const ground=g.city.surface(p.x,p.z)
  const target=clamp(wrap(yawTo(p,g.person)-Math.PI),-.73,.73)
  if(enter){
   // Remain on the pavement even with a bus in the passing lane.
   // Prefer a view with clear space between the two faces.
   let best=-Infinity
   for(const angle of [.71,-.71,.88,-.88,1.04,-1.04]){
    const x=Math.sin(angle),z=Math.cos(angle)
    const a=g.person.x-p.x,b=g.person.z-p.z
    const separation=clamp(a*z-b*x,-1,1)
    const side=a*x+b*z
    const clear=side<0||side>2||Math.abs(separation)>.54
    const ray=g.city.ray(p.x,p.z,p.x+1.32*x,p.z+1.32*z,ground+1.54,.03,true)
    const score=(clear?2.2:0)-Math.abs(angle-target)+ray*3
    if(score>best){best=score;this.angleToRecorder=angle}
   }
  }
  const phi=this.angleToRecorder
  cam.position.set(p.x+Math.sin(phi)*1.32,ground+1.57,p.z+Math.cos(phi)*1.32)
  cam.near=.045;cam.fov=cam.aspect<.93?59:40
  cam.lookAt(p.x,ground+1.442,p.z);cam.updateProjectionMatrix()
  this.cast.person.root.visible=false
  this.last={x:p.x,z:p.z}
 }
 private camera(dt:number,reset:boolean){
  const g=this.game,p=g.player,v=g.vehicle,city=g.city
  const cam=this.district.camera,walk=g.walking
  const view=g.state.settings.view
  if(g.ride.active){
   busLens(g,cam)
   this.last={x:p.x,z:p.z};this.previousCamera=8
   return
  }
  if(g.dawn.handoff||g.dawn.phase==='collect'){
   this.cast.person.root.visible=true
   greeting(g,cam);this.previousCamera=9
   this.last={x:p.x,z:p.z};return
  }
  const current=g.listening&&castReady()?7:cockpitActive(g)?3:walk?4:g.behind?5:g.move?6:view
  if(this.previousCamera!==current)reset=true
  this.previousCamera=current
  if(current===7){this.frameRecorder(reset);return}
  if(cockpitActive(g)){
   const car=this.cast.cars[g.state.kind]
   inCabin(g,cam,car.visual.userData.roadModel?car.driverOrigin:undefined)
   this.cast.cars[g.state.kind].root.visible=true
   this.cast.person.root.visible=true
   this.last={x:p.x,z:p.z};return
  }
  cam.near=.19
  const nearMode=g.state.settings.view===2&&!walk&&!g.move
  const farMode=g.state.settings.view===1
  const vertical=cam.aspect<.82
  const carCamera=g.camYaw+g.camLook+(g.behind?Math.PI:0)
  const service=walk&&g.fixing&&!g.state.settings.reduced?1:0
  this.oblique=reset?service:lerp(this.oblique,service,ease(service?4.1:6,dt))
  const turn=walk?blendAngle(g.camYaw,1.02,this.oblique):carCamera
  const pos=walk?g.person:g.car
  const power=smooth(4,41,g.car.speed)
  // Allow the camera to see the bumper and road behind a long rear
  // overhang. Put the forward camera ahead of the bus cabin.
  const coach=!walk&&v.id==='bus'
  const distance=walk?(farMode?4.4:3.23):nearMode?(coach?-5.62:-1.17):(farMode?8.96:5.97)+(v.l-4.08)*.55+power*.95+(coach?2.95:0)
  const back=lerp(distance*(vertical?1.26:1),vertical?2.72:2.13,walk?this.oblique:0)
  const h=walk?1.88-.145*this.oblique:nearMode?v.h*.82:coach?(farMode?5.4:4.1):farMode?3.88:2.32+(v.h-1.5)*.7+.22*power
  if(reset){this.back=back;this.height=h}
  this.back=lerp(this.back,back,ease(7.8,dt));this.height=lerp(this.height,h,ease(7.6,dt))
  const angle=g.camPitch
  const offX=Math.sin(turn)*this.back*Math.cos(angle),offZ=Math.cos(turn)*this.back*Math.cos(angle)
  const f=walk?.22+.138*this.oblique:0
  const eyes=walk?1.42:1.02
  const leftX=-Math.cos(turn)*f,leftZ=Math.sin(turn)*f
  const ground=city.surface(p.x,p.z)
  const a=ground+eyes
  const grade=city.grade(p.x,p.z,turn)
  // Rise above an obstructing roof as the door closes. Test the segment
  // behind the character against the parked car in its local coordinates.
  let lift=0
  if(walk){
   const co=Math.cos(g.car.yaw),si=Math.sin(g.car.yaw)
   for(let i=1;i<=12;i++){
    const t=i/12,dx=p.x+(offX+leftX)*t-g.car.x,dz=p.z+(offZ+leftZ)*t-g.car.z
    const ox=Math.abs(dx*co-dz*si)-v.w*.5,oz=Math.abs(dx*si+dz*co)-v.l*.5
    const d=Math.max(ox,oz)
    lift=Math.max(lift,(1.34+(v.h-1.5)*1.83)*smooth(.53,-.03,d)*(1.15-t*.38))
   }
  }
  this.clearance=reset?lift:lerp(this.clearance,lift,ease(lift>this.clearance?14:5.9,dt))
  const height=ground+this.height+Math.sin(angle)*this.back-Math.tan(grade.pitch)*this.back+this.clearance
  // A short wall should not force a cut through the avatar. Sweep an
  // arc above low obstructions before falling back to a shortened boom.
  const dx=offX+leftX,dz=offZ+leftZ
  // Follow the lower edge of the sightline as well. Otherwise a
  // waist-high cabinet behind a stop can fill most of the frame.
  const boomRay=(k:number,y:number)=>city.ray(pos.x,pos.z,pos.x+k*dx,pos.z+k*dz,a-(walk?.68:0),y-a+(walk?.12:0),walk)
  let obstruction=boomRay(1,height)
  let recover=0
  if(walk&&obstruction<.92){
   for(const lift of [.26,.48,.74,.94,1.1]){
    const far=Math.cos(lift)
    if(boomRay(far,height+this.back*Math.sin(lift))>=1){
     recover=lift;break
    }
   }
  }
  this.raised=reset||!walk?recover:lerp(this.raised,recover,ease(recover>this.raised?19:5.8,dt))
  const reach=Math.cos(this.raised)
  const y=height+Math.sin(this.raised)*this.back
  if(this.raised>.002)obstruction=boomRay(reach,y)
  const t=obstruction<1?Math.max(.04,obstruction-.085):1
  let x=pos.x+dx*reach*t,z=pos.z+dz*reach*t
  let py=Math.max(city.surface(x,z)+.52,lerp(a,y,t))
  if(!g.state.settings.reduced){
   py+=.031*g.shake*Math.sin(g.time*75)
   x+=.07*g.shake*Math.cos(g.time*57)
  }
  const pitch=walk?clamp(Math.atan2(y-a,Math.hypot(dx,dz)*reach)+.018+.044*this.oblique,-.38,1.27):(nearMode?.026:coach?(farMode?.214:.164):farMode?.178:.106)+angle-grade.pitch
  this.eye.set(x,py,z)
  const change=reset?1:ease(walk?27:38,dt)
  cam.position.lerp(this.eye,obstruction<.75?1:change)
  cam.rotation.set(-pitch,turn,0,'YXZ')
  const goalFov=(vertical?66:cam.aspect>2.01?55:56)+(walk?2:power*6)+(nearMode?9:0)
  cam.fov=reset?goalFov:lerp(cam.fov,goalFov,ease(7,dt));cam.updateProjectionMatrix()
  this.cast.cars[g.state.kind].root.visible=!nearMode||!g.behind
  this.cast.person.root.visible=!walk||Math.hypot(cam.position.x-p.x,cam.position.z-p.z)>.91
  this.last={x:p.x,z:p.z}
 }
 film?:Crossing
 async prepareEnding(){
  if(!castReady()&&!await cast217())return false
  this.film??=new Crossing(this)
  return true
 }
 showFilm(value:boolean){
  this.cast.ensemble.visible=this.goals.group.visible=!value
 }
 frame(dt:number,reset=false){
  const g=this.game
  this.district.setMorning(g.dawn.active)
  this.cast.timeOfDay()
  this.district.lit.value=g.voltage
  this.district.clock.value=g.state.settings.reduced?0:g.time
  const cut=reset||dist(this.last,g.player)>20
  this.camera(dt,cut)
  if(cockpitActive(g)&&!this.cockpit&&this.atlas)this.cockpit=new Dashboard(this.district,this.atlas)
  const rear=this.cockpit?.prepare(g,this.cast.cars[g.state.kind],reset)
  this.guide.update(g,dt)
  this.cast.update(dt,rear);this.goals.update();this.street.update()
  const portrait=g.state.settings.quality>0&&this.cast.dawn&&g.dawn.table&&g.dawn.phase!=='edit'&&!g.state.settings.reduced
  this.district.draw(g.player.x,g.player.z,rear?this.cockpit?.render:undefined,portrait?this.closeup:undefined,
   cut||g.state.settings.reduced?0:dt,cockpitActive(g)?2.35:g.walking?3.55:8.5)
 }
 projection(point:Point,height:number){
  const y=this.game.city.surface(point.x,point.z)+height
  const camera=this.district.camera
  const v=this.target.set(point.x,y,point.z).applyMatrix4(camera.matrixWorldInverse)
  const behind=v.z>-.12
  v.applyMatrix4(camera.projectionMatrix)
  return {x:(v.x+1)*.5,y:(1-v.y)*.5,behind}
 }
}
