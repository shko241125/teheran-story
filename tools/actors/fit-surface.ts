import {centreJoints} from '../../src/view/han-alignment'
import {releaseYoke} from '../../src/view/han-yoke'
/** Compile the rest-space fit once into the production GLB. The editable
 * base and its authoring pipeline stay intact under public/models. */
import {strict as assert} from 'node:assert'
import {readFile,writeFile} from 'node:fs/promises'
import {NodeIO} from '@gltf-transform/core'
import {ALL_EXTENSIONS,EXTMeshoptCompression} from '@gltf-transform/extensions'
import {MeshoptDecoder,MeshoptEncoder} from 'meshoptimizer'
import {readRig} from '../read-rig'
import {shapeHan} from '../../src/view/han-form'
import type {Mesh} from 'three'

await Promise.all([MeshoptEncoder.ready,MeshoptDecoder.ready])
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({
 'meshopt.decoder':MeshoptDecoder,'meshopt.encoder':MeshoptEncoder
})
const name='isol-han.glb'
const base=await readFile('public/models/'+name)
const doc=await io.readBinary(base)
const root=doc.getRoot()
const prim=root.listMeshes()[0].listPrimitives().find(p=>p.getMaterial()?.getName()==='Han_Atlas')!
const {scene}=await readRig('isol-han')
const source=(scene.getObjectByName('Han_Isol_1') as Mesh).geometry
const fitted=centreJoints(releaseYoke(shapeHan(source)))
assert.equal(source.index!.count,prim.getIndices()!.getCount())
assert(fitted.attributes.position.count<65535)
const columns={
 POSITION:'position',NORMAL:'normal',TEXCOORD_0:'uv',COLOR_0:'color',
 JOINTS_0:'skinIndex',WEIGHTS_0:'skinWeight'
}
for(const [key,field] of Object.entries(columns)){
 const attr=prim.getAttribute(key)!
 const dest=fitted.getAttribute(field)
 attr.setArray(dest.array).setNormalized(dest.normalized)
}
prim.getIndices()!.setArray(fitted.index!.array)
prim.setExtras({...prim.getExtras(),fittedSurface:true,freeTail:true,centredJoints:true})
for(const target of prim.listTargets()){
 const delta=target.getAttribute('POSITION')!
 assert(delta.getArray()!.every(x=>x===0),'preserve active shape keys')
 delta.setArray(new Float32Array(fitted.attributes.position.count*3))
}
doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({
 method:EXTMeshoptCompression.EncoderMethod.QUANTIZE
})
const data=await io.writeBinary(doc)
const packaged=(await io.readBinary(data)).getRoot()
const copy=packaged.listMeshes()[0].listPrimitives().find(p=>p.getMaterial()?.getName()==='Han_Atlas')!
for(const key of Object.keys(columns))assert.deepEqual(copy.getAttribute(key)!.getArray(),prim.getAttribute(key)!.getArray())
assert.deepEqual(packaged.listSkins()[0].listJoints().map(j=>j.getName()),root.listSkins()[0].listJoints().map(j=>j.getName()))
for(const [i,clip] of root.listAnimations().entries())for(const [j,s] of clip.listSamplers().entries()){
 const other=packaged.listAnimations()[i].listSamplers()[j]
 assert.deepEqual(other.getInput()!.getArray(),s.getInput()!.getArray())
 assert.deepEqual(other.getOutput()!.getArray(),s.getOutput()!.getArray())
}
console.log('Han fit',fitted.attributes.position.count,'vertices',fitted.index!.count/3,'triangles',data.length,'bytes')
await writeFile('dist/models/'+name,data)
