import * as T from 'three'
import {smooth} from '../math'

// Split the contact patch from the wrist. Only the hand mesh gets two
// extra palette entries. In all other clips the child is an identity
// transform, so the authored finger animation and bind pose are preserved.
export function fitPalms(skin:T.Object3D){
 const mesh=skin.getObjectByName('Han_Isol_2')
 if(!(mesh instanceof T.SkinnedMesh)||skin.getObjectByName('RimL'))return
 const rig=mesh.skeleton
 const bones=rig.bones.slice(),bind=rig.boneInverses.slice()
 const geo=mesh.geometry
 const {position,skinIndex,skinWeight}=geo.attributes
 const hands=['L','R'].map(suffix=>bones.findIndex(b=>b.name==='Hand'+suffix))
 if(hands.includes(-1)||mesh.morphTargetDictionary?.CurlR===undefined)return
 const slots=new Uint16Array(4*position.count),weights=new Float32Array(slots.length)
 for(let i=0;i<position.count;i++){
  let k=i*4
  // Keep the inner pad and thumb web wrapped around the leather. The
  // dorsal tendons carry the line of the wrist to the knuckle ridge.
  const back=smooth(.237,.248,Math.abs(position.getX(i)))*smooth(-.057,-.044,position.getZ(i))
  const patch=1-smooth(.778-.009*back,.829-.031*back,position.getY(i))
  for(let j=0;j<4;j++){
   const w=skinWeight.getComponent(i,j)
   if(!w)continue
   const index=skinIndex.getComponent(i,j),side=hands.indexOf(index)
   const v=side<0?0:patch
   if(v<1){slots[k]=index;weights[k++]=w*(1-v)}
   if(v>0){slots[k]=bones.length+side;weights[k++]=w*v}
  }
  if(k>i*4+4)throw Error('Hand palette overflow')
 }
 for(const [i,index] of hands.entries()){
  const hand=bones[index],rim=new T.Bone()
  rim.name=i?'RimR':'RimL'
  rim.add(...hand.children)
  hand.add(rim)
  bones.push(rim);bind.push(bind[index].clone())
 }
 // Geometry is normally shared between the street and the showroom.
 // Keep the new palette and finger timing local to this actor.
 const local=new T.BufferGeometry()
 local.index=geo.index
 local.groups=geo.groups.slice()
 local.attributes={...geo.attributes}
 local.morphAttributes=geo.morphAttributes
 local.morphTargetsRelative=geo.morphTargetsRelative
 local.boundingBox=geo.boundingBox
 local.boundingSphere=geo.boundingSphere
 // The scan ends at 857–884 mm around the arm. Carry the knitted band
 // beyond the highest cut point, then tuck the last ring inside it.
 const hem=position.clone(),normal=geo.attributes.normal.clone()
 for(let i=0;i<position.count;i++){
  const x=position.getX(i),h=position.getY(i),z=position.getZ(i)
  if(h<.831||h>.872||Math.abs(x)<.2)continue
  // Taper the rib knit into the wrist. Leave the open palm alone.
  const band=Math.hypot((Math.abs(x)-.24)/.0195,(z+.017)/.029)
  if(h<.8515&&band<=1)continue
  const flare=smooth(.842,.863,h),t=smooth(.865,.871,h),s=Math.sign(x)
  const width=1+.064*flare-.43*t-.095*smooth(.865,.84,h)*smooth(.98,1.16,band)
  const rise=smooth(.838,.865,h)*.026
  hem.setXYZ(i,(.24-.002*flare)*s+width*(x-.24*s),h+rise,-.017+.004*flare+width*(z+.017))
  const nx=normal.getX(i),ny=normal.getY(i)+.47*t,nz=normal.getZ(i)
  const length=Math.hypot(nx,ny,nz)
  normal.setXYZ(i,nx/length,ny/length,nz/length)
 }
 local.setAttribute('position',hem)
 local.setAttribute('normal',normal)
 local.setAttribute('skinIndex',new T.Uint16BufferAttribute(slots,4))
 local.setAttribute('skinWeight',new T.Float32BufferAttribute(weights,4))
 splitCurl(mesh,local)
 mesh.geometry=local
 mesh.skeleton=new T.Skeleton(bones,bind)
 return restFingers(mesh,local)
}

