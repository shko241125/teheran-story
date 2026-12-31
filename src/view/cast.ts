import * as T from 'three'
import {cache,model,mats,CarView,ActorView,contact} from './assets'
import type {Game} from '../game'
import {walkScale} from '../coda'
import type {District} from './environment'
import {CARS} from '../drive'
import {VEHICLES} from '../transit'
import {isCab} from './citycars'
import {Residents,residentClips} from './residents'
import {RoadFleet} from './road-fleet'
import {pedestrians,roadCars} from './road-pack'
import {equipped} from './wardrobe'
import {Ghost} from './ghost'
import {carShade} from './occlusion'
import {BusView} from './bus'
import {CoachView,prepareInterior,interiorReady} from './passenger'
import {Attention} from './attention'
import {conversation} from './dialogue'
import {FirstLight,prepareDay,sunriseReady} from './dawn'
import {Locomotion} from './locomotion'
import {Boarding} from './boarding'
import {DriverGrip} from './grip'
import {Seatbelt} from './restraint'
import {cockpitActive} from './pilot'
import {type Pose,dist,clamp,lerp,ease,wrap,yawTo} from '../math'
import {Recovery} from './recovery'
import {Bulbs} from './bulbs'
import type {City} from '../city'

const tmp=new T.Object3D(),color=new T.Color()
export async function loadFleet(scooter=false){
 const low='ro/distance'
 const hero=equipped()
 const ids=[low,...roadCars,...(scooter?['scooter']:[]),residentClips,...pedestrians.map(group=>group[0])]
 const [lead]=await Promise.all([model(hero).catch(err=>{
  if(hero==='han_isol')throw err
  return model('han_isol')
 }),...ids.map(model)])
 const distant=cache.get(low)!
 for(const id of roadCars){
  const scene=distant.scene.getObjectByName('far_'+id) as T.Group
  if(!scene)throw Error('Missing vehicle: '+id)
  cache.set(id+'-low',{...distant,scene})
 }
 cache.set('isol',lead)
 cache.set('haru',cache.get('bus')!)
 // The bus cabin and recorded encounter address the extras by role.
 for(const [i,name] of ['citizen','citizen_f','courier'].entries())cache.set(name,cache.get(pedestrians[i][0])!)
}
class Stream {
 meshes:{mesh:T.InstancedMesh;paint:boolean}[]=[]
 count=0
 constructor(id:string,cap:number,scene:T.Object3D){
  const source=cache.get(id+'-low')!.scene
  source.updateMatrixWorld()
  mats(source,(o,mat)=>{
   const paint=mat.name==='Paint'
   const material=new T.MeshStandardMaterial({vertexColors:true,color:0xffffff,metalness:paint?.32:.23,roughness:paint?.33:.55,envMapIntensity:.95})
   if(paint)material.name='Paint'
   const geo=o.geometry.clone().applyMatrix4(o.matrixWorld)
   const mesh=new T.InstancedMesh(geo,material,cap)
   mesh.frustumCulled=false;mesh.castShadow=false;mesh.receiveShadow=true
   mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
   this.meshes.push({mesh,paint});scene.add(mesh)
  })
 }
 insert(m:T.Matrix4,tint:number){
  color.setHex(tint)
  for(const {mesh,paint} of this.meshes){
   mesh.setMatrixAt(this.count,m)
   if(paint)mesh.setColorAt(this.count,color)
  }
  this.count++
 }
 end(){
  for(const {mesh} of this.meshes){
   mesh.visible=this.count>0;mesh.count=this.count
   if(!this.count)continue
   mesh.instanceMatrix.needsUpdate=true
   if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true
  }
  this.count=0
 }
}
const groundRotation=(c:City,p:Pose)=>{
 const {pitch,roll}=c.grade(p.x,p.z,p.yaw)
 tmp.position.set(p.x,c.height(p.x,p.z)+.012,p.z)
 tmp.rotation.set(pitch,p.yaw,roll,'YXZ')
 tmp.scale.setScalar(1);tmp.updateMatrix()
 return tmp.matrix
}
export class Cast {
 readonly ensemble=new T.Group()
 private uniform=new ActorView('isol')
 person=this.uniform
 private attention=new Attention(this.uniform.skin)
 dawn?:FirstLight
 private grip=new DriverGrip(this.person)
 private motion=new Locomotion()
 private boarding=new Boarding()
 private belt=new Seatbelt()
 readonly cars:CarView[]
 private bulbs:Bulbs[]
 readonly spare:CARS_VIEW[]=[]
 readonly buses=Array.from({length:4},()=>new BusView())
 readonly hunter=new Recovery()
 readonly streams:Stream[]=[]
 readonly shadows:T.InstancedMesh
 readonly residents:Residents
 private minseo?:ActorView
 readonly ghost:Ghost
 readonly commute:RoadFleet
 private viewVolume=new T.Frustum()
 private vp=new T.Matrix4()
 private sphere=new T.Sphere()
 private forward=new T.Vector3()
 private seat=-1
 private lastCar=-1
 private castsDriver=true
 private coach?:CoachView
 constructor(private district:District,private game:Game){
  this.cars=CARS.map((_,i)=>game.demo?.kind===i?new CarView(i,undefined,game.demo):i===2?new Recovery(true):new CarView(i))
  this.bulbs=this.cars.map(car=>new Bulbs(car))
  const scene=this.ensemble
  district.scene.add(scene)
  this.ghost=new Ghost(scene)
  this.commute=new RoadFleet(scene,game.traffic.all)
  for(let i=0;i<3;i++){
   carShade(this.cars[i])
   scene.add(this.cars[i].root)
  }
  for(const id of roadCars)this.streams.push(new Stream(id,id==='bus'?18:160,scene))
  for(const b of this.buses)scene.add(b.root)
  const s=contact(1,1,.865,true)
  this.shadows=new T.InstancedMesh(s.geometry,s.material,240)
  this.shadows.frustumCulled=false;this.shadows.renderOrder=1;scene.add(this.shadows)
  scene.add(this.hunter.root)
  this.residents=new Residents(scene,district)
  this.setPlayer(0)
 }
 timeOfDay(){
  const g=this.game
  if(g.dawn.active&&!this.dawn){
   if(sunriseReady()){
    this.dawn=new FirstLight(g,this.district)
    this.ensemble.add(this.dawn.group)
   }else void prepareDay()
  }
  const withCups=g.dawn.phase==='collect'||g.dawn.partner
  const next=withCups&&this.dawn?this.dawn.day:this.uniform
  if(this.person===next)return
  this.attention.clear()
  this.attention=new Attention(next.skin)
  this.motion.release()
  this.grip.restore()
  this.person.root.visible=false
  this.person=next;this.person.root.visible=true
  this.grip=new DriverGrip(this.person)
  this.seat=-9;this.lastCar=-1
  this.castsDriver=g.walking
  mats(this.person.skin,o=>o.castShadow=this.castsDriver&&o.name!=='Han_Filaments')
 }
 private eyePosition=new T.Vector3()
 private eyeDirection=new T.Vector3()
 private incident=new T.Vector3()
 private lastSpeed?:number
 private setPlayer(dt:number){
  this.attention.restore()
  const g=this.game,k=g.state.kind,hero=this.cars[k],p=this.person
  if(this.lastCar!==k){
   this.cars.forEach((v,i)=>v.root.visible=i===k);this.lastCar=k
  }
  if(g.ride.active){
   hero.root.visible=false
   const r=g.ride
   r.cabinReady=interiorReady()
   const fallback=!r.cabinReady&&(r.phase==='enter'&&r.elapsed>.954||r.phase==='alight'&&r.elapsed<3.11)
   p.root.visible=!r.seated&&!fallback
  }
  const castDriver=g.walking||!!g.move||cockpitActive(g)
  if(castDriver!==this.castsDriver){
   this.castsDriver=castDriver
   mats(p.skin,m=>m.castShadow=castDriver&&m.name!=='Han_Filaments')
  }
  const street=g.walking&&!g.move&&!g.fixing&&g.state.stage!==9&&!g.ride.active&&!g.dawn.active
  let onFoot=street
  p.drivingLids?.restore()
  this.grip.restore()
  this.boarding.restore()
  if(street||g.move)this.motion.restore()
  else this.motion.release()
  for(const window of hero.glass)window.opacity=cockpitActive(g)?.087:g.walking?.77:.43
  if(hero instanceof Recovery)hero.outfit(g)
  this.bulbs[k].tick(g)
  hero.color(g.state.settings.paints[k]);hero.drive(g.car,g.city,g.door,g.doorSide,
   !g.state.settings.reduced&&!g.walking&&!g.move&&!cockpitActive(g))
  hero.levers?.update(g.walking||g.move?0:g.car.brakeDemand,dt,g.state.settings.reduced)
  if(g.walking||g.move){
   const r=g.ride,b=r.bus
   const wasSeated=this.seat!==-2
   if(wasSeated){
    this.ensemble.add(p.root);this.seat=-2
   }
   const sit=r.settling
   if(b&&r.riding){
    const grade=g.city.grade(b.x,b.z,b.yaw)
    const x=g.person.x-b.x,z=g.person.z-b.z,cs=Math.cos(b.yaw),sn=Math.sin(b.yaw)
    p.root.rotation.set(grade.pitch,b.yaw,grade.roll,'YXZ')
    p.root.position.set(cs*x-sn*z,r.height,sn*x+cs*z).applyQuaternion(p.root.quaternion)
    p.root.position.x+=b.x;p.root.position.z+=b.z;p.root.position.y+=g.city.height(b.x,b.z)+.009
    p.root.rotateY(g.person.yaw-b.yaw)
   }else if(!g.move){
    p.root.position.set(g.person.x,g.city.surface(g.person.x,g.person.z)+.014,g.person.z)
    p.root.rotation.set(0,g.person.yaw,0)
   }
   if(g.dawn.active&&this.dawn?.pose(p,g.dawn)){
    // Posed in the common frame with the cup or the recipient.
   }else if(sit!==null){
    p.play('Settle',0,0)
    const action=p.actions.get('Settle')
    if(action)action.time=sit
   }else if(g.move){
    const approach=this.boarding.sample(p,g,hero)
    if(approach){
     this.motion.prepare(p,approach)
     onFoot=true
    }else{
     this.motion.release()
     const name=g.move.enter?'Enter':'Exit'
     p.play(name,0,g.move.enter?.09:0)
     const a=p.actions.get(name)!
     a.time=(g.move.enter?this.boarding.phase:1-this.boarding.phase)*a.getClip().duration
    }
   }else if(g.fixing||g.state.stage===9)p.play('Repair')
   else if(street)this.motion.prepare(p,g)
   else if(g.footSpeed>.27)p.play(g.footSpeed>3.14?'Run':'Walk',clamp(g.footSpeed/(g.footSpeed>3.14?4.8:1.44),.65,1.5))
   else p.play('Idle',1,wasSeated||r.phase==='wait'?.0:.19)
   p.shadow.visible=!r.riding
  }else if(this.seat!==k){
   p.setDriver(hero);this.seat=k
  }
  p.mixer.update(dt)
  if(p.root.visible)conversation(g,p,dt,false,false,this.attention)
  if(onFoot&&!g.state.settings.reduced)this.motion.apply(g.city)
  if(g.move&&!onFoot)this.boarding.apply(g,hero)
  this.belt.buckle(hero.root,k,!g.walking&&!g.move&&!hero.scooter)
  if(p.skin.userData.roadModel&&this.belt.visible)this.belt.position.copy(hero.driverOrigin).y+=.5
  if(!g.walking&&!g.move){
   this.grip.pose(hero,dt,g.state.settings.reduced)
   if(!g.state.settings.reduced)p.drivingLids?.apply(g.time,2.13)
  }else{
   this.grip.release()
   if(g.move&&!onFoot)this.grip.transfer(hero,p.root,this.boarding.phase)
  }
  this.grip.effort?.update(dt,!g.state.settings.reduced,onFoot?this.motion.step.brake:0)
  this.grip.shell?.update(dt,g.state.settings.reduced?0:3)
  if(p.pupils&&p.eyeHead){
   const {sun,hemi,lighting}=this.district
   p.eyeHead.updateWorldMatrix(true,false)
   this.eyePosition.setFromMatrixPosition(p.eyeHead.matrixWorld)
   this.eyeDirection.set(0,0,-1).transformDirection(p.eyeHead.matrixWorld)
   this.incident.subVectors(sun.position,sun.target.position).normalize()
   p.pupils.update(dt,lighting.atEye(this.eyePosition,hemi.intensity,sun.intensity,
       p.glass,this.eyeDirection.dot(this.incident)))
  }
  const driving=!g.walking&&!g.move&&!g.ride.riding
  const load=this.lastSpeed!==undefined&&dt>0&&dt<.12&&!g.state.settings.reduced?
   clamp((g.car.speed-this.lastSpeed)/dt,-7,7):0
  this.lastSpeed=driving?g.car.speed:undefined
  p.activewear?.update(dt,driving||g.ride.riding,g.state.settings.reduced||!p.root.visible,
   driving?load:onFoot?-6*this.motion.step.brake:0)
  if(p.root.visible)p.hair?.update(dt,!g.walking&&!g.move||g.ride.riding,g.state.settings.reduced,
   this.district.camera,this.district.renderer.domElement.height,driving?load:undefined)
 }
 private passenger(dt:number){
  const g=this.game,p=g.passenger
  const active=g.waiting&&dist(g.player,p)<89
  if(!active||!cache.has('minseo')){
   if(this.minseo)this.minseo.root.visible=false
   return
  }
  if(!this.minseo){
   const o=this.minseo=new ActorView('minseo')
   this.ensemble.add(o.root)
   this.district.lighting.bind(o.root)
   o.root.scale.setScalar(walkScale)
   o.root.position.set(p.x,g.city.surface(p.x,p.z)+.005,p.z)
   o.root.rotation.y=Math.PI
  }
  const actor=this.minseo,reply=g.responding>0,root=actor.root
  root.visible=true
  const offset=reply?clamp(wrap(yawTo(p,g.player)-Math.PI),-.73,.73):0
  root.rotation.y=lerp(root.rotation.y,Math.PI+offset,ease(4.2,dt))
  actor.play(reply&&g.responding>1.88?'Answer':'Idle',1,.21)
  actor.mixer.update(dt)
  conversation(g,actor,dt,true)
 }
 private parked(){
  const g=this.game
  for(let i=0;i<g.parked.length;i++){
   const v=g.parked[i],d=dist(g.player,v)
   if(this.spare[i])this.spare[i].root.visible=false
   if(d>210)continue
   if(d<45){
    if(!this.spare[i]||this.spare[i].kind!==v.kind){
     if(this.spare[i])this.ensemble.remove(this.spare[i].root)
     this.spare[i]=new CarView(v.kind)
     carShade(this.spare[i])
     this.district.lighting.bind(this.spare[i].root)
     this.ensemble.add(this.spare[i].root)
    }
    this.spare[i].root.visible=true;this.spare[i].color(g.state.settings.paints[v.kind]);this.spare[i].park(g.city,v)
   }else{
    const m=groundRotation(g.city,v)
    m.elements[13]+=.108
    this.streams[v.kind].insert(m,parseInt(CARS[v.kind].color.slice(1),16))
   }
  }
 }
 update(dt:number,rear?:T.Frustum){
  const g=this.game
  this.dawn?.update(dt)
  this.setPlayer(dt);this.passenger(dt);this.parked();this.ghost.update(g)
  this.hunter.follow(g,dt)
  if(g.ride.active||g.nearPlatform)prepareInterior()
  if(g.ride.active&&interiorReady()&&!this.coach){
   this.coach=new CoachView()
   this.ensemble.add(this.coach.root)
   this.district.lighting.bind(this.coach.root)
  }
  if(this.coach){
   this.coach.update(g,dt)
   this.grip.tapReader(this.person.root,this.coach.root,g.ride.phase==='enter',g.ride.reach)
  }
  const range=[120,185,238][this.district.quality]
  this.grip.support?.()
  const cam=this.district.camera,forward=cam.getWorldDirection(this.forward)
  this.vp.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse)
  this.viewVolume.setFromProjectionMatrix(this.vp)
  let shadowCount=0,nearBuses=0
  for(const b of this.buses)b.root.visible=false
  for(const v of g.traffic.all){
   const x=v.x-cam.position.x,z=v.z-cam.position.z,d=x*x+z*z
   if(d>range*range)continue
   let inMirror=false
   if(d>100){
    const margin=(v.transit?6.6:3.08)+(d<78*78?3.25:.32)
    if(!rear&&x*forward.x+z*forward.z< -margin)continue
    this.sphere.center.set(v.x,g.city.height(v.x,v.z)+(v.transit?1.66:.88),v.z)
    this.sphere.radius=margin
    if(!this.viewVolume.intersectsSphere(this.sphere)){
     if(!rear||d>158*158||!rear.intersectsSphere(this.sphere))continue
     inMirror=true
    }
   }
   const mat=groundRotation(g.city,v)
   const lod=inMirror?18:[32,50,73][this.district.quality]
   if(v===g.ride.bus&&this.coach?.root.visible){ /* the passenger vehicle is already posed */ }
   else if(v.transit&&d<lod*lod&&nearBuses<this.buses.length)this.buses[nearBuses++].pose(g.city,v)
   else if(v.transit||!this.commute.insert(mat,v,d,inMirror?13:[17,32,46][this.district.quality]))
   {
    const id=this.commute.variant(v)
    this.streams[roadCars.indexOf(id)].insert(mat,isCab(v)?0xff8832:id==='patrol'?0xf4f7ff:v.tint)
   }
   if(d<102*102){
    const car=VEHICLES[v.kind];tmp.scale.set(car.w*1.82,1,car.l*1.42);tmp.position.y+=.02;tmp.updateMatrix()
    this.shadows.setMatrixAt(shadowCount++,tmp.matrix)
   }
  }
  this.commute.flush();this.streams.forEach(s=>s.end())
  this.shadows.count=shadowCount;this.shadows.instanceMatrix.needsUpdate=true
  this.residents.update(g,dt,this.viewVolume)

 }
}
type CARS_VIEW=CarView
