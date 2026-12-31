import {vehicleById,type FleetModel} from '../fleet'
import {episodeActor} from './performance'
import {equipped} from './wardrobe'
import {Activewear} from './activewear'
import {driverPosition,columnAxis,prepareRoadAsset,roadAsset} from './road-pack'
import {alignHan,centreJoints} from './han-alignment'
import {releaseYoke} from './han-yoke'
import * as T from 'three'
import {GLTFLoader,type GLTF} from 'three/addons/loaders/GLTFLoader.js'
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js'
import {clone} from 'three/addons/utils/SkeletonUtils.js'
import {CARS,STEERING_LIMIT,colors,type Drive} from '../drive'
import {HairMotion} from './hair'
import {finishHanEyes} from './han-eyes'
import {installEars} from './han-ear'
import {shapeHan} from './han-form'
import {Pupil} from './photometry'
import {BlinkLayer} from './locomotion'
import {finishPortrait} from './complexion'
import {autoFinish} from './autofinish'
import {fitWheels} from './fastwheel'
import {ScooterBrake} from './scooter-brake'
import {Suspension} from './suspension'
import {stopLamp,guideHeight} from './stoplamp'
import {foilLift,foilTravel,foilAngle} from '../aero'
import type {City} from '../city'
import {clamp,smooth,type Pose} from '../math'
const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
export const cache=new Map<string,GLTF>()
const pending=new Map<string,Promise<GLTF>>()
export async function model(id:string){
 if(!pending.has(id)){
  const imported=roadAsset(id)
  const path=imported?'ro/'+imported:id
  // Keep the episode's hand props and authored performances, replacing
  // only the human geometry. Never put a role-specific clip in the shared rig.
  const role=id==='minseo'?'ian':id==='dawn-rider'?'npc_hoodie':id==='isol-day'?(cache.get('isol')?.scene.userData.sourceId??equipped()):undefined
  const job=id==='taeseong'?model('npc_office_m'):loader.loadAsync('/models/'+path+'.glb').then(async gltf=>{
   if(role)return episodeActor(id,gltf,await model(role))
   if(imported)return prepareRoadAsset(gltf,imported)
   if(gltf.scene.getObjectByName('Han_Isol'))gltf.animations.forEach(alignHan)
   // glTF requires the same number of shape keys on all primitives.
   // Drop zero copies before cloning, uploading or allocating hair buffers.
   mats(gltf.scene,(mesh,mat)=>{
    if(mat.name.startsWith('Han_')&&mat.name!=='Han_Detail'&&mesh.morphTargetDictionary?.CurlL!==undefined){
     mesh.geometry.morphAttributes={}
     mesh.morphTargetInfluences=undefined
     mesh.morphTargetDictionary=undefined
    }
   })
   return gltf
  }).catch(e=>{pending.delete(id);throw e})
  pending.set(id,job)
 }
 const gltf=await pending.get(id)!
 cache.set(id,gltf)
 return gltf
}
export function mats(obj:T.Object3D,change:(mesh:T.Mesh,mat:T.MeshStandardMaterial)=>void){
 obj.traverse(o=>{
  if(o instanceof T.Mesh)for(const mat of (Array.isArray(o.material)?o.material:[o.material]))change(o,mat)
 })
}
let shadow:T.Texture
let chassisShade:T.Texture
// A broad, rounded underbody occlusion with four denser contact patches.
// The same projected texture is batched for all models on the avenue.
function chassisTexture(){
 if(chassisShade)return chassisShade
 const c=document.createElement('canvas')
 c.width=128;c.height=192
 const ctx=c.getContext('2d')!,p=ctx.createImageData(c.width,c.height)
 for(let y=0,k=0;y<c.height;y++)for(let x=0;x<c.width;x++,k+=4){
  const u=Math.abs((x+.5)/64-1)*1.82,v=Math.abs((y+.5)/96-1)*1.42
  const d=Math.hypot(Math.max(0,u-.69),Math.max(0,v-.597))
  const tires=Math.exp(-((u-.885)**2*22+(v-.613)**2*39))
  const f=Math.min(1,Math.max(0,1.23-d*1.41))
  p.data[k]=4;p.data[k+1]=8;p.data[k+2]=14
  p.data[k+3]=Math.round(255*Math.min(1,.92*f*f*(3-2*f)+tires*.46))
 }
 ctx.putImageData(p,0,0)
 chassisShade=new T.CanvasTexture(c)
 return chassisShade
}
export function contact(w:number,d:number,opacity=.64,chassis=false){
 if(!shadow){
  const c=document.createElement('canvas')
  c.width=c.height=128
  const ctx=c.getContext('2d')!
  const fill=ctx.createRadialGradient(64,64,1,64,64,64)
  for(const [n,a] of [[0,1],[.5,.88],[.74,.45],[.9,.13],[1,0]])fill.addColorStop(n,'rgba(6,11,17,'+a+')')
  ctx.fillStyle=fill;ctx.fillRect(0,0,128,128)
  shadow=new T.CanvasTexture(c)
 }
 const g=new T.PlaneGeometry(w,d).rotateX(-Math.PI/2)
 const m=new T.MeshBasicMaterial({map:chassis?chassisTexture():shadow,transparent:true,opacity,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1.6,polygonOffsetUnits:-2})
 const o=new T.Mesh(g,m);o.renderOrder=1
 return o
}
export class CarView {
 root=new T.Group()
 visual:T.Object3D
 steering:T.Object3D
 readonly driverOrigin=new T.Vector3()
 angle=0
 wheels:T.Object3D[]=[]
 wheelH:number[]=[]
 readonly spec:FleetModel
 readonly levers?:ScooterBrake
 get scooter(){return this.spec.id==='scooter'}
 private suspension:Suspension
 private foil?:T.Object3D
 private home=0
 deploy(amount:number){
  if(!this.foil)return
  this.foil.position.y=this.home+foilTravel*amount
  this.foil.rotation.x=foilAngle*amount
 }
 paintSlots:{material:T.MeshStandardMaterial;original:T.Color}[]=[]
 paintIndex=-1
 brakes:T.MeshStandardMaterial[]=[]
 lamps:T.MeshStandardMaterial[]=[]
 glass:T.MeshStandardMaterial[]=[]
 door?:T.Object3D
 rightDoor?:T.Object3D
 shadow:T.Mesh
 driver?:ActorView
 constructor(readonly kind:number,paint?:number,info=vehicleById(CARS[kind].id)!){
  this.spec=info
  this.visual=cache.get(info.id)!.scene.clone(true)
  this.root.add(this.visual)
  this.foil=this.visual.getObjectByName('Aerofoil')
  this.home=this.foil?.position.y??0
  this.steering=this.visual.getObjectByName('steering')!
  // Match each column's actual pivot. Reach is the seat setback in
  // metres. Keep the scooter saddle on the supplied ride clip's pelvis.
  driverPosition(info,this.steering,this.driverOrigin)
  if(this.scooter)this.levers=new ScooterBrake(this.steering)
  this.shadow=contact(info.w*1.82,info.l*1.42,.92,true)
  this.root.add(this.shadow)
  const perCar=new Map<T.Material,T.Material>()
  mats(this.visual,(o,original)=>{
   o.castShadow=true;o.receiveShadow=true
   if(!this.visual.userData.roadModel&&original.name.startsWith('Brake')&&!o.geometry.hasAttribute('guideHeight'))
    o.geometry.setAttribute('guideHeight',guideHeight(o.geometry))
   if(!perCar.has(original)){
    const m=original.clone();perCar.set(original,m)
    if(m.name.startsWith('Brake')){if(!this.visual.userData.roadModel)stopLamp(o.geometry,m,kind);this.brakes.push(m)}
    if(m.name.startsWith('Lamp'))this.lamps.push(m)
    if(m.name.startsWith('Paint')){
     if(paint!==undefined)m.color.setHex(paint)
     if(!this.visual.userData.roadModel)autoFinish(m,kind)
     m.envMapIntensity=1.26;this.paintSlots.push({material:m,original:m.color.clone()})
    }
    if(m.name.startsWith('Window')){this.glass.push(m);m.envMapIntensity=1.1;m.opacity=.77}
   }
   if(!Array.isArray(o.material))o.material=perCar.get(original)!
   else o.material=o.material.map(m=>m===original?perCar.get(original)!:m)
  })
  this.door=this.visual.getObjectByName('door_L');this.rightDoor=this.visual.getObjectByName('door_R')
  for(const name of this.scooter?['FL','RL']:['FL','FR','RL','RR']){
   const wheel=this.visual.getObjectByName('wheel_'+name)!
   wheel.rotation.order='YXZ'
   this.wheels.push(wheel);this.wheelH.push(wheel.position.y)
  }
  if(!this.visual.userData.roadModel)fitWheels(this.wheels,kind)
  this.suspension=new Suspension(kind,this.visual,this.wheels,this.shadow)
 }
 color(index:number){
  if(this.paintIndex===index)return
  this.paintIndex=index
  const hex=colors[index]?.hex
  for(const {material:m,original} of this.paintSlots){
   if(hex)m.color.set(hex)
   else m.color.copy(original)
  }
 }
 park(city:City,p:Pose){
  this.suspension.reset();this.deploy(0)
  const {pitch,roll}=city.grade(p.x,p.z,p.yaw)
  this.root.position.set(p.x,city.surface(p.x,p.z)+.008,p.z)
  this.root.rotation.set(pitch,p.yaw,roll,'YXZ')
  this.shadow.position.y=.026
 }
 drive(physics:Drive,city:City,door:number,side=-1,showTransfer=true){
  const s=physics.snap,onPavement=!city.onRoad(s[0],s[2])
  const lift=onPavement?.108:0
  this.root.position.set(s[0],s[1]+lift,s[2])
  this.root.quaternion.set(s[3],s[4],s[5],s[6])
  this.suspension.apply(this.root,s,showTransfer)
  if(this.foil)this.deploy(showTransfer?foilLift(Math.max(0,s[11])*3.6):0)
  this.shadow.position.y=.027
  // At parking speeds use the rack fraction to hit the exact same stops
  // in every cab. Retain the speed-dependent steering ratio on the road.
  const low=1-smooth(2.2,6,Math.abs(s[11]))
  const road=clamp(-(s[25]+s[26])*.83,-STEERING_LIMIT,STEERING_LIMIT)
  this.angle=road+low*(s[13]*STEERING_LIMIT-road)
  if(this.scooter){
   const turn=(s[25]+s[26])*.5
   this.steering.rotation.y=turn*.68*(1-low)-s[13]*.34*low
   for(let i=0;i<2;i++){
    const j=i*2,w=this.wheels[i]
    w.rotation.set((s[16+j]+s[17+j])*.5,i?0:turn,0,'YXZ')
    w.position.y=this.wheelH[i]+(s[20+j]+s[21+j])*.5
   }
   for(const m of this.brakes)m.emissiveIntensity=s[27]?3.25:.62
   return
  }
  this.steering.quaternion.setFromAxisAngle(columnAxis,this.angle)
  for(let i=0;i<4;i++){
   const wheel=this.wheels[i];wheel.rotation.set(s[16+i],(i<2?s[25+i]:0)+(i%2?0:Math.PI),0,'YXZ')
   wheel.position.y=this.wheelH[i]+s[20+i]
   const caliper=wheel.getObjectByName("caliper_"+["FL","FR","RL","RR"][i]);if(caliper)caliper.rotation.x=-wheel.rotation.x
  }
  if(this.door)this.door.rotation.y=side<0?-1.0821*door:0
  if(this.rightDoor)this.rightDoor.rotation.y=side>0?1.0821*door:0
  for(const m of this.brakes)m.emissiveIntensity=s[27]?3.25:.62
 }
}
export class ActorView {
 root=new T.Group()
 skin:T.Object3D
 mixer:T.AnimationMixer
 actions=new Map<string,T.AnimationAction>()
 readonly activewear?:Activewear
 hair?:HairMotion
 readonly drivingLids?:BlinkLayer
 private windowLight?:{value:number}
 readonly pupils?:Pupil
 readonly eyeHead?:T.Object3D
 get glass(){return this.windowLight?.value??0}
 readonly gripLoad=new T.Vector4()
 readonly facialMotion?:T.Vector4
 current=''
 shadow:T.Mesh
 constructor(id:string){
  const gltf=cache.get(id)!
  this.skin=clone(gltf.scene)
  this.root.add(this.skin)
  this.shadow=contact(.97,.76,.62)
  this.shadow.position.y=.023;this.root.add(this.shadow)
  this.mixer=new T.AnimationMixer(this.skin)
  for(const clip of gltf.animations)this.actions.set(clip.name,this.mixer.clipAction(clip))
  if(id==='isol'||id==='isol-day')this.windowLight={value:0}
  if(this.skin.getObjectByName('Han_Isol')){
   this.pupils=new Pupil()
   this.eyeHead=this.skin.getObjectByName('Head')
   this.drivingLids=new BlinkLayer(this)
   this.facialMotion=new T.Vector4(0,0,0,0)
  }
  mats(this.skin,(m,mat)=>{
   if(m.name==='Han_Filaments')return
   m.castShadow=true;m.receiveShadow=true;m.frustumCulled=false
   if(this.windowLight){
    // Production GLBs already carry this fit. In dev keep edits to the
    // procedural surface visible without repacking on every reload.
    if(import.meta.env.DEV&&mat.name==='Han_Atlas')m.geometry=centreJoints(releaseYoke(m.geometry.userData.fittedSurface?m.geometry:shapeHan(m.geometry)))
    if(mat.name==='Han_Eyes'&&m instanceof T.SkinnedMesh){
     const eyes=mat.clone()
     m.material=eyes
     finishHanEyes(eyes,m,this.windowLight,this.pupils?.radius)
    }
    if(mat.name==='Isol_Hair'||mat.name==='Han_Locks'){
     const gathered=mat.name==='Han_Locks'
     this.hair=new HairMotion(m,this.skin.getObjectByName('Head')!,this.root,id==='isol'&&!gathered,gathered)
    }
    if(['Han_Atlas','Han_Detail','Han_Locks','Isol_Portrait','Isol_Skin','Isol_Cornea','Isol_Hair'].includes(mat.name)){
     // The driver, pedestrian and showroom may share the same cached GLB.
     // Keep window lighting local while sharing the underlying textures.
     const personal=mat.clone()
     m.material=personal
     finishPortrait(personal,this.windowLight,this.facialMotion,this.gripLoad)
    }
   }
  })
  if(this.facialMotion&&this.windowLight)installEars(this.skin,this.windowLight)
  if(this.skin.userData.sourceId==='han_isol')this.activewear=new Activewear(this.skin)
  this.cups(false,false)
  this.play('Idle')
 }
 cups(left:boolean,right:boolean){
  const a=this.skin.getObjectByName('CoffeeL'),b=this.skin.getObjectByName('CoffeeR')
  if(a)a.visible=left
  if(b)b.visible=right
 }
 play(name:string,rate=1,fade=.21){
  const action=this.actions.get(name)||this.actions.get('Idle')!
  action.timeScale=rate
  if(this.current===name)return
  const prev=this.actions.get(this.current)
  if(fade>0)prev?.fadeOut(fade)
  else prev?.stop()
  action.reset()
  if(name==='Enter'||name==='Exit'||name==='Settle'){
   action.setLoop(T.LoopOnce,1);action.clampWhenFinished=true
  }
  if(fade>0&&prev)action.fadeIn(fade)
  action.play()
  this.current=name
  if(this.windowLight)this.windowLight.value=name==='Drive'?1:name==='Ride'?.45:0
  this.shadow.visible=!['Drive','Ride','Settle'].includes(name)
  const bag=this.skin.getObjectByName('Backpack')
  if(bag)bag.visible=!['Drive','Ride','Settle'].includes(name)
 }
 setDriver(car:CarView){
  const seat=CARS[car.kind].seat
  car.root.add(this.root)
  this.root.rotation.set(0,0,0)
  if(this.skin.userData.roadModel)this.root.position.copy(car.driverOrigin)
  else this.root.position.set(seat[0],seat[1]-.932,seat[2])
  this.play(car.scooter?'Scooter':'Drive',1,0)
  this.shadow.visible=false
  this.mixer.update(.01)
 }
}
