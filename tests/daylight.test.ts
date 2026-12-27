import assert from 'node:assert/strict'
import test from 'node:test'
import * as T from 'three'
import {Daylight,shutterTime} from '../src/view/daylight'
import {finishHanEyes} from '../src/view/han-eyes'
import {readRig} from '../tools/read-rig'
import {UrbanLight} from '../src/view/light'

test('Camera blur bounds shutter time and drops paused, late and cut frames',()=>{
 for(const dt of [1/24,1/30,1/60,1/90,1/120]){
  const exposure=shutterTime(dt,false)
  assert(exposure>0&&exposure<=.55)
  assert(exposure*dt<=.006001)
  assert.equal(shutterTime(dt,true),0)
 }
 for(const dt of [-1,0,.1])assert.equal(shutterTime(dt,false),0)
})

function trace(){
 const fx=new Daylight(),scene=new T.Scene(),cam=new T.PerspectiveCamera(58,2,.19,1350)
 const canvas=new T.Vector2(720,360),events:number[][]=[]
 let supported=true,target:T.WebGLRenderTarget|null=null,fail=false
 const renderer={
  extensions:{has:()=>supported},
  info:{autoReset:true},
  getRenderTarget:()=>target,
  setRenderTarget:(t:T.WebGLRenderTarget|null)=>target=t,
  getDrawingBufferSize:(out:T.Vector2)=>out.copy(canvas),
  render:(node:T.Scene|T.Mesh<T.BufferGeometry,T.ShaderMaterial>)=>{
   if(node===scene){
    events.push([target?.width||0,target?.height||0,fx.linear.value])
    if(fail)throw Error('interrupted')
   }else if(node instanceof T.Mesh){
    const u=node.material.uniforms
    events.push([target?.width||0,target?.height||0,u.shutter.value,u.protect.value])
    assert(u.sceneDepth.value instanceof T.DepthTexture)
    assert(u.previousFromCurrent.value.elements.every(Number.isFinite))
   }
  }
 }
 const frame=(dt=1/60,quality=2,protect=4)=>{
  events.length=0
  fx.render(renderer as unknown as T.WebGLRenderer,scene,cam,quality,dt,protect,0)
  assert.equal(target,null)
  assert.equal(renderer.info.autoReset,true)
  return events
 }
 return {cam,canvas,frame,renderer,fx,unsupported:()=>supported=false,interrupt:()=>fail=true}
}
test('A single street draw feeds low resolution occlusion and full resolution output',()=>{
 const {cam,canvas,frame,unsupported}=trace()
 assert.deepEqual(frame(),[[720,360,1],[360,180,0,4],[0,0,0,4]])
 cam.position.x+=.2
 assert(frame()[2][2]>0)
 cam.position.x+=21
 assert.equal(frame()[2][2],0)
 assert.equal(frame(1/60,1,2.35)[2][2],0)
 assert.deepEqual(frame(0,1)[1],[240,120,0,4])
 canvas.set(390,844)
 assert.deepEqual(frame()[1],[195,422,0,4])
 assert.deepEqual(frame(.016,0),[[0,0,0]])
 unsupported()
 assert.deepEqual(frame(),[[0,0,0]])
})
test('An interrupted render restores the target, direct colour path and statistics',()=>{
 const {renderer,interrupt,frame,fx}=trace()
 interrupt()
 assert.throws(()=>frame(),/interrupted/)
 assert.equal(renderer.getRenderTarget(),null)
 assert.equal(renderer.info.autoReset,true)
 assert.equal(fx.linear.value,0)
})

test('Rotating eyes and urban light share a single shader with separate head and gaze controls',async()=>{
 const {scene}=await readRig('isol-han')
 let eye:T.SkinnedMesh|undefined
 scene.traverse(o=>{
  if(o instanceof T.SkinnedMesh&&o.geometry.boundingBox!.min.y>1.56)eye=o
 })
 assert(eye)
 const mat=new T.MeshStandardMaterial({name:'Han_Eyes'})
 eye.material=mat
 finishHanEyes(mat,eye)
 new UrbanLight().bind(eye)
 const shader={...T.ShaderLib.standard,uniforms:{}} as Parameters<typeof mat.onBeforeCompile>[0]
 mat.onBeforeCompile(shader,{} as T.WebGLRenderer)
 assert.equal(eye.skeleton.bones[shader.uniforms.headIndex.value].name,'Head')
 assert.equal(eye.skeleton.bones[shader.uniforms.gazeIndex.value].name,'FaceGaze')
 assert(shader.uniforms.cityField)
 assert.match(shader.vertexShader,/sign\(position.x\)/)
 assert(!shader.vertexShader.includes('#include <skinning_vertex>'))
})
