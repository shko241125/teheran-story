import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {cache} from './assets'
import {isCab} from './citycars'
import type {TrafficCar} from '../traffic'

// The unmodified GLBs have many paint and trim primitives. Batch the solid
// colours on traffic-only copies, keeping the four wheel pivots independent.
const tint=new T.Color(),spin=new T.Matrix4(),hub=new T.Matrix4()
const batches=new WeakMap<T.Object3D,Map<string,T.BufferGeometry>>()
function geometry(root:T.Object3D){
 const previous=batches.get(root)
 if(previous)return previous
 root.updateMatrixWorld(true)
 const parts=new Map<string,T.BufferGeometry[]>()
 root.traverse(o=>{
  if(!(o instanceof T.Mesh))return
  const mat=o.material as T.MeshStandardMaterial
  let pivot:T.Object3D|null=o
  while(pivot&&!pivot.name.startsWith('wheel_'))pivot=pivot.parent
  const name=pivot?.name??(['Paint','Window','Brake'].includes(mat.name)?mat.name:'trim')
  const g=o.geometry.clone().applyMatrix4(o.matrixWorld)
  if(pivot)g.translate(-pivot.position.x,-pivot.position.y,-pivot.position.z)
  const {position:p,color:c}=g.attributes
  const rgb=new Float32Array(p.count*3)
  for(let i=0;i<p.count;i++){
   if(c)tint.fromBufferAttribute(c,i)
   else tint.setRGB(1,1,1)
   if(name!=='Paint')tint.multiply(mat.color)
   tint.toArray(rgb,i*3)
  }
  for(const key in g.attributes)if(key!=='position'&&key!=='normal')g.deleteAttribute(key)
  g.setAttribute('color',new T.BufferAttribute(rgb,3))
  if(!parts.has(name))parts.set(name,[])
  parts.get(name)!.push(g)
 })
 const merged=new Map<string,T.BufferGeometry>()
 for(const [key,list] of parts)merged.set(key,mergeGeometries(list))
 batches.set(root,merged)
 return merged
}

class Batch {
 private parts:{name:string,mesh:T.InstancedMesh,pivot?:T.Vector3}[]=[]
 private count=0
 constructor(parent:T.Object3D,src:T.Object3D,private capacity:number){
  for(const [name,g] of geometry(src)){
   const glass=name==='Window'
   const m=new T.MeshStandardMaterial({vertexColors:true,roughness:glass?.12:.42,metalness:.2,
    transparent:glass,opacity:glass?.59:1,depthWrite:!glass})
   const mesh=new T.InstancedMesh(g,m,capacity)
   mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
   mesh.count=0;mesh.frustumCulled=false;mesh.receiveShadow=true
   if(name==='Paint'||name==='Brake')mesh.setColorAt(0,tint)
   parent.add(mesh)
   this.parts.push({mesh,name,pivot:name.startsWith('wheel_')?src.getObjectByName(name)!.position:undefined})
  }
 }
 add(matrix:T.Matrix4,car:TrafficCar,paint:number){
  if(this.count>=this.capacity)return false
  for(const {mesh,pivot,name} of this.parts){
   if(pivot){
    spin.makeRotationX(-car.direction*car.coord/pivot.y)
    spin.setPosition(pivot)
    mesh.setMatrixAt(this.count,hub.multiplyMatrices(matrix,spin))
   }else mesh.setMatrixAt(this.count,matrix)
   if(name==='Paint')mesh.setColorAt(this.count,tint.setHex(paint))
   if(name==='Brake')mesh.setColorAt(this.count,tint.setScalar(car.stop?3:1))
  }
  this.count++
  return true
 }
 flush(){
  for(const {mesh} of this.parts){
   mesh.visible=this.count>0
   mesh.count=this.count
   if(this.count){
    mesh.instanceMatrix.needsUpdate=true
    if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true
   }
  }
  this.count=0
 }
}

export class RoadFleet{
 private variants=new WeakMap<TrafficCar,string>()
 private batches=new Map<string,Batch>()
 constructor(private parent:T.Object3D,cars:TrafficCar[]){
  // Keep each vehicle in the simulation's original collision class.
  const choices=[['hatch'],['sport','sedan','suv','sedan','patrol','sport'],['truck','van']]
  const next=[0,0,0]
  for(const car of cars){
   if(car.transit)continue
   const group=choices[car.kind]
   this.variants.set(car,isCab(car)?'taxi':group[next[car.kind]++%group.length])
  }
 }
 variant(car:TrafficCar){return this.variants.get(car)??'bus'}
 insert(matrix:T.Matrix4,car:TrafficCar,distanceSq:number,limit:number){
  if(distanceSq>limit*limit)return false
  const id=this.variants.get(car)!
  if(!this.batches.has(id))this.batches.set(id,new Batch(this.parent,cache.get(id)!.scene,40))
  return this.batches.get(id)!.add(matrix,car,id==='taxi'?0xff8832:id==='patrol'?0xf4f7ff:car.tint)
 }
 flush(){for(const batch of this.batches.values())batch.flush()}
}
