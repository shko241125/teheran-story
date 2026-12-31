import * as T from 'three'
import type {GLTF} from 'three/addons/loaders/GLTFLoader.js'
import type {FleetModel} from '../fleet'
import {outfits,castList} from './wardrobe'
import {splitLevers} from './scooter-brake'
import {clamp} from '../math'
import type {Expression} from './expression'

// Resolve the archive at the asset boundary. The exported files, including
// their embedded textures, skin weights and morph targets, remain unchanged.
export const pedestrians=[
 ['npc_office_m','npc_elder','ian','agent'],
 ['npc_office_f','npc_jogger','doha','rival'],
 ['npc_hoodie','npc_padded']
]
export const roadCars=['hatch','sport','van','bus','sedan','taxi','suv','truck','patrol']
const aliases:Record<string,string>={
 'isol-han':'han_isol',citizen:'npc_office_m',citizen_f:'npc_office_f',courier:'npc_hoodie',haru:'bus'
}
const people=new Set<string>([...outfits,...castList].map(([id])=>id))
export function roadAsset(id:string){
 const name=aliases[id]??id
 return name==='scooter'||people.has(name)||roadCars.includes(name)?name:undefined
}

const joints:Record<string,string>={hips:'Hips',spine:'Waist',chest:'Chest',neck:'Neck',head:'Head'}
for(const side of ['L','R']){
 for(const [key,name] of Object.entries({
  shoulder:'Clavicle',upperarm:'Arm',forearm:'Forearm',hand:'Hand',
  thigh:'Thigh',shin:'Calf',foot:'Foot',toe:'Sole',finger3_1:'Digits',finger3_3:'Tips'
 }))joints[key+'_'+side]=name+side
}
export const jointName=(key:string)=>joints[key]??key
const actions:Record<string,string>={
 idle:'Idle',walk:'Walk',run:'Run',sprint:'Sprint',drive:'Drive',steer:'Steer',
 enter_car:'Enter',exit_car:'Exit',pulse:'Repair',ride:'Ride',talk:'Answer'
}

function actor(g:GLTF){
 g.scene.traverse(node=>{
  if(node instanceof T.Bone)node.name=jointName(node.name)
 })
 // Animation tracks bind by node name. Rename the tracks with their bones.
 for(const clip of g.animations){
  clip.name=actions[clip.name]??clip.name
  for(const t of clip.tracks){
   const split=t.name.indexOf('.'),key=t.name.slice(0,split)
   if(joints[key])t.name=joints[key]+t.name.slice(split)
  }
 }
 const drive=g.animations.find(c=>c.name==='Drive')!
 // On the bus the seated pose has relaxed hands. The exported ride clip
 // is a scooter pose, so keep it separate from the passenger animation.
 const ride=g.animations.find(c=>c.name==='Ride')!
 ride.name='Scooter'
 for(const name of ['Ride','Settle']){
  const seated=drive.clone()
  seated.name=name
  g.animations.push(seated)
 }
}

// The supplied steering clip contains complete poses ordered by steering
// input. Sample it without advancing the clock or applying the old hand IK.
export class RoadSteering{
 private sample:T.AnimationAction
 private active=false
 constructor(private mixer:T.AnimationMixer,private drive:T.AnimationAction,steer:T.AnimationAction){
  this.sample=steer
 }
 apply(fraction:number){
  this.drive.enabled=false
  this.sample.play().paused=true
  this.sample.time=(.5-.5*clamp(fraction,-1,1))*this.sample.getClip().duration
  this.mixer.update(0)
  this.active=true
 }
 restore(){
  if(!this.active)return
  this.sample.stop()
  this.drive.enabled=true
  this.active=false
 }
}

export function roadExpression(root:T.Object3D):Expression{
 const faces:T.Mesh[]=[]
 root.traverse(m=>{
  if(m instanceof T.Mesh&&m.morphTargetDictionary?.blink!==undefined)faces.push(m)
 })
 let time=0
 function set(key:string,value:number){
  for(const face of faces){
   const index=face.morphTargetDictionary![key]
   if(index!==undefined)face.morphTargetInfluences![index]=clamp(value,0,1)
  }
 }
 return {
  enabled:faces.length>0,
  reset(){time=0;for(const face of faces)face.morphTargetInfluences!.fill(0)},
  update(dt,p={},absolute){
   time=absolute??time+dt
   const speech=p.speech??0
   set('open',speech*(p.aperture??(.44+.38*Math.sin(time*22))))
   set('round',speech*(p.rounding??0))
   set('smile',p.smile??0)
   set('up',p.brow??0)
   set('knit',-(p.brow??0)+(p.effort??0)*.3)
   set('press',p.squint??0)
   set('blink',p.quiet?0:1-Math.abs(time%3.8-1.58)/.102)
  }
 }
}

