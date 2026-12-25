/** Compress the three Haru 217 variants and reopen the payloads before release. */
import {readFile,writeFile,mkdir} from 'node:fs/promises'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'
import {NodeIO,Logger} from '@gltf-transform/core'
import {ALL_EXTENSIONS,EXTMeshoptCompression} from '@gltf-transform/extensions'
import {prune,reorder,weld,dedup,quantize} from '@gltf-transform/functions'
import {MeshoptEncoder,MeshoptDecoder} from 'meshoptimizer'
const work=resolve(process.argv[2]||'art/vehicles')
const out=resolve(process.argv[3]||'public/models')
assert.notEqual(out,work)
await mkdir(out,{recursive:true})
await Promise.all([MeshoptEncoder.ready,MeshoptDecoder.ready])
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({
 'meshopt.encoder':MeshoptEncoder,'meshopt.decoder':MeshoptDecoder
})
for(const name of process.argv.includes('--cabin-only')?['haru-cabin']:['haru','haru-low','haru-cabin']){
 const doc=await io.readBinary(await readFile(resolve(work,name+'.glb')))
 doc.setLogger(new Logger(Logger.Verbosity.WARN))
 if(name==='haru-cabin'){
  // Keep the physical metre space for the cabin shader and rig pivots.
  // Round body-space coordinates to a power-of-two grid, within .062 mm.
  for(const mesh of doc.getRoot().listMeshes())for(const p of mesh.listPrimitives()){
   const mat=p.getMaterial().getName()
   if(mat!=='Graphics')p.setAttribute('TEXCOORD_0',null)
   if(!['Trim','Cabin','Seat'].includes(mat))p.setAttribute('COLOR_0',null)
   const a=p.getAttribute('POSITION').getArray()
   for(let i=0;i<a.length;i++)a[i]=Math.round(a[i]*8192)/8192
  }
  await doc.transform(quantize({pattern:/^(NORMAL|COLOR_0)$/,quantizeNormal:12,quantizeColor:12}))
 }
 await doc.transform(prune({keepAttributes:true}),weld({overwrite:true}),
  reorder({encoder:MeshoptEncoder,target:'size',cleanup:false}),dedup({keepUniqueNames:true}),prune({keepAttributes:true}))
 doc.createExtension(EXTMeshoptCompression).setRequired(true)
  .setEncoderOptions({method:EXTMeshoptCompression.EncoderMethod.QUANTIZE})
 const bytes=await io.writeBinary(doc)
 const r=(await io.readBinary(bytes)).getRoot()
 const mats=r.listMaterials().map(m=>m.getName())
 for(const mat of ['Paint','Window','Trim','Graphics','Brake'])assert.ok(mats.includes(mat),mat)
 if(name==='haru-cabin'){
  for(const mat of ['Lamps','Cabin','Sheet','Seat'])assert.ok(mats.includes(mat),mat)
  for(const mat of r.listMaterials()){
   if(['Window','Sheet'].includes(mat.getName())){
    assert.equal(mat.getAlphaMode(),'BLEND')
    assert(mat.getBaseColorFactor()[3]>.19&&mat.getBaseColorFactor()[3]<.43)
   }
  }
 }
 const rig=JSON.parse(await readFile(resolve(work,name+'.json'),'utf8'))
 const points=r.listNodes().map(n=>n.getName())
 assert.deepEqual(Object.keys(rig.triangles).sort(),points.sort())
 assert.equal(r.listTextures().length,1)
 let triangles=0
 for(const p of r.listMeshes().flatMap(m=>m.listPrimitives())){
  const m=p.getMaterial().getName()
  if(m==='Graphics')assert(p.getAttribute('TEXCOORD_0'))
  if(['Trim','Cabin','Seat'].includes(m))assert(p.getAttribute('COLOR_0'),name+' '+m)
  for(const n of p.getAttribute('POSITION').getArray())assert(Number.isFinite(n))
  triangles+=p.getIndices().getCount()/3
 }
 assert(triangles<=(name==='haru-cabin'?72000:name==='haru'?19000:3600))
 console.log(name,triangles,'triangles',bytes.length,'bytes',points.length,'nodes')
 await writeFile(resolve(out,name+'.glb'),bytes)
}
