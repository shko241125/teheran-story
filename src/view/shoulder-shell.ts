import {SleeveFold} from './sleeve-fold'
import type {JacketContact} from './jacket-contact'
import * as T from 'three'
import {clamp,lerp,smooth} from '../math'
import {channels} from './muscle'
import type {Effort} from './muscle'
import type {ActorView} from './assets'

// 0 preserves the fitted rest shape, 1 follows the shoulder girdle,
// 2 adds tissue inertia and 3 also allows the jacket to slide and gather.
export type SurfaceStage=0|1|2|3
const modes=10,drivers=4,total=channels+2*drivers
const bell=(v:number)=>Math.exp(-v*v)

// Five stations at 20 mm intervals from the hinge. The first three
// rows describe axial slip, the next three describe depth (mm).
// Each triplet separates the inner pad, rear cap and oblique margins.
const foldSamples=[
 [9.234, 9.591, 12.866, 8.258, -7.783],
 [-1.708, -8.968, -9.730, -8.753, -2.115],
 [-0.108, 3.583, 4.789, 5.306, -3.179],
 [-18.291, -13.933, -11.079, -2.104, -2.958],
 [-8.949, -6.270, -2.429, -4.255, 1.143],
 [-9.154, -6.066, -0.968, -4.239, -2.438]
]

