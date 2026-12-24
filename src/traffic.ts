import {City,laneOffset,type Junction} from './city'
import {CARS,type Drive} from './drive'
import {type Point,type Pose,type XZ,clamp,lerp,rng,extent,dist,wrap} from './math'

export type Signal='go'|'amber'|'stop'|'dark'
export type TrafficCar=Pose & {kind:number;tint:number;speed:number;idx:number;direction:number;coord:number;lane:number;desired:number;slow:number;yield:number;stop:boolean;timer:number;phase:number;swerve:number}
export const paints=[0xe8e9e6,0x454f58,0xf8fbfd,0x284266,0x262a31,0xc4cbcc,0xc8d3da,0x762728,0x556065,0xd54a21,0xff8522,0xa9c1be]
export function signal(j:Junction,time:number,powered:number,main:boolean):Signal{
 if(j.x<powered)return 'dark'
 const offset=((j.x-185)*.066+180)%30
 const q=(time+offset)%30
 if(main)return q<17?'go':q<19?'amber':'stop'
 return q<20?'stop':q<27?'go':q<29?'amber':'stop'
}
export function nearestLight(city:City,x:number){
 return city.junctions.reduce((a,b)=>Math.abs(b.x-x)<Math.abs(a.x-x)?b:a)
}
export function carOverlap(a:Pose,ka:number,b:Pose,kb:number){
 const x=b.x-a.x,z=b.z-a.z
 if(Math.abs(x)>6||Math.abs(z)>6)return null
 const dx=Math.sin(a.yaw),dz=Math.cos(a.yaw),bx=Math.sin(b.yaw),bz=Math.cos(b.yaw)
 const wa=CARS[ka].w*.5,wb=CARS[kb].w*.5,ha=CARS[ka].l*.5,hb=CARS[kb].l*.5
 let gap=Infinity,nx=0,nz=0
 for(const [u,v] of [[dx,dz],[dz,-dx],[bx,bz],[bz,-bx]]){
  const axisDist=x*u+z*v
  const depth=ha*Math.abs(dx*u+dz*v)+wa*Math.abs(dz*u-dx*v)+hb*Math.abs(bx*u+bz*v)+wb*Math.abs(bz*u-bx*v)-Math.abs(axisDist)
  if(depth<0)return null
  if(depth<gap){gap=depth;nx=(axisDist>0?-1:1)*u;nz=(axisDist>0?-1:1)*v}
 }
 return {nx,nz,gap}
}
function sideX(road:XZ[],z:number){
 let k=1
 while(k<road.length-1&&road[k][1]<z)k++
 const [a,b]=road[k-1],[c,d]=road[k]
 return lerp(a,c,(z-b)/(d-b))
}
type Crossing={idx:number;center:number;level:number;halfX:number;halfZ:number;main:boolean;side:boolean;redMain:boolean;redSide:boolean}
type Stop={at:number;j:Junction;zone?:Crossing;state:Signal}
type Lane={cars:TrafficCar[];idx:number;dir:number;number:number;stops:Stop[];min:number;max:number}
export class Traffic {
 lanes:Lane[]=[]
 all:TrafficCar[]=[]
 time=0
 collisionWait=0
 honk=0
 private zones:Crossing[]=[]
 private byJunction=new Map<number,Crossing>()
 constructor(private city:City){
  const rnd=rng(86497)
  for(const [idx,r] of city.data.roads.slice(0,6).entries()){
   if(!idx)continue
   const j=nearestLight(city,sideX(r.xy,0))
   const zone:Crossing={idx,center:j.x,level:city.center(j.x),halfX:r.w/2+5.6,halfZ:21.7,
    main:false,side:false,redMain:true,redSide:true}
   this.zones.push(zone);this.byJunction.set(j.id,zone)
  }
  // Each half of the arterial has four following streams. The transverse
  // roads follow their surveyed bends. Fixed-step headway control avoids
  // the cost of simulating a separate rigid chassis for every distant car.
  for(let idx=0;idx<6;idx++){
   const road=city.data.roads[idx]
   const count=road.lanes
   for(const dir of [-1,1])for(let n=0;n<count;n++){
    const min=idx===0?-1540:-424,max=idx===0?1870:424
    const lane:Lane={cars:[],stops:[],idx,dir,number:n,min,max}
    for(const j of city.traffic.junctions){
     if(idx===0?!j.main:Math.abs(j.x-sideX(road.xy,j.z))>32)continue
     const side=idx===0?(dir<0?'E':'W'):(dir<0?'S':'N')
     const approach=j.approaches.find(a=>a.side===side)
     if(!approach)continue
     const k=idx===0?0:1
     const at=(approach.stop[0][k]+approach.stop[1][k])*.5
     const zone=this.byJunction.get(j.id)
     lane.stops.push({at,j,zone,state:'dark'})
    }
    this.lanes.push(lane)
    for(let s=min+rnd()*58;s<max;s+=(idx?73:62)+rnd()*(idx?88:76)){
     if(idx===0&&dir===-1&&n===2&&Math.abs(s-1490)<130)continue
     const kind=rnd()<.13?2:rnd()<.48?0:1
     const v:TrafficCar={x:0,z:0,yaw:0,kind,idx,tint:kind===2?0xe0e5e3:paints[~~(rnd()*paints.length)],speed:6+6*rnd(),coord:s,lane:n,direction:dir,desired:(idx?8:11.4)+rnd()*4.4-n*.6,slow:0,stop:false,yield:0,timer:0,phase:rnd()*7,swerve:0}
     this.pose(v);lane.cars.push(v);this.all.push(v)
    }
   }
  }
  for(let i=0;i<142;i++)this.advance(.074,1e4,undefined)
 }
 private pose(v:TrafficCar){
  const r=this.city.data.roads[v.idx],s=v.coord,dir=v.direction
  if(v.idx===0){
   v.x=s;v.z=this.city.center(s)+dir*laneOffset(v.lane)+v.yield
   v.yaw=this.city.avenueYaw(s,dir<0)
  }else{
   v.x=sideX(r.xy,s)-dir*(.46+(v.lane+.5)*(r.w*.5-.7)/r.lanes);v.z=s
   v.yaw=Math.atan2(-dir*(sideX(r.xy,s+2)-sideX(r.xy,s-2))*.25,-dir)
  }
 }
 private control(power:number,hero?:Pose & {speed:number},emergency=false){
  for(const zone of this.zones){
   zone.main=false;zone.side=false
   // Unpowered controllers alternate passage under a longer clearance
   // interval. Once across the stop bar, finish crossing before yielding.
   const u=(this.time+zone.center*.071+384)%26
   zone.redMain=u>=13.5
   zone.redSide=u<15||u>=24.5
   if(hero&&Math.abs(hero.x-zone.center)<zone.halfX+6&&Math.abs(hero.z-zone.level)<zone.halfZ){
    if(Math.abs(Math.sin(hero.yaw))>.64)zone.main=true
    else zone.side=true
   }
   if(hero&&emergency&&Math.abs(hero.z-zone.level)<22){
    const meters=(hero.x-zone.center)*Math.sin(hero.yaw)
    if(meters>0&&meters<Math.min(180,55+Math.abs(hero.speed)*4.7))zone.main=true
   }
  }
  for(const lane of this.lanes){
   for(const stop of lane.stops){
    stop.state=signal(stop.j,this.time,power,!lane.idx)
    const zone=stop.zone
    if(!zone||lane.idx&&zone.side||!lane.idx&&zone.main)continue
    const end=(lane.idx?zone.level:zone.center)+(lane.idx?zone.halfZ:zone.halfX)*lane.dir
    for(const v of lane.cars){
     if((v.coord-stop.at)*lane.dir<=-2.85||(end-v.coord)*lane.dir<0)continue
     if(lane.idx)zone.side=true
     else zone.main=true
     break
    }
   }
  }
 }
 advance(dt:number,power:number,hero?:Pose & {speed:number},emergency=false){
  this.time+=dt;this.honk=Math.max(0,this.honk-dt)
  this.collisionWait=Math.max(0,this.collisionWait-dt)
  this.control(power,hero,emergency)
  for(const lane of this.lanes){
   const dir=lane.dir
   lane.cars.sort((a,b)=>(b.coord-a.coord)*dir)
   const period=lane.max-lane.min
   // Distances are periodic. Distant vehicles must keep their headway
   // too, or they will re-enter the visible area inside one another.
   let previous=lane.cars[lane.cars.length-1]
   let ahead=previous.coord+period*dir
   for(const v of lane.cars){
    const d=(ahead-v.coord)*dir-(CARS[v.kind].l+CARS[previous.kind].l)*.5-1.41
    if(d<0)v.coord+=d*dir
    let target=Math.min(v.desired,Math.max(0,previous.speed*.86+(d-2.32)*.81))
    let maxStep=Math.max(0,d)
    for(const {at,zone,state} of lane.stops){
     const approach=(at-v.coord)*dir-3
     if(approach<-.005||approach>46)continue
     const blinking=state==='dark'
     const held=zone&&(v.idx?zone.main:zone.side)
     const caution=zone&&(v.idx?zone.redSide:zone.redMain)
     const isRed=held||(blinking?caution:state==='stop'||state==='amber'&&approach>9)
     if(isRed){
      target=Math.min(target,Math.sqrt(8.8*Math.max(0,approach)))
      maxStep=Math.min(maxStep,Math.max(0,approach))
     }else if(blinking && approach<16)target=Math.min(target,v.idx?5.3:9.8)
    }
    v.slow=Math.max(0,v.slow-dt)
    let evade=0
    if(hero && Math.abs(v.x-hero.x)<87 && Math.abs(v.z-hero.z)<55){
     const f=-(hero.x-v.x)*Math.sin(v.yaw)-(hero.z-v.z)*Math.cos(v.yaw)
     const lat=(hero.x-v.x)*Math.cos(v.yaw)-(hero.z-v.z)*Math.sin(v.yaw)
     if(f>0&&f<26&&Math.abs(lat)<2.25){
      target=Math.min(target,Math.sqrt(Math.max(0,f-5.8)*8.6))
      maxStep=Math.min(maxStep,Math.max(0,f-4.85))
     }
     if(f<6 && f>-(this.honk>0||emergency?74:44) && !v.idx && Math.cos(v.yaw-hero.yaw)>.56 &&
       (this.honk>0||emergency||hero.speed>v.speed+3||v.swerve>0)){
      const lat0=hero.z-(v.z-v.yield)
      if(Math.abs(lat0)<(emergency?3.15:2.37)){
       let preferred=v.lane===0?1:v.lane===3?-1:lat0*dir>0?-1:1
       if(Math.abs(v.yield)>.73)preferred=Math.sign(v.yield)*dir
       for(const sign of [preferred,-preferred]){
        if(v.lane+sign>3||v.lane+sign<0)continue
        if(Math.abs(lat0-sign*dir*3.18)<2.12)continue
        const occupied=this.all.some(o=>o!==v&&!o.idx&&o.direction===dir&&Math.abs(o.z-(v.z-v.yield+dir*sign*3.18))<2.28&&Math.abs(o.x-v.x)<9.4)
        if(!occupied){evade=dir*sign*3.18;v.swerve=1.55;break}
       }
      }
     }
    }
    v.swerve=Math.max(0,v.swerve-dt)
    if(v.swerve<=0||evade)v.yield+=clamp(evade-v.yield,-dt*2.5,dt*2.5)
    if(v.slow>0)target=Math.min(target,2)
    v.stop=target<v.speed-1||target<1
    v.speed+=clamp(target-v.speed,-dt*5.3,dt*2.9)
    const step=Math.min(maxStep,v.speed*dt)
    if(step<.01&&maxStep<.01)v.speed=0
    v.coord+=dir*step
    ahead=v.coord;previous=v
    if(v.coord>lane.max)v.coord-=period
    if(v.coord<lane.min)v.coord+=period
    this.pose(v)
   }
  }
 }
 contact(car:Drive,kind:number){
  if(this.collisionWait>0)return 0
  for(const v of this.all){
   const hit=carOverlap(car,kind,v,v.kind)
   if(!hit)continue
   const {nx,nz,gap}=hit
   const rel=(car.snap[8]+Math.sin(v.yaw)*v.speed)*nx+(car.snap[10]+Math.cos(v.yaw)*v.speed)*nz
   if(rel>.1)continue
   const dv=clamp(-rel*.52+gap*5,.5,13)
   car.bump(nx*dv,nz*dv,clamp((nx*Math.cos(car.yaw)-nz*Math.sin(car.yaw))*dv*.035,-.44,.44))
   if(Math.cos(car.yaw-v.yaw)>.54){
    v.slow=0;v.speed=clamp(Math.max(car.speed*.81,v.desired)+2,5,24)
    v.coord+=v.direction*Math.max(.48,gap)
   }else{v.slow=.35;v.coord+=v.direction*Math.max(.85,gap)}
   this.collisionWait=.19
   return dv
  }
  return 0
 }
 clear(x:number,z:number,r=13){
  for(const v of this.all)if(Math.hypot(x-v.x,z-v.z)<r){
   // Move a displaced car to a clear gap, outside the camera's spawn area.
   const lane=this.lanes.find(l=>l.idx===v.idx&&l.dir===v.direction&&l.number===v.lane)!
   const sorted=lane.cars.filter(c=>c!==v).map(c=>c.coord).sort((a,b)=>a-b)
   let gap=0,dest=v.coord
   for(let j=0;j<sorted.length;j++){
    const a=sorted[j],b=sorted[j+1]??(sorted[0]+lane.max-lane.min)
    const center=(a+b)*.5,loc=center>lane.max?center-(lane.max-lane.min):center
    if(b-a<gap||Math.abs(loc-(v.idx?z:x))<60||lane.stops.some(p=>Math.abs(loc-p.at)<76))continue
    gap=b-a;dest=loc
   }
   v.coord=gap?dest:v.coord+v.direction*(r+22)
   v.yield=0;v.swerve=0;v.speed=v.desired
   this.pose(v)
  }
 }
}
export type Walker=Pose & {type:number;speed:number;stride:number;animation:number;scale:number;outfit:number;pause:number;anchor:number;side:number;dir:number;free:boolean}
export class FootTraffic {
 people:Walker[]=[]
 private rand=rng(4891)
 constructor(private city:City){
  for(let i=0;i<2;i++)for(let x=-1365+this.rand()*30;x<1705;x+=9+19*this.rand()){
   const sign=i?1:-1
   const v=18.5+4.5*this.rand(),z=city.center(x)+sign*v
   if(extent(x,z)>288||city.blocked(x,z,.74)||city.onRoad(x,z,.28))continue
   this.add({x,z},sign,this.rand()<.81)
  }
  for(const [x,z,nx,nz] of city.data.buses)this.add({x:x-nx*.8,z:z-nz*.8},Math.sign(nz)||1,false)
  for(const [x,z] of city.data.stairs){
   if(!city.blocked(x-5,z))this.add({x:x-5,z},Math.sign(z),false)
  }
 }
 add(p:Point,sign:number,walk:boolean){
  const {x,z}=p,dir=this.rand()<.5?1:-1,type=this.rand()<.1?2:this.rand()>.5?0:1
  this.people.push({x,z,yaw:walk?-dir*Math.PI/2:(sign>0?0:Math.PI)+(this.rand()-.5),type,speed:1.13+this.rand()*.55,
   stride:this.rand(),animation:0,scale:(type===1?.91:.98)+this.rand()*.098,outfit:~~(this.rand()*9),pause:walk?0:99999,anchor:x,side:sign,dir,free:walk})
 }
 step(dt:number,hero:Point){
  for(const p of this.people){
   if(Math.hypot(p.x-hero.x,p.z-hero.z)>124)continue
   p.pause-=dt
   if(p.pause>0||!p.free)continue
   const dx=p.speed*dt*p.dir,x=p.x+dx,z=p.z+this.city.center(x)-this.city.center(p.x)
   if(Math.abs(x-p.anchor)>48||this.city.blocked(x,z,.4)||this.city.onRoad(x,z,.5)||dist(p,hero)<1.65){
    p.dir*=-1;p.pause=.77+this.rand()*2.2
   }else{
    p.x=x;p.z=z;p.stride+=Math.abs(dx)/1.44
   }
   p.yaw=wrap(p.yaw+wrap(-p.dir*Math.PI/2-p.yaw)*dt*10)
  }
 }
}
