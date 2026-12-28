import assert from 'node:assert/strict'
import test from 'node:test'
import * as T from 'three'
import {readRig} from '../tools/read-rig'
import {shapeHan} from '../src/view/han-form'
import {releaseYoke} from '../src/view/han-yoke'
import {HairMotion} from '../src/view/hair'
import {UrbanLight} from '../src/view/light'
import {Mane} from '../src/view/han-guide'

test('the exported scan loses the solid tail, retains the tie and closes all three cuts',async()=>{
 const {scene}=await readRig('isol-han')
 const head=scene.getObjectByName('Head')!
 const atlas=scene.getObjectByName('Han_Isol_1') as T.SkinnedMesh
 const old=shapeHan(atlas.geometry)
 atlas.geometry=releaseYoke(old)
 const g=atlas.geometry
 assert(releaseYoke(old)===g)
 assert(releaseYoke(g)===g)
 assert.equal(old.index!.count/3,53396)
 assert.equal(g.index!.count/3,50670)
 const {position:p,skinIndex:b,skinWeight:w}=g.attributes
 // Check oriented edges at welded positions, independently of UV islands.
 const edges=new Set<string>()
 const key=(i:number)=>[p.getX(i),p.getY(i),p.getZ(i)].join(',')
 for(let i=0;i<g.index!.count;i++){
  const a=g.index!.getX(i),c=g.index!.getX(i%3===2?i-2:i+1)
  if(p.getZ(a)<.012||p.getY(a)<1.18)continue
  assert(p.getY(a)>1.52||p.getZ(a)<.119||Math.abs(p.getX(a))>.08)
  for(let j=0;j<4;j++)if(w.getComponent(a,j))assert(![5,6].includes(b.getComponent(a,j)))
  const u=key(a),v=key(c)
  if(!edges.delete(v+'|'+u))edges.add(u+'|'+v)
 }
 // Boundaries of the selection are outside the repaired surface.
 for(const edge of edges){
  const [x,y,z]=edge.split('|')[0].split(',').map(Number)
  assert(!(Math.abs(x)<.064&&y>1.38&&y<1.573&&z>.071),edge)
 }
 const hair=scene.getObjectByName('Han_Isol_4') as T.SkinnedMesh
 const motion=new HairMotion(hair,head,scene,false,true)
 assert.equal(motion.count,32)
 assert.equal(motion.filaments!.starts.length-1,82)
 for(const i of hair.geometry.index!.array)assert(hair.geometry.attributes.position.getY(i)>1.5)
 const {core,hairs}=motion.groom!
 assert.equal(core.geometry.attributes.position.count,5040)
 assert.equal(hairs.geometry.attributes.position.count,16128)
 assert.equal(hairs.castShadow,false)
 const triangles=()=>(core.geometry.drawRange.count+hairs.geometry.drawRange.count)/3
 assert.equal(triangles(),24000)
 motion.groom!.compact=true
 motion.update(1/60,false,false)
 assert.equal(triangles(),7200)
 for(const attr of [hairs.geometry.attributes.normal,hairs.geometry.attributes.position] as T.BufferAttribute[]){
  assert.deepEqual(attr.updateRanges,[{start:0,count:attr.array.length*6/16}])
 }
 for(const [mesh,stride] of [[core,10],[hairs,2]] as const){
  const {drawRange,index}=mesh.geometry
  for(let i=drawRange.start;i<drawRange.start+drawRange.count;i++){
   const v=index!.getX(i)
   assert.equal(Math.floor(v/stride)%21%2,0)
   if(mesh===hairs)assert(v<16128*6/16)
  }
 }
 motion.groom!.compact=false
 motion.update(1/60,false,false)
 assert.equal(triangles(),24000)
 assert.equal((hairs.geometry.attributes.position as T.BufferAttribute).updateRanges.length,0)
 const camera=new T.PerspectiveCamera(60,16/9,.05,100)
 camera.position.set(0,1.4,8)
 const version=(hairs.geometry.attributes.position as T.BufferAttribute).version
 motion.update(1/60,false,false,camera,720)
 assert.equal(hairs.visible,false)
 assert.equal((hairs.geometry.attributes.position as T.BufferAttribute).version,version)
 camera.position.z=.67
 motion.update(1/60,false,false,camera,720)
 assert(hairs.visible)
 new UrbanLight().bind(core)
 const shader={...T.ShaderLib.standard,uniforms:{}} as Parameters<typeof core.material.onBeforeCompile>[0]
 core.material.onBeforeCompile(shader,{} as T.WebGLRenderer)
 assert.equal(shader.fragmentShader.match(/float shade\s*=/g)?.length,1)
 assert.match(shader.fragmentShader,/float combShade=/)
 for(const m of [core,hairs]){
  const attr=m.geometry.attributes.position
  motion.update(1/60,false,false)
  assert(attr===m.geometry.attributes.position)
  assert(attr.array.every(Number.isFinite))
 }
})

test('turning excites separate locks and fibres, which settle at 30, 60 and 120 Hz',()=>{
 const actor=new T.Group(),world=new T.Matrix4()
 const rest=new T.Matrix4()
 const results:T.Vector3[]=[]
 for(const hz of [30,60,120]){
  const sim=new Mane()
  sim.update(rest,world,actor,0,false,false)
  const chains=sim.guides
  assert.equal(chains.length,24)
  const start=chains.map(g=>g.nodes[10].clone())
  let swing=0,spread=0,drift=0
  const pose=new T.Matrix4()
  for(let i=1;i<=hz*2;i++){
   pose.makeRotationY(.49*Math.sin(Math.PI*i/hz))
   sim.update(pose,world,actor,1/hz,false,false)
   const g=chains[0]
   swing=Math.max(swing,g.nodes[10].distanceTo(start[0]))
   spread=Math.max(spread,g.fibres[0].displacement.distanceTo(g.fibres[1].displacement))
   drift=Math.max(drift,start[0].distanceTo(start[1])-g.nodes[10].distanceTo(chains[1].nodes[10]))
   if(i===hz)results.push(g.nodes[10].clone())
  }
  assert(swing>.008&&swing<.14,'tip travel '+swing)
  assert(spread>.00004,'follower independence '+spread)
  assert(drift>.0002,'relative lock travel '+drift)
  for(let i=0;i<hz*2;i++)sim.update(rest,world,actor,1/hz,false,false)
  assert(chains[0].fibres.every(f=>f.displacement.length()<.00001))
  const frozen=chains[0].nodes[10].clone()
  sim.update(rest,world,actor,0,false,false)
  assert.deepEqual(chains[0].nodes[10],frozen)
  sim.update(pose.makeRotationY(.45),world,actor,1/hz,false,true)
  assert(chains[0].fibres.every(f=>f.displacement.length()===0))
  sim.update(rest,world,actor,1/hz,true,false)
  for(let i=0;i<30;i++){
   actor.position.x+=.3
   actor.updateMatrixWorld()
   sim.update(rest,actor.matrixWorld,actor,1/hz,true,false)
  }
  assert(chains[0].fibres.every(f=>f.displacement.length()<1e-7))
 }
 assert(results[0].distanceTo(results[2])<.01,'frame rate sensitivity')
})