// Local deformation modes, in mm. Positive z is behind the wearer.
// Shoulder translation, upward rotation, humeral twist and adduction are
// independent. Avoid moving the spine, stand collar, zip and wristbands.
function shapes(out:Float64Array,x:number,h:number,z:number,fitted:boolean){
 const side=Math.sign(x),u=Math.abs(x)
 const back=smooth(8,66,z)*smooth(12,64,u)
 const yoke=smooth(1430,1380,h)*smooth(1100,1250,h)
 const blade=back*yoke*bell((u-88-.18*(h-1310))/56)*bell((h-1311)/101)
 const tip=blade*smooth(1360,1245,h)
 const edge=blade*(u-88)/42
 const cap=bell((h-1355)/63)*bell((u-163)/53)*smooth(1430,1384,h)
 const high=back*bell((u-125)/62)*bell((h-1392)/47)*smooth(1450,1410,h)
 // The anterior and posterior folds diverge on either side of
 // the shallow central hollow. Keep the rib surface below it quiet.
 const arch=h-1276+.31*(u-141)+.0027*(z-9)**2
 const pit=bell((u-145)/32)*bell(arch/43)*bell((z-9)/78)
 const front=smooth(62,-40,z)
 const pitFold=pit*(front*2-1)*(.49+.33*bell(arch/32))
 const sleeve=smooth(141,181,u)*smooth(1425,1360,h)*smooth(1220,1325,h)
 const upper=smooth(1183,1274,h)
 const shoulder=cap+.29*sleeve*upper
 // As the hand rises, cover the anterior shoulder head between
 // the clavicle and the rotated sleeve without stretching the shaft.
 const dome=bell((u-189)/42)*bell((h-1371)/41)*smooth(16,-17,z)
 const fold=bell((u-185)/35)*bell((h-1309)/55)*smooth(12,51,z)
 const scapularSlide=blade+.36*cap
 // The lower angle swings outward as the socket turns up. On reaching
 // forward the medial border spreads away from the spine and flattens.
 // When the arm passes the ribs, the two walls must slide past
 // one another instead of collapsing into one flat sheet. Splay the
 // posterior wall laterally and send the anterior one medially.
 const gusset=bell((u-148)/18)*bell((h-1276)/31)*bell((z-15)/27)
 // Apply after fitting the bone weights. Including it in the offline
 // solve cancels the corrective at intermediate angles of the swing.
 const splay=fitted?2.1*gusset*Math.tanh((z-15)/11):0
 out[0]=side*(10*scapularSlide+4.2*pit+splay)
 out[1]=1.7*blade-2.7*pitFold
 out[2]=-5.2*blade+4*edge-7.6*shoulder-3.5*pit-7*high
 out[3]=side*(10*tip-2*cap)
 out[4]=4*blade+5.4*cap+6*pit+10*dome+4*fold
 out[5]=2.8*edge-4*tip-3*pitFold-5*high-6*dome-8*fold
 // Rotate the anterior and posterior walls in opposite directions.
 out[6]=side*(pitFold*3-.047*(z-14)*sleeve*upper)
 out[7]=pitFold*4.8
 out[8]=.048*(u-199)*sleeve*upper+1.7*pit
 out[9]=side*(-3.1*pit+1.4*cap)
 out[10]=2.8*pit-1.2*cap
 out[11]=-4.6*pitFold
 // Tissue shear trails the shoulder, including the exposed neck base.
 const neck=smooth(10,31,u)*smooth(67,44,u)*smooth(1412,1450,h)*smooth(1497,1460,h)*bell((z-5)/52)
 const sideWall=smooth(1020,1150,h)*smooth(1392,1260,h)*smooth(46,116,u)*smooth(167,124,u)
 const tissue=.56*blade+.5*cap+.57*sleeve+.17*neck
 out[12]=side*(3.3*blade+1.4*sideWall)
 out[13]=1.5*sideWall+1.4*neck
 out[14]=-6*tissue-2.4*sideWall
 out[15]=side*(1.8*tip+1.3*pit)
 out[16]=4.6*tissue+3.5*pit+2.6*sideWall
 out[17]=-1.8*tip
 // Flexion flattens the inner pad and broadens both sides of
 // the hinge slightly. Keep the bony posterior point and shafts
 // still. Share this correction across the skin and jacket surfaces.
 const axis=u-219+.115*(h-1093)
 const hinge=smooth(164,190,u)*smooth(1032,1065,h)*smooth(1156,1121,h)
 const pad=hinge*bell((h-1093+.13*axis)/32)
 // The anterior pad compresses sideways. Keep the triceps insertion
 // on a longer arc than the shallow, oblique cubital crease.
 const inner=smooth(22,-11,z+.12*axis)
 const crease=hinge*inner*bell((h-1091+.22*axis)/26)
 const rim=smooth(25,50,z)
 const tipPad=rim*hinge*bell((h-1095)/24)*bell(axis/24)
 out[18]=side*(2.2*pad+.86*crease)*axis/37
 out[19]=.85*crease+1.55*tipPad-.068*(h-1093)*pad*inner
 out[20]=3.5*crease+3.6*tipPad-1.05*pad*rim
 // Deep flexion brings the two inside walls into contact. The
 // middle of the knit bridges the crease while both pads flatten
 // farther along the shafts. Never move the posterior elbow point.
 const distance=Math.abs(h-1093)
 const padDepth=18-6*smooth(12,88,distance)
 const face=smooth(-13,43,padDepth-z)*smooth(172,190,u)
 const relief=smooth(19,56,distance)*smooth(113,65,distance)
 const pressure=fitted?face*relief:0
 const bridge=fitted?face*bell(distance/27):0
 out[21]=side*(axis/36)*1.35*pressure
 out[22]=Math.sign(h-1093)*2.8*pressure
 out[23]=16.2*pressure-5.5*bridge
 // A sleeve turning through a right angle needs a rounded inner
 // corner. Without this span the cloth tracks the joint centre and
 // hooks back under the biceps. Fade the lift into pad contact.
 const valley=fitted?face*bell(distance/36)*smooth(64,46,distance):0
 const lift=18.4*valley-(fitted?3.8*face*bell((distance-46)/15)*smooth(63,52,distance):0)
 const spread=.171*(h-1093)*valley
 out[19]+=spread
 out[20]-=lift
 out[22]-=spread
 out[23]+=lift
 // A fold needs fabric from both shafts. Move the inner surface
 // forward while feeding the outside toward the elbow. Mirrored
 // Gaussian weights give a smooth tangent across the hinge at rest.
 if(fitted&&distance<94&&u>163){
  const falloff=smooth(94,68,distance)*smooth(163,180,u)
  const inside=smooth(-19,37,padDepth-z)*smooth(172,190,u)
  const outside=smooth(14,55,z)
  // Keep the cloth supported beyond the central slice. Fade before
  // the side seam, without pushing the triceps or wrist outwards.
  const margin=smooth(-22,17,18-z)*smooth(4,31,Math.abs(axis))*smooth(166,188,u)*smooth(88,60,distance)
  let length=0,depth=0,weight=0
  for(let j=0;j<5;j++){
   const w=bell((distance-20*j)/22)+bell((distance+20*j)/22)
   length+=w*(inside*foldSamples[0][j]+outside*foldSamples[1][j]+margin*foldSamples[2][j])
   depth+=w*(inside*foldSamples[3][j]+outside*foldSamples[4][j]+margin*foldSamples[5][j])
   weight+=w
  }
  out[22]+=length*falloff*Math.tanh((h-1093)/19)/weight
  out[23]+=depth*falloff/weight
 }
 // The stretch panel is anchored at the shoulder, waistband and zip.
 // The broad roll is geometry. Its fine edges are shaded in han-fabric.
 const panel=back*bell((h-1225)/128)*smooth(165,119,u)
 const roll=(h-1270+.53*(u-111)+.2*(z-40))/22
 const tuck=(bell(roll-1.06)-.77*bell(roll))*panel
 out[24]=side*(4.2*panel+1.8*sideWall)
 out[25]=4.8*sideWall+3.5*panel-3*sleeve
 out[26]=-4.8*sleeve-2.6*pit+1.9*edge
 out[27]=side*(1.8*pit+1.6*sideWall)
 out[28]=3.7*pit+2.9*sleeve+3*panel
 out[29]=3.6*tuck-2.1*pitFold
 // The deltoid and skin above it glide over a tense upper arm.
 // Leave the hinge corrective active even at full stiffness.
 const shaft=smooth(149,163,u)*smooth(1090,1155,h)*smooth(1345,1254,h)
 const give=1-.97*shaft
 for(let i=0;i<18;i++)out[i]*=give
 for(let i=24;i<30;i++)out[i]*=give
}

