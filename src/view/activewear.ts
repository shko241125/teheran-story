import * as T from 'three'
import {clamp,ease,smooth} from '../math'

const preference='teheran-ro.jacket.1'
export function jacketPreference(){
 try{return localStorage.getItem(preference)==='navy'}catch{return false}
}
export function saveJacket(navy:boolean){
 try{localStorage.setItem(preference,navy?'navy':'rose')}catch{/* Private browsing. */}
}

// Follow a point on the posed rib cage in actor space. A damped relative
// displacement is driven by its acceleration, never by a repeating timer.
// All dimensions are in metres. These are animation limits, not body data.
export class FabricResponse{
 readonly travel=new T.Vector3()
 private extension=new T.Vector3()
 private velocity=new T.Vector3()
 private previous=new T.Vector3()
 private speed=new T.Vector3()
 private input=new T.Vector3()
 private lastInput=new T.Vector3()
 private force=new T.Vector3()
 private delta=new T.Vector3()
 private previousDt=0
 private seated=false
 private ready=false
 reset(){
  this.ready=false;this.previousDt=0
  this.travel.setScalar(0);this.extension.setScalar(0)
  this.velocity.setScalar(0);this.speed.setScalar(0);this.lastInput.setScalar(0)
 }
 step(point:T.Vector3,dt:number,navy:boolean,seated:boolean,load=0,reduced=false){
  if(reduced){this.reset();return}
  if(dt<=0)return
  if(!this.ready||dt>.1||seated!==this.seated||this.previous.distanceToSquared(point)>.01){
   this.reset();this.previous.copy(point);this.ready=true;this.seated=seated
   return
  }
  const speed=this.delta.subVectors(point,this.previous).multiplyScalar(1/dt)
  this.previous.copy(point)
  const a=this.input.subVectors(speed,this.speed).multiplyScalar(this.previousDt?2/(dt+this.previousDt):0)
  this.previousDt=dt;this.speed.copy(speed)
  // Forward is -Z. Acceleration loads the backrest, braking loads the belt.
  a.z-=clamp(load,-7,7)
  a.clampLength(0,26)
  const omega=(navy?38:30)+(seated?6:0),damping=2*omega*(navy?.9:.76)
  const count=Math.ceil(180*dt),h=dt/count
  const v=this.velocity,x=this.extension
  for(let i=0;i<count;i++){
   // Interpolate the driving force through each simulation step. Holding
   // a sampled acceleration for an entire slow frame amplifies heel strikes.
   const f=this.force.lerpVectors(this.lastInput,a,(i+.5)/count)
   v.x-=h*(omega*omega*x.x+damping*v.x+f.x*.49)
   v.y-=h*(omega*omega*x.y+damping*v.y+f.y*(seated?.32:.65))
   v.z-=h*(omega*omega*x.z+damping*v.z+f.z*.53-f.y*.075)
   x.addScaledVector(v,h)
  }
  // Soft travel limits avoid a flat spot at peak acceleration. The seat
  // belt further limits forward extension without changing the rest pose.
  const zLimit=seated&&x.z<0?.0014:.005
  this.travel.set(.004*Math.tanh(x.x/.004),.009*Math.tanh(x.y/.009),zLimit*Math.tanh(x.z/zLimit))
  this.lastInput.copy(a)
 }
}

const cuts=new WeakMap<T.BufferGeometry,T.BufferGeometry>()
// The uploaded GLB combines trousers, sleeves, jacket, collar, shoes and
// hair ties in one material. Label connected panels before adding any motion.
function panels(source:T.BufferGeometry){
 const p=source.getAttribute('position'),index=source.index!
 const parent=Int32Array.from({length:p.count},(_,i)=>i)
 function root(i:number){
  while(i!==parent[i]){parent[i]=parent[parent[i]];i=parent[i]}
  return i
 }
 for(let k=0;k<index.count;k+=3){
  const a=root(index.getX(k))
  parent[root(index.getX(k+1))]=a
  parent[root(index.getX(k+2))]=a
 }
 const low=new Float32Array(p.count).fill(2),high=new Float32Array(p.count)
 for(let i=0;i<p.count;i++){
  const r=root(i),y=p.getY(i)
  low[r]=Math.min(low[r],y);high[r]=Math.max(high[r],y)
 }
 // 1 main panel, 2 rib knit, 3 collar, 0 all other clothing.
 return Uint8Array.from(parent,(_,i)=>{
  const r=root(i)
  if(low[r]<1||high[r]>1.54)return 0
  if(low[r]>1.38)return 3
  return high[r]>1.4?1:2
 })
}

