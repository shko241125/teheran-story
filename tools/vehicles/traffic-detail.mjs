/** Generate one GPU-instanced draw per close traffic model from our
 * Blender car rigs. Keep lamps, glazing, UV plates and all wheel pivots.
 * Run from the project root with node tools/vehicles/traffic-detail.mjs. */
import {NodeIO,Document,Logger,Accessor} from '@gltf-transform/core'
import {ALL_EXTENSIONS,EXTMeshoptCompression} from '@gltf-transform/extensions'
import {reorder,prune} from '@gltf-transform/functions'
import {MeshoptSimplifier as simpl,MeshoptEncoder as enc,MeshoptDecoder as dec} from 'meshoptimizer'
import assert from 'node:assert/strict'
import {writeFile} from 'node:fs/promises'
await Promise.all([simpl.ready,enc.ready,dec.ready])
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.encoder':enc,'meshopt.decoder':dec})
const out=new Document().setLogger(new Logger(Logger.Verbosity.WARN))
const scene=out.createScene('Traffic');out.getRoot().setDefaultScene(scene)
const storage=out.createBuffer()
const attr=(type,a,normal=false)=>out.createAccessor().setType(type).setArray(a).setBuffer(storage).setNormalized(normal)
const material=out.createMaterial('Traffic').setRoughnessFactor(.46).setMetallicFactor(.2)
const materials=['Paint','Trim','Alloy','Rubber','Window','Obsidian','Brake','Lamp','Graphics']
const ratio=[.23,.137,.171,.125,.147,.24,.6,.64,1]
const wheels=['wheel_FL','wheel_FR','wheel_RL','wheel_RR']
const models=['hatch','sport','van']
for(const model of models){
 const src=(await io.read('public/models/'+model+'.glb')).getRoot()
 const positions=[],normals=[],uvs=[],colors=[],tags=[],indices=[]
 const details={}
 for(const node of src.listNodes()){
  const group=node.getMesh()
  if(!group||node.getName()==='steering'||node.getName().startsWith('caliper_'))continue
  const t=node.getWorldTranslation(),w=wheels.indexOf(node.getName())+1
  assert.ok(Math.abs(node.getWorldRotation()[3])>.99999)
  for(const p of group.listPrimitives()){
   // This LOD has opaque glazing. Upholstery has no exposed surface.
   if(p.getMaterial().getName()==='Weave')continue
   const mat=p.getMaterial(),id=materials.indexOf(mat.getName())
   assert.ok(id!==-1,mat.getName())
   const pos=p.getAttribute('POSITION').getArray(),norm=p.getAttribute('NORMAL')
   const col=p.getAttribute('COLOR_0'),uv=p.getAttribute('TEXCOORD_0')
   const count=pos.length/3,flat=mat.getBaseColorFactor(),feature=new Float32Array(count*6)
   for(let k=0;k<count;k++){
    const c=col?col.getElement(k,[]):flat
    feature.set(norm.getElement(k,[]),k*6)
    feature.set(id===0?[1,1,1]:c.slice(0,3),k*6+3)
   }
   const source=Uint32Array.from(p.getIndices().getArray()),aim=Math.floor(source.length*ratio[id]/3)*3
   let idx=source
   if(ratio[id]<1){
    const sw=w&&id===2?.215:ratio[id]
    const target=w&&id===2?Math.floor(source.length*sw/3)*3:aim
    const error=w?.041:id===0?.0054:id===4?.0036:.016
    const weights=w?[.004,.004,.004,.009,.009,.009]:[.009,.009,.009,.014,.014,.014]
    ;[idx]=simpl.simplifyWithAttributes(source,pos,3,feature,6,weights,null,target,error,[0,4,5].includes(id)?['Permissive','LockBorder']:['Permissive','Prune'])
   }
   details[mat.getName()]=(details[mat.getName()]||0)+idx.length/3
   const remap=new Int32Array(count).fill(-1)
   for(const old of idx){
    if(remap[old]===-1){
     remap[old]=positions.length/3
     for(let j=0;j<3;j++){
      const q=pos[old*3+j]+t[j]
      assert.ok(Number.isFinite(q))
      positions.push(q);normals.push(feature[old*6+j])
      // Store the square root to retain the low end of linear black
      // and gunmetal trim in an 8-bit vertex attribute.
      colors.push(Math.round(Math.sqrt(Math.min(1,Math.max(0,feature[old*6+3+j])))*255))
     }
     const [u,v]=uv?uv.getElement(old,[]):[0,0]
     uvs.push(Math.round(u*65535),Math.round(v*65535))
     tags.push(id,w)
    }
    indices.push(remap[old])
   }
  }
 }
 console.log(model,positions.length/3,'verts',indices.length/3,'triangles',JSON.stringify(details))
 assert.ok(indices.length/3<27000)
 assert.ok(positions.length/3<65535)
 const primitive=out.createPrimitive().setMaterial(material)
  .setAttribute('POSITION',attr(Accessor.Type.VEC3,Float32Array.from(positions)))
  .setAttribute('NORMAL',attr(Accessor.Type.VEC3,Float32Array.from(normals)))
  .setAttribute('COLOR_0',attr(Accessor.Type.VEC3,Uint8Array.from(colors),true))
  .setAttribute('TEXCOORD_0',attr(Accessor.Type.VEC2,Uint16Array.from(uvs),true))
  .setAttribute('TEXCOORD_1',attr(Accessor.Type.VEC2,Float32Array.from(tags)))
  .setIndices(attr(Accessor.Type.SCALAR,Uint16Array.from(indices)))
 scene.addChild(out.createNode(model).setMesh(out.createMesh(model).addPrimitive(primitive)))
}
out.getRoot().getAsset().generator='Teheran Blackout | Instanced city traffic'
await out.transform(reorder({encoder:enc,target:'size',cleanup:false}),prune({keepAttributes:true,keepLeaves:true}))
out.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({method:EXTMeshoptCompression.EncoderMethod.QUANTIZE})
const src=await io.writeBinary(out)
const verify=(await io.readBinary(src)).getRoot()
for(const k of models){
 const n=verify.listNodes().find(n=>n.getName()===k)
 const p=n.getMesh().listPrimitives()[0],tags=p.getAttribute('TEXCOORD_1').getArray()
 assert.equal(tags.length,p.getAttribute('POSITION').getCount()*2)
 const marks=Array.from(new Set(tags.filter((_,i)=>i%2===1)))
 assert.equal(marks.length,5)
}
await writeFile('public/models/traffic.glb',src)
console.log('traffic.glb',src.length)