// Keep deformation private to this actor. Interleave signed micrometres
// and normal deltas, uploading one stream for all passes.
export class ShoulderField {
 readonly tension=new Float32Array(8)
 private readonly stream:T.InterleavedBuffer
 private readonly ids:number[]=[]
 private readonly weights:Float32Array
 private readonly split:number
 private readonly tissue:Float32Array
 contact?:JacketContact
 constructor(g:T.BufferGeometry,fitted:boolean){
  const {position:p,normal:n}=g.attributes
  this.tissue=new Float32Array(p.count*3)
  this.stream=new T.InterleavedBuffer(new Int16Array(p.count*6),6).setUsage(T.DynamicDrawUsage)
  g.setAttribute('shellOffset',new T.InterleavedBufferAttribute(this.stream,3,0,false))
  g.setAttribute('shellSlope',new T.InterleavedBufferAttribute(this.stream,3,3,false))
  let split=0
  for(const side of [-1,1]){
   for(let i=0;i<p.count;i++){
    if(p.getY(i)<=(p.getX(i)*side>.17?.977:1.015)||p.getY(i)>=1.497||p.getX(i)*side<.009)continue
    this.ids.push(i)
   }
   if(side<0)split=this.ids.length
  }
  this.split=split
  const k=3*modes
  this.weights=new Float32Array(this.ids.length*2*k)
  const v=new Float64Array(k),d=new Float64Array(k)
  // Project each mode's inverse transpose on the original, seam-aware
  // normals once at binding. Linearize around zero displacement.
  for(let r=0;r<this.ids.length;r++){
   const i=this.ids[r],x=p.getX(i)*1000,y=p.getY(i)*1000,z=p.getZ(i)*1000
   const at=r*2*k
   shapes(v,x,y,z,fitted)
   this.weights.set(v,at)
   if(!n)continue
   for(let c=0;c<3;c++){
    shapes(d,x+(c===0?.1:0),y+(c===1?.1:0),z+(c===2?.1:0),fitted)
    for(let j=0;j<k;j+=3){
     this.weights[at+k+j+c]=10*((v[j]-d[j])*n.getX(i)+(v[j+1]-d[j+1])*n.getY(i)+(v[j+2]-d[j+2])*n.getZ(i))
    }
   }
  }
 }
 update(values:Float32Array,dt:number,active:boolean,reset:boolean,muscles:Float32Array){
  const data=this.stream.array,w=this.weights,k=3*modes
  for(let r=0;r<this.ids.length;r++){
   const start=r<this.split?0:modes
   let x=0,y=0,z=0,nx=0,ny=0,nz=0
   for(let j=0,a=r*2*k;j<modes;j++,a+=3){
    if(j===8){
     const b=this.ids[r]*3
     this.tissue[b]=x;this.tissue[b+1]=y;this.tissue[b+2]=z
    }
    const t=values[start+j]
    x+=w[a]*t;y+=w[a+1]*t;z+=w[a+2]*t
    nx+=w[a+k]*t;ny+=w[a+k+1]*t;nz+=w[a+k+2]*t
   }
   const i=this.ids[r]*6
   data[i]=x*1000;data[i+1]=y*1000;data[i+2]=z*1000
   data[i+3]=clamp(nx,-1,1)*30000;data[i+4]=clamp(ny,-1,1)*30000;data[i+5]=clamp(nz,-1,1)*30000
  }
  this.contact?.update(dt,active,reset,this.tissue,muscles)
  this.stream.needsUpdate=true
 }
}

