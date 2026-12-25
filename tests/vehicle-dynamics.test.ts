import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import * as T from 'three'
import {readRig} from '../tools/read-rig'
import {freshGame} from '../tools/driver'
import {CARS} from '../src/drive'
import {Suspension} from '../src/view/suspension'
import {stopLamp} from '../src/view/stoplamp'
import {UrbanLight} from '../src/view/light'

const corners=['FL','FR','RL','RR']
async function carRig(i:number){
 const {scene}=await readRig(CARS[i].id)
 const wheels=corners.map(name=>scene.getObjectByName('wheel_'+name)!)
 const root=new T.Group(),shadow=new T.Group()
 root.add(scene,shadow)
 const suspension=new Suspension(i,scene,wheels,shadow)
 return {root,wheels,scene,shadow,suspension}
}

test('actual 60 Hz WASM spring travel pitches the body under braking and acceleration and rolls both ways',async()=>{
 const g=await freshGame()
 for(let i=0;i<3;i++){
  const {root,suspension}=await carRig(i)
  function run(speed:number,pedal:number,steer:number,brake:number){
   g.car.place(i,g.spawnAt(1120,2),speed)
   for(let j=0;j<=95;j++){
    if(j<=55)g.car.step(0,0)
    else g.car.step(pedal,steer,brake)
   }
   const s=g.car.snap,copy=s.slice()
   assert.equal(s[24],4)
   root.quaternion.fromArray(s,3);root.position.fromArray(s)
   const base=root.quaternion.clone()
   suspension.apply(root,s,true)
   assert.deepEqual(s,copy)
   const delta=new T.Euler().setFromQuaternion(base.clone().invert().multiply(root.quaternion),'YXZ')
   if(process.env.DYNAMICS_STATS){
    const deg=(r:number)=>(r*180/Math.PI).toFixed(3)
    const pitch=(q:T.Quaternion)=>deg(new T.Euler().setFromQuaternion(q,'YXZ').x)
    console.log(CARS[i].id,{speed,pedal,steer,brake},
      'travel (mm)',Array.from(s.slice(20,24),v=>Math.round(v*1000)),
      'pitch',pitch(base),pitch(root.quaternion),'delta pitch, roll',deg(delta.x),deg(delta.z))
   }
   return delta
  }
  const idle=run(0,0,0,0),accelerate=run(0,1,0,0),brake=run(24,0,0,1)
  const right=run(15,0,.5,0),left=run(15,0,-.5,0)
  assert(Math.abs(idle.x)<.0001)
  assert(accelerate.x>.003&&brake.x<-.006&&brake.x>-.012)
  assert(right.z>.0007&&left.z<-.0007)
 }
})

test('full brake and release respect the arch budget and spring rebound in every simulated frame',async()=>{
 const g=await freshGame()
 for(let i=0;i<3;i++){
  const {root,wheels,suspension}=await carRig(i)
  g.car.place(i,g.spawnAt(1120,2),24)
  let budget=0
  const samples:number[]=[]
  for(let tick=0;tick<128;tick++){
   g.car.step(0,0,tick>55&&tick<=95?1:0)
   if(tick<=55)continue
   const s=g.car.snap
   // Inspect the local correction alone to exclude the road slope.
   root.position.set(0,0,0);root.quaternion.identity()
   suspension.apply(root,s,true)
   for(const w of wheels){
    const point=w.position.clone().applyQuaternion(root.quaternion).add(root.position)
    budget=Math.max(budget,Math.abs(point.y-w.position.y))
   }
   if([95,103,111,127].includes(tick))samples.push(root.rotation.x*180/Math.PI)
  }
  assert(budget>0.009&&budget<=.014001)
  const [braked,release8,release16,release32]=samples
  assert(braked<release8&&release8<release16&&release16<release32)
  assert(Math.abs(release32)<.08)
  if(process.env.DYNAMICS_STATS)console.log(CARS[i].id,'travel budget (mm)',budget*1000,'rebound (degrees)',samples)
 }
})

