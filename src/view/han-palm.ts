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
  const patch=1-smooth(.778,.829,position.getY(i))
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
 // Localise the new weights without duplicating the corrective morphs.
 const local=new T.BufferGeometry()
 local.index=geo.index
 local.groups=geo.groups.slice()
 local.attributes={...geo.attributes}
 local.morphAttributes=geo.morphAttributes
 local.morphTargetsRelative=geo.morphTargetsRelative
 local.boundingBox=geo.boundingBox
 local.boundingSphere=geo.boundingSphere
 // Roll the last two rings inward under the scan, so the cuff does
 // not end in a flat disk where the forearm twists away from the hand.
 const hem=position.clone(),normal=geo.attributes.normal.clone()
 for(let i=0;i<position.count;i++){
  const x=position.getX(i),h=position.getY(i),z=position.getZ(i)
  if(h<.863||h>.872||Math.abs(x)<.2)continue
  const t=smooth(.859,.871,h),s=Math.sign(x)
  hem.setXYZ(i,x-t*(.002*s+.29*(x-.24*s)),h+t*.012,z+t*(.006-.30*(z+.017)))
  const nx=normal.getX(i),ny=normal.getY(i)+.28*t,nz=normal.getZ(i)
  const length=Math.hypot(nx,ny,nz)
  normal.setXYZ(i,nx/length,ny/length,nz/length)
 }
 local.setAttribute('position',hem)
 local.setAttribute('normal',normal)
 local.setAttribute('skinIndex',new T.Uint16BufferAttribute(slots,4))
 local.setAttribute('skinWeight',new T.Float32BufferAttribute(weights,4))
 mesh.geometry=local
 mesh.skeleton=new T.Skeleton(bones,bind)
}
