import * as T from 'three'
import {cache,mats} from './assets'
import type {City} from '../city'
import {smooth} from '../math'
import type {TrafficCar} from '../traffic'
import {HARU} from '../transit'

/** Reused close-range bus rig. Outward motion clears the body before
 * the doors run along the two tracks. Wheel angles use longitudinal travel. */
export class BusView {
 readonly root:T.Object3D
 private wheels:T.Object3D[]=[]
 private doors:{leaf:T.Object3D;origin:T.Vector3;span:number}[]=[]
 private brakes:T.MeshStandardMaterial[]=[]
 constructor(rig:string=HARU.id){
  const root=this.root=cache.get(rig)!.scene.clone(true)
  mats(root,(o,m)=>{
   o.castShadow=true;o.receiveShadow=true
   if(m.name==='Brake'){
    const copy=m.clone()
    this.brakes.push(copy);o.material=copy
   }
   if(m.name==='Paint')m.envMapIntensity=1.2
   if(m.name==='Graphics')m.map!.anisotropy=4
  })
  for(const corner of ['FL','FR','RL','RR'])this.wheels.push(root.getObjectByName('wheel_'+corner)!)
  for(let ix=0;ix<2;ix++)for(let k=0;k<2;k++){
   const leaf=root.getObjectByName('leaf_'+ix+'_'+k)
   if(!leaf)continue
   this.doors.push({leaf,origin:leaf.position.clone(),span:(k?1:-1)*(ix?.68:.607)})
  }
  root.visible=false
 }
 pose(city:City,v:TrafficCar){
  this.stage(city,v.x,v.z,v.yaw,v.direction*v.coord,v.transit!.doors,v.stop)
 }
 stage(city:City,x:number,z:number,yaw:number,distance:number,u:number,brake:boolean){
  const {pitch,roll}=city.grade(x,z,yaw),root=this.root
  root.visible=true
  root.position.set(x,city.height(x,z)+.009,z)
  root.rotation.set(pitch,yaw,roll,'YXZ')
  for(const wheel of this.wheels)wheel.rotation.x=-distance/HARU.r
  for(const {leaf,origin,span} of this.doors){
   leaf.position.copy(origin)
   leaf.position.x+=.13*smooth(0,.37,u)
   leaf.position.z+=span*smooth(.21,1,u)
  }
  for(const m of this.brakes)m.emissiveIntensity=brake?3.25:.46
 }
}
