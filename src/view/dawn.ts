/** First-light props. A single streamed file keeps the street scenes
 * in native metres, with hinge pivots matching the authoring file. */
import * as T from 'three'
import {conversation,replyShot} from './dialogue'
import {takes,cafe,counter,cupTime,passTime,type Dawn} from '../daybreak'
import {clamp,smooth,lerp,dist,PI,TAU} from '../math'
import type {Game} from '../game'
import {cache,model,ActorView,mats,contact} from './assets'
import type {District} from './environment'

const list=['isol-day','minseo','dawn','dawn-rider','taeseong'] as const
export const sunriseReady=()=>list.every(id=>cache.has(id))
let transfer:Promise<boolean>|undefined,retry=0
export function prepareDay(){
 if(sunriseReady())return Promise.resolve(true)
 if(performance.now()<retry)return Promise.resolve(false)
 return transfer??=Promise.all(list.map(model)).then(()=>true).catch(()=>{
  retry=performance.now()+3500
  transfer=undefined
  return false
 })
}
const point=new T.Vector3()
const stageLocal=new T.Object3D()

function prop(key:string){
 const node=cache.get('dawn')!.scene.getObjectByName(key)!
 const o=node.clone(true)
 mats(o,(m,mat)=>{
  m.castShadow=true;m.receiveShadow=true
  if(mat.map)mat.map.anisotropy=4
 })
 return o
}
function sample(actor:ActorView,name:string,time:number){
 if(actor.current!==name){
  actor.mixer.stopAllAction()
  actor.play(name,0,0)
 }
 const take=actor.actions.get(name)!
 take.timeScale=0
 take.time=clamp(time,0,take.getClip().duration-.00005)
 actor.mixer.update(0)
}

/** Bake the position at grip closure straight from the compressed skin.
 * No separate copy of the model is maintained for cups on the counter. */
function pair(actor:ActorView){
 sample(actor,'Collect',.979)
 actor.root.updateMatrixWorld(true)
 const both=new T.Group()
 for(const name of ['CoffeeR','CoffeeL']){
  const m=actor.skin.getObjectByName(name)! as T.SkinnedMesh
  const geo=m.geometry.clone()
  geo.deleteAttribute('skinWeight');geo.deleteAttribute('skinIndex')
  const pos=geo.getAttribute('position')
  for(let i=0;i<pos.count;i++){
   m.getVertexPosition(i,point).applyMatrix4(m.matrixWorld)
   pos.setXYZ(i,point.x,point.y,point.z)
  }
  geo.computeVertexNormals()
  geo.computeBoundingSphere();geo.computeBoundingBox()
  const cup=new T.Mesh(geo,m.material)
  cup.castShadow=true;cup.receiveShadow=true
  both.add(cup)
  const s=contact(.123,.117,.85)
  s.position.set(name==='CoffeeR'?.122:-.122,1.061,-.487);both.add(s)
 }
 actor.play('Idle',1,0)
 return both
}