export function fitActivewear(source:T.BufferGeometry){
 const old=cuts.get(source)
 if(old)return old
 const g=source.clone(),p=g.getAttribute('position'),n=g.getAttribute('normal')
 const part=panels(source)
 g.setAttribute('jacketPanel',new T.BufferAttribute(part,1))
 const offsets=['Side','Rise','Depth','FoldL','FoldR'].map(name=>{
  const delta=new T.BufferAttribute(new Float32Array(3*p.count),3)
  delta.name=name
  return delta
 })
 for(let i=0;i<p.count;i++){
  if(part[i]!==1)continue
  const x=p.getX(i)+.003,y=p.getY(i),z=p.getZ(i),u=Math.abs(x)
  // A continuous restrained layer follows the front, tapering towards the
  // placket, underarm, upper yoke and fitted band. Leave the zip fixed.
  const front=smooth(-.022,-.1,z)*smooth(.016,.058,u)*smooth(.148,.086,u)
   *smooth(1.151,1.261,y)*smooth(1.412,1.309,y)
  offsets[0].setX(i,.004*front)
  offsets[1].setY(i,.009*front)
  offsets[2].setZ(i,.005*front)
  // Bias folds towards the loaded shoulder and the inside of the elbow.
  // Tension decays before reaching the centre seam and the cuffs.
  const side=smooth(.033,.107,u)*smooth(.182,.134,u)
  const upper=side*smooth(1.077,1.16,y)*smooth(1.4,1.215,y)
  const sleeve=smooth(.25,.34,u)*smooth(.445,.36,u)*smooth(-.044,.01,z)
  const fold=upper*.0025*Math.sin(104*y+35*u+11*z)+sleeve*.0029*Math.sin(127*u-58*y)
  offsets[x<0?3:4].setXYZ(i,fold*n.getX(i),fold*n.getY(i),fold*n.getZ(i))
 }
 // Native relative morphs run before skinning, including in the shadow pass.
 // Preserve the exported smooth normals and add just the change in slope.
 const scratch=new T.BufferGeometry().setIndex(g.index)
 const dest=new T.BufferAttribute(new Float32Array(p.count*3),3)
 scratch.setAttribute('position',dest)
 function normals(offset?:T.BufferAttribute){
  for(let i=0;i<p.count;i++)dest.setXYZ(i,p.getX(i)+(offset?.getX(i)??0),p.getY(i)+(offset?.getY(i)??0),p.getZ(i)+(offset?.getZ(i)??0))
  scratch.computeVertexNormals()
  return scratch.getAttribute('normal').clone() as T.BufferAttribute
 }
 const base=normals()
 g.morphAttributes.normal=offsets.map(offset=>{
  const shape=normals(offset)
  for(let i=0;i<shape.array.length;i++)shape.array[i]-=base.array[i]
  return shape
 })
 scratch.dispose()
 g.morphTargetsRelative=true
 g.morphAttributes.position=offsets
 cuts.set(source,g)
 return g
}