// The plane fitted through the nine uploaded steering rims has a normal
// of (0, .4694, .8830). Share it between the studio and the street.
export const rimTilt=28*Math.PI/180
export const columnAxis=new T.Vector3(0,-Math.sin(rimTilt),-Math.cos(rimTilt))

export function driverPosition(spec:FleetModel,steering:T.Object3D,origin:T.Vector3){
 if(spec.id==='scooter')return origin.set(0,.035,.25)
 return origin.set(steering.position.x,steering.position.y-.86,steering.position.z+spec.reach)
}

const wheelNames=['front_left','front_right','rear_left','rear_right']
// The mirrors and grips share a material with the fixed mudguard.
// Split only the face indices once on load, reusing the vertex buffers.
function handlebarTrim(mesh:T.Mesh){
 const src=mesh.geometry as T.BufferGeometry
 const p=src.getAttribute('position'),index=src.index!
 const moving:number[]=[],fixed:number[]=[]
 for(let i=0;i<index.count;i+=3){
  const a=index.getX(i),b=index.getX(i+1),c=index.getX(i+2)
  const group=p.getY(a)>.96&&Math.abs(p.getX(a))>.18?moving:fixed
  group.push(a,b,c)
 }
 const part=new T.BufferGeometry()
 for(const [name,attribute] of Object.entries(src.attributes))part.setAttribute(name,attribute)
 part.setIndex(moving)
 src.setIndex(fixed)
 const trim=new T.Mesh(part,mesh.material)
 trim.position.copy(mesh.position);trim.quaternion.copy(mesh.quaternion);trim.scale.copy(mesh.scale)
 return trim
}

// In the source GLBs the steering wheel is a set of material primitives
// inside the body. Reparent them about the centre of the rim, in metres.
function vehicle(root:T.Group){
 const scooter=root.userData.roadModel==='scooter'
 const body=root.getObjectByName('body')!
 body.name='Body'
 if(scooter){
  root.getObjectByName('wheel_front')!.name='wheel_FL'
  root.getObjectByName('wheel_rear')!.name='wheel_RL'
 }else for(const [i,name] of wheelNames.entries()){
  root.getObjectByName('wheel_'+name)!.name='wheel_'+['FL','FR','RL','RR'][i]
 }
 const steering=new T.Group()
 steering.name='steering'
 const pieces:T.Mesh[]=[]
 body.traverse(node=>{
  if(!(node instanceof T.Mesh))return
  const mat=node.material as T.MeshStandardMaterial
  if(scooter&&mat.name==='rubber_plastic_4')pieces.push(handlebarTrim(node))
  if(mat.name.startsWith('steering_wheel')||scooter&&['metal_2','metal_4','metal_6','display'].includes(mat.name))pieces.push(node)
  if(mat.name==='steering_wheel'){
   node.geometry.computeBoundingBox()
   node.geometry.boundingBox!.getCenter(steering.position)
  }
  if(mat.name==='paint')mat.name='Paint'
  if(mat.name==='glass'){mat.name='Window';mat.depthWrite=false}
  if(mat.name.startsWith('tail_light')){
   mat.name='Brake'
   mat.emissive.setHex(0x660707)
  }
 })
 if(scooter)steering.position.set(0,1.009,-.33)
 root.add(steering)
 for(const o of pieces){
  steering.attach(o)
  if(scooter&&!Array.isArray(o.material)&&o.material.name==='metal_2')splitLevers(o,steering)
 }
}

export function prepareRoadAsset(g:GLTF,id:string){
 // Remove only the exporter conversion from -Z to +Z. The game already
 // uses -Z for both the actor and the car. Never rotate the skin alone.
 const model=g.scene.children[0]
 const root=id.startsWith('han_isol_')?'han_isol':id
 if(model.userData.name!==root)throw Error('Unexpected GLB root for '+id)
 model.quaternion.identity()
 g.scene.userData.roadModel=root
 g.scene.userData.sourceId=id
 if(people.has(id))actor(g)
 else vehicle(g.scene)
 return g
}
