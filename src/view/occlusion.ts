import * as T from 'three'
import {CARS} from '../drive'
import {cache,mats,type CarView} from './assets'

// WebGLShadowMap uses the light camera's layer mask whenever it has
// additional layers enabled. Neither player nor rear cameras see this layer.
export const SUN_ONLY=6
const matte=new T.MeshBasicMaterial({side:T.DoubleSide,colorWrite:false,depthWrite:false})
const geometry=(kind:number,part:string)=>{
 const key=CARS[kind].id+'_'+part
 const src=cache.get('shadows')!.scene.getObjectByName(key)
 if(!(src instanceof T.Mesh))throw Error('missing shadow hull '+key)
 return src.geometry as T.BufferGeometry
}

export function carShade(car:CarView){
 if(car.visual.userData.roadModel)return
 mats(car.visual,o=>o.castShadow=false)
 const attach=(target:T.Object3D,key:string)=>{
  const shape=new T.Mesh(geometry(car.kind,key),matte)
  shape.castShadow=true;shape.layers.set(SUN_ONLY)
  shape.name='Shadow '+key
  shape.matrixAutoUpdate=false
  target.add(shape)
 }
 attach(car.visual.getObjectByName('Body')!,'Body')
 attach(car.door!,'door_L');attach(car.rightDoor!,'door_R')
 for(let i=0;i<car.wheels.length;i++)attach(car.wheels[i],i%2===0?'wheel_FL':'wheel_FR')
}
export function trafficShade(kind:number,mesh:T.InstancedMesh){
 const hull=new T.InstancedMesh(geometry(kind,'closed'),matte,mesh.instanceMatrix.count)
 hull.name='Closed car silhouette'
 hull.layers.set(SUN_ONLY)
 hull.castShadow=true
 hull.frustumCulled=false
 hull.instanceMatrix=mesh.instanceMatrix
 hull.count=0
 mesh.castShadow=false
 return hull
}