// Derive curved panel lines and flatlock edges from rest coordinates. Knit
// lines fade to their average when a pixel covers more than one thread.
const clothColour=`
#include <color_fragment>
if(vCut.w>.5){
 vec3 cut=vCut.xyz;
 float u=abs(cut.x+.003);
 float y=cut.y;
 float front=1.-smoothstep(-.055,.055,cut.z);
 // A radial section crosses each side once, even where the waist narrows.
 float seam=.62*u-.785*abs(cut.z-.003)-.008+.026*smoothstep(1.28,1.46,y);
 float edge=abs(seam);
 float panel=smoothstep(-.002,.002,seam)*(1.-smoothstep(.16,.20,u));
 float sleeve=smoothstep(.175,.204,u);
 float trim=step(1.5,vCut.w);
 float rib=mix(y,u-y*.58,sleeve);
 float w=max(.00025,fwidth(seam));
 float line=1.-smoothstep(.0005,.0011+w,edge);
 float glint=1.-smoothstep(.0003,.0007+w,abs(seam+.0021));
 float fade=1.-smoothstep(.002,.008,w);
 float threads=(.045*trim+.012)*cos(2550.*rib)*(1.-smoothstep(.00048,.0018,fwidth(rib)));
 float yoke=1.-smoothstep(.001,.002+fwidth(y),abs(y-1.354-.34*u));
 float stripe=(1.-smoothstep(.0017,.003+fwidth(cut.z),abs(cut.z-.031)))*sleeve;
 float detail=(1.-trim)*fade;
 vec3 base=diffuseColor.rgb;
 vec3 knit=mix(vec3(1.07,.90,.98),vec3(.78,.60,.70),panel*.62+trim*.32);
 vec3 ink=mix(vec3(.045,.095,.17),vec3(.024,.044,.097),panel+trim*.62);
 vec3 dyed=base*mix(knit,ink,uTraining);
 dyed*=1.+threads-.21*detail*line;
 float tape=max(glint*.34*(1.-sleeve),max(stripe*.47,yoke*(1.-front)*(1.-sleeve)*.57));
 diffuseColor.rgb=mix(dyed,mix(vec3(.99,.76,.71),vec3(.41,.79,.75),uTraining),detail*tape);
}
`
function tailor(mat:T.MeshStandardMaterial,mode:{value:number}){
 mat.customProgramCacheKey=()=>'isol-activewear-1'
 mat.onBeforeCompile=shader=>{
  shader.uniforms.uTraining=mode
  shader.vertexShader='attribute float jacketPanel; varying vec4 vCut;\n'+shader.vertexShader.replace(
   '#include <begin_vertex>','#include <begin_vertex>\n vCut=vec4(position,jacketPanel);')
  shader.fragmentShader='uniform float uTraining; varying vec4 vCut;\n'+shader.fragmentShader.replace('#include <color_fragment>',clothColour)
 }
}

export class Activewear{
 // Integrate both fits on the same pose history. Switching while paused
 // must show the same instant, including stored momentum.
 private fits=[new FabricResponse(),new FabricResponse()]
 private folds=[0,0]
 get spring(){return this.fits[this.mode.value]}
 private mode={value:+jacketPreference()}
 private chest:T.Object3D
 private elbows:T.Object3D[]
 private arms:T.Object3D[]
 private point=new T.Vector3()
 private weights:number[]
 private trim:T.MeshStandardMaterial[]=[]

 constructor(private skin:T.Object3D){
  const find=(name:string)=>skin.getObjectByName(name)!
  this.chest=find('Chest')
  this.elbows=['ForearmL','ForearmR'].map(find)
  this.arms=['ArmL','ArmR'].map(find)
  let jacket!:T.SkinnedMesh
  skin.traverse(o=>{
   if(!(o instanceof T.SkinnedMesh))return
   if(o.material.name==='cloth')jacket=o
   if(['hem','zip','zip_slider'].includes(o.material.name)){
    o.material=o.material.clone()
    this.trim.push(o.material)
   }
  })
  jacket.geometry=fitActivewear(jacket.geometry)
  jacket.updateMorphTargets()
  this.weights=jacket.morphTargetInfluences!
  const fabric=(jacket.material as T.MeshStandardMaterial).clone()
  jacket.material=fabric
  tailor(fabric,this.mode)
  this.training=this.training
 }
 get training(){return !!this.mode.value}
 set training(on:boolean){
  this.mode.value=+on
  for(const mat of this.trim){
   mat.color.setHex(mat.name==='hem'?(on?0x68798a:0xffe6e9):on?0xbfe1db:0xfff7f2)
  }
  this.apply()
 }
 private apply(){
  const x=this.spring.travel,w=this.weights
  w[0]=x.x/.004;w[1]=x.y/.009;w[2]=x.z/.005
  for(let i=0;i<2;i++)w[i+3]=this.folds[i]*(this.training?.62:1)
 }
 update(dt:number,seated:boolean,reduced:boolean,load=0){
  // Stop at the actor root. Camera orbit, grade, vehicle translation and
  // the inspection turntable must not masquerade as body acceleration.
  const p=this.point.set(0,.097,-.105)
  for(let o:T.Object3D|null=this.chest;o&&o!==this.skin;o=o.parent)
   p.multiply(o.scale).applyQuaternion(o.quaternion).add(o.position)
  this.fits[0].step(p,dt,false,seated,load,reduced)
  this.fits[1].step(p,dt,true,seated,load,reduced)
  for(let i=0;i<2;i++){
   const elbow=1-Math.abs(this.elbows[i].quaternion.w)
   const reach=Math.abs(this.arms[i].quaternion.x)
   const fold=.14+.57*smooth(.015,.31,elbow)+.29*smooth(.06,.5,reach)
   this.folds[i]+=((reduced?0:fold)-this.folds[i])*(reduced?1:ease(21,dt))
  }
  this.apply()
 }
}
