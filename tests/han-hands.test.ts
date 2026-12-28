import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {readRig} from '../tools/read-rig'
import {finishPortrait} from '../src/view/complexion'

test('hand relief reads local morph displacement before arm and wrist skinning',()=>{
 const mat=new T.MeshStandardMaterial({name:'Han_Detail'})
 finishPortrait(mat)
 const shader={...T.ShaderLib.standard,uniforms:{}} as Parameters<typeof mat.onBeforeCompile>[0]
 mat.onBeforeCompile(shader,{} as T.WebGLRenderer)
 const vertex=shader.vertexShader,signal=vertex.indexOf('handLoad=')
 assert(signal>vertex.indexOf('#include <morphtarget_vertex>'))
 assert(signal<vertex.indexOf('#include <skinning_vertex>'))
 assert.match(shader.fragmentShader,/pressure=handLoad\*visiblePalm/)
 assert.match(shader.fragmentShader,/if\(visiblePalm>/)
})

test('the shipped fold and nail masks still cover all measured finger landmarks',async()=>{
 const {scene}=await readRig('isol-han','Drive')
 const mesh=scene.getObjectByName('Han_Isol_2') as T.SkinnedMesh
 assert(mesh.morphTargetDictionary?.CurlR!==undefined)
 const {position,skinIndex,uv}=mesh.geometry.attributes
 const p=new T.Vector3(),delta=new T.Vector3()
 for(const side of ['L','R']){
  const curl=mesh.geometry.morphAttributes.position[mesh.morphTargetDictionary!['Curl'+side]]
  const digits=Array.from({length:5},()=>({base:0,fold:false,tip:false,load:0}))
  for(let i=0;i<position.count;i++){
   const bone=mesh.skeleton.bones[skinIndex.getX(i)].name
   if(!/^(Digits|Tips|Thumb)/.test(bone)||!bone.endsWith(side))continue
   const {y,z}=p.fromBufferAttribute(position,i).multiplyScalar(1000)
   const j=bone.startsWith('Thumb')?4:z< -38.8?0:z< -20.45?1:z< -2.7?2:3
   const d=digits[j]
   if(uv.getX(i)>.89)d.base=Math.max(d.base,y)
   if(uv.getY(i)>.48)continue
   d.fold||=Math.abs(y-[740.1,737.4,739.4,748,779][j])<1.35
   if(j!==4)d.tip||=Math.abs(y-[721.2,717.9,721.6,732.9][j])<1.35
   d.load=Math.max(d.load,delta.fromBufferAttribute(curl,i).length())
  }
  for(const [j,d] of digits.entries()){
   assert(Math.abs(d.base-[710.8,707.7,712.4,725.2,770.2][j])<.2)
   assert(d.fold&&(j===4||d.tip))
   assert(d.load>.001)
  }
 }
})
