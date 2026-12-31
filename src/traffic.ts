import {crossStep,walkways,type Journey} from './crosswalk'
import {assignments,commuters,face,plazas} from './residents'
import {City,laneOffset,type Junction} from './city'
import type {Drive} from './drive'
import {BUS,VEHICLES,service,stops,busLimit,doorPosition,type Service} from './transit'
import {type Point,type Pose,type XZ,clamp,lerp,rng,extent,dist,wrap} from './math'

export type Signal='go'|'amber'|'stop'|'dark'
export type TrafficCar=Pose & {transit?:Service;kind:number;tint:number;speed:number;idx:number;direction:number;coord:number;lane:number;desired:number;slow:number;yield:number;stop:boolean;timer:number;phase:number;swerve:number;intent?:number}
export const paints=[0xe8e9e6,0x454f58,0xf8fbfd,0x284266,0x262a31,0xc4cbcc,0xc8d3da,0x762728,0x556065,0xd54a21,0xff8522,0xa9c1be]
export function signalClock(j:Junction,time:number){
 return (time+((j.x-185)*.066+180)%30)%30
}
export function signal(j:Junction,time:number,powered:number,main:boolean):Signal{
 if(j.x<powered)return 'dark'
 const q=signalClock(j,time)
 if(main)return q<17?'go':q<19?'amber':'stop'
 return q<20?'stop':q<27?'go':q<29?'amber':'stop'
}
export function nearestLight(city:City,x:number){
 return city.junctions.reduce((a,b)=>Math.abs(b.x-x)<Math.abs(a.x-x)?b:a)
}
export function carOverlap(a:Pose,ka:number,b:Pose,kb:number,clearance=0){
 const x=b.x-a.x,z=b.z-a.z
 const own=(a as Partial<Drive>).spec??VEHICLES[ka]
 const limit=(ka===BUS||kb===BUS||own.l>6?12.2:6)+clearance
 if(Math.abs(x)>limit||Math.abs(z)>limit)return null
 const dx=Math.sin(a.yaw),dz=Math.cos(a.yaw),bx=Math.sin(b.yaw),bz=Math.cos(b.yaw)
 const wa=own.w*.5,wb=VEHICLES[kb].w*.5,ha=own.l*.5,hb=VEHICLES[kb].l*.5
 let gap=Infinity,nx=0,nz=0
 for(const [u,v] of [[dx,dz],[dz,-dx],[bx,bz],[bz,-bx]]){
  const axisDist=x*u+z*v
  const depth=clearance+ha*Math.abs(dx*u+dz*v)+wa*Math.abs(dz*u-dx*v)+hb*Math.abs(bx*u+bz*v)+wb*Math.abs(bz*u-bx*v)-Math.abs(axisDist)
  if(depth<0)return null
  if(depth<gap){gap=depth;nx=(axisDist>0?-1:1)*u;nz=(axisDist>0?-1:1)*v}
 }
 return {nx,nz,gap}
}
/** A rounded pedestrian collar on an oriented footprint. When requested,
 * resolve in the direction of least penetration, so diagonal motion slides
 * around bumpers instead of leaving a walking player stuck. */
export function nearBody(p:Point,v:Pose,kind:number,r=.31,resolve=false){
 const x=p.x-v.x,z=p.z-v.z
 if(Math.abs(x)>7.5||Math.abs(z)>7.5)return false
 const co=Math.cos(v.yaw),si=Math.sin(v.yaw)
 const u=x*co-z*si,w=x*si+z*co
 const shape=(v as Partial<Drive>).spec??VEHICLES[kind]
 const a=shape.w*.5+r-Math.abs(u),b=shape.l*.5+r-Math.abs(w)
 if(a<=0||b<=0)return false
 if(resolve){
  const du=a<=b?(u>=0?a:-a):0,dw=b<a?(w>=0?b:-b):0
  p.x+=du*co+dw*si
  p.z+=dw*co-du*si
 }
 return true
}

