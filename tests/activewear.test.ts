import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {readRig} from '../tools/read-rig'
import {prepareRoadAsset} from '../src/view/road-pack'
import {Activewear,FabricResponse,fitActivewear} from '../src/view/activewear'

async function rig(){
 const g=prepareRoadAsset(await readRig('ro/han_isol'),'han_isol')
 // The test loader strips all images and materials, leaving the real
 // vertex data, skin weights and animation clips in their original order.
 const cloth=g.scene.getObjectByName('han_isol_body_3') as T.SkinnedMesh
 const material=new T.MeshStandardMaterial()
 material.name='cloth';cloth.material=material
 return {g,cloth}
}

test('Rest-space garment offsets are millimetres and do not move cuffs, zipper or tights',async()=>{
 const {cloth}=await rig()
 const original=cloth.geometry,cut=fitActivewear(original)
 assert.equal(fitActivewear(original),cut)
 assert.equal(original.morphAttributes.position,undefined)
 assert.deepEqual(cut.attributes.skinWeight.array,original.attributes.skinWeight.array)
 assert.deepEqual(cut.attributes.skinIndex.array,original.attributes.skinIndex.array)
 assert.equal(cut.morphAttributes.position.length,5)
 const p=cut.attributes.position,mask=cut.attributes.jacketPanel
 let changed=0,peak=0
 for(let i=0;i<p.count;i++){
  let distance=0
  for(const [j,shape] of cut.morphAttributes.position.entries()){
   const movement=new T.Vector3().fromBufferAttribute(shape,i).length()
   assert.ok(movement<=[.00401,.00901,.00501,.003,.003][j])
   if(j===1)peak=Math.max(peak,movement)
   distance+=movement
  }
  if(mask.getX(i)!==1||Math.abs(p.getX(i)+.003)<.016)assert.equal(distance,0)
  if(distance>0)changed++
 }
 assert.ok(peak>.008&&changed>400&&changed<4500)
 assert.ok(cut.morphAttributes.normal.every(m=>m.array.every(Number.isFinite)))
})

test('Run and sprint use the uploaded pose, both fits share the same pause, and support limits excursion',async()=>{
 const {g,cloth}=await rig()
 const wear=new Activewear(g.scene),mix=new T.AnimationMixer(g.scene)
 function simulate(name:string,fps:number){
  mix.stopAllAction()
  wear.update(.02,false,true)
  const clip=g.animations.find(a=>a.name===name)!
  mix.clipAction(clip).play()
  let daily=0,training=0,samples=0
  for(let i=0;i<3*fps;i++){
   mix.update(1/fps)
   wear.training=false
   wear.update(1/fps,false,false)
   if(i<fps)continue
   const w=cloth.morphTargetInfluences!
   assert.ok(w.every(v=>Math.abs(v)<=1))
   const before=w.slice()
   daily+=w[1]**2
   wear.training=true
   training+=w[1]**2
   wear.training=false
   wear.update(0,false,false)
   assert.deepEqual(w,before)
   samples++
  }
  return [daily,training].map(m=>Math.sqrt(m/samples)*9)
 }
 const idle=simulate('Idle',60),walk=simulate('Walk',60)
 const run=simulate('Run',60),sprint=simulate('Sprint',60),phone=simulate('Sprint',30)
 console.log('Vertical fabric response in mm RMS [rose, navy]',{idle,walk,run,sprint,phone})
 assert.ok(idle[0]<.2&&walk[0]>.2&&run[0]>walk[0]&&sprint[0]>run[0])
 assert.ok(sprint[1]<sprint[0]*.85&&sprint.every((v,i)=>Math.abs(v-phone[i])<.65))
 wear.update(.016,false,true)
 assert.ok(cloth.morphTargetInfluences!.every(x=>x===0))
})

test('Belt clearance, frame gaps and station transfers bound the seated response',()=>{
 const s=new FabricResponse(),p=new T.Vector3(0,1.3,-.11)
 for(let k=0;k<85;k++)s.step(p,1/60,false,true,-7)
 assert.ok(s.travel.z<0&&s.travel.z>=-.0014)
 p.y-=.49
 s.step(p,1/60,false,false,0)
 assert.equal(s.travel.length(),0)
 for(let k=0;k<80;k++)s.step(p,1/60,true,true,6)
 assert.ok(s.travel.z>0)
 s.step(p,.75,true,true,6)
 assert.equal(s.travel.length(),0)
})
