import assert from 'node:assert/strict'
import test from 'node:test'
import * as T from 'three'
import {readRig} from '../tools/read-rig'
import {installEars} from '../src/view/han-ear'
import {UrbanLight} from '../src/view/light'

test('Han’s cartilage covers the scan on both sides and follows every clip',async()=>{
 const {scene,animations}=await readRig('isol-han')
 const cabin={value:0},ears=installEars(scene,cabin)
 assert(ears)
 assert.equal(installEars(scene,cabin),undefined)
 const head=scene.getObjectByName('Head')!,atlas=scene.getObjectByName('Han_Isol_1') as T.SkinnedMesh
 assert.equal(ears.parent,head)
 const geometry=ears.geometry,indices=geometry.index!,positions=geometry.attributes.position
 assert(indices.count<=9000&&geometry.groups.length===0,'one draw under 3k triangles')
 const tri=new T.Triangle()
 for(let i=0;i<indices.count;i+=3){
  tri.setFromAttributeAndIndices(positions,indices.getX(i),indices.getX(i+1),indices.getX(i+2))
  assert(tri.getArea()>1e-10,'non-degenerate triangles')
  assert(tri.a.x*tri.b.x>0&&tri.b.x*tri.c.x>0,'no cross-head seams')
 }
 // Raycast from each temple toward the ear canal in bind space.
 // The forward shell must hide the old streaks without an inverted face.
 const skin=new T.Mesh(atlas.geometry,new T.MeshBasicMaterial({side:T.DoubleSide}))
 const cartilage=new T.Mesh(geometry),ray=new T.Raycaster()
 for(const side of [1,-1])for(const [y,z] of [[1568,14],[1574,17],[1580,22],[1587,27]]){
  ray.set(new T.Vector3(side*.12,y*.001,z*.001),new T.Vector3(-side,0,0))
  const hit=ray.intersectObject(cartilage)[0],scan=ray.intersectObject(skin)[0]
  assert(hit&&scan&&hit.distance<scan.distance,'ear surface covers atlas')
  assert(side*hit.face!.normal.x>0)
 }
 const bind=atlas.skeleton.boneInverses[atlas.skeleton.bones.indexOf(head as T.Bone)]
 const mixer=new T.AnimationMixer(scene)
 for(const clip of animations){
  mixer.clipAction(clip).play()
  mixer.setTime(.45*clip.duration)
  scene.updateMatrixWorld(true)
  const target=head.matrixWorld.clone().multiply(bind)
  assert(target.elements.every((n,i)=>Math.abs(n-ears.matrixWorld.elements[i])<1e-6),clip.name)
  mixer.stopAllAction()
 }
 new UrbanLight().bind(ears)
 const shader={...T.ShaderLib.standard,uniforms:{}} as Parameters<typeof ears.material.onBeforeCompile>[0]
 ears.material.onBeforeCompile(shader,{} as T.WebGLRenderer)
 assert.equal(shader.uniforms.earCabin,cabin)
 assert(shader.uniforms.earPatch.value instanceof T.DataTexture)
 assert(shader.uniforms.cityField)
})
