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
 // A fold in the tragus used to hide the canal behind a triangular
 // silhouette. Sweep parallel 45-degree rays over both front surfaces.
 for(const side of [1,-1])for(const y of [1566,1569,1571,1573,1576,1579]){
  const direction=new T.Vector3(-side,0,1).normalize()
  for(let offset=74;offset<=88;offset++){
   ray.set(new T.Vector3(side*.126,y*.001,(offset-126)*.001),direction)
   assert.equal(ray.intersectObject(cartilage).length,1,'one continuous surface across the tragus')
  }
 }
 // Rear three-quarter samples at the old bright edge of each lobe.
 for(const side of [1,-1])for(const [x,y,z] of [[73,1557,28.4],[72,1553,24],[72,1556,27]]){
  const outward=new T.Vector3(.8*side,.04,.6).normalize()
  const source=new T.Vector3(side*x,y,z).multiplyScalar(.001).addScaledVector(outward,.07)
  ray.set(source,outward.negate())
  const hit=ray.intersectObject(cartilage)[0],scan=ray.intersectObject(skin)[0]
  assert(hit&&scan&&hit.distance<scan.distance,'rear lobe conceals the atlas edge')
 }
 // The lobe should roll toward the neck on both sides of its thickest
 // point. A flat return can hide the atlas from the side and still
 // expose the scan through a triangular gap below the hairline.
 ray.far=.07 // Exclude the folds at the front of the ear.
 for(const side of [1,-1]){
  const depth=(x:number,y:number,checkScan=false)=>{
   ray.set(new T.Vector3(side*x*.001,y*.001,.09),new T.Vector3(0,0,-1))
   const hits=ray.intersectObject(cartilage)
   assert.equal(hits.length,1,'one continuous rear surface')
   if(checkScan){
    const scan=ray.intersectObject(skin)[0]
    assert(scan&&hits[0].distance+.0005<scan.distance,'clearance below the hairline')
   }
   return hits[0].point.z*1000
  }
  const inset=side===1?0:1.1
  const apex=depth(76-inset,1560)
  assert(apex>depth(72-inset,1560)+.4&&apex>depth(80-inset,1560)+.4,'convex lobe profile')
  for(const x of [74,75,76])depth(x,1563,true)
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
