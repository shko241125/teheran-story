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
 constructor(){
  const root=this.root=cache.get(HARU.id)!.scene.clone(true)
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
   const leaf=root.getObjectByName('leaf_'+ix+'_'+k)!
   this.doors.push({leaf,origin:leaf.position.clone(),span:(k?1:-1)*(ix?.68:.607)})
  }
  root.visible=false
 }
 pose(city:City,v:TrafficCar){
  const {pitch,roll}=city.grade(v.x,v.z,v.yaw),root=this.root
  root.visible=true
  root.position.set(v.x,city.height(v.x,v.z)+.009,v.z)
  root.rotation.set(pitch,v.yaw,roll,'YXZ')
  const u=v.transit!.doors
  for(const wheel of this.wheels)wheel.rotation.x=-v.direction*v.coord/HARU.r
  for(const {leaf,origin,span} of this.doors){
   leaf.position.copy(origin)
   leaf.position.x+=.13*smooth(0,.37,u)
   leaf.position.z+=span*smooth(.21,1,u)
  }
  for(const m of this.brakes)m.emissiveIntensity=v.stop?3.25:.46
 }
}
