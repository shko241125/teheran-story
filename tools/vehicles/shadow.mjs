/** Derive position-only PCF shadow casters from the original Blender
 * models. Metres, transforms and joints are shared with the visible rigs. */
import assert from 'node:assert/strict'
import {writeFile} from 'node:fs/promises'
import {NodeIO,Document,Logger,Accessor} from '@gltf-transform/core'
import {ALL_EXTENSIONS,EXTMeshoptCompression} from '@gltf-transform/extensions'
import {reorder,prune} from '@gltf-transform/functions'
import {MeshoptSimplifier as simpl,MeshoptEncoder as enc,MeshoptDecoder as dec} from 'meshoptimizer'
await Promise.all([simpl.ready,enc.ready,dec.ready])
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.encoder':enc,'meshopt.decoder':dec})
const out=new Document().setLogger(new Logger(Logger.Verbosity.WARN))
const scene=out.createScene('Occlusion')
out.getRoot().setDefaultScene(scene)
const storage=out.createBuffer()
const attr=(type,a)=>out.createAccessor().setType(type).setArray(a).setBuffer(storage)
const material=out.createMaterial('Occlusion').setDoubleSided(true)
const whole=()=>({v:[],i:[]})
function add(batch,pts,idx,t){
 const first=batch.v.length/3
 for(let j=0;j<pts.length;j++)batch.v.push(pts[j]+t[j%3])
 for(const k of idx)batch.i.push(first+k)
}
function reduce(batch,target,error){
 const points=Float32Array.from(batch.v)
 // Join exact duplicate positions across UV and normal seams first.
 const shared=simpl.generatePositionRemap(points,3)
 const idx=Uint32Array.from(batch.i,i=>shared[i])
 const [small,err]=simpl.simplify(idx,points,3,target*3,error,['Permissive','Prune','ErrorAbsolute'])
 const [order,vertices]=simpl.compactMesh(small)
 const p=new Float32Array(vertices*3)
 for(let i=0;i<order.length;i++){
  const j=order[i]
  if(j>=vertices)continue
  p[j*3]=points[i*3];p[j*3+1]=points[i*3+1];p[j*3+2]=points[i*3+2]
 }
 // compactMesh rewrites the index list as it computes the vertex order.
 const indices=Uint16Array.from(small)
 assert.ok(vertices>10&&vertices<65535&&indices.length>30)
 return {p,indices,err}
}
function store(name,{p,indices,err}){
 const prim=out.createPrimitive().setMaterial(material)
  .setAttribute('POSITION',attr(Accessor.Type.VEC3,p))
  .setIndices(attr(Accessor.Type.SCALAR,indices))
 const mesh=out.createMesh(name).addPrimitive(prim)
 scene.addChild(out.createNode(name).setMesh(mesh))
 console.log(name,p.length/3,'vertices',indices.length/3,'triangles',(1000*err).toFixed(1),'mm')
}
for(const id of ['hatch','sport','van']){
 const original=(await io.read('public/models/'+id+'.glb')).getRoot(),merged=whole()
 for(const node of original.listNodes()){
  const label=node.getName()
  if(!node.getMesh()||!['Body','door_L','door_R','wheel_FL','wheel_FR','wheel_RL','wheel_RR'].includes(label))continue
  const batch=whole(),wheel=label.startsWith('wheel_')
  for(const p of node.getMesh().listPrimitives()){
   if(p.getMaterial().getName()==='Weave'||wheel&&p.getMaterial().getName()!=='Rubber')continue
   add(batch,p.getAttribute('POSITION').getArray(),p.getIndices().getArray(),[0,0,0])
  }
  const s=reduce(batch,wheel?92:label==='Body'?2590:464,wheel?.027:.029)
  if(!label.startsWith('wheel_R'))store(id+'_'+label,s)
  add(merged,s.p,s.indices,node.getWorldTranslation())
 }
 const short=reduce(merged,1164,.068)
 store(id+'_closed',short)
}
out.getRoot().getAsset().generator='Teheran Blackout | Directional shadow casters'
await out.transform(reorder({encoder:enc,target:'size',cleanup:false}),prune({keepAttributes:true,keepLeaves:true}))
out.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({method:EXTMeshoptCompression.EncoderMethod.QUANTIZE})
const bytes=await io.writeBinary(out)
const verify=(await io.readBinary(bytes)).getRoot()
assert.equal(verify.listNodes().length,18)
for(const n of verify.listNodes()){
 const a=n.getMesh().listPrimitives()[0]
 const pos=a.getAttribute('POSITION'),ind=a.getIndices()
 assert.ok(pos.getArray().every(Number.isFinite))
 assert.ok(ind.getArray().every(x=>x<pos.getCount()))
}
await writeFile('public/models/shadows.glb',bytes)
console.log('shadows.glb',bytes.length)
