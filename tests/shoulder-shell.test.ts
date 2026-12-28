import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {readRig} from '../tools/read-rig'
import {ActorView,type CarView} from '../src/view/assets'
import {alignHan,centreJoints} from '../src/view/han-alignment'
import {shapeHan} from '../src/view/han-form'
import {releaseYoke} from '../src/view/han-yoke'
import {ElbowStudy} from '../src/view/elbow-study'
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

test('The fitted torso has one shallow lumbar curve and a continuous front over the waistband',async()=>{
 const {mesh}=await rig()
 const p=mesh.geometry.attributes.position,idx=[...mesh.geometry.index!.array,...(mesh.parent as T.SkinnedMesh).geometry.index!.array]
 // Intersect actual triangles, excluding unused vertices in the ponytail cut.
 function depth(x:number,y:number,sign=1){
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
   z=Math.max(z,sign*(p.getZ(a)*(1-u-v)+p.getZ(b)*u+p.getZ(c)*v))
  }
  return z*1000
 }
 // Measure surface intersections at the same lateral coordinates,
 // including both sides of the garment split. A single vertex extreme
 // cannot distinguish a projecting seam from a hollow below it.
 for(const x of [-.07,-.03,0,.03,.07]){
  const delta=Math.abs(depth(x,1.01,-1)-depth(x,.99,-1))
  assert(delta<4.5)
  const front=Array.from({length:17},(_,i)=>depth(x,.95+.02*i,-1))
  assert(front.every(Number.isFinite))
  for(let k=1;k<front.length-1;k++){
   // The upper rib apex turns faster than the lower panel.
   const curvature=Math.abs(front[k-1]+front[k+1]-2*front[k])
   assert(curvature<(k>=13?6.5:5),`front curvature at ${x}, ${.95+.02*k} = ${curvature}`)
  }
 }
 // Oblique views expose a notch that the centreline alone misses.
 const sideLine=(x:number)=>Array.from({length:23},(_,i)=>depth(x,1+i*.01))
 const left=sideLine(-.13),right=sideLine(.13)
 for(let k=0;k<left.length;k++){
  assert(Math.abs(left[k]-right[k])<5)
  for(const line of [left,right]){
   assert(line[k]>27&&line[k]<64)
   if(k)assert(Math.abs(line[k]-line[k-1])<5.5)
  }
 }
 const centre=Array.from({length:21},(_,i)=>depth(0,(1000+i*20)/1000))
 console.log('Back depths every 20 mm',centre.map(Math.round))
 assert(centre[9]>94&&centre[9]<102)
 assert(centre[13]>102&&centre[13]<109)
 assert(Math.max(...centre)-Math.min(...centre)<19)
 for(let i=1;i<centre.length-1;i++){
  assert(Math.abs(centre[i-1]-2*centre[i]+centre[i+1])<5)
  if(i>=9&&i<15)assert(centre[i+1]>=centre[i]-.6)
  if(i>=17)assert(centre[i+1]<centre[i])
 }
 for(const side of [-1,1]){
  assert(Math.abs(depth(side*.03,1.14)-depth(0,1.14))<1)
  // Keep the body of the scapula under the knit, but make the
  // high ridge recede into the collar instead of projecting past it.
  const blade=depth(side*.08,1.34)-depth(0,1.34)
  const top=depth(side*.08,1.4)-depth(0,1.4)
  assert(blade> -6&&blade< -2)
  assert(top> -9&&top< -1)
  assert(Math.abs(blade-(depth(-side*.08,1.34)-depth(0,1.34)))<1)
  assert(depth(side*.08,1.34)>depth(side*.125,1.34)+5)
 }
})