// Split the authored curl into complementary deltas. The thumb and index
// establish contact first, then the middle, ring and little fingers close.
// Equal influences reconstruct the original corrective, including normals.
function splitCurl(mesh:T.SkinnedMesh,local:T.BufferGeometry){
 const geo=mesh.geometry,targets=geo.morphAttributes
 if(!geo.morphTargetsRelative||!targets.position||!targets.normal)return
 const {position:p}=geo.attributes
 const names=mesh.morphTargetDictionary={...mesh.morphTargetDictionary}
 const values=mesh.morphTargetInfluences!
 const parts=local.morphAttributes={...targets}
 for(const suffix of ['L','R']){
  const slot=names['Curl'+suffix]
  names['Wrap'+suffix]=values.length
  values.push(0)
  for(const kind of ['position','normal'] as const){
   const channels=parts[kind]!.slice()
   const source=channels[slot]
   const quick=new T.BufferAttribute(new Float32Array(3*p.count),3)
   const slow=new T.BufferAttribute(new Float32Array(3*p.count),3)
   for(let i=0;i<p.count;i++){
    const weight=smooth(-.046,.003,p.getZ(i))*smooth(.789,.75,p.getY(i))
    const x=source.getX(i),y=source.getY(i),z=source.getZ(i)
    quick.setXYZ(i,x*(1-weight),y*(1-weight),z*(1-weight))
    slow.setXYZ(i,x*weight,y*weight,z*weight)
   }
   channels[slot]=quick
   channels.push(slow)
   parts[kind]=channels
  }
 }
}

// Shared Digits and Tips joints leave all four fingers in one plane.
// Give each ray its own additional arc in the open hand. Carry the
// nail rigidly around both pivots and keep the closed-wheel pose exact.
function restFingers(mesh:T.SkinnedMesh,g:T.BufferGeometry){
 const names=mesh.morphTargetDictionary!,values=mesh.morphTargetInfluences!
 if(names.WrapR===undefined||!g.morphTargetsRelative)return
 const {position:p,normal:n,skinIndex,skinWeight}=g.attributes
 const targets=g.morphAttributes
 const rays=[
  // Lateral centre, proximal and distal fold heights, flexion (degrees).
  [-49,740.1,721.2,5,6],[-30,737.4,717.9,9,7],
  [-11,739.4,721.6,14,9],[7,748,732.9,19,12]
 ]
 const guides=['L','R'].map(suffix=>{
  const joint=mesh.skeleton.bones.find(b=>b.name==='Digits'+suffix)!
  const slot=values.length
  names['Rest'+suffix]=slot
  values.push(0)
  const delta=new T.BufferAttribute(new Float32Array(p.count*3),3)
  const slope=new T.BufferAttribute(new Float32Array(p.count*3),3)
  const side=suffix==='L'?-1:1
  const point=new T.Vector3(),normal=new T.Vector3(),axis=new T.Vector3(0,0,-side)
  const pivot=new T.Vector3()
  for(let i=0;i<p.count;i++){
   const y=1000*p.getY(i),z=1000*p.getZ(i)
   if(p.getX(i)*side<.19||y>757)continue
   let digit=false
   for(let k=0;k<4;k++){
    if(!skinWeight.getComponent(i,k))continue
    const bone=mesh.skeleton.bones[skinIndex.getComponent(i,k)].name
    if(bone==='Digits'+suffix||bone==='Tips'+suffix)digit=true
   }
   if(!digit)continue
   const [lane,mid,tip,bend,end]=rays[z< -38.8?0:z< -20.45?1:z< -2.7?2:3]
   point.fromBufferAttribute(p,i).multiplyScalar(1000)
   normal.fromBufferAttribute(n,i)
   // Apply distal first, so the second rotation carries the fingertip.
   const swing=(h:number,x:number,r:number)=>{
    const a=T.MathUtils.degToRad(r)*smooth(h+7,h-6,y)
    pivot.set(side*x,h,lane)
    point.sub(pivot).applyAxisAngle(axis,a).add(pivot)
    normal.applyAxisAngle(axis,a)
   }
   swing(tip,240,end)
   swing(mid,245-(lane-3)**2/510,bend)
   delta.setXYZ(i,point.x*.001-p.getX(i),point.y*.001-p.getY(i),point.z*.001-p.getZ(i))
   slope.setXYZ(i,normal.x-n.getX(i),normal.y-n.getY(i),normal.z-n.getZ(i))
  }
  targets.position!.push(delta)
  targets.normal!.push(slope)
  return {joint,slot}
 })
 return ()=>{
  for(const {joint,slot} of guides){
   const curl=Math.abs(joint.quaternion.z)
   // Follow the authored animation through walking, running and entry.
   values[slot]=smooth(.399,.217,curl)*(.84+.16*smooth(.018,.21,curl))
  }
 }
}
