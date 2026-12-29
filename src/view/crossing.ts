import * as T from 'three'
import {ActorView,contact,mats,model,cache} from './assets'
import {BusView} from './bus'
import type {Director} from './director'
import type {TrafficCar} from '../traffic'
import {VEHICLES} from '../transit'
import {RoadFleet} from './road-fleet'
import {yeoksam} from '../content'
import {smooth,lerp} from '../math'
import {boarding,rendezvous,departure,pace,shot,walkRate,walkScale} from '../coda'

export const castReady=()=>cache.has('taeseong')&&cache.has('minseo')
let pending:Promise<boolean>|undefined
export const cast217=()=>pending??=Promise.all([model('minseo'),model('taeseong')])
 .then(()=>true,()=>{pending=undefined;return false})

const makeBus=()=>{
 const bus=new BusView(),shadow=contact(4.85,14.85,.71,true)
 bus.root.add(shadow);shadow.position.y=.039
 return bus
}

const pi=Math.PI
const accent=[0x926342,0x768eb7,0x33425a,0x9b5c5b,0xbda592]

/** A short, repeatable sequence set in the normal district. Keep all its
 * extras, poses and traffic on a separate clock so replay cannot mutate
 * the vehicle, active job or walk route in the save. */
export class Crossing {
 readonly group=new T.Group()
 private minseo=new ActorView('minseo')
 private driver=new ActorView('taeseong')
 private hero=new ActorView('isol')
 private bus=makeBus()
 private extras:ActorView[]=[]
 private cars:TrafficCar[]=[]
 private ambient:RoadFleet
 private test=new T.Sphere(new T.Vector3(),3.84)
 private frustum=new T.Frustum()
 private matrix=new T.Matrix4()
 private mat=new T.Object3D()
 private spots:T.Mesh[]=[]
 private city
 constructor(private director:Director){
  const {game,district}=director
  this.city=game.city
  this.group.add(this.minseo.root,this.driver.root,this.hero.root,this.bus.root)
  this.group.name='Yeoksam'
  this.group.visible=false
  district.scene.add(this.group)
  for(let i=0;i<5;i++){
   const a=new ActorView(['citizen','citizen_f','courier'][i%3])
   mats(a.skin,(o,m)=>{
    if(m.name==='Citizen_Shirt'){const c=m.clone();c.color.setHex(accent[i]);o.material=c}
    if(m.name==='Citizen_Trousers'){const c=m.clone();c.color.setHex(0x415370);o.material=c}
   })
   this.extras.push(a);this.group.add(a.root)
  }
  // Vehicles queued behind the real stop lines. Keep the pickup lane clear.
  for(const dir of [-1,1])for(let i=0;i<3;i++)for(let lane=0;lane<(dir<0?4:3);lane++){
   const k=this.cars.length,source=game.traffic.all[(k*5+2)%game.traffic.all.length]
   const x=(dir<0?-1031.2:-1097.42)-dir*(7.1*i+.63*(k%3))
   const v={...source,x,z:game.city.lane(x,lane,dir<0),lane,direction:dir,coord:x,kind:k%6===0?2:k%2,
      speed:0,stop:true,transit:undefined,intent:0,yield:0}
   this.cars.push(v)
   const shape=VEHICLES[v.kind]
   const spot=contact(shape.w*1.72,shape.l*1.36,.78,true)
   this.group.add(spot);this.spots.push(spot)
  }
  this.ambient=new RoadFleet(this.group,this.cars)
  district.lighting.bind(this.group)
 }
 stop(){
  this.group.visible=false
  this.director.showFilm(false)
 }
 private actor(a:ActorView,x:number,z:number,yaw:number,name:string,time:number,scale=1,step=0){
  const root=a.root
  root.visible=true;root.rotation.set(0,yaw,0)
  root.scale.setScalar(scale)
  root.position.set(x,this.city.surface(x,z)+.004+step,z)
  a.play(name,1,0)
  const action=a.actions.get(name)!
  action.time=time%action.getClip().duration
  a.mixer.update(0)
 }
 private traffic(t:number){
  const cam=this.director.district.camera,eye=cam.position
  cam.updateMatrixWorld()
  this.frustum.setFromProjectionMatrix(this.matrix.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse))
  const m=this.mat
  for(let k=0;k<this.cars.length;k++){
   const v=this.cars[k],shade=this.spots[k]
   const advance=Math.max(0,t-21.2-.14*(k%4)-.18*Math.floor(k/4))
   const x=v.coord
   const at=x+v.direction*1.12*advance*advance
   v.x=at;v.z=this.city.lane(at,v.lane,v.direction<0)
   v.yaw=this.city.avenueYaw(at,v.direction<0)
   v.stop=advance<.08
   const altitude=this.city.height(at,v.z)
   this.test.center.set(at,altitude+1,v.z)
   shade.visible=eye.distanceToSquared(this.test.center)<79*79&&this.frustum.intersectsSphere(this.test)
   if(!shade.visible)continue
   const {pitch,roll}=this.city.grade(at,v.z,v.yaw)
   m.position.set(at,altitude+.01,v.z)
   m.rotation.set(pitch,v.yaw,roll,'YXZ')
   m.updateMatrix()
   v.coord=at
   this.ambient.insert(m.matrix,v,0,85)
   v.coord=x
   shade.position.copy(m.position);shade.position.y+=.023
   shade.rotation.copy(m.rotation)
  }
  this.ambient.flush()
 }
 render(time:number){
  const {district,game}=this.director,city=game.city,camera=district.camera
  this.director.showFilm(true)
  this.group.visible=true
  const {t,index:i,local:s,u}=shot(time)
  const calm=game.state.settings.reduced
  const pan=calm?.52:u
  const dep=departure(t)
  const bx=boarding-4.48+dep.meters,bz=city.lane(bx,3,false)+dep.curb
  this.bus.stage(city,bx,bz,city.avenueYaw(bx,false),dep.meters,dep.doors,!dep.open)
  this.bus.root.visible=i>=3
  const door=boarding-.02,dz=city.lane(boarding-4.48,3,false)+1.38+1.24
  const stand=dz+1.83*walkScale
  const {x,z:start}=rendezvous(city)
  const walker=this.minseo
  this.hero.root.visible=walker.root.visible=this.driver.root.visible=false
  for(const guest of this.extras)guest.root.visible=false
  const cam=(x:number,y:number,z:number,tx:number,ty:number,tz:number,v:number,portrait=v+11)=>{
   const h=city.height(tx,tz)
   camera.position.set(x,h+y,z);camera.near=.048
   camera.lookAt(tx,h+ty,tz)
   camera.fov=camera.aspect<.93?portrait:v
   camera.updateProjectionMatrix()
  }
  if(i===0){
   const a=yeoksam.x,b=yeoksam.z
   this.actor(this.hero,a-.279,b+1.051,0,'Repair',.28+s*.63)
   cam(a+.68+.18*pan,1.668,b+1.49+.4*pan,a+.16,1.51,b+.46,32,65)
  }else if(i===1){
   this.actor(walker,x,start,pi,'Answer',s,walkScale)
   cam(x+.76-.36*pan,1.47+pan*.16,start+1.73,x+.028,1.47,start,29,48)
  }else if(i>=2&&i<=4){
   const z=(i===2?start:i===3?-2.49:13.31)+pace*s
   this.actor(walker,x,z,pi,'Walk',s*walkRate,walkScale)
   const incoming=i===2?1:i===3?0:-1
   for(let k=0;k<4;k++){
    const speed=1.18+.085*k,scale=[1.017,.928,.98,.956][k]
    const down=k<2
    const p=down?z-1.37-k*.65:incoming*17+1.2*(k-1)-s*speed
    if(Math.abs(p)>17)continue
    this.actor(this.extras[k],x+[-.89,-1.79,1.19,2.09][k],p,down?pi:0,'Walk',.18*k+s*speed/(1.44*scale),scale)
   }
   if(i===2)cam(x-1.36,.235+.3*pan,z+2.31-.22*pan,x-.07,.366+.21*pan,z+.457,35,57)
   if(i===3)cam(x-4.16+.36*pan,1.14+pan*.71,z+2.86-.97*pan,x,.92,z+.52,34,58)
   if(i===4)cam(x+3.5-.57*pan,4.12+1.83*pan,16.23,x-.79,.956,z-(camera.aspect<.93?.34:1.01),50,76)
  }else if(i===5){
   this.actor(walker,door,stand,-.68,'Answer',s,walkScale)
   this.actor(this.driver,door+1.29,dz+1.145,2.15,'Idle',s+.15,1.045)
   cam(door+.96-.18*pan,1.52+pan*.14,dz+.38,door+.04,1.481,stand-.05,31,48)
  }else if(i===6){
   this.actor(this.driver,door+1.29,dz+1.145,lerp(2.15,.946,smooth(.28,2.05,s)),'Answer',s,1.045)
   const a=Math.min(2.333,Math.max(0,s-.38)*1.049)
   const yaw=lerp(-.68,0,smooth(.025,.38,s))
   this.actor(walker,door,stand,yaw,a?'Board':'Idle',a||s,walkScale)
   const hips=walker.skin.getObjectByName('Hips')!
   const pos=walker.root.worldToLocal(hips.getWorldPosition(new T.Vector3()))
   walker.shadow.position.z=pos.z
   walker.shadow.visible=pos.z> -1.53
   cam(door-1.52+.32*pan,1.22+pan*.13,dz+4.34,door+.548,1.05,dz+1.15,37,69)
  }else{
   cam(bx+9.49-.46*dep.meters,2.17+pan*2.12,bz+6.04+pan*1.2,bx+(camera.aspect<.93?4.78:2.69),1.51,bz,43,76)
  }
  if(i<6){walker.shadow.visible=true;walker.shadow.position.z=0}
  this.traffic(t)
  district.lit.value=-2500
  district.clock.value=calm?0:t
  this.director.street.update({x,z:0,t,open:dep.open})
  district.draw(camera.position.x,camera.position.z)
 }
}