class Pigeon{
 group=new T.Group()
 head=prop('Head')
 feet=prop('Feet')
 wings=[prop('WingL'),prop('WingR')]
 folded=[prop('FoldL'),prop('FoldR')]
 shadow=contact(.42,.33,.73)
 private h=this.head.position.clone()
 constructor(readonly i:number){
  this.group.add(prop('Dove'),this.head,this.feet,...this.wings,...this.folded)
  this.group.scale.setScalar(1.016+.111*Math.sin(i*3.51))
 }
 tick(g:Game,t:number){
  const a=takes[0],i=this.i,n=i*2.39996
  const h=i===0?0:Math.sqrt(i)*.698
  const lx=Math.cos(n)*h,lz=Math.sin(n)*h*.55
  const x=a.x+lx,z=a.z+lz,y=g.city.surface(x,z)
  const dx=t-.859-.059*i
  const f=clamp(dx,0,5)
  const phase=TAU*(6.06*f-.496*f*f)+n*.08
  const takeOff=smooth(-.081,.038,dx)
  const crouch=smooth(-.221,-.058,dx)*(1-takeOff)
  const airborne=dx>-.021
  const glide=smooth(2.64,3.427,f)
  const bend=Math.sin(n)*.253
  const flap=(1-glide)*Math.sin(phase+1.46)
  const high=f*(1.297+.122*(i%4))+.095*f*f
  const zz=(1.276+bend)*Math.sin(f*1.076)
  const xx=-f*(1.338+f*.635+.25*(i%3))
  const heading=.56*Math.sin(n)+.35*i+.212
  const g0=this.group,flock=Math.sin(g.time*1.978+n)
  g0.position.set(x+xx,y+.006+high+.037*flap*takeOff-.018*crouch,z+zz)
  g0.rotation.order='YXZ'
  g0.rotation.y=lerp(heading,PI*.5+.26*Math.cos(f*.803)+bend,smooth(-.44,.467,dx))
  g0.rotation.x=takeOff*(.305-.067*f+.072*flap)
  g0.rotation.z=takeOff*(.122*Math.sin(n+f*1.11))
  const eat=Math.max(0,flock)**4*(1-takeOff)
  this.head.rotation.set(-eat*1.26+.14*flap,.36*Math.sin(g.time*4.18+n),.054*flock)
  this.head.position.copy(this.h)
  this.head.position.z-=.069*eat
  this.head.position.y-=.112*eat
  this.feet.rotation.x=-.99*takeOff
  this.feet.scale.setScalar(1-.51*takeOff)
  for(let j=0;j<2;j++){
   const w=this.wings[j]
   w.visible=airborne
   w.rotation.z=(j?1:-1)*(.138+.957*flap)
   w.rotation.x=.136*Math.cos(phase)*takeOff
   this.folded[j].visible=!airborne
  }
  this.shadow.position.set(x+xx,g.city.surface(x+xx,z+zz)+.013,z+zz)
  this.shadow.material.opacity=.86*(1-smooth(.09,1.55,high))
 }
}

class RollingDoor{
 group=new T.Group()
 shutter:T.InstancedMesh
 handle=prop('Handle')
 constructor(){
  const slat=prop('Slat') as T.Mesh
  this.shutter=new T.InstancedMesh(slat.geometry,slat.material,21)
  this.shutter.castShadow=this.shutter.receiveShadow=true
  this.shutter.frustumCulled=false
  this.group.add(prop('Bakehouse'),this.shutter,this.handle)
 }
 tick(seconds:number){
  const rise=smooth(.517,2.941,seconds)*1.812
  // A slat rises, wraps around the roller then disappears inside the lintel.
  const drum=.103
  let count=0
  for(let i=0;i<21;i++){
   const delta=rise-i*.083
   if(delta>PI*drum)continue
   const angle=Math.max(0,delta)/drum
   const height=2.034+(delta<=0?delta:drum*Math.sin(angle))
   stageLocal.position.set(0,height,1.432-drum*(1-Math.cos(angle)))
   stageLocal.rotation.set(-angle,0,0)
   stageLocal.updateMatrix()
   this.shutter.setMatrixAt(count++,stageLocal.matrix)
  }
  this.shutter.count=count;this.shutter.instanceMatrix.needsUpdate=true
  this.handle.position.y=.374+rise
  this.handle.visible=rise<1.69
 }
}

export class DeliveryBike{
 root=new T.Group()
 rider=new ActorView('dawn-rider')
 pedals=[prop('PedalL'),prop('PedalR')]
 wheels=[prop('Front'),prop('Rear')]
 bell=prop('Bell')
 crank=prop('Crank')
 fork=prop('Fork')
 patch=contact(.735,2.376,.64)
 constructor(){
  this.root.add(this.patch,prop('Bicycle'),this.bell,this.crank,this.fork,...this.pedals,...this.wheels,this.rider.root)
  this.patch.position.y=.019
  this.rider.shadow.visible=false
 }
 spin(distance:number,t:number){
  const wheel=distance/.342,theta=wheel*.538
  this.wheels.forEach(w=>w.rotation.x=-wheel)
  this.crank.rotation.x=-theta
  this.pedals.forEach((p,i)=>{
   const d=(i?1:-1)*.172
   p.position.set(p.position.x,.299-d*Math.cos(theta),.111+d*Math.sin(theta))
  })
  const strike=Math.min(Math.abs(t-1.082),Math.abs(t-2.138))
  this.bell.rotation.z=Math.sin(t*49)*.207*(1-smooth(0,.19,strike))
  sample(this.rider,'Pedal',theta/TAU%1*1.2)
  this.rider.shadow.visible=false
 }
 tick(g:Game,t:number){
  const a=takes[2],d=t*2.25
  const x=a.x+4.5-d,z=a.z,city=g.city,yaw=PI*.5
  const grade=city.grade(x,z,yaw)
  this.root.position.set(x,city.surface(x,z)+.007,z)
  this.root.rotation.set(grade.pitch,yaw,grade.roll,'YXZ')
  this.spin(d,t)
 }
}


