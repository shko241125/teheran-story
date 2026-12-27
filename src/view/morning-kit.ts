import * as T from 'three'
import type {GLTF} from 'three/addons/loaders/GLTFLoader.js'

// The morning scene supplies the cup geometry and six extra performances.
// Rebind by name so an exported joint order cannot change which hand holds
// a cup. Never animate or change the visibility of the cached showroom rig.
export function morningKit(root:T.Object3D,source:GLTF){
 const props=['CoffeeL','CoffeeR'].map(name=>{
  const template=source.scene.getObjectByName(name) as T.SkinnedMesh
  const cup=template.clone()
  const bones=template.skeleton.bones.map(joint=>{
   const bone=root.getObjectByName(joint.name)
   if(!(bone instanceof T.Bone))throw Error('Missing morning joint '+joint.name)
   return bone
  })
  cup.bind(new T.Skeleton(bones,template.skeleton.boneInverses),template.bindMatrix)
  cup.castShadow=cup.receiveShadow=true
  cup.visible=cup.frustumCulled=false
  root.add(cup)
  return cup
 })
 return props
}
