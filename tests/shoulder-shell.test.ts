import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {readRig} from '../tools/read-rig'
import {ActorView,type CarView} from '../src/view/assets'
import {alignHan,centreJoints} from '../src/view/han-alignment'
import {shapeHan} from '../src/view/han-form'
import {releaseYoke} from '../src/view/han-yoke'
import {DriverGrip} from '../src/view/grip'
import {fields} from '../src/view/shoulder-shell'
import {channels} from '../src/view/muscle'
import {STEERING_LIMIT} from '../src/drive'

async function rig(){
 const {scene,animations}=await readRig('isol-han')
 const mesh=scene.getObjectByName('Han_Isol_1') as T.SkinnedMesh
 mesh.geometry=centreJoints(releaseYoke(shapeHan(mesh.geometry)))
 const actor=Object.create(ActorView.prototype) as ActorView
 const root=new T.Group()
 root.add(scene)
 Object.assign(actor,{root,skin:scene,shadow:new T.Mesh(),gripLoad:new T.Vector4(),mixer:new T.AnimationMixer(scene)})
 actor.actions=new Map(animations.map(c=>{
  alignHan(c)
  return [c.name,actor.mixer.clipAction(c)]
 }))
 const grip=new DriverGrip(actor),motion=grip.shell!
 const jacket=mesh.getObjectByName('Han_Jacket') as T.SkinnedMesh
 const offset=jacket.geometry.attributes.shellOffset
 const sample=(name:string,t:number,dt:number)=>{
  actor.play(name,1,0)
  actor.mixer.setTime(t)
  grip.support!()
  grip.effort!.update(dt)
  motion.update(dt)
 }
 return {actor,mesh:jacket,grip,motion,offset,sample}
}

test('The lumbar curve has one shallow minimum and rolls into paired scapular surfaces',async()=>{
 const {mesh}=await rig()
 const p=mesh.geometry.attributes.position,idx=[...mesh.geometry.index!.array,...(mesh.parent as T.SkinnedMesh).geometry.index!.array]
 // Intersect actual triangles, excluding unused vertices in the ponytail cut.
 function depth(x:number,y:number){
  let z=-Infinity
  for(let i=0;i<idx.length;i+=3){
   const a=idx[i],b=idx[i+1],c=idx[i+2]
   const ax=p.getX(a),ay=p.getY(a)
   if(y<Math.min(ay,p.getY(b),p.getY(c))||y>Math.max(ay,p.getY(b),p.getY(c)))continue
   const bx=p.getX(b)-ax,by=p.getY(b)-ay,cx=p.getX(c)-ax,cy=p.getY(c)-ay
   const det=bx*cy-cx*by
   if(Math.abs(det)<1e-12)continue
   const u=((x-ax)*cy-(y-ay)*cx)/det,v=((y-ay)*bx-(x-ax)*by)/det
   if(u<0||v<0||u+v>1)continue
   z=Math.max(z,p.getZ(a)*(1-u-v)+p.getZ(b)*u+p.getZ(c)*v)
  }
  return z*1000
 }
 const centre=Array.from({length:21},(_,i)=>depth(0,(1000+i*20)/1000))
 console.log('Back depths every 20 mm',centre.map(Math.round))
 assert(centre[9]>81&&centre[9]<88)
 assert(centre[13]>86&&centre[13]<94)
 assert(Math.max(...centre)-Math.min(...centre)<18)
 for(let i=1;i<centre.length-1;i++){
  assert(Math.abs(centre[i-1]-2*centre[i]+centre[i+1])<5)
  if(i>=9)assert(centre[i+1]>=centre[i]-.6)
 }
 for(const side of [-1,1]){
  assert(depth(side*.03,1.14)>depth(0,1.14)+1)
  assert(depth(side*.08,1.34)>depth(0,1.34)+6)
  assert(depth(side*.08,1.34)>depth(side*.125,1.34)+5)
 }
})

