import assert from 'node:assert/strict'
import test from 'node:test'
import * as T from 'three'
import {readRig} from '../tools/read-rig'
import {finishPortrait} from '../src/view/complexion'

test('only the Han atlas deforms cloth, in bind space before skinning',()=>{
 const compile=(name:string)=>{
  const mat=new T.MeshStandardMaterial({name,map:new T.Texture()})
  finishPortrait(mat)
  const shader={...T.ShaderLib.standard,uniforms:{}} as Parameters<typeof mat.onBeforeCompile>[0]
  mat.onBeforeCompile(shader,{capabilities:{getMaxAnisotropy:()=>8}} as T.WebGLRenderer)
  return shader
 }
 const {vertexShader,fragmentShader}=compile('Han_Atlas')
 const bend=vertexShader.indexOf('skinMatrix[1]')
 assert(bend>vertexShader.indexOf('#include <skinnormal_vertex>'))
 assert(bend<vertexShader.indexOf('#include <skinning_vertex>'))
 assert.match(fragmentShader,/varying float clothBend;/)
 assert.doesNotMatch(compile('Han_Detail').vertexShader,/clothBend/)
})

test('the released rig has usable elbow and knee compression in motion',async()=>{
 const {scene,animations}=await readRig('isol-han')
 const atlas=scene.getObjectByName('Han_Isol_1') as T.SkinnedMesh
 const {position,skinIndex,skinWeight}=atlas.geometry.attributes
 const mixer=new T.AnimationMixer(scene)
 const warp=new T.Vector3(),axis=new T.Vector3()
 function sample(name:string){
  mixer.stopAllAction()
  mixer.clipAction(animations.find(c=>c.name===name)!).play()
  mixer.setTime(.36)
  scene.updateMatrixWorld(true)
  atlas.skeleton.update()
  let elbow=0,knee=0
  for(let i=0;i<position.count;i++){
   const h=position.getY(i),x=position.getX(i)
   const sleeve=x>.18&&Math.abs(h-1.093)<.021
   const leg=x>0&&Math.abs(h-.506)<.021
   if(!sleeve&&!leg)continue
   warp.setScalar(0)
   for(let j=0;j<4;j++){
    const bone=skinIndex.getComponent(i,j)
    axis.fromArray(atlas.skeleton.boneMatrices,16*bone+4)
    warp.addScaledVector(axis,skinWeight.getComponent(i,j))
   }
   // Measure contraction of the blended +Y column, independent of the
   // overall orientation of the torso and of all bone translations.
   const strain=1-warp.lengthSq()
   if(sleeve)elbow=Math.max(elbow,strain)
   if(leg)knee=Math.max(knee,strain)
  }
  return {elbow,knee}
 }
 const idle=sample('Idle'),drive=sample('Drive'),run=sample('Run')
 assert(drive.elbow>idle.elbow+.025)
 assert(run.elbow>drive.elbow+.15)
 assert(run.knee>idle.knee+.25)
})
