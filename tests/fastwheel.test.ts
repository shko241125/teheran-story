import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import * as T from 'three'
import {CARS} from '../src/drive'
import {fitWheels,wheelProfiles} from '../src/view/fastwheel'
import {UrbanLight} from '../src/view/light'
import {readRig} from '../tools/read-rig'

function shader(mat:T.Material){
 const source={vertexShader:T.ShaderLib.physical.vertexShader,
  fragmentShader:T.ShaderLib.physical.fragmentShader,uniforms:{}} as Parameters<T.Material['onBeforeCompile']>[0]
 mat.onBeforeCompile(source,{} as T.WebGLRenderer)
 return source
}

test('the sidewall, tread and brake masks match all twelve shipped wheel meshes',async()=>{
 for(const [kind,car] of CARS.entries()){
  const profile=wheelProfiles[kind]
  const glb=await readFile('public/models/'+car.id+'.glb')
  const doc=JSON.parse(glb.toString('utf8',20,20+glb.readUInt32LE(12)))
  const {scene}=await readRig(car.id)
  for(const corner of ['FL','FR','RL','RR']){
   const name='wheel_'+corner,wheel=scene.getObjectByName(name)!
   const node=doc.nodes.find((o:{name:string})=>o.name===name)
   const prims=doc.meshes[node.mesh].primitives
   const parts=prims.map((p:{material:number})=>doc.materials[p.material].name)
   assert.deepEqual(parts,['Rubber','Alloy'])
   const rubber=(wheel.children[0] as T.Mesh).geometry.getAttribute('position')
   let width=0,radius=0
   for(let i=0;i<rubber.count;i++){
    width=Math.max(width,Math.abs(rubber.getX(i))*2)
    radius=Math.max(radius,Math.hypot(rubber.getY(i),rubber.getZ(i)))
   }
   assert(Math.abs(width-profile.width)<.001)
   assert(Math.abs(radius-car.r)<.001)
   const metal=(wheel.children[1] as T.Mesh).geometry.getAttribute('position')
   let disc=0,bead=0
   for(let i=0;i<metal.count;i++){
    const axle=Math.abs(metal.getX(i))*2/profile.width
    const r=Math.hypot(metal.getY(i),metal.getZ(i))/(car.r*profile.rim)
    if(axle>.547&&axle<.579&&r>.46&&r<.778)disc++
    if(axle>.96&&r>.88&&r<.99)bead++
   }
   assert(disc>=36&&bead>=48,car.id+' '+corner+' rotor and rim')
  }
 }
})

test('wheel-only finishes share materials and compose once with urban lighting',()=>{
 const atlas=new T.DataTexture(),keys=new Set<string>()
 for(const [kind,car] of CARS.entries()){
  const root=new T.Group(),body=new T.MeshPhysicalMaterial({name:'Alloy'})
  const rubber=new T.MeshPhysicalMaterial({name:'Rubber'})
  const caliper=new T.MeshStandardMaterial({name:'Trim'})
  root.add(new T.Mesh(undefined,body))
  const wheels=Array.from({length:4},()=>{
   const wheel=new T.Group()
   wheel.add(new T.Mesh(undefined,rubber),new T.Mesh(undefined,body),new T.Mesh(undefined,caliper))
   root.add(wheel)
   return wheel
  })
  const child=(i:number,j:number)=>(wheels[i].children[j] as T.Mesh).material as T.Material
  const objects=root.getObjectsByProperty('isMesh',true)
  fitWheels(wheels,kind,atlas)
  assert.deepEqual(root.getObjectsByProperty('isMesh',true),objects)
  assert.notEqual(child(0,1),body)
  const city=new UrbanLight()
  city.bind(root)
  assert(!shader(body).vertexShader.includes('wheelLocal'))
  for(let i=0;i<4;i++){
   assert.equal(child(i,2),caliper)
   for(const part of [0,1]){
    const mat=child(i,part),s=shader(mat)
    keys.add(mat.customProgramCacheKey())
    assert.equal(mat,child(0,part))
    assert.equal(s.vertexShader.split('varying vec3 fieldPoint;').length,2)
    assert.equal(s.vertexShader.split('wheelLocal=position;').length,2)
    assert.equal(s.uniforms.wheelShape.value.x,car.r)
    assert.equal(s.uniforms.wheelShape.value.w,64*kind)
    assert.equal(s.uniforms.wheelStamp?.value,part===0?atlas:undefined)
   }
  }
 }
 assert.equal(keys.size,2)
})
