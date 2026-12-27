import test from 'node:test'
import assert from 'node:assert/strict'
import {NodeIO, type Primitive} from '@gltf-transform/core'
import {ALL_EXTENSIONS} from '@gltf-transform/extensions'
import {MeshoptDecoder} from 'meshoptimizer'

// Intersect triangle edges in the shipped bind pose. Looking for vertices
// at exactly h would miss a section after retopology or GLB compression.
function width(part:Primitive,h:number,min=-350,max=350){
 const vertices=part.getAttribute('POSITION')!.getArray()!
 const indices=part.getIndices()!.getArray()!
 let left=Infinity,right=-Infinity
 for(let i=0;i<indices.length;i+=3){
  for(let k=0;k<3;k++){
   const a=3*indices[i+k],b=3*indices[i+(k+1)%3]
   const y=1000*vertices[a+1],z=1000*vertices[b+1]
   if((y<h)===(z<h))continue
   const x=1000*(vertices[a]+(vertices[b]-vertices[a])*(h-y)/(z-y))
   if(x<=min||x>=max)continue
   left=Math.min(left,x)
   right=Math.max(right,x)
  }
 }
 assert.ok(right>left,`missing section at ${h} mm`)
 return right-left
}

test('both packed outfits preserve the new jaw, neck and fitted athletic silhouette',async()=>{
 await MeshoptDecoder.ready
 const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.decoder':MeshoptDecoder})
 for(const id of ['isol','isol-day']){
  const doc=await io.read(`public/models/${id}.glb`)
  const prims=doc.getRoot().listMeshes().find(mesh=>mesh.getName()==='Isol')!.listPrimitives()
  const part=(name:string)=>prims.find(p=>p.getMaterial()?.getName()==='Isol_'+name)!
  function check(name:string,h:number,target:number,min?:number,max?:number){
   const span=width(part(name),h,min,max)
   assert.ok(Math.abs(span-target)<1,`${id} ${name} at ${h} mm spans ${span} mm, expected ${target} mm`)
  }
  check('Portrait',1460,71.6)
  check('Portrait',1505,77.5)
  check('Portrait',1567,132.7)
  check('Portrait',1583,135.5)
  if(id==='isol-day'){
   check('Weave',1360,415.3)
   check('Weave',1110,232.3,-145,145)
   check('Weave',920,349.7,-192,192)
   check('Weave',500,103.2,0,200)
  }
 }
})
