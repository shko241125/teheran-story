import * as T from 'three'
import {cache,model,mats,CarView,ActorView,contact} from './assets'
import type {Game} from '../game'
import type {District} from './environment'
import {CARS} from '../drive'
import {BUS,VEHICLES} from '../transit'
import {Ghost} from './ghost'
import {BusView} from './bus'
import {type Pose,dist,clamp,lerp,ease} from '../math'
import {Draw,lambert} from './mesh'
import type {City} from '../city'

const tmp=new T.Object3D(),color=new T.Color()
const worker=['#e5edf4','#f4ebdf','#c4dce9','#537694','#f8fafb','#ecaa70','#406284','#f2deb8','#94a897']
const slacks=['#5f6f82','#596071','#464753','#344654','#96948f','#464f5f','#4a537d','#637f7d','#383f55']
const npcNames=['citizen','citizen_f','courier']
export async function loadFleet(){
 await Promise.all([...VEHICLES.flatMap(c=>[c.id,c.id+'-low']),'isol',...npcNames].map(model))
}
class Stream {
 meshes:{mesh:T.InstancedMesh;paint:boolean}[]=[]
 count=0
 constructor(kind:number,cap:number,scene:T.Scene){
  const source=cache.get(VEHICLES[kind].id+'-low')!.scene
  source.updateMatrixWorld()
  mats(source,(o,mat)=>{
   const paint=mat.name==='Paint'
   const material=kind===BUS?mat.clone():new T.MeshStandardMaterial({vertexColors:true,color:0xffffff,metalness:paint?.32:.23,roughness:paint?.33:.55,envMapIntensity:.95})
   if(paint){
    material.name='Paint'
    if(kind===BUS)material.color.setHex(0xffffff)
   }
   const geo=o.geometry.clone().applyMatrix4(o.matrixWorld)
   const mesh=new T.InstancedMesh(geo,material,cap)
   mesh.frustumCulled=false;mesh.castShadow=kind!==BUS;mesh.receiveShadow=true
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
   mesh.count=this.count;mesh.instanceMatrix.needsUpdate=true
   if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true
  }
  this.count=0
 }
}
class CrowdSlot {
 person:ActorView
 shirt?:T.MeshStandardMaterial
 pants?:T.MeshStandardMaterial
 last=-1
 constructor(readonly variant:number,scene:T.Scene){
  const person=this.person=new ActorView(npcNames[variant])
  mats(person.skin,(o,m)=>{
   if(m.name==='Citizen_Shirt')o.material=this.shirt=m.clone()
   if(m.name==='Citizen_Trousers')o.material=this.pants=m.clone()
  })
  scene.add(person.root)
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
 readonly person=new ActorView('isol')
 readonly cars=CARS.map((_,i)=>new CarView(i))
 readonly spare:CARS_VIEW[]=[]
 readonly buses=Array.from({length:4},()=>new BusView())
 readonly hunter=new CarView(2,0x253946)
 readonly streams:Stream[]=[]
 readonly shadows:T.InstancedMesh
 readonly crowd:CrowdSlot[][]=[[],[],[]]
 readonly lightBar:T.Mesh
 readonly scanner:T.Mesh
 readonly ghost:Ghost
 private dt=0
 private seat=-1
 private lastCar=-1
 constructor(private district:District,private game:Game){
  const scene=district.scene
  this.ghost=new Ghost(scene)
  for(let i=0;i<3;i++){
   scene.add(this.cars[i].root)
   this.streams.push(new Stream(i,160,scene))
  }
  this.streams.push(new Stream(BUS,18,scene))
  for(const b of this.buses)scene.add(b.root)
  const s=contact(1,1,.63)
  this.shadows=new T.InstancedMesh(s.geometry,s.material,240)
  this.shadows.frustumCulled=false;this.shadows.renderOrder=1;scene.add(this.shadows)
  scene.add(this.hunter.root)
  const beacon=new Draw()
  beacon.box(0,2.032,-.48,1.54,.15,.31,0x31353a)
  beacon.box(0,2.12,-.48,.48,.12,.318,0x0c1419)
  beacon.box(0,2.051,1.66,.36,.21,.41,0x283543)
  this.hunter.root.add(beacon.mesh(lambert(),true))
  const red=new T.MeshBasicMaterial({color:0xff3737,toneMapped:false})
  this.lightBar=new T.Mesh(new T.BoxGeometry(.54,.112,.32),red)
  this.lightBar.position.set(-.46,2.127,-.48);this.hunter.root.add(this.lightBar)
  this.scanner=this.lightBar.clone();this.scanner.material=new T.MeshBasicMaterial({color:0xffac3c,toneMapped:false})
  this.scanner.position.x=.46;this.hunter.root.add(this.scanner)
  for(let k=0;k<3;k++)for(let j=0;j<(k===2?3:7);j++)this.crowd[k].push(new CrowdSlot(k,scene))
  this.setPlayer(0)
 }
 private setPlayer(dt:number){
  const g=this.game,k=g.state.kind,hero=this.cars[k],p=this.person
  if(this.lastCar!==k){
   this.cars.forEach((v,i)=>v.root.visible=i===k);this.lastCar=k
  }
  hero.color(g.state.settings.paints[k]);hero.drive(g.car,g.city,g.door,g.doorSide)
  if(g.walking||g.move){
   if(this.seat!==-2){
    this.district.scene.add(p.root);this.seat=-2
   }
   p.root.position.set(g.person.x,g.city.surface(g.person.x,g.person.z)+.014,g.person.z)
   p.root.rotation.set(0,g.person.yaw,0)
   if(g.move){
    const name=g.move.enter?'Enter':'Exit'
    p.play(name,1,.09)
    const a=p.actions.get(name)
    if(a)a.time=clamp(g.move.elapsed-dt,0,1.198)
   }else if(g.fixing||g.state.stage===9)p.play('Repair')
   else if(g.footSpeed>.27)p.play(g.footSpeed>3.14?'Run':'Walk',clamp(g.footSpeed/(g.footSpeed>3.14?4.8:1.44),.65,1.5))
   else p.play('Idle')
  }else if(this.seat!==k){
   p.setDriver(hero);this.seat=k
  }
  p.mixer.update(dt)
 }
 private parked(){
  const g=this.game
  for(let i=0;i<g.parked.length;i++){
   const v=g.parked[i],d=dist(g.player,v)
   if(this.spare[i])this.spare[i].root.visible=false
   if(d>210)continue
   if(d<45){
    if(!this.spare[i]||this.spare[i].kind!==v.kind){
     if(this.spare[i])this.district.scene.remove(this.spare[i].root)
     this.spare[i]=new CarView(v.kind)
     this.district.lighting.bind(this.spare[i].root)
     this.district.scene.add(this.spare[i].root)
    }
    this.spare[i].root.visible=true;this.spare[i].color(g.state.settings.paints[v.kind]);this.spare[i].park(g.city,v)
   }else{
    const m=groundRotation(g.city,v)
    m.elements[13]+=.108
    this.streams[v.kind].insert(m,parseInt(CARS[v.kind].color.slice(1),16))
   }
  }
 }
 update(dt:number){
  const g=this.game
  this.setPlayer(dt);this.parked();this.ghost.update(g)
  this.hunter.root.visible=g.chase.active
  if(g.chase.active){
   this.hunter.park(g.city,g.chase)
   this.lightBar.visible=(g.time*8)%2<1;this.scanner.visible=!this.lightBar.visible
   for(const wheel of this.hunter.wheels)wheel.rotation.x-=dt*g.chase.speed/.36
  }
  const range=[120,185,238][this.district.quality]
  const cam=this.district.camera,forward=cam.getWorldDirection(new T.Vector3())
  let shadowCount=0,nearBuses=0
  for(const b of this.buses)b.root.visible=false
  for(const v of g.traffic.all){
   const x=v.x-cam.position.x,z=v.z-cam.position.z,d=x*x+z*z
   if(d>range*range||d>52*52&&(x*forward.x+z*forward.z)<.32*Math.sqrt(d))continue
   if(Math.abs(v.z)>330||Math.abs(v.x-144)>1704)continue
   const mat=groundRotation(g.city,v)
   const lod=[32,50,73][this.district.quality]
   if(v.transit&&d<lod*lod&&nearBuses<this.buses.length)this.buses[nearBuses++].pose(g.city,v)
   else this.streams[v.kind].insert(mat,v.tint)
   if(d<102*102){
    const car=VEHICLES[v.kind];tmp.scale.set(car.w*1.67,1,car.l*1.26);tmp.position.y+=.02;tmp.updateMatrix()
    this.shadows.setMatrixAt(shadowCount++,tmp.matrix)
   }
  }
  this.streams.forEach(s=>s.end())
  this.shadows.count=shadowCount;this.shadows.instanceMatrix.needsUpdate=true
  this.dt+=dt
  const n=[0,0,0]
  const crowd=this.game.people.people
  const near=crowd.filter(v=>Math.abs(v.x-g.player.x)<113&&Math.abs(v.z-g.player.z)<113)
  near.sort((a,b)=>dist(a,g.player)-dist(b,g.player))
  for(const v of near){
   const k=v.type,d=dist(g.player,v)
   if(d>98||n[k]>=this.crowd[k].length||this.district.quality===0&&n[k]>2)continue
   if(d>9&&(v.x-cam.position.x)*forward.x+(v.z-cam.position.z)*forward.z<0)continue
   const obj=this.crowd[k][n[k]++],p=obj.person
   if(v.outfit!==obj.last){
    obj.shirt?.color.set(worker[v.outfit]);obj.pants?.color.set(slacks[v.outfit])
    obj.last=v.outfit
   }
   const w=p.root
   w.visible=true
   w.position.set(v.x,g.city.surface(v.x,v.z)+.009,v.z)
   w.rotation.y=v.yaw;w.scale.setScalar(v.scale)
   const moving=v.free&&v.pause<=0
   p.play(moving?'Walk':'Idle',moving?v.speed/(v.scale*1.44):1,.16)
   if(moving)p.actions.get('Walk')!.time=v.stride%1
   p.mixer.update(Math.min(.1,dt))
   mats(p.skin,(mesh,_)=>mesh.castShadow=d<34)
   p.shadow.visible=d<38
  }
  this.crowd.forEach((pool,i)=>pool.forEach((o,k)=>{if(k>=n[i])o.person.root.visible=false}))
 }
}
type CARS_VIEW=CarView
