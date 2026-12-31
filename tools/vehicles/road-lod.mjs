// Rebuild the two-material distance meshes from the supplied vehicle files.
// Work in native -Z space, baking the local transforms below the export root.
import {Document,NodeIO} from '@gltf-transform/core'
import {MeshoptSimplifier as simplify,MeshoptEncoder} from 'meshoptimizer'
import {EXTMeshoptCompression,KHRMeshQuantization} from '@gltf-transform/extensions'
import {meshopt} from '@gltf-transform/functions'

await Promise.all([simplify.ready,MeshoptEncoder.ready])
const io=new NodeIO().registerExtensions([EXTMeshoptCompression,KHRMeshQuantization]).registerDependencies({'meshopt.encoder':MeshoptEncoder})
const target=new Document(),buffer=target.createBuffer()
const scene=target.createScene()
const attr=(type,data)=>target.createAccessor().setType(type).setArray(data).setBuffer(buffer)
const paint=target.createMaterial('Paint'),trim=target.createMaterial('Trim')
for(const id of ['hatch','sport','van','bus','sedan','taxi','suv','truck','patrol']){
 const doc=await io.read('public/models/ro/'+id+'.glb')
 const mesh=target.createMesh()
 scene.addChild(target.createNode('far_'+id).setMesh(mesh))
 for(const group of [paint,trim]){
  const vertices=[],colors=[],normals=[],indices=[]
  for(const node of doc.getRoot().listNodes()){
   if(!node.getMesh())continue
   const t=node.getTranslation()
   const flip=node.getRotation()[1]===1?-1:1
   if((flip===1&&node.getRotation()[3]!==1)||node.getScale().some(s=>s!==1))throw Error('Check transforms for '+id)
   for(const prim of node.getMesh().listPrimitives()){
    const m=prim.getMaterial(),key=m.getName()
    if((group===paint)!==(key==='paint')||/^(interior|steering|display)/.test(key))continue
    const p=prim.getAttribute('POSITION'),n=prim.getAttribute('NORMAL'),c=prim.getAttribute('COLOR_0')
    const tint=group===paint?[1,1,1]:key==='glass'?[.054,.098,.134]:m.getBaseColorFactor()
    const start=vertices.length/3
    for(const i of prim.getIndices().getArray())indices.push(start+i)
    const v=[],rgb=[]
    for(let i=0;i<p.getCount();i++){
     p.getElement(i,v);c?.getElement(i,rgb)
     for(let k=0;k<3;k++){
      vertices.push((k===1?1:flip)*v[k]+t[k])
      colors.push(Math.round(255*Math.min(1,(rgb[k]??1)*tint[k])))
     }
     n.getElement(i,v);normals.push(v[0]*flip,v[1],v[2]*flip)
    }
   }
  }
  const count=group===paint?760:1090
  const [faces]=simplify.simplify(new Uint32Array(indices),new Float32Array(vertices),3,Math.min(indices.length,count*3),.025,['Permissive','Prune'])
  const [map,size]=simplify.compactMesh(faces)
  const compact=(src,Type)=>{
   const dst=new Type(size*3)
   for(let i=0;i<map.length;i++)if(map[i]<size)for(let j=0;j<3;j++)dst[3*map[i]+j]=src[3*i+j]
   return dst
  }
  console.log(id,group.getName(),indices.length/3,'->',faces.length/3)
  mesh.addPrimitive(target.createPrimitive().setMaterial(group)
   .setIndices(attr('SCALAR',new Uint16Array(faces)))
   .setAttribute('POSITION',attr('VEC3',compact(vertices,Float32Array)))
   .setAttribute('NORMAL',attr('VEC3',compact(normals,Float32Array)))
   .setAttribute('COLOR_0',attr('VEC3',compact(colors,Uint8Array)).setNormalized(true)))
 }
}
// Do not quantize positions to different per-node scales: ghost and street
// instances share the same chassis origin as the close-up source.
await target.transform(meshopt({encoder:MeshoptEncoder,level:'medium',pattern:/^NORMAL$/}))
await io.write('public/models/ro/distance.glb',target)