const direction=new T.Vector3(),outer=new T.Vector3(),orientation=new T.Quaternion()
class Girdle {
 private clavicle:T.Object3D
 private arm:T.Object3D
 private elbow:T.Object3D
 private wrist:T.Object3D
 readonly fold:SleeveFold
 angle=0
 bend=0
 contact=0
 constructor(root:T.Object3D,private index:number){
  const joint=(name:string)=>root.getObjectByName(name+(index?'R':'L'))!
  this.clavicle=joint('Clavicle');this.arm=joint('Arm');this.elbow=joint('Forearm');this.wrist=joint('Hand')
  this.fold=new SleeveFold(this.elbow,this.wrist)
 }
 sample(values:Float32Array){
  // Measure in the chest frame, after steering IK. World yaw, slope,
  // shoulder translation and camera motion must not stretch the arm.
  const i=channels+this.index*drivers,side=this.index?1:-1
  orientation.multiplyQuaternions(this.clavicle.quaternion,this.arm.quaternion)
  const angle=this.elbow.position.angleTo(direction.copy(this.wrist.position).applyQuaternion(this.elbow.quaternion))
  this.bend=smooth(.46,1.81,angle)
  this.contact=smooth(1.74,2.41,angle)
  this.angle=angle
  const d=direction.copy(this.elbow.position).normalize().applyQuaternion(orientation)
  const axis=outer.set(1,0,0).applyQuaternion(orientation)
  const socket=outerSocket.copy(this.arm.position).applyQuaternion(this.clavicle.quaternion)
  values[i]=clamp(((this.index?.096:.185)-d.z)*1.08-3.9*socket.z,-1,1)
  values[i+1]=clamp(1.48*(d.y+(this.index?.967:.957))+.38*Math.max(0,d.x*side-.24),0,1)
  values[i+2]=clamp((side*axis.z-(this.index?.123:.214))*2.16,-1,1)
  values[i+3]=clamp(((this.index?.238:.224)-side*d.x)*3.4,-.5,1)
 }
}
const outerSocket=new T.Vector3()