test('Scapular travel, skin shear and cloth lag are distinct, bounded and reversible when paused',async()=>{
 const {sample,motion,offset,mesh}=await rig()
 const {position:p}=mesh.geometry.attributes
 const modes=[0,0,0,0],a=new T.Vector3(),b=new T.Vector3()
 const atlas=new Set(mesh.geometry.index!.array)
 const points=[...atlas].filter(i=>p.getY(i)>1.015&&p.getY(i)<1.5)
 const diffs=new Float32Array(p.count*3)
 let maxPit=0,maxBlade=0,peak=0
 for(let frame=0;frame<=40;frame++){
  sample('Run',frame/60,1/60)
  const final=offset.array.slice()
  if(frame%4)continue
  for(const stage of [0,1,2,3] as const){
   motion.update(0,stage)
   for(const i of points){
    a.fromBufferAttribute(offset,i).multiplyScalar(.001)
    if(stage===0)assert.equal(a.lengthSq(),0)
    if(stage===3)peak=Math.max(peak,a.length())
    const delta=a.distanceTo(b.fromArray(diffs,i*3))
    if(stage===1){
     const x=Math.abs(p.getX(i)),y=p.getY(i)
     if(x>.12&&x<.165&&y>1.22&&y<1.31)maxPit=Math.max(maxPit,delta)
     if(x>.055&&x<.112&&y>1.27&&y<1.37&&p.getZ(i)>.055)maxBlade=Math.max(maxBlade,delta)
    }
    modes[stage]=Math.max(modes[stage],delta)
    a.toArray(diffs,i*3)
   }
  }
  assert.deepEqual(offset.array,final)
 }
 for(const i of atlas){
  if(p.getY(i)<1.015||p.getY(i)>1.497||Math.abs(p.getX(i))<.009)
   assert.equal(a.fromBufferAttribute(offset,i).lengthSq(),0)
 }
 console.log('Peak change (mm) blade, underarm, skin, cloth and total',maxBlade,maxPit,...modes.slice(2),peak)
 assert(maxPit>3&&maxBlade>5&&modes[2]>.8&&modes[3]>1&&peak<22)
 for(let frame=0;frame<75;frame++)sample('Idle',0,1/60)
 assert(motion.skin.state.every((v,i)=>Math.abs(v-motion.fabric.state[i])<.0001))
})

test('Steering moves the loaded blade without displacing either grip target',async()=>{
 const {actor,grip,motion,mesh}=await rig()
 const steering=new T.Group(),axis=new T.Vector3(0,-Math.sin(Math.PI/9),-Math.cos(Math.PI/9))
 actor.root.add(steering)
 steering.position.set(0,1.272,-.515)
 const car={root:actor.root,steering,angle:0} as CarView
 const hands=['L','R'].map(side=>actor.skin.getObjectByName('Hand'+side)!)
 const v=new T.Vector3(),point=new T.Vector3()
 actor.play('Drive',1,0)
 let max=0
 for(let i=0;i<=60;i++){
  grip.restore();actor.mixer.setTime(.25)
  car.angle=STEERING_LIMIT*Math.cos(Math.PI*i/30)
  steering.quaternion.setFromAxisAngle(axis,car.angle)
  grip.pose(car,1/60,false)
  grip.support!()
  const fixed=hands.map(o=>o.getWorldPosition(new T.Vector3()))
  grip.effort!.update(1/60)
  motion.update(1/60)
  if(i===0||i===30||i===60){
   const arms=motion.skin.state
   assert((arms[channels]-arms[channels+4])*Math.sign(car.angle)>.15)
   // The elevated shoulder must activate, with opposite sides at lock.
   assert((arms[channels+1]-arms[channels+5])*Math.sign(car.angle)>.22)
   const samples=new Map<number,T.Vector3>()
   for(const id of new Set(mesh.geometry.index!.array)){
    const p=mesh.geometry.attributes.position
    if(Math.abs(p.getX(id))<.06||p.getY(id)<1.15||p.getY(id)>1.43)continue
    samples.set(id,mesh.getVertexPosition(id,point).clone())
   }
   motion.update(0,0)
   for(const [id,a] of samples)max=Math.max(max,mesh.getVertexPosition(id,v).distanceTo(a))
   motion.update(0,3)
  }
  hands.forEach((o,j)=>assert(o.getWorldPosition(v).equals(fixed[j])))
 }
 console.log('Maximum seated shell offset (mm)',max*1000)
 assert(max>.005&&max<.022)
})

test('Shoulder motion stays in phase across render rates and clears on a seat change',async()=>{
 const {motion,sample,offset}=await rig()
 const frames:number[][]=[]
 for(const hz of [30,60,120]){
  sample('Run',0,.25)
  const take:number[]=[]
  for(let i=1;i<=hz;i++){
   sample('Run',i/hz,1/hz)
   if(i%(hz/30)===0)take.push(...motion.fabric.state.slice(channels))
  }
  frames.push(take)
 }
 const errors=frames.slice(0,2).map(t=>Math.max(...t.map((x,i)=>Math.abs(x-frames[2][i]))))
 console.log('Maximum normalized cloth driver error at 30 and 60 Hz vs 120 Hz',errors)
 assert(errors[0]<.11&&errors[1]<.05)
 sample('Drive',0,1/60)
 assert.deepEqual(motion.skin.state,motion.fabric.state)
 motion.update(0,0)
 assert(offset.array.every(v=>!v))
})

