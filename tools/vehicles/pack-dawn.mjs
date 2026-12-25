/** Pack the articulated street set while preserving local pivots at full precision. */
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
{
 const name='dawn'
 const doc=await io.readBinary(await readFile(resolve(work,name+'.glb')))
 doc.setLogger(new Logger(Logger.Verbosity.WARN))
 {
  // Keep the physical metre space for the rig pivots.
  // Round body-space coordinates to a power-of-two grid, within .062 mm.
  for(const mesh of doc.getRoot().listMeshes())for(const p of mesh.listPrimitives()){
   const mat=p.getMaterial().getName()
   if(mat!=='Graphics')p.setAttribute('TEXCOORD_0',null)
   if(!['Trim','Alloy'].includes(mat))p.setAttribute('COLOR_0',null)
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

 for(const mat of ['Graphics','Alloy','Trim','Light'])assert(mats.includes(mat))
 assert.equal(r.listTextures().length,1)
 const nodes=new Set(r.listNodes().map(n=>n.getName()))
 for(const n of ['Dove','WingL','WingR','FoldL','FoldR','Head','Feet','Bakehouse','Slat','Handle',
  'Cafe','Bicycle','Fork','Front','Rear','PedalL','PedalR','Crank','Bell'])assert(nodes.has(n),n)
 for(const mesh of r.listMeshes())for(const p of mesh.listPrimitives()){
  const mat=p.getMaterial().getName()
  if(mat==='Graphics')assert(p.getAttribute('TEXCOORD_0'))
  if(mat==='Trim'||mat==='Alloy')assert(p.getAttribute('COLOR_0'))
  for(const el of p.getAttribute('POSITION').getArray())assert(Number.isFinite(el))
 }
 console.log(name,nodes.size,'nodes',bytes.length,'bytes')
 await writeFile(resolve(out,name+'.glb'),bytes)
}