const minGround=(g:Game)=>g.city.surface(g.passenger.x,g.passenger.z)+.009
const waitGround=(g:Game)=>g.city.surface(counter.x,counter.z)
function stand(g:Game,p:ActorView){
 p.root.position.set(g.passenger.x,minGround(g),g.passenger.z)
 p.root.rotation.set(0,Math.PI,0)
}
export class FirstLight{
 group=new T.Group()
 day=new ActorView('isol-day')
 guest=new ActorView('minseo')
 driver=new ActorView('taeseong')
 private birds=Array.from({length:7},(_,i)=>new Pigeon(i))
 private square=new T.Group()
 private shop=new RollingDoor()
 private cafe=prop('Cafe')
 private barista=new ActorView('citizen_f')
 private bike=new DeliveryBike()
 private mugs=pair(this.day)
 constructor(readonly g:Game,world:District){
  // The two Isol wardrobes share a rest skeleton. The road motion clips
  // live only in the work uniform file and drive both sets of clothes.
  for(const clip of cache.get('isol')!.animations){
   if(!this.day.actions.has(clip.name))this.day.actions.set(clip.name,this.day.mixer.clipAction(clip))
  }
  const s=this.group
  // The third cup follows the driver's palm. Derive its grip from the
  // original skinned prop, using the same hand-relative coordinate frame.
  const driver=this.driver,animation=this.day.actions.get('Enjoy')!.getClip()
  const valid=animation.tracks.filter(track=>driver.skin.getObjectByName(track.name.split('.')[0]))
  driver.actions.set('Enjoy',driver.mixer.clipAction(new T.AnimationClip('Enjoy',animation.duration,valid)))
  sample(this.day,'Enjoy',0)
  this.day.root.updateMatrixWorld(true)
  const palm=this.day.skin.getObjectByName('HandL')!
  const cup=this.day.skin.getObjectByName('CoffeeL')! as T.SkinnedMesh
  const geometry=cup.geometry.clone(),pos=geometry.getAttribute('position')
  const local=new T.Matrix4().copy(palm.matrixWorld).invert().multiply(cup.matrixWorld)
  for(let i=0;i<pos.count;i++){
   cup.getVertexPosition(i,point).applyMatrix4(local)
   pos.setXYZ(i,point.x,point.y,point.z)
  }
  geometry.deleteAttribute('skinWeight');geometry.deleteAttribute('skinIndex')
  geometry.computeVertexNormals();geometry.computeBoundingSphere()
  const mug=new T.Mesh(geometry,cup.material)
  mug.castShadow=true;mug.receiveShadow=true
  driver.skin.getObjectByName('HandL')!.add(mug)
  driver.root.visible=false
  s.add(driver.root)
  this.day.play('Idle',1,0)
  for(const bird of this.birds)this.square.add(bird.group,bird.shadow)
  const p=takes[1]
  this.shop.group.position.set(p.x,g.city.surface(p.x,p.z),p.z)
  this.cafe.position.set(cafe.x,waitGround(g),cafe.z)
  this.mugs.position.set(counter.x,waitGround(g)+.014,counter.z)
  stand(g,this.guest)
  const staff=this.barista
  staff.root.position.set(cafe.x+.19,waitGround(g)+.314,cafe.z+.2)
  staff.root.rotation.y=PI
  staff.root.scale.setScalar(.968)
  mats(staff.skin,(o,mat)=>{
   if(mat.name==='Citizen_Shirt'||mat.name==='Citizen_Trousers'){
    const m=mat.clone()
    m.color.set(mat.name==='Citizen_Shirt'?0xd1a668:0x1b4656)
    o.material=m
   }
  })
  s.add(this.shop.group,this.cafe,this.mugs,this.guest.root,staff.root,this.bike.root,this.square)
  world.lighting.bind(s)
  world.lighting.bind(this.day.root)
 }
 pose(actor:ActorView,d:Dawn){
  const t=d.elapsed,k=d.phase
  if(d.handoff){
   actor.root.position.y=minGround(this.g)
   actor.root.rotation.y=0
   actor.cups(true,k==='serve'&&t<passTime*.5)
   if(k==='serve')sample(actor,'Serve',t)
   else if(k==='play'&&t>8.31)sample(actor,'Salute',t-8.31)
   else sample(actor,'Enjoy',t%4)
  }else if(k==='collect'){
   const held=t>.43*cupTime
   actor.cups(held,held)
   sample(actor,'Collect',t)
  }else if(k==='carry'){
   actor.cups(true,true)
   const speed=this.g.footSpeed
   const [dx,dz]=d.sway
   const f=this.g.person.yaw
   actor.root.rotation.z=clamp(dx*Math.cos(f)-dz*Math.sin(f),-.7,.7)*.038
   if(speed>.24)actor.play('Carry',clamp(speed/1.44,.51,1.93),.136)
   else actor.play('Hold',1,.18)
  }else{
   actor.cups(false,false)
   return false
  }
  actor.shadow.visible=true
  return true
 }
 update(dt:number){
  const g=this.g,d=g.dawn,p=g.player
  this.group.visible=d.active
  if(!d.active)return
  const t=d.elapsed
  const close=(i:number)=>Math.abs(takes[i].x-p.x)<85
  this.square.visible=close(0)&&(d.cursor===0||d.index===0&&!!d.release)
  if(this.square.visible)for(const bird of this.birds)bird.tick(g,d.release?4+t:d.recording?t:0)
  this.shop.group.visible=close(1)
  if(this.shop.group.visible)this.shop.tick(d.cursor>1?4:d.cursor===1&&d.recording?t:0)
  this.bike.root.visible=d.line&&close(2)&&(d.cursor<=2||d.index===2&&!!d.release)
  if(this.bike.root.visible)this.bike.tick(g,d.cursor===3?4+t:d.cursor===2&&d.recording?t:0)
  this.cafe.visible=this.barista.root.visible=dist(cafe,p)<102
  this.mugs.visible=this.cafe.visible&&(d.line||d.buffer||d.phase==='coffee'||d.phase==='collect'&&t<=.43*cupTime)
  if(this.cafe.visible)this.barista.mixer.update(dt)
  const driver=this.driver
  driver.root.visible=!!d.delivery&&d.partner&&dist(p,g.passenger)<85
  if(driver.root.visible){
   const {x,z}=g.passenger
   driver.root.position.set(x-1.039,minGround(g),z+.487)
   driver.root.rotation.y=-PI/2+.06
   sample(driver,'Enjoy',(d.clock+1.08)%4)
   conversation(g,driver,dt,true,true)
  }
  const m=this.guest
  m.root.visible=(d.partner||d.phase==='coffee')&&dist(p,g.passenger)<99
  if(m.root.visible){
   stand(g,m)
   m.cups(d.table||d.phase==='serve'&&t>=passTime*.5,false)
   if(d.phase==='serve')sample(m,'Accept',t)
   else if(d.table)sample(m,'Enjoying',t%4)
   else{m.play('Idle',1,.05);m.mixer.update(dt)}
   conversation(g,m,dt,true)
  }
 }
}

