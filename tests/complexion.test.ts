import assert from 'node:assert/strict'
import test from 'node:test'
import {readFile} from 'node:fs/promises'
import * as T from 'three'
import sharp from 'sharp'
import {finishPortrait,relief} from '../src/view/complexion'
import {UrbanLight} from '../src/view/light'

test('field and day share the portrait atlas and UV layout used by the live eye shader',async()=>{
 let field:Buffer|undefined
 for(const id of ['isol','isol-day']){
  const bytes=await readFile('public/models/'+id+'.glb')
  const size=bytes.readUInt32LE(12)
  const doc=JSON.parse(bytes.toString('utf8',20,20+size))
  const source=(name:string)=>{
   const mat=doc.materials.find((m:{name:string})=>m.name===name)
   return doc.textures[mat.pbrMetallicRoughness.baseColorTexture.index].source
  }
  const image=source('Isol_Portrait')
  assert.equal(source('Isol_Cornea'),image)
  const view=doc.bufferViews[doc.images[image].bufferView]
  const offset=28+size+(view.byteOffset||0)
  const png=bytes.subarray(offset,offset+view.byteLength)
  const {width,height}=await sharp(png).metadata()
  assert.equal(width,1024)
  assert.equal(height,1536)
  if(field)assert(field.equals(png))
  else field=png
  for(const mesh of doc.meshes)for(const primitive of mesh.primitives){
   const name=doc.materials[primitive.material].name
   if(name==='Isol_Portrait'||name==='Isol_Cornea')assert('TEXCOORD_0' in primitive.attributes)
  }
 }
})

test('skin relief tiles, averages to a neutral slope, and leaves other actors alone',()=>{
 const a=relief()
 assert.equal(a,relief())
 assert(a.generateMipmaps&&a.wrapS===T.RepeatWrapping&&a.wrapT===T.RepeatWrapping)
 const pixels=a.image.data as Uint8Array
 for(let i=0;i<2;i++){
  let sum=0,spread=0
  for(let k=i;k<pixels.length;k+=4){
   sum+=pixels[k]-127.5
   spread+=Math.abs(pixels[k]-127.5)
  }
  assert(Math.abs(sum)*4/pixels.length<.15)
  assert(spread*4/pixels.length>3)
 }
 const other=new T.MeshStandardMaterial({map:a,name:'Citizen_Portrait'})
 const compile=other.onBeforeCompile
 finishPortrait(other)
 assert.equal(other.onBeforeCompile,compile)
 other.name='Isol_Portrait'
 finishPortrait(other)
 const once=other.onBeforeCompile
 assert.notEqual(once,compile)
 finishPortrait(other)
 assert.equal(other.onBeforeCompile,once)
})

test('Han atlas lighting composes with city shadows without duplicate shade declarations',()=>{
 const mat=new T.MeshStandardMaterial({name:'Han_Atlas',map:new T.Texture()})
 const cabin={value:0}
 finishPortrait(mat,cabin)
 new UrbanLight().bind(new T.Mesh(new T.BufferGeometry(),mat))
 const shader={...T.ShaderLib.standard,uniforms:{}} as Parameters<typeof mat.onBeforeCompile>[0]
 mat.onBeforeCompile(shader,{capabilities:{getMaxAnisotropy:()=>8}} as T.WebGLRenderer)
 assert.equal(shader.uniforms.uCabin,cabin)
 assert.ok(shader.uniforms.cityField&&shader.uniforms.uRelief)
 assert.match(shader.fragmentShader,/vec4 pore=/)
 assert.match(shader.fragmentShader,/float panelShade=/)
 assert.match(shader.fragmentShader,/float liftMM=/)
 assert.match(shader.fragmentShader,/float ridge=dot\(hairTangent,halfHair\)/)
 assert.equal(shader.fragmentShader.match(/float shade\s*=/g)?.length,1)
 assert.ok(!shader.fragmentShader.includes('vec2 faceMM='),'the old portrait uses different UVs')
})
