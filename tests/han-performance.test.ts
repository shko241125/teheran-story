import assert from 'node:assert/strict'
import test from 'node:test'
import * as T from 'three'
import {readRig} from '../tools/read-rig'
import {createExpression} from '../src/view/expression'
import {finishPortrait} from '../src/view/complexion'
import {finishHanEyes} from '../src/view/han-eyes'

test('Malar skin follows the smile on both sides without pulling the nose',async()=>{
 const {scene}=await readRig('isol-han')
 const activity=new T.Vector4(0,0,0,0)
 const face=createExpression(scene,activity)
 const atlas=scene.getObjectByName('Han_Isol_1') as T.SkinnedMesh
 const p=atlas.geometry.attributes.position
 const rest=new T.Vector3(),posed=new T.Vector3()
 const lift=[0,0]
 let nose=0
 scene.updateMatrixWorld(true)
 const initial=Array.from({length:p.count},(_,i)=>atlas.getVertexPosition(i,new T.Vector3()))
 for(let frame=0;frame<60;frame++)face.update(1/60,{smile:.94},frame/60)
 scene.updateMatrixWorld(true)
 for(let i=0;i<p.count;i++){
  rest.fromBufferAttribute(p,i).multiplyScalar(1000)
  if(rest.z> -40||rest.y<1557||rest.y>1573)continue
  const d=atlas.getVertexPosition(i,posed).sub(initial[i])
  if(Math.abs(rest.x)<6)nose=Math.max(nose,d.length())
  if(Math.abs(Math.abs(rest.x)-33)<6){
   const side=+(rest.x>0)
   lift[side]=Math.max(lift[side],d.y)
  }
 }
 assert(lift.every(y=>y>.00084&&y<.0021),'cheek displacement '+lift)
 assert(nose<.00005,'nose '+nose)
 assert(activity.x>.9&&activity.y>.9&&activity.z>.42&&activity.w===0)
 face.reset()
 assert.deepEqual(activity.toArray(),[0,0,0,0])
})

test('Facial effort relaxes, reduced motion suppresses breathing and timed lip closures are exact',async()=>{
 const {scene}=await readRig('isol-han',undefined,false)
 const signal=new T.Vector4()
 const controller=createExpression(scene,signal)
 const corner=scene.getObjectByName('FaceSmileR')!,brow=scene.getObjectByName('FaceBrowL')!
 const sample=(hz:number)=>{
  controller.reset()
  for(let i=0;i<hz;i++)controller.update(1/hz,{effort:.8,brow:-.62,squint:.14},(i+1)/hz)
  return [...corner.position.toArray(),...brow.position.toArray(),...signal.toArray()]
 }
 const baseline=sample(120)
 for(const hz of [30,60])sample(hz).forEach((v,i)=>assert(Math.abs(v-baseline[i])<.00001))
 assert(signal.z>.35)
 controller.update(.5,{aperture:1,speech:1})
 assert(signal.w>.99)
 controller.update(1/60,{aperture:0,speech:1})
 assert.equal(signal.w,0)
 controller.reset()
 const home=corner.position.clone()
 controller.update(1,{effort:.8,quiet:true},.6)
 assert(corner.position.equals(home)&&signal.length()===0)
 controller.update(1,{},.6)
 assert(corner.position.distanceTo(home)>.000025)
 controller.update(1,{quiet:true},.6)
 assert(corner.position.equals(home))
})

test('Hand, skin and rotating eye programs use the same live actor controls after shader compilation',async()=>{
 const {scene}=await readRig('isol-han')
 const signal=new T.Vector4(0,0,0,0)
 const renderer={capabilities:{getMaxAnisotropy:()=>8}} as T.WebGLRenderer
 const shader=()=>({...T.ShaderLib.standard,uniforms:{}} as Parameters<T.MeshStandardMaterial['onBeforeCompile']>[0])
 for(const name of ['Han_Atlas','Han_Detail']){
  const mat=new T.MeshStandardMaterial({name,map:name==='Han_Atlas'?new T.Texture():null})
  finishPortrait(mat,{value:0},signal)
  const program=shader()
  mat.onBeforeCompile(program,renderer)
  assert.equal(program.uniforms.uAct.value,signal)
  if(name==='Han_Detail'){
   assert.match(program.vertexShader,/handUV=uv/)
   assert.match(program.fragmentShader,/roughnessFactor=mix\(.+fold/)
  }
 }
 const eyes=scene.getObjectByName('Han_Isol_3') as T.SkinnedMesh
 const mat=new T.MeshStandardMaterial(),program=shader()
 finishHanEyes(mat,eyes)
 mat.onBeforeCompile(program,renderer)
 assert.equal(eyes.skeleton.bones[program.uniforms.blinkIndex.value].name,'Blink')
 assert.equal(eyes.skeleton.bones[program.uniforms.lidIndex.value].name,'FaceLids')
})