function sideX(road:XZ[],z:number){
 let k=1
 while(k<road.length-1&&road[k][1]<z)k++
 const [a,b]=road[k-1],[c,d]=road[k]
 return lerp(a,c,(z-b)/(d-b))
}
// Compare offsets from the surveyed centreline, not world z. The
// boulevard curves by several metres over an ordinary approach distance.
const laneZ=(v:TrafficCar)=>v.direction*(laneOffset(v.lane)+(v.transit?.curb||0))+v.yield
type Crossing={idx:number;center:number;level:number;halfX:number;halfZ:number;reserve:boolean;main:boolean;side:boolean;redMain:boolean;redSide:boolean}
type Stop={at:number;j:Junction;zone?:Crossing;state:Signal}
type Lane={cars:TrafficCar[];idx:number;dir:number;number:number;stops:Stop[];min:number;max:number}
export class Traffic {
 lanes:Lane[]=[]
 all:TrafficCar[]=[]
 time=0
 onBusDoor:(p:Point,open:boolean)=>void=()=>{}
 collisionWait=0
 honk=0
 private main:TrafficCar[]=[]
 private merging:TrafficCar[]=[]
 private walkUntil=new Map<number,number>()
 beginWalk(j:Junction,power:number,lane:number,z:number){
  if(this.priority.has(j.id)||this.aspect(j,power,false)!=='go'||this.aspect(j,power,true)!=='stop')return false
  const remaining=(this.walkUntil.get(j.id)??0)-this.time
  // Close entry after one second. Keep a cooldown after the crossing
  // clears, so the tail of a side-road phase cannot start it again.
  if(this.walkUntil.has(j.id)&&remaining<26&&remaining> -12)return false
  // Even on green, let the last car clear the far side of the junction.
  for(const v of this.all){
   if(Math.abs(v.z-z)>18||v.idx)continue
   const ahead=(lane-v.x)*v.direction
   if(ahead>-(v.transit?6.3:3.1)&&ahead<(v.transit?8:5)+v.speed*2.1)return false
  }
  if(remaining<=0)this.walkUntil.set(j.id,this.time+27)
  return true
 }
 private priority=new Map<number,{start:number;last:number;main:boolean}>()
 private zones:Crossing[]=[]
 private byJunction=new Map<number,Crossing>()
 constructor(private city:City){
  const rnd=rng(86497)
  for(const [idx,r] of city.data.roads.slice(0,6).entries()){
   if(!idx)continue
   const j=nearestLight(city,sideX(r.xy,0))
   const zone:Crossing={idx,center:j.x,level:city.center(j.x),halfX:r.w/2+5.6,halfZ:21.7,
    reserve:false,main:false,side:false,redMain:true,redSide:true}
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
  for(const lane of this.lanes){
   if(lane.idx!==0||lane.number!==3)continue
   const dir=lane.dir,platforms=stops(city,dir)
   for(const [i,v] of lane.cars.entries()){
    if(i%6!==(dir===1?5:2))continue
    v.kind=BUS;v.tint=0x1758c8
    v.desired=Math.min(v.desired,11.8)
    v.transit=service(platforms,v.coord,dir)
   }
  }
  this.main=this.all.filter(v=>!v.idx)
  // Give crossing vehicles time to leave the first intersection before
  // a player can reach it, even with the fastest sedan and no menu delay.
  const entry={x:1488,z:city.lane(1488),yaw:city.avenueYaw(1488),speed:0}
  for(let i=0;i<142;i++)this.advance(.074,1e4,i>=65?entry:undefined,i>=65)
 }
 private pose(v:TrafficCar){
  const r=this.city.data.roads[v.idx],s=v.coord,dir=v.direction
  if(v.idx===0){
   v.x=s;v.z=this.city.center(s)+dir*(laneOffset(v.lane)+(v.transit?.curb||0))+v.yield
   v.yaw=this.city.avenueYaw(s,dir<0)
  }else{
   v.x=sideX(r.xy,s)-dir*(.46+(v.lane+.5)*(r.w*.5-.7)/r.lanes);v.z=s
   v.yaw=Math.atan2(-dir*(sideX(r.xy,s+2)-sideX(r.xy,s-2))*.25,-dir)
  }
 }
 aspect(j:Junction,power:number,main:boolean):Signal{
  const normal=signal(j,this.time,power,main)
  if(normal==='dark')return normal
  // Display exactly the same clearance that holds the stop bar. A long
  // queue can still be crossing after the scheduled all-red interval.
  const zone=this.byJunction.get(j.id)
  if(zone&&(main?zone.side:zone.main))return 'stop'
  if(this.time<(this.walkUntil.get(j.id)??0))return main?'stop':'go'
  const active=this.priority.get(j.id)
  if(!active)return normal
  const age=this.time-active.start,absent=this.time-active.last
  if(absent>2.6)return 'stop'
  if(absent>1)return main?'amber':'stop'
  if(active.main||age>2.6)return main?'go':'stop'
  return !main&&age<1.2?'amber':'stop'
 }
 // Negative is dark, zero is a red person, 31 indicates a permissive
 // phase without a fixed end. A priority request can cut a cycle short.
 pedestrian(j:Junction,power:number,along:boolean){
  const parallel=this.aspect(j,power,along)
  if(parallel==='dark')return -1
  if(parallel!=='go'||this.aspect(j,power,!along)!=='stop')return 0
  const left=(this.walkUntil.get(j.id)??0)-this.time
  // Seven seconds of ordinary cross traffic cannot clear the boulevard.
  // Show the green walker only after a full crossing has been reserved.
  if(!along)return Math.max(0,Math.ceil(left))
  if(this.priority.has(j.id))return 31
  return Math.max(1,Math.ceil(17-signalClock(j,this.time)))
 }
 private control(power:number,hero?:Pose & {speed:number},emergency=false,escort?:Pose){
  // Reserve the recovered corridor for a marked service vehicle. Cross
  // traffic receives a clearance phase. Lamps and agents read one aspect.
  for(const j of this.city.junctions){
   const current=this.priority.get(j.id)
   const d=hero?(hero.x-j.x)*Math.sin(hero.yaw):Infinity
   const pair=escort&&escort.x-j.x<87&&escort.x-j.x> -31
   if(j.main&&j.x>=power&&(pair||emergency&&hero&&Math.abs(hero.z-j.z)<19&&Math.abs(Math.sin(hero.yaw))>.8&&d<Math.min(410,90+Math.abs(hero.speed)*8.8)&&d> -47)){
    if(current)current.last=this.time
    else this.priority.set(j.id,{start:this.time,last:this.time,main:signal(j,this.time,power,true)==='go'})
   }else if(current&&this.time-current.last>3.75)this.priority.delete(j.id)
  }
  for(const zone of this.zones){
   zone.main=false;zone.side=false;zone.reserve=false
   // Unpowered controllers alternate passage under a longer clearance
   // interval. Once across the stop bar, finish crossing before yielding.
   const u=(this.time+zone.center*.071+384)%26
   zone.redMain=u>=13.5
   zone.redSide=u<15||u>=24.5
   if(hero&&Math.abs(hero.x-zone.center)<zone.halfX+6&&Math.abs(hero.z-zone.level)<zone.halfZ){
    if(Math.abs(Math.sin(hero.yaw))>.64)zone.main=true
    else zone.side=true
   }
   if(escort&&escort.x-zone.center<91&&escort.x-zone.center> -zone.halfX-6)zone.reserve=zone.main=true
   if(hero&&emergency&&Math.abs(hero.z-zone.level)<22){
    const meters=(hero.x-zone.center)*Math.sin(hero.yaw)
    if(meters>0&&meters<Math.min(418,88+Math.abs(hero.speed)*8.95))zone.reserve=zone.main=true
   }
  }
  for(const lane of this.lanes){
   for(const stop of lane.stops){
    const zone=stop.zone
    if(!zone||lane.idx&&zone.side||!lane.idx&&zone.main)continue
    const end=(lane.idx?zone.level:zone.center)+(lane.idx?zone.halfZ:zone.halfX)*lane.dir
    for(const v of lane.cars){
     const extent=v.transit?3.39:0
     if((v.coord-stop.at)*lane.dir<=-2.85-extent||(end-v.coord)*lane.dir< -extent)continue
     if(lane.idx)zone.side=true
     else zone.main=true
     break
    }
   }
  }
  // Resolve all occupancy first, independent of lane iteration order.
  for(const lane of this.lanes)for(const stop of lane.stops)stop.state=this.aspect(stop.j,power,!lane.idx)
 }
 advance(dt:number,power:number,hero?:Pose & {speed:number},emergency=false,
   walker?:Pose,pace=0,parked?:ReadonlyArray<Pose & {kind:number;speed?:number}>,escort?:Pose){
  this.time+=dt;this.honk=Math.max(0,this.honk-dt)
  this.collisionWait=Math.max(0,this.collisionWait-dt)
  this.control(power,hero,emergency,escort)
  const rider=hero?hero.z-this.city.center(hero.x):0
  const lengthMargin=Math.max(0,((hero as Partial<Drive>|undefined)?.spec?.l??4.6)-4.6)*.5
  this.merging.length=0
  for(const v of this.main)if(Math.abs(v.yield)>.001)this.merging.push(v)
  for(const lane of this.lanes){
   const dir=lane.dir
   lane.cars.sort((a,b)=>(b.coord-a.coord)*dir)
   const period=lane.max-lane.min
   // Distances are periodic. Distant vehicles must keep their headway
   // too, or they will re-enter the visible area inside one another.
   let previous=lane.cars[lane.cars.length-1]
   let ahead=previous.coord+period*dir
   for(const v of lane.cars){
    const extra=v.transit?3.39:0
    const d=(ahead-v.coord)*dir-(VEHICLES[v.kind].l+VEHICLES[previous.kind].l)*.5-1.41
    if(d<0)v.coord+=d*dir
    let target=Math.min(v.desired,Math.max(0,previous.speed*.86+(d-2.32)*.81))
    let maxStep=Math.max(0,d)
    if(v.transit){
     const opened=v.transit.doors>.09
     const pull=busLimit(v.transit,v.coord,dir,dt,period)
     if(opened!==(v.transit.doors>.09))this.onBusDoor(v,!opened)
     maxStep=Math.min(maxStep,pull)
     target=Math.min(target,Math.sqrt(5*pull))
    }
    for(const {at,zone,state,j} of lane.stops){
     const approach=(at-v.coord)*dir-(3+extra)
     if(approach<-.005||approach>46)continue
     const blinking=state==='dark'
     const held=zone&&(v.idx?zone.main:zone.side)
     const caution=zone&&(v.idx?zone.redSide:!zone.reserve&&zone.redMain)
     const isRed=(!lane.idx&&this.time<(this.walkUntil.get(j.id)??0))||held||(blinking?caution:state==='stop'||state==='amber'&&approach>9)
     if(isRed){
      target=Math.min(target,Math.sqrt(8.8*Math.max(0,approach)))
      maxStep=Math.min(maxStep,Math.max(0,approach))
     }else if(blinking && approach<16)target=Math.min(target,v.idx?5.3:9.8)
    }
    v.slow=Math.max(0,v.slow-dt)
    let evade=0
    if(hero && Math.abs(v.x-hero.x)<112 && Math.abs(v.z-hero.z)<55){
     const f=-(hero.x-v.x)*Math.sin(v.yaw)-(hero.z-v.z)*Math.cos(v.yaw)
     const lat=(hero.x-v.x)*Math.cos(v.yaw)-(hero.z-v.z)*Math.sin(v.yaw)
     if(f>0&&f<26&&Math.abs(lat)<2.25){
      target=Math.min(target,Math.sqrt(Math.max(0,f-5.8-extra-lengthMargin)*8.6))
      maxStep=Math.min(maxStep,Math.max(0,f-4.85-extra-lengthMargin))
     }
     if(!v.transit && f<6 && f>-(this.honk>0||emergency?96:44) && !v.idx && Math.cos(v.yaw-hero.yaw)>.56 &&
       (this.honk>0||emergency||hero.speed>v.speed+3||v.swerve>0)){
      const lat0=rider-laneOffset(v.lane)*dir
      if(Math.abs(lat0)<(emergency?2.82:2.37)){
       let preferred=v.lane===0?1:v.lane===3?-1:lat0*dir>0?-1:1
       if(Math.abs(v.yield)>.43)preferred=Math.sign(v.yield)*dir
       for(const sign of [preferred,-preferred]){
        if(v.lane+sign>3||v.lane+sign<0)continue
        const delta=sign*dir*3.33
        if(Math.abs(lat0-delta)<2.12||delta*v.yield<-.52)continue
        const finish=dir*laneOffset(v.lane)+delta
        // The gap must also exist a second from now. A stationary bus
        // a few metres ahead in the next lane is not an available gap.
        let occupied=false
        for(const o of this.main){
         if(o===v||o.direction!==dir||Math.abs(o.x-v.x)>43)continue
         const lateral=laneZ(o)-finish,to=dir*laneOffset(o.lane)+(o.intent||0)-finish
         if(lateral*to>0&&Math.min(Math.abs(lateral),Math.abs(to))>2.44)continue
         const gap=(o.x-v.x)*dir,pass=gap+(o.speed-v.speed)*1.28
         const length=(VEHICLES[v.kind].l+VEHICLES[o.kind].l)*.5
         if(gap*pass<=0||Math.min(Math.abs(gap),Math.abs(pass))<length+2.07){
          occupied=true;break
         }
        }
        if(!occupied){evade=delta;v.swerve=1.22;break}
       }
      }
     }
    }
    // Estimate where a walking player will be as we reach the crossing.
    // Keep physical bumper clearance even if someone steps out suddenly.
    if(walker&&Math.abs(v.x-walker.x)<41&&Math.abs(v.z-walker.z)<41){
     const x=walker.x-v.x,z=walker.z-v.z,si=Math.sin(v.yaw),co=Math.cos(v.yaw)
     const along=-x*si-z*co,lateral=x*co-z*si
     const offset=along-VEHICLES[v.kind].l*.5
     const projected=lateral+Math.sin(v.yaw-walker.yaw)*pace*clamp(offset/(v.speed+1),0,1.25)
     const shoulder=VEHICLES[v.kind].w*.5
     if(along>0&&(Math.abs(lateral)<shoulder+.69||Math.abs(projected)<shoulder+.78)){
      target=Math.min(target,Math.sqrt(Math.max(0,offset-1.36)*8.4))
      maxStep=Math.min(maxStep,Math.max(0,offset-.84))
     }
    }
    if(parked)for(const p of parked){
     const dx=p.x-v.x,dz=p.z-v.z
     if(Math.abs(dx)>36||Math.abs(dz)>36)continue
     const lat=dx*Math.cos(v.yaw)-dz*Math.sin(v.yaw)
     const dist=-(dx*Math.sin(v.yaw)+dz*Math.cos(v.yaw))
     if(!v.idx&&Math.abs(v.yield)>.02&&p.speed!==undefined&&dist<8){
      // A displaced civilian waits for both vehicles to pass before
      // merging. Do not move through a van alongside in the original lane.
      const side=p.z-this.city.center(p.x)-dir*laneOffset(v.lane)
      const close=p.speed-v.speed
      if(Math.abs(side)<2.67&&dist> -Math.max(10,close*1.44+8.5)&&Math.cos(v.yaw-p.yaw)>.71){
       v.swerve=Math.max(v.swerve,.22)
       if(!evade)evade=v.intent||v.yield
      }
     }
     if(dist<0)continue
     const pv=VEHICLES[p.kind],ov=VEHICLES[v.kind]
     const u=Math.abs(Math.sin(p.yaw-v.yaw)),w=Math.abs(Math.cos(p.yaw-v.yaw))
     if(Math.abs(lat)<(pv.l*u+pv.w*w+ov.w)*.5+.27){
      const edge=dist-(ov.l+pv.l*w+pv.w*u)*.5
      const speed=Math.max(0,(p.speed||0)*Math.cos(p.yaw-v.yaw))
      target=Math.min(target,Math.sqrt(speed*speed+Math.max(0,edge-1.05)*8.9))
      maxStep=Math.min(maxStep,Math.max(0,edge-.57))
     }
    }
    v.swerve=Math.max(0,v.swerve-dt)
    if(v.swerve<=0||evade)v.intent=evade
    if(!v.idx){
     const current=laneZ(v)
     const change=clamp((v.intent||0)-v.yield,-dt*2.5,dt*2.5)
     const future=current+change
     const others=Math.abs(v.yield)>.001||change?this.main:this.merging
     let clear=true
     for(const o of others){
      if(o===v||o.direction!==dir||o.lane===v.lane)continue
      const dx=(o.coord-v.coord)*dir
      if(dx< -12||dx>44)continue
      const near=laneZ(o)
      const now=Math.abs(near-current),next=Math.abs(near-future)
      const width=(VEHICLES[o.kind].w+VEHICLES[v.kind].w)*.5+.31
      if(Math.min(now,next)>=width)continue
      const length=(VEHICLES[v.kind].l+VEHICLES[o.kind].l)*.5
      if(next<now&&Math.abs(dx)<length+1.65){
       clear=false
       if(now>=width)continue
      }
      // Both the displaced car and vehicles that were already in the
      // destination lane need to follow the new leader until it returns.
      if(dx<=0||now>=width&&next>=now)continue
      const free=Math.max(0,dx-length-1.32)
      target=Math.min(target,Math.max(0,o.speed*.97+free*.89))
      maxStep=Math.min(maxStep,free)
     }
     if(clear&&change&&hero&&Math.abs(hero.x-v.x)<46&&Math.cos(hero.yaw-v.yaw)>.67){
      // The space in the car's original lane may now belong to the
      // driver it yielded to. Recheck a returning merge, even when a
      // third car has occupied the adjacent lane since the manoeuvre.
      const gap=dir*(v.x-hero.x),closing=hero.speed-v.speed
      const joining=dir*laneOffset(v.lane)+(v.intent||0)
      const crowding=Math.abs(rider-joining)<2.51&&Math.abs(rider-future)<Math.abs(rider-current)
      if(crowding&&gap<7.6+Math.max(0,closing)*1.65&&gap> -7.4+Math.min(0,closing)*1.12)clear=false
     }
     if(clear&&change&&parked){
      for(const o of parked){
       if(Math.abs(o.x-v.x)>10||Math.abs(o.z-v.z)>6)continue
       const side=o.z-this.city.center(o.x)
       if(Math.abs(side-future)>=Math.abs(side-current))continue
       const u=Math.abs(Math.sin(o.yaw-v.yaw)),w=Math.abs(Math.cos(o.yaw-v.yaw))
       const pv=VEHICLES[o.kind],ov=VEHICLES[v.kind]
       if(Math.abs(side-future)<(pv.l*u+pv.w*w+ov.w)*.5+.27&&
        Math.abs(o.x-v.x)<(pv.l*w+pv.w*u+ov.l)*.5+1.45){clear=false;break}
      }
     }
     if(clear&&change){
      if(!v.yield)this.merging.push(v)
      v.yield+=change
     }
    }
    if(v.slow>0)target=Math.min(target,2)
    v.stop=target<v.speed-1||target<1
    v.speed+=clamp(target-v.speed,-dt*5.3,dt*(v.transit?1.78:2.9))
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
  let strongest=0
  for(const v of this.all){
   if(Math.abs(car.x-v.x)>11.6||Math.abs(car.z-v.z)>11.6)continue
   const hit=carOverlap(car,kind,v,v.kind)
   if(!hit)continue
   const {nx,nz,gap}=hit
   const rel=(car.snap[8]+Math.sin(v.yaw)*v.speed)*nx+(car.snap[10]+Math.cos(v.yaw)*v.speed)*nz
   const dv=car.separate(nx,nz,gap,rel)
   if(dv>strongest)strongest=dv
   if(dv>1.7&&Math.cos(car.yaw-v.yaw)<.54)v.slow=.35
  }
  // Suppress repeated feedback, never the collision constraint itself.
  if(this.collisionWait>0)return 0
  if(strongest>2)this.collisionWait=.19
  return strongest
 }
 // On reload the ordinary morning traffic gets a fresh seed. Reinsert the
 // passenger's bus on the saved lane after making room for its full body.
 resumeBus(dir:number,coord:number,next:number,curb:number,dwell:number,speed:number){
  const v=this.main.find(v=>v.direction===dir&&v.transit)
  if(!v?.transit||!v.transit.stops[next])return null
  this.clear(coord,this.city.lane(coord,3,dir<0)+dir*curb,11.8)
  v.coord=coord;v.speed=dwell?0:speed;v.stop=!!dwell;v.slow=v.yield=v.swerve=v.intent=0
  Object.assign(v.transit,{next,curb,dwell,serving:dwell>0,doors:doorPosition(dwell)})
  this.pose(v)
  return v
 }
 clear(x:number,z:number,r=13){
  for(const v of this.all)if(Math.hypot(x-v.x,z-v.z)<r+(v.transit?3.4:0)){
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
   if(v.transit)v.transit=service(v.transit.stops,v.coord,v.direction)
   v.yield=0;v.swerve=0;v.intent=0;v.speed=v.desired
   this.pose(v)
  }
 }
}
export type Walker=Pose & {journey?:Journey;home:number;held:number;serial:number;look:string;pair?:number;pace:number;type:number;speed:number;stride:number;animation:number;scale:number;outfit:number;pause:number;anchor:number;side:number;dir:number;free:boolean}
function height(look:string,seed:number){
 return (['office','market','cafe','host','doha','rival'].includes(look)?.898:.946)+seed*.066
}
export class FootTraffic {
 people:Walker[]=[]
 readonly crossings:ReturnType<typeof walkways>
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
  for(const [i,v] of this.people.entries()){
   const nearby=new Set<string>()
   for(const p of plazas)if(dist(v,p)<34){nearby.add(face(p.first));nearby.add(face(p.second))}
   for(const p of assignments)if(dist(v,p)<34)nearby.add(face(p.look))
   for(let j=0;j<i;j++){
    const other=this.people[j]
    if(Math.abs(other.x-v.x)<30&&dist(other,v)<30)nearby.add(face(other.look))
   }
   if(!nearby.has(face(v.look)))continue
   for(let j=1;j<commuters.length;j++){
    const look=commuters[(i+j)%commuters.length]
    if(nearby.has(face(look)))continue
    v.look=look;v.scale=height(look,v.stride)
    if(v.speed>2)v.speed=1.36
    break
   }
  }
  this.crossings=walkways(city)
  const travellers=['office','coat','host','pack','leather','cafe','market','elder']
  for(const [i,road] of this.crossings.entries())for(const lane of road.lanes){
   const side=lane<road.x?-1:1
   const v=this.add({x:lane,z:road.z+17.85*side},side,true)
   v.journey={road,lane,leg:'wait',turn:side,since:2,offset:0}
   v.look=travellers[(3*i+(side>0?1:0))%travellers.length]
   v.scale=height(v.look,v.stride);v.yaw=side>0?0:Math.PI
   v.speed=1.49+v.stride*.22;v.pace=0;v.pause=1
  }
  for(const [i,place] of plazas.entries()){
   const friends=[{x:place.x-.46,z:place.z-.59},{x:place.x+.46,z:place.z+.59}]
   if(friends.some(p=>city.blocked(p.x,p.z,.39)||city.onRoad(p.x,p.z,.3)))continue
   for(const [j,p] of friends.entries()){
    const v=this.add(p,-1,false)
    v.look=j===0?place.first:place.second
    v.pair=i*2+j
    v.yaw=Math.atan2(p.x-friends[1-j].x,p.z-friends[1-j].z)
    v.scale=height(v.look,v.stride)
   }
  }
 }
 add(p:Point,sign:number,walk:boolean){
  const {x,z}=p,dir=this.rand()<.5?1:-1,type=this.rand()<.1?2:this.rand()>.5?0:1
  const serial=this.people.length,look=commuters[(serial+(sign<0?0:7))%commuters.length]
  const v:Walker={serial,held:0,home:z-this.city.center(x),look,pace:walk?1:0,x,z,yaw:walk?-dir*Math.PI/2:(sign>0?0:Math.PI)+(this.rand()-.5),type,speed:1.13+this.rand()*.55,
   stride:this.rand(),animation:0,scale:(type===1?.91:.98)+this.rand()*.098,outfit:~~(this.rand()*9),pause:walk?0:99999,anchor:x,side:sign,dir,free:walk}
  if(look==='pack'&&walk&&serial%2)v.speed=2.32
  if(!look.startsWith('npc_'))v.scale=height(look,v.stride)
  this.people.push(v)
  return v
 }
 private active:Walker[]=[]
 step(dt:number,hero:Point,traffic?:Traffic,power=Infinity,allow=true){
  const seen=this.active
  seen.length=0
  for(const p of this.people){
   const near=Math.abs(p.x-hero.x)<124&&Math.abs(p.z-hero.z)<124
   if(!near&&p.journey?.leg!=='cross')continue
   if(p.journey&&traffic)crossStep(p,dt,traffic,power,hero,allow&&near&&Math.abs(hero.x-p.x)<78,this.city)
   if(near)seen.push(p)
  }
  // A player waiting by the tactile strip can call an empty crossing.
  if(allow&&traffic)for(const r of this.crossings){
   if(Math.abs(hero.x-r.x)>2.5)continue
   const curb=Math.abs(hero.z-r.z)
   if(curb>=16.9&&curb<=20.7)traffic.beginWalk(r.j,power,hero.x,r.z)
  }
  // Only compare nearby neighbours, including people waiting at the curb.
  seen.sort((a,b)=>a.x-b.x)
  let start=0
  for(const p of seen){
   if(!p.free||p.journey)continue
   p.pause-=dt
   const gap=dist(p,hero),ahead=(hero.x-p.x)*p.dir>0
   while(start<seen.length&&seen[start].x<p.x-3.8)start++
   let offset=0,limit=1,best=0
   const centre=this.city.center(p.x)+p.home
   for(let i=start;i<seen.length;i++){
    const q=seen[i]
    if(q.x>p.x+3.8)break
    if(q===p||Math.abs(q.z-p.z)>2.1)continue
    const along=(q.x-p.x)*p.dir
    if(along<-.56)continue
    // Predict opposing traffic farther ahead than a slower person in
    // the same direction. Both head-on travellers keep to their right.
    const opposite=q.free&&!q.journey&&q.dir!==p.dir&&q.pace>.3
    const room=opposite?3.75:2.45
    if(along>room)continue
    const lateral=q.z-centre
    const sign=Math.abs(lateral)>.17?-Math.sign(lateral):p.dir
    const width=opposite?.91:.94
    const shift=sign*Math.max(0,width-Math.abs(lateral))
    const effort=clamp((room-along)/(room-1.12),0,1)*clamp((along+.56)/.6,0,1)
    if(Math.abs(shift)*effort>best){
     best=Math.abs(shift)*effort
     offset=shift*effort
    }
    if(along>0&&Math.abs(q.z-p.z)<.7)
     limit=Math.min(limit,clamp((along-.64)/.86,0,1))
   }
   const target=p.pause>0?0:Math.min(limit,ahead?clamp((gap-.86)/1.4,0,1):1)
   p.pace=lerp(p.pace,target,1-Math.exp(-dt*8))
   p.yaw=wrap(p.yaw+wrap(-p.dir*Math.PI/2-p.yaw)*Math.min(1,dt*6))
   if(p.pause>0)continue
   const dx=p.speed*p.pace*dt*p.dir,x=p.x+dx,baseline=this.city.center(x)+p.home
   const dz=clamp((baseline+offset-p.z)*3.6,-.92,.92)*dt
   const blocked=(z:number)=>this.city.blocked(x,z,.36)||this.city.onRoad(x,z,.31)
   let z=p.z+dz
   if(offset&&blocked(z)){
    const alt=p.z+clamp((baseline-offset-p.z)*3.6,-.92,.92)*dt
    if(!blocked(alt))z=alt
   }
   p.held=limit<.03&&Math.abs(z-p.z)<dt*.06?p.held+dt:0
   if(Math.abs(x-p.anchor)>48||blocked(z)||ahead&&gap<1.08||p.held>1.25){
    p.dir*=-1;p.pause=.77+this.rand()*2.2;p.held=0
   }else{
    const dz=z-p.z
    if(Math.abs(dx)>.0001){
     const look=clamp(Math.atan2(dz,Math.abs(dx)),-.55,.55)
     p.yaw=wrap(p.yaw-look*p.dir*Math.min(1,dt*6))
    }
    p.x=x;p.z=z;p.stride+=Math.hypot(dx,dz)/1.44
   }
  }
 }
}
