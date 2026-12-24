/** Compress the original animated GLBs. Keep the actual animation samples,
 * skeleton and bind matrices intact. Models are readable by EXT_meshopt.
 * node tools/actors/pack-cast.mjs INPUT_DIR OUTPUT_DIR [name1,name2] */
import assert from 'node:assert/strict'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {join} from 'node:path'
import {NodeIO,Logger} from '@gltf-transform/core'
import {EXTMeshoptCompression,ALL_EXTENSIONS} from '@gltf-transform/extensions'
import {dedup,prune,reorder} from '@gltf-transform/functions'
import {MeshoptEncoder as enc,MeshoptDecoder as dec} from 'meshoptimizer'

const [path,out='public/models',ids='minseo,taeseong']=process.argv.slice(2)
await mkdir(out,{recursive:true})
await Promise.all([enc.ready,dec.ready])
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.encoder':enc,'meshopt.decoder':dec})
function catalog(root){
 return {
  nodes:root.listNodes().map(o=>o.getName()).sort(),
  clips:root.listAnimations().map(a=>[a.getName(),a.listChannels().length]),
  skins:root.listSkins().map(s=>s.listJoints().map(j=>j.getName())),
  mats:root.listMaterials().map(m=>m.getName()).sort(),
  textures:root.listTextures().map(t=>t.getSize()),
  parts:root.listMeshes().map(m=>m.listPrimitives().map(p=>{
   for(const attr of ['POSITION','NORMAL','JOINTS_0','WEIGHTS_0','COLOR_0'])assert.ok(p.getAttribute(attr),attr)
   return p.getIndices().getCount()
  }))
 }
}
for(const id of ids.split(',')){
 const data=await readFile(join(path,id+'.glb'))
 const doc=(await io.readBinary(data)).setLogger(new Logger(Logger.Verbosity.WARN))
 const before=catalog(doc.getRoot())
 await doc.transform(reorder({encoder:enc,target:'size',cleanup:false}),dedup({keepUniqueNames:true}),prune({keepAttributes:true,keepLeaves:true}))
 doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({method:EXTMeshoptCompression.EncoderMethod.QUANTIZE})
 const compressed=await io.writeBinary(doc)
 const loaded=(await io.readBinary(compressed)).getRoot()
 assert.deepEqual(catalog(loaded),before)
 for(const [i,track] of doc.getRoot().listAnimations().entries()){
  for(const [j,sampler] of track.listSamplers().entries()){
   const copy=loaded.listAnimations()[i].listSamplers()[j]
   assert.deepEqual(copy.getInput().getArray(),sampler.getInput().getArray())
   assert.deepEqual(copy.getOutput().getArray(),sampler.getOutput().getArray())
  }
 }
 console.log(id,before.parts.flat().reduce((s,v)=>s+v,0)/3,'triangles',data.byteLength,'->',compressed.length)
 await writeFile(join(out,id+'.glb'),compressed)
}