test('Scapular travel stays distinct from submillimetre garment slip, including while paused',async()=>{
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
 assert(maxPit>3&&maxBlade>5&&modes[2]>.8&&modes[3]>.15&&modes[3]<.425&&peak<22)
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

test('Both sleeves keep their sections through gait, a steady grip and steering reversals',async()=>{
 const {mesh,sample,actor,grip,motion}=await rig()
 const {position:p}=mesh.geometry.attributes
 const bones=mesh.skeleton
 const v=new T.Vector3(),bind=new T.Vector3(),mat=new T.Matrix4(),radial=new T.Vector3()
 const centre=(i:number)=>new T.Vector3().setFromMatrixPosition(bones.boneInverses[i].clone().invert())
 const panels=['ArmL','ArmR','ForearmL','ForearmR'].map((name,j)=>{
  const bone=bones.bones.findIndex(b=>b.name===name)
  const joint=(j<2?'Forearm':'Hand')+name.slice(-1)
  const base=centre(bone),axis=centre(bones.bones.findIndex(b=>b.name===joint)).sub(base).normalize()
  const ids=[...new Set(mesh.geometry.index!.array)].filter(i=>{
   const u=p.getX(i)*(j%2?1:-1),y=p.getY(i)
   // Exclude the elbow crease, shoulder cap and cuff.
   return j<2?u>.163&&y>=1.16&&y<=1.25:u>.182&&y>=.925&&y<=1.03
  })
  assert(ids.length>200)
  return {name,bone,base,axis,ids,travel:0,radius:0,axial:0}
 })
 function measure(){
  actor.root.updateMatrixWorld(true)
  for(const panel of panels){
   const {bone,base,axis,ids}=panel
   mat.copy(bones.boneInverses[bone]).invert()
    .multiply(bones.bones[bone].matrixWorld.clone().invert()).multiply(mesh.matrixWorld)
   for(const i of ids){
    mesh.getVertexPosition(i,v).applyMatrix4(mat).sub(base)
    bind.fromBufferAttribute(p,i).sub(base)
    const lengthChange=Math.abs(v.dot(axis)-bind.dot(axis))
    const radiusChange=Math.abs(radial.copy(v).projectOnPlane(axis).length()-radial.copy(bind).projectOnPlane(axis).length())
    panel.travel=Math.max(panel.travel,1000*v.distanceTo(bind))
    panel.radius=Math.max(panel.radius,1000*radiusChange)
    panel.axial=Math.max(panel.axial,1000*lengthChange)
   }
  }
 }
 function check(pose:string){
  for(const {name,travel,radius,axial} of panels){
   console.log(pose,name,'peak displacement, radius and axial change (mm)',travel,radius,axial)
   // Pronation moves the material around the bone, so its radius
   // and length are more meaningful than point travel on the wheel.
   const rolling=name.startsWith('Forearm')&&(pose==='Hold'||pose==='Drive')
   assert(radius<(rolling?.17:.35))
   assert(axial<.35)
   if(!rolling)assert(travel<.4)
  }
  for(const panel of panels)panel.travel=panel.radius=panel.axial=0
 }
 for(const action of ['Walk','Run']){
  const dt=actor.actions.get(action)!.getClip().duration/48
  for(let k=0;k<48;k++){
   sample(action,k*dt,k?dt:.25)
   measure()
  }
  check(action)
 }
 const steering=new T.Group(),axis=new T.Vector3(0,-Math.sin(Math.PI/9),-Math.cos(Math.PI/9))
 actor.root.add(steering)
 steering.position.set(0,1.272,-.515)
 const car={root:actor.root,steering,angle:0} as CarView
 actor.play('Drive',1,0)
 for(const name of ['Hold','Drive']){
  for(let k=0;k<48;k++){
   grip.restore();actor.mixer.setTime(.25)
   car.angle=name==='Hold'?0:STEERING_LIMIT*Math.sin(k*Math.PI/24)
   steering.quaternion.setFromAxisAngle(axis,car.angle)
   grip.pose(car,1/60,false)
   grip.support!()
   grip.effort!.update(1/60)
   motion.update(1/60)
   measure()
  }
  check(name)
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

test('Inner shoulder and elbow panels resist collapse and excessive stretch across both sides',async()=>{
 const {actor,mesh,sample,grip,motion}=await rig()
 const {position:p}=mesh.geometry.attributes,idx=mesh.geometry.index!.array
 const points=new Map<number,T.Vector3>()
 const a=new T.Vector3(),b=a.clone(),centre=a.clone()
 function twiceArea(j:number){
  const v=points.get(idx[j])!
  return a.subVectors(points.get(idx[j+1])!,v).cross(b.subVectors(points.get(idx[j+2])!,v)).length()
 }
 const faces:{j:number,elbow:boolean,rest:number,min:number,max:number}[]=[]
 for(let j=0;j<idx.length;j+=3){
  centre.setScalar(0)
  for(let k=j;k<j+3;k++)centre.add(a.fromBufferAttribute(p,idx[k]))
  const x=Math.abs(centre.x)/3,h=centre.y/3
  const elbow=x>.166&&h>=1.03&&h<1.155
  if(!elbow&&!(x>.115&&x<.185&&h>=1.215&&h<=1.325))continue
  for(let k=j;k<j+3;k++)points.set(idx[k],new T.Vector3().fromBufferAttribute(p,idx[k]))
  const rest=twiceArea(j)
  // Skip tiny stitches below 3 square mm and UV degeneracies.
  if(rest>6e-6)faces.push({j,elbow,rest,min:1,max:1})
 }
 function measure(){
  actor.root.updateMatrixWorld(true)
  for(const [i,v] of points)mesh.getVertexPosition(i,v)
  for(const t of faces){
   const ratio=twiceArea(t.j)/t.rest
   assert(Number.isFinite(ratio))
   t.min=Math.min(t.min,ratio)
   t.max=Math.max(t.max,ratio)
  }
 }
 function check(action:string){
  for(const elbow of [false,true]){
   const group=faces.filter(t=>t.elbow===elbow)
   const compressed=group.filter(t=>t.min<.25).length
   const stretched=group.filter(t=>t.max>2).length
   console.log(action,elbow?'elbow':'axilla',group.length,'below 25%',compressed,'above 200%',stretched)
   assert(group.length>(elbow?1250:1600))
   assert.equal(compressed,0)
   assert(stretched<=(action==='Drive'&&!elbow?4:0))
   assert(group.every(t=>t.min>.29&&t.max<2.09))
  }
  for(const t of faces)t.min=t.max=1
 }
 const dt=actor.actions.get('Run')!.getClip().duration/48
 for(let k=0;k<48;k++){
  sample('Run',k*dt,k?dt:.25)
  measure()
 }
 check('Run')
 const steering=new T.Group(),axis=new T.Vector3(0,-Math.sin(Math.PI/9),-Math.cos(Math.PI/9))
 actor.root.add(steering)
 steering.position.set(0,1.272,-.515)
 const car={root:actor.root,steering,angle:0} as CarView
 actor.play('Drive',1,0)
 for(let k=0;k<48;k++){
  grip.restore();actor.mixer.setTime(.25)
  car.angle=STEERING_LIMIT*Math.sin(k*Math.PI/24)
  steering.quaternion.setFromAxisAngle(axis,car.angle)
  grip.pose(car,1/60,false)
  grip.support!()
  grip.effort!.update(1/60)
  motion.update(1/60)
  measure()
 }
 check('Drive')
 const elbows=new ElbowStudy(actor.skin)
 grip.restore()
 actor.play('Run',1,0)
 const interval=actor.actions.get('Run')!.getClip().duration/15
 for(const angle of [106,115,125,135]){
  elbows.degrees=angle
  for(let k=0;k<15;k++){
   elbows.restore()
   actor.mixer.setTime((k+.6)*interval)
   elbows.apply()
   grip.support!();grip.effort!.update(k?interval:.25);motion.update(k?interval:.25)
   measure()
  }
  const patch=faces.filter(t=>t.elbow)
  const stretch=patch.filter(t=>t.max>2).length
  console.log('Elbow stress test',angle,stretch,Math.max(...patch.map(t=>t.max)))
  assert.equal(stretch,0)
  assert(patch.every(t=>t.min>.25))
  for(const t of faces)t.min=t.max=1
 }
 elbows.restore()
})

test('Fitted controls keep their weights normalized and sewn across the atlas',async()=>{
 const {mesh}=await rig()
 const {position,skinIndex,skinWeight}=mesh.geometry.attributes
 const known=new Map<string,Map<number,number>>()
 let shared=0
 for(const i of new Set(mesh.geometry.index!.array)){
  const x=position.getX(i),y=position.getY(i),z=position.getZ(i)
  if(y<1.033||y>1.35||Math.abs(x)<.115)continue
  const key=[x,y,z].map(x=>Math.round(x*1e5)).join('/')
  const links=new Map<number,number>()
  let sum=0
  for(let k=0;k<4;k++){
   const w=skinWeight.getComponent(i,k),id=skinIndex.getComponent(i,k)
   assert(w>=0&&w<=1)
   if(w>0)links.set(id,(links.get(id)??0)+w)
   sum+=w
  }
  assert(Math.abs(sum-1)<1e-5)
  const twin=known.get(key)
  if(twin){
   shared++
   for(const [j,v] of links)assert(Math.abs(v-(twin.get(j)??0))<.001)
  }
  known.set(key,links)
 }
 assert(shared>50)
})

test('Deep bend inspection preserves both bones, the sampled inner gap and the original pose',async()=>{
 const {actor,grip,motion,mesh}=await rig()
 const elbows=new ElbowStudy(actor.skin)
 actor.play('Idle',1,0)
 actor.mixer.setTime(.05)
 const arms=['L','R'].map(side=>{
  const [upper,joint,hand]=['Arm','Forearm','Hand'].map(name=>actor.skin.getObjectByName(name+side)!)
  return {upper,joint,hand,rest:joint.quaternion.clone(),a:joint.position.length(),b:hand.position.length()}
 })
 const p=mesh.geometry.attributes.position,idx=mesh.geometry.index!.array
 for(const deg of [45,75,90,105,120,135,120,45]){
  elbows.degrees=deg
  elbows.apply()
  grip.support!();grip.effort!.update(.25);motion.update(.25)
  actor.root.updateMatrixWorld(true)
  for(const {upper,joint,hand,a,b} of arms){
   const centre=joint.getWorldPosition(new T.Vector3())
   const u=upper.getWorldPosition(new T.Vector3()).sub(centre)
   const v=hand.getWorldPosition(new T.Vector3()).sub(centre)
   assert(Math.abs(u.length()-a)<1e-5&&Math.abs(v.length()-b)<1e-5)
   assert(Math.abs(180-T.MathUtils.radToDeg(u.angleTo(v))-deg)<.01)
   const fold=upper.getObjectByName('SleeveFold'+joint.name.slice(-1))
   assert.equal(fold?.visible??false,deg>=120)
   if(deg===135){
    assert(fold instanceof T.Mesh)
    const crest=fold.localToWorld(new T.Vector3(0,0,.075)).sub(centre)
    const inside=u.clone().normalize().add(v.clone().normalize()).normalize()
    assert(crest.dot(inside)>.074&&crest.angleTo(inside)<.001)
   }
   if(deg<120&&deg!==90)continue
   // Section through the flexion plane. Check both sides of the
   // concave arc against its bisector, even on triangles with good area.
   u.normalize();v.normalize()
   const axis=new T.Vector3().crossVectors(u,v).normalize()
   const bisect=u.clone().sub(v).normalize()
   const point=new T.Vector3()
   const forward=u.clone().add(v).normalize()
   const section=new Map<number,{x:number,y:number,z:number}>()
   for(const i of new Set(idx)){
    if(p.getX(i)*(joint.name.endsWith('L')?-1:1)<.16||p.getY(i)<.975||p.getY(i)>1.21)continue
    mesh.getVertexPosition(i,point).applyMatrix4(mesh.matrixWorld).sub(centre)
    section.set(i,{x:point.dot(axis),y:point.dot(bisect),z:point.dot(forward)})
   }
   // A centre section misses a notch beside the biceps. Move the
   // cutting plane across the elbow axis, keeping the same bisector.
   const measure=(cut:number)=>{
    let count=0,min=Infinity,baseDepth=Infinity
    for(let k=0;k<idx.length;k+=3)for(let j=0;j<3;j++){
     const a=idx[k+j],b=idx[k+(j+1)%3]
     const q=section.get(a),r=section.get(b)
     if(!q||!r||q.x<cut||r.x>=cut)continue
     const t=(q.x-cut)/(q.x-r.x)
     const h=T.MathUtils.lerp(p.getY(a),p.getY(b),t)-1.093
     // Track the floor of the hollow along the inner bisector.
     // A narrow divot can leave every triangle area in range.
     if(Math.abs(h)<.015&&T.MathUtils.lerp(p.getZ(a),p.getZ(b),t)<.01)
      baseDepth=Math.min(baseDepth,T.MathUtils.lerp(q.z,r.z,t))
     if(Math.abs(h)<.019||Math.abs(h)>.08||T.MathUtils.lerp(p.getZ(a),p.getZ(b),t)>.018)continue
     min=Math.min(min,T.MathUtils.lerp(q.y,r.y,t)*Math.sign(h))
     count++
    }
    return {count,min,baseDepth}
   }
   const {count,min,baseDepth}=measure(0)
   if(deg===135){
    let shallowest=Infinity,smallestGap=Infinity
    for(let mm=-24;mm<=24;mm+=3){
     const slice=mm===0?{count,min,baseDepth}:measure(mm*.001)
     assert(slice.count>=8&&slice.baseDepth>.044&&slice.baseDepth<.061)
     assert(slice.min>.0016,joint.name+' at '+mm+' mm')
     shallowest=Math.min(shallowest,slice.baseDepth)
     smallestGap=Math.min(smallestGap,slice.min)
    }
    console.log('17 sections, minimum depth and clearance (mm)',joint.name,shallowest*1000,smallestGap*1000)
   }
   // A sharp V used to deepen by nearly a centimetre after 90°.
   // The fabric should bridge the two pads without filling the joint.
   console.log('Inner elbow depth (mm)',joint.name,deg,baseDepth*1000)
   const floor=deg===90?.042:deg===120?.048:.050
   assert(baseDepth>floor&&baseDepth<(deg===90?.055:.058))
   console.log('Inner elbow clearance (mm)',joint.name,deg,count,min*1000)
   assert(count>=12&&min>.0015)
  }
 }
 elbows.restore()
 for(const {joint,rest} of arms)assert(joint.quaternion.equals(rest))
})

test('Posterior shoulder rounds into the sleeve and open fingers release for a grip',async()=>{
 const {actor,mesh,sample}=await rig()
 const p=mesh.geometry.attributes.position
 const hand=actor.skin.getObjectByName('Han_Isol_2') as T.SkinnedMesh
 const names=hand.morphTargetDictionary!,values=hand.morphTargetInfluences!
 for(const side of ['L','R']){
  const sign=side==='L'?-1:1
  let shoulder=0
  for(const i of mesh.geometry.index!.array){
   if(p.getX(i)*sign<.16||p.getY(i)<1.365||p.getY(i)>1.417)continue
   shoulder=Math.max(shoulder,p.getZ(i))
  }
  console.log('Rear shoulder envelope (mm)',side,shoulder*1000)
  assert(shoulder>.055&&shoulder<.079)
  const slot=names['Rest'+side]
  const offsets=hand.geometry.morphAttributes.position![slot]
  const pos=hand.geometry.attributes.position
  const peaks=[0,0,0,0]
  for(let i=0;i<pos.count;i++){
   const d=Math.hypot(offsets.getX(i),offsets.getY(i),offsets.getZ(i))
   if(d<1e-6)continue
   assert(pos.getX(i)*sign>.19&&pos.getY(i)<.758&&d<.024)
   const z=pos.getZ(i)*1000,j=z< -38.8?0:z< -20.45?1:z< -2.7?2:3
   peaks[j]=Math.max(peaks[j],d*1000)
  }
  console.log('Independent fingertip arcs (mm)',side,peaks)
  assert(peaks[0]>2&&peaks[1]>peaks[0]&&peaks[2]>peaks[1]&&peaks[3]>peaks[2])
  for(const name of ['Idle','Run','Drive','Walk']){
   sample(name,.05,.25)
   if(name==='Drive')assert.equal(values[slot],0)
   else assert(values[slot]>.7)
  }
 }
})