test('no extra body movement for saturated travel, common heave, diagonal warp or a tipping chassis',async()=>{
 for(let i=0;i<3;i++){
  const {root,wheels,suspension}=await carRig(i)
  const front=wheels[0].position.z,rear=wheels[2].position.z
  const bias=9.81*(front+rear)/(80*(rear-front))
  const s=new Float32Array(32)
  s[24]=4
  for(const [a,b,c,d,up] of [
   [.036,.022,-.01,-.01,1],
   [.02+bias,.02+bias,.02,.02,1],
   [.01+bias,-.01+bias,-.01,.01,1],
   [.021,.007,-.01,-.025,.8]
  ]){
   s.set([a,b,c,d],20);s[30]=up
   root.position.set(0,0,0);root.quaternion.identity()
   suspension.apply(root,s,true)
   assert(root.position.length()<1e-8)
   assert(Math.hypot(root.quaternion.x,root.quaternion.z)<1e-8)
  }
 }
})

test('the inverse axle frame preserves all four steered, spinning wheels and the ground shadow',async()=>{
 for(let i=0;i<3;i++){
  const {root,suspension,wheels,shadow}=await carRig(i)
  const s=new Float32Array(32)
  s.set([.020,.009,-.021,-.033,4],20);s[30]=.997
  root.position.set(820,43,-12)
  root.rotation.set(.035,1.24,-.038,'YXZ')
  shadow.position.y=.027
  for(const [j,w] of wheels.entries()){
   w.rotation.set(1.6+j,j<2?.25:0,0,'YXZ')
   w.position.y+=s[20+j]
   w.getObjectByName('caliper_'+corners[j])!.rotation.x=-w.rotation.x
  }
  const reference=[...wheels,...wheels.map((w,j)=>w.getObjectByName('caliper_'+corners[j])!),shadow]
  const cabin=new T.Group()
  cabin.position.fromArray(CARS[i].seat)
  root.add(cabin);root.updateMatrixWorld(true)
  const before=reference.map(o=>o.matrixWorld.clone()),start=cabin.matrixWorld.clone()
  suspension.apply(root,s,true);root.updateMatrixWorld(true)
  assert(!cabin.matrixWorld.equals(start))
  for(const [j,o] of reference.entries()){
   assert(o.matrixWorld.elements.every((v,k)=>Math.abs(v-before[j].elements[k])<1e-9))
  }
  for(const [enabled,contacts] of [[false,4],[true,0],[true,3]] as const){
   root.position.set(0,0,0);root.quaternion.identity()
   s[24]=contacts;suspension.apply(root,s,enabled)
   assert.equal(root.quaternion.w,1)
   assert.equal(suspension.gear.position.lengthSq(),0)
   assert.equal(suspension.gear.quaternion.w,1)
  }
 }
})

test('stop light lens coordinates are shared and the shader retains city lighting and the stock brake circuit',async()=>{
 for(const [kind,car] of CARS.entries()){
  const bytes=readFileSync('public/models/'+car.id+'.glb')
  const doc=JSON.parse(bytes.toString('utf8',20,20+bytes.readUInt32LE(12)))
  const body=doc.meshes.find((m:{name:string})=>m.name==='Body geometry')
  const slot=body.primitives.findIndex((p:{material:number})=>doc.materials[p.material].name==='Brake')
  const {scene}=await readRig(car.id)
  const g=(scene.getObjectByName('Body')!.children[slot] as T.Mesh).geometry
  const mat=new T.MeshPhysicalMaterial({name:'Brake',emissiveIntensity:3.25})
  stopLamp(g,mat,kind)
  const edge=g.getAttribute('guideHeight')
  assert.equal(edge.count,g.getAttribute('position').count)
  assert(edge.array.includes(255)&&edge.array.includes(0))
  stopLamp(g,mat.clone(),kind)
  assert.equal(edge,g.getAttribute('guideHeight'))
  const mesh=new T.Mesh(g,mat)
  new UrbanLight().bind(mesh)
  const p={vertexShader:T.ShaderLib.physical.vertexShader,
   fragmentShader:T.ShaderLib.physical.fragmentShader,uniforms:{}} as Parameters<T.Material['onBeforeCompile']>[0]
  mat.onBeforeCompile(p,{} as T.WebGLRenderer)
  assert.equal(p.fragmentShader.split('#include <emissivemap_fragment>').length,2)
  assert(p.uniforms.cityField&&p.uniforms.lampConfig)
  assert.equal(mat.emissiveIntensity,3.25)
 }
})