/** The take is sighted through a gap between two real mullions. The
 * vertical position follows the rising flock or the rolling curtain. */
export function subject(g:Game,i:number,t:number){
 const p=takes[i]
 let x:number=p.x,z:number=p.z,y:number
 if(i===0){
  const f=clamp(t-.985,0,4)
  x-=f*(1.338+f*.635+.25)
  z+=1.275*Math.sin(1.076*f)
  y=g.city.surface(p.x,p.z)+.18+f*1.656+.095*f*f
 }else if(i===1){
  z+=1.387
  y=g.city.surface(x,z)+1.361+.286*smooth(.5,2.841,t)
 }else{
  x+=4.5-t*2.25
  y=g.city.surface(x,z)+1.095
 }
 return {x,y,z}
}

const look=new T.Vector3()
export function windowShot(g:Game,cam:T.PerspectiveCamera,origin:T.Vector3,basis:T.Quaternion){
 const d=g.dawn,r=g.ride
 if(!d.locked&&!d.release||!r.seated)return false
 const i=d.release?d.index:d.cursor
 const k=d.release||(d.recording?1:smooth(27,13,d.gap))
 const t=d.release?d.elapsed+4:d.recording?d.elapsed:0
 const u=subject(g,i,t)
 cam.position.set(lerp(.912,1.042,k),lerp(1.805,1.801,k),lerp(-1.433,-1.56,k))
  .applyQuaternion(basis).add(origin)
 // Keep the pan relative to a tracking head. Horizontal drag is local
 // to the window, so the player can restore framing with C at any time.
 look.set(u.x,u.y,u.z).sub(cam.position).normalize()
 point.set(.906,-.09,-.426).applyQuaternion(basis)
 point.lerp(look,k).normalize().add(cam.position)
 cam.lookAt(point)
 cam.rotateY(r.pan);cam.rotateX(-r.tilt)
 cam.near=.026
 const vertical=cam.aspect<.88
 const lens=i===0?37:i===1?39:45
 cam.fov=lerp(vertical?86:68,vertical?lens+22:lens,k)
 cam.updateProjectionMatrix()
 return true
}