test('Both sleeve shafts keep a stable section throughout a sprint',async()=>{
 const {mesh,sample,actor}=await rig()
 const {position:p}=mesh.geometry.attributes
 const bones=mesh.skeleton
 const v=new T.Vector3(),bind=new T.Vector3(),mat=new T.Matrix4()
 const panels=['ArmL','ArmR','ForearmL','ForearmR'].map((name,j)=>{
  const bone=bones.bones.findIndex(b=>b.name===name)
  const ids=[...new Set(mesh.geometry.index!.array)].filter(i=>{
   const u=p.getX(i)*(j%2?1:-1),y=p.getY(i)
   // Exclude the elbow crease, shoulder cap and cuff.
   return j<2?u>.163&&y>=1.16&&y<=1.25:u>.182&&y>=.925&&y<=1.03
  })
  assert(ids.length>50)
  return {bone,ids,peak:new Float32Array(ids.length)}
 })
 const dt=actor.actions.get('Run')!.getClip().duration/48
 for(let k=0;k<48;k++){
  sample('Run',k*dt,k?dt:.25)
  actor.root.updateMatrixWorld(true)
  for(const {bone,ids,peak} of panels){
   mat.copy(bones.boneInverses[bone]).invert()
    .multiply(bones.bones[bone].matrixWorld.clone().invert()).multiply(mesh.matrixWorld)
   for(const [j,i] of ids.entries()){
    mesh.getVertexPosition(i,v).applyMatrix4(mat)
    peak[j]=Math.max(peak[j],1000*v.distanceTo(bind.fromBufferAttribute(p,i)))
   }
  }
 }
 const stats=panels.map(({peak})=>{
  peak.sort()
  return [peak.length,peak[Math.floor(.95*peak.length)],peak.at(-1)!]
 })
 console.log('Sleeve sample count, P95 and max bone-relative travel (mm)',stats)
 for(const [j,[,p95,max]] of stats.entries()){
  assert(p95<(j<2?1.6:.45))
  assert(max<(j<2?3.5:.55))
 }
})

test('Separate jacket faces maintain clearance and friction against the moving skin',async()=>{
 const {mesh,offset,sample,motion}=await rig()
 const body=mesh.parent as T.SkinnedMesh
 const contact=fields.get(body)!.contact!
 assert.equal(contact.jacket,mesh)
 assert.notEqual(contact.skin.attributes.position.array,mesh.geometry.attributes.position.array)
 assert.notEqual(body.geometry.attributes.position.array,mesh.geometry.attributes.position.array)
 assert.equal(body.geometry.index!.count+mesh.geometry.index!.count,50670*3)
 assert.equal(contact.skin.index!.count,mesh.geometry.index!.count)
 const count=contact.skin.attributes.position.count
 assert(count>5000&&count<contact.ids.length)
 const first=contact.skin.attributes.position.array.slice()
 const trial=(friction:number)=>{
  contact.friction=friction
  let min=Infinity,stick=0,slide=0
  for(let k=0;k<36;k++){
   sample('Run',k/60,k===0?.25:1/60)
   min=Math.min(min,contact.minGap)
   stick+=contact.sticking;slide+=contact.sliding
   assert(contact.sticking+contact.sliding===contact.contacts)
  }
  assert(min>1.099&&min<1.101)
  assert(slide>count)
  if(friction)assert(stick>count)
  console.log('Friction, minimum clearance (mm), sticks, slips',friction,min,stick,slide)
  return offset.array.slice()
 }
 const free=trial(0),held=trial(1)
 let changes=0
 for(const i of contact.ids){
  if(Math.abs(free[6*i+1]-held[6*i+1])>40)changes++
 }
 assert(changes>100)
 assert.notDeepEqual(first,contact.skin.attributes.position.array)
 motion.update(0,2)
 assert(mesh.geometry.attributes.clothSlip.array.every(x=>x===0))
 motion.update(0,3)
 assert.deepEqual(offset.array,held)
})