class Layer {
 readonly state=new Float32Array(total)
 private speed=new Float32Array(total)
 reset(rest:Float32Array){this.state.set(rest);this.speed.fill(0)}
 advance(rest:Float32Array,h:number,omega:number,damping:number,slip:number){
  for(let i=0;i<total;i++){
   const delta=this.state[i]-rest[i]
   const v=(this.speed[i]-h*omega*omega*delta)/(1+h*damping*omega)
   const next=delta+h*v
   // A fitted panel can slide farther tangentially than it can sink
   // into a contracting muscle. Dissipate velocity at the stops.
   const allowed=i<channels?clamp(next,-.075,.18):clamp(next,-slip,slip)
   this.speed[i]=next===allowed?v:0
   this.state[i]=rest[i]+allowed
  }
 }
}

export const fields=new WeakMap<T.SkinnedMesh,ShoulderField>()
export class ShoulderMotion {
 private sides:Girdle[]
 private target=new Float32Array(total)
 private previous=new Float32Array(total)
 private path=new Float32Array(total)
 private pose=new Float32Array(2*modes)
 readonly skin=new Layer()
 readonly fabric=new Layer()
 private seated?:boolean
 private constructor(private actor:ActorView,private muscle:Effort,private field:ShoulderField){
  this.sides=[new Girdle(actor.skin,0),new Girdle(actor.skin,1)]
 }
 static attach(actor:ActorView,muscle?:Effort){
  const field=fields.get(actor.skin.getObjectByName('Han_Isol_1') as T.SkinnedMesh)
  if(field&&muscle)return new ShoulderMotion(actor,muscle,field)
 }
 update(dt:number,stage:SurfaceStage=3,showMuscle=true){
  const seated=this.actor.current==='Drive'
  const reset=this.seated!==seated||dt>.2
  const root=this.target
  if(this.seated!==seated||dt>0){
   root.set(this.muscle.activation)
   for(const s of this.sides)s.sample(root)
   if(reset){
    this.skin.reset(root);this.fabric.reset(root)
   }else{
    const count=Math.ceil(dt*180),h=dt/count
    for(let j=1;j<=count;j++){
     for(let k=0;k<total;k++)this.path[k]=lerp(this.previous[k],root[k],j/count)
     this.skin.advance(this.path,h,61,1.74,.25)
     this.fabric.advance(this.skin.state,h,74,1.78,.23)
    }
   }
   this.previous.set(root)
   this.seated=seated
  }
  const skin=this.skin.state,cloth=this.fabric.state
  if(stage>=2&&showMuscle){
   for(let i=0;i<channels;i++){
    // Activation already has an attack and release. Keep most of
    // that timing through the sleeve, without a second cloth bounce.
    // The leggings still follow the slower tissue response.
    const v=i%9<4?lerp(root[i],skin[i],.18):skin[i]
    this.muscle.values[i]=clamp(v,0,1)
   }
  }
  const loads=this.field.tension
  for(let j=0;j<2;j++){
   const k=channels+drivers*j,b=modes*j
   for(let i=0;i<4;i++)this.pose[b+i]=stage?root[k+i]:0
   this.pose[b+4]=stage>=2?skin[k]-root[k]:0
   this.pose[b+5]=stage>=2?skin[k+1]-root[k+1]:0
   this.pose[b+6]=stage?this.sides[j].bend:0
   this.sides[j].fold.update(stage?this.sides[j].angle:0)
   this.pose[b+7]=stage?this.sides[j].contact:0
   this.pose[b+8]=stage===3?.18*(cloth[k]-skin[k]):0
   this.pose[b+9]=stage===3?.12*(cloth[k+1]-skin[k+1])+.065*cloth[k+3]-.054*cloth[k]:0
   loads[4*j]=stage===3?cloth[k]:0
   loads[4*j+1]=stage===3?cloth[k+1]:0
   loads[4*j+2]=stage===3?cloth[k+2]:0
   loads[4*j+3]=stage===3?cloth[k+3]:0
  }
  this.field.update(this.pose,dt,stage===3,reset,this.muscle.values)
 }
}
