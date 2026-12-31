import {readFile} from 'node:fs/promises'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js'

/** Inspect the shipped model and clips without a DOM or image decoder.
 * Keep the original binary geometry, animation samplers and inverse binds.
 */
export async function readRig(id:string,clipName?:string,geometry=true,materialNames=false){
 const bytes=await readFile('public/models/'+id+'.glb')
 return parseRig(bytes,clipName,geometry,materialNames)
}
export function parseRig(bytes:Buffer,clipName?:string,geometry=true,materialNames=false){
 const size=bytes.readUInt32LE(12),doc=JSON.parse(bytes.toString('utf8',20,20+size))
 if(geometry){
  if(materialNames)doc.materials=doc.materials.map(({name}:{name:string})=>({name}))
  else for(const mesh of doc.meshes)for(const p of mesh.primitives)delete p.material
 }else{
  for(const node of doc.nodes){delete node.mesh;delete node.skin}
  delete doc.meshes;delete doc.skins
 }
 if(!materialNames)delete doc.materials
 delete doc.textures;delete doc.images
 if(clipName)doc.animations=doc.animations.filter((clip:{name:string})=>clip.name===clipName)
 const chunk=Buffer.from(JSON.stringify(doc))
 const pad=Buffer.alloc((4-chunk.length%4)%4,32)
 const data=Buffer.concat([bytes.subarray(0,20),chunk,pad,bytes.subarray(20+size)])
 data.writeUInt32LE(data.length,8);data.writeUInt32LE(chunk.length+pad.length,12)
 return new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(Uint8Array.from(data).buffer,'')
}