export function greeting(g:Game,cam:T.PerspectiveCamera){
 const d=g.dawn
 const vertical=cam.aspect<.88,quiet=g.state.settings.reduced
 if(d.phase==='toast'){
  const {x,z}=g.passenger,y=minGround(g)
  const job=d.delivery!,t=d.elapsed
  const host=job.line(t,d.balance)[0]
  if(quiet||job.complete&&t>8.63||!job.complete&&t>6.7){
   cam.position.set(x+(vertical?2.72:1.73),y+1.61,z+.536)
   cam.lookAt(x-.25,y+(vertical?1.205:1.356),z+.48)
   cam.near=.031;cam.fov=vertical?62:42
  }else if(host==='태성'){
   cam.position.set(x+.127,y+1.583,z+.28)
   cam.lookAt(x-1.041,y+1.433,z+.478)
   cam.near=.035;cam.fov=vertical?59:37
  }else{
   replyShot(g,cam,y)
   return
  }
  cam.updateProjectionMatrix()
  return
 }
 if(d.table&&!quiet&&d.phase!=='edit'){
  replyShot(g,cam,minGround(g))
  return
 }
 cam.near=.053
 if(d.phase==='collect'){
  const t=quiet?.32:smooth(0,cupTime,d.elapsed)
  const {x,z}=counter,y=waitGround(g)
  cam.position.set(x+(vertical?1.94:1.214)+.158*t,y+1.566,z+.422+t*.267)
  cam.lookAt(x,y+1.302,z-.325)
  cam.fov=vertical?66:49
 }else{
  const {x,z}=g.passenger,y=minGround(g)
  const t=d.phase==='serve'?(quiet?.62:smooth(.046,passTime,d.elapsed)):1
  const orbit=quiet?0:d.phase==='play'?Math.sin(d.elapsed*.262)*.344:0
  const length=vertical?2.86:1.576+.245*t
  cam.position.set(x+length*Math.cos(orbit),y+1.464+.084*t,z+.273+.333*t+.24*orbit+length*Math.sin(orbit))
  cam.lookAt(x,y+(vertical?1.355:1.313),z+.478)
  cam.fov=vertical?69:46.5
 }
 cam.updateProjectionMatrix()
}
