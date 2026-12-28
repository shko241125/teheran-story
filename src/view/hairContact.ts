import * as T from 'three'
import {smooth} from '../math'

// Rear surface in the bind frame, in metres. Taken from cross sections of
// Han's jacket beside the ponytail. Close the gap under the tie where the
// scan fused the hair and the garment. The collar rolls in above the yoke.
const fitted=[
 [1.16,.089],[1.22,.091],[1.25,.094],[1.28,.096],[1.31,.099],
 [1.35,.102],[1.39,.112],[1.42,.108],[1.437,.101],[1.45,.093],
 [1.46,.079],[1.472,.058],[1.48,.025],[1.50,0]
]
// The older fused ponytail still runs on the original, shallower
// torso. Do not push its tip joint against a surface it does not wear.
const fused=[
 [1.16,.067],[1.22,.072],[1.25,.077],[1.28,.082],[1.31,.09],...fitted.slice(5)
]
export function jacketDepth(x:number,y:number,freeTail=false){
 const sections=freeTail?fitted:fused
 if(y>1.5)return 0
 let i=1
 while(y>sections[i][0])i++
 const a=sections[i-1],b=sections[i]
 const back=a[1]+(b[1]-a[1])*(y-a[0])/(b[0]-a[0])
 const side=Math.abs(x)
 // Two high points at the stand collar from swept triangle measurements.
 // Keep the centre at the neck free, especially when looking up.
 const collar=(.004+.0028*smooth(1.45,1.434,y))*smooth(.011,.03,side)*smooth(.088,.068,side)*
  smooth(1.415,1.431,y)*smooth(1.478,1.46,y)
 const shoulder=smooth(.054,.132,side)*smooth(1.46,1.415,y)*
  (.004+.031*smooth(1.39,1.31,y))
 return back+collar+shoulder
}

type SampleSet={
 positions:T.BufferAttribute|T.InterleavedBufferAttribute
 ids:number[]
 leverage:number[]
 offsets:number[]
 bones:T.Matrix4[]
 weights:number[]
}

/** The opaque ponytail and the loose guides share the same skeleton.
 * Solve a unilateral clearance constraint after the springs and animation
 * mixer. A single correction under the tie keeps their silhouettes together.
 * No changes to shared meshes, vertex ordering or the head/neck pose. */
export class HairContact{
 private samples:SampleSet[]=[]
 private transforms=new Map<number,T.Matrix4>()
 private chest:T.Bone
 private tip:T.Bone
 private origin:T.Vector3
 private chestBind:T.Matrix4
 private toBind=new T.Matrix4()
 private push=new T.Vector3()
 private release=0
 constructor(private skeleton:T.Skeleton,locks:T.SkinnedMesh,body:T.SkinnedMesh){
  this.chest=skeleton.getBoneByName('Chest')!
  this.tip=skeleton.getBoneByName('TailTip')!
  this.chestBind=skeleton.boneInverses[skeleton.bones.indexOf(this.chest)].clone().invert()
  // The nine authored clips rotate the tail joints and leave this offset
  // fixed. Always solve from that offset, even on repeats of a paused pose.
  this.origin=this.tip.position.clone()
  for(const mesh of [locks,body]){
   const {position:positions,skinIndex:joints,skinWeight:skin}=mesh.geometry.attributes
   // Resolve packed meshopt weights once. Store only nonzero influences
   // and reuse their transform objects for all frames of this actor.
   const ids:number[]=[],leverage:number[]=[],offsets=[0],bones:T.Matrix4[]=[],weights:number[]=[]
   for(let i=0;i<positions.count;i++){
    const y=positions.getY(i)
    if(y<1.21||y>1.475||positions.getZ(i)<.02)continue
    let reach=0
    for(let k=0;k<4;k++)
     if(skeleton.bones[joints.getComponent(i,k)]===this.tip)reach+=skin.getComponent(i,k)
    // Exclude the joined edge on the collar itself and the hairline.
    if(reach<.285)continue
    ids.push(i);leverage.push(reach)
    for(let k=0;k<4;k++){
     const weight=skin.getComponent(i,k)
     if(!weight)continue
     const j=joints.getComponent(i,k)
     if(!this.transforms.has(j))this.transforms.set(j,new T.Matrix4())
     bones.push(this.transforms.get(j)!)
     weights.push(weight)
    }
    offsets.push(weights.length)
   }
   this.samples.push({positions,ids,leverage,offsets,bones,weights})
  }
 }
 private correction({positions,ids,leverage,offsets,bones,weights}:SampleSet){
  let shift=0
  for(let n=0;n<ids.length;n++){
   const i=ids[n],u=positions.getX(i),v=positions.getY(i),w=positions.getZ(i)
   let x=0,y=0,z=0
   for(let k=offsets[n];k<offsets[n+1];k++){
    const weight=weights[k],e=bones[k].elements
    x+=weight*(u*e[0]+v*e[4]+w*e[8]+e[12])
    y+=weight*(u*e[1]+v*e[5]+w*e[9]+e[13])
    z+=weight*(u*e[2]+v*e[6]+w*e[10]+e[14])
   }
   // Positive Z points out of the jacket. A millimetre of joint travel
   // displaces each sample by that joint's skinning weight in millimetres.
   if(z<.149)shift=Math.max(shift,(jacketDepth(x,y)+.00075-z)/leverage[n])
  }
  return shift
 }
 update(dt:number,snap:boolean){
  const {tip,skeleton,transforms}=this
  tip.position.copy(this.origin)
  tip.updateWorldMatrix(true,false)
  // Work in the moving chest's rest frame to ignore road grade, steering,
  // and large world coordinates. Both primitives have identity bind matrices.
  this.toBind.copy(this.chest.matrixWorld).invert().premultiply(this.chestBind)
  for(const [j,m] of transforms)m.multiplyMatrices(this.toBind,skeleton.bones[j].matrixWorld).multiply(skeleton.boneInverses[j])
  const required=Math.max(this.correction(this.samples[0]),this.correction(this.samples[1]))
  // Resolve contact immediately. Ease off as the body moves away, with a
  // safety stop for unsupported poses. Reduced motion retains clearance.
  this.release=Math.min(.105,Math.max(required,snap?0:this.release*Math.exp(-22*dt)))
  if(this.release>0){
   this.toBind.multiply(tip.parent!.matrixWorld).invert()
   this.push.set(0,0,1).transformDirection(this.toBind)
   tip.position.addScaledVector(this.push,this.release)
   tip.updateWorldMatrix(false,false)
  }
 }
}
