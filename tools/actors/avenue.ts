// Bake one distant mesh per uploaded character and the game's licensed
// gestures into the same 52-joint rig. No GCD bodies are shipped or rendered.
import {mkdir,writeFile,rename} from 'node:fs/promises'
import {strict as assert} from 'node:assert'
import {NodeIO,Logger,Verbosity} from '@gltf-transform/core'
import {prune,unpartition} from '@gltf-transform/functions'
import {MeshoptSimplifier} from 'meshoptimizer'
import sharp from 'sharp'
import {parseRig,readRig} from '../read-rig'
import {jointName,pedestrians,prepareRoadAsset} from '../../src/view/road-pack'
import {gesture} from '../../src/view/performance'

const cues=['salute','laughing','shrugging','two_hand_wave','clapping','cheering','excited',
 'waving','formal_bow','thumbs_up','acknowledging','head_nod_yes','pointing_forward','thankful']
const io=new NodeIO()
const load=(id:string)=>io.read('public/models/ro/'+id+'.glb')

async function distant(id:string){
 const src=await load(id)
 const pos:number[]=[],normal:number[]=[],color:number[]=[],bone:number[]=[],weight:number[]=[],index:number[]=[]
 const textures=new Map()
 for(const mesh of src.getRoot().listMeshes())for(const part of mesh.listPrimitives()){
  const mat=part.getMaterial()!
  if(['teeth','eyes'].includes(mat.getName()))continue
  const texture=mat.getBaseColorTexture()!
  if(!textures.has(texture))textures.set(texture,await sharp(texture.getImage()!).removeAlpha().raw().toBuffer({resolveWithObject:true}))
  const {data,info:{width,height}}=textures.get(texture)
  const attr=(key:string)=>part.getAttribute(key)!
  const positions=attr('POSITION').getArray() as Float32Array
  const original=part.getIndices()!.getArray()!
  const [tri]=MeshoptSimplifier.simplify(new Uint32Array(original),positions,3,
   Math.max(12,Math.floor(original.length*.105/3))*3,.028,['Permissive','Prune','RegularizeLight'])
  const visited=new Map<number,number>()
  for(const v of tri){
   if(!visited.has(v)){
    visited.set(v,pos.length/3)
    pos.push(...attr('POSITION').getElement(v,[]))
    normal.push(...attr('NORMAL').getElement(v,[]))
    bone.push(...attr('JOINTS_0').getElement(v,[]))
    weight.push(...attr('WEIGHTS_0').getElement(v,[]).map(x=>Math.round(x*255)))
    const [u,w]=attr('TEXCOORD_0').getElement(v,[])
    const at=3*(Math.min(width-1,Math.max(0,Math.floor(u*width)))+width*Math.min(height-1,Math.max(0,Math.floor(w*height))))
    const tint=attr('COLOR_0').getElement(v,[])
    for(let k=0;k<3;k++)color.push(Math.round(255*tint[k]*(data[at+k]/255)**2.2))
   }
   index.push(visited.get(v)!)
  }
 }
 return {pos,normal,color,bone,weight,index}
}

export async function bakeCast(bytes:Buffer){
 await MeshoptSimplifier.ready
 const doc=(await load('npc_office_m')).setLogger(new Logger(Verbosity.ERROR))
 const root=doc.getRoot(),skin=root.listSkins()[0],buffer=root.listBuffers()[0]
 const scene=root.listScenes()[0]
 const attribute=(type:string,data:Float32Array|Uint8Array|Uint16Array,normalized=false)=>
  doc.createAccessor().setBuffer(buffer).setType(type).setArray(data).setNormalized(normalized)
 for(const clip of root.listAnimations())clip.dispose()
 for(const node of root.listNodes()){
  if(node.getMesh())node.dispose()
  else node.setName(jointName(node.getName()))
 }
 const material=doc.createMaterial('AvenueDistant').setRoughnessFactor(.87).setMetallicFactor(0)
 for(const id of pedestrians.flat()){
  const {pos,normal,color,bone,weight,index}=await distant(id)
  assert.equal(pos.length,normal.length);assert.equal(pos.length,color.length)
  assert.equal(bone.length,pos.length/3*4);assert.equal(bone.length,weight.length)
  assert.ok(pos.length/3<65536)
  const prim=doc.createPrimitive().setMaterial(material)
   .setAttribute('POSITION',attribute('VEC3',new Float32Array(pos)))
   .setAttribute('NORMAL',attribute('VEC3',new Float32Array(normal)))
   .setAttribute('COLOR_0',attribute('VEC3',new Uint8Array(color),true))
   .setAttribute('JOINTS_0',attribute('VEC4',new Uint8Array(bone)))
   .setAttribute('WEIGHTS_0',attribute('VEC4',new Uint8Array(weight),true))
   .setIndices(attribute('SCALAR',new Uint16Array(index)))
  scene.addChild(doc.createNode('far_'+id).setMesh(doc.createMesh(id).addPrimitive(prim)).setSkin(skin))
  console.log(id,index.length/3,'triangles')
 }
 const src=await parseRig(bytes,undefined,false)
 const target=prepareRoadAsset(await readRig('ro/npc_office_m'),'npc_office_m')
 const nodes=new Map(root.listNodes().map(n=>[n.getName(),n]))
 for(const key of cues){
  const clip=gesture(src,target,key)
  const anim=doc.createAnimation(key)
  for(const track of clip.tracks){
   const [name,kind]=track.name.split('.'),rot=kind==='quaternion'
   assert.ok(nodes.has(name),name)
   const sampler=doc.createAnimationSampler().setInput(attribute('SCALAR',track.times))
    .setOutput(attribute(rot?'VEC4':'VEC3',track.values))
   anim.addSampler(sampler).addChannel(doc.createAnimationChannel().setTargetNode(nodes.get(name)!)
    .setTargetPath(rot?'rotation':'translation').setSampler(sampler))
  }
 }
 await doc.transform(prune(),unpartition())
 const output='public/models/mission/avenue.glb'
 await mkdir('public/models/mission',{recursive:true})
 await writeFile(output+'.tmp',await io.writeBinary(doc))
 await rename(output+'.tmp',output)
}
