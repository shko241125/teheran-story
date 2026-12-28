import {fitProportions} from './han-proportions'
import * as T from 'three'
import {smooth} from '../math'

// Retarget only the Han clips, once during loading. Bending the lower neck
// and counter-rotating at the skull preserves the gaze and the 93 mm link.
// Local offsets follow the torso during a lean. The original nod and glance
// tracks remain additive, including when the mixer blends two gaits.
const pitch:Record<string,number>={
 Idle:5.1,Walk:5.6,Run:6.2,Drive:1.5,Ride:3.2,Repair:3.8
}
export function alignHan(clip:T.AnimationClip){
 const keys=new Map(clip.tracks.map(t=>[t.name,t]))
 const neck=keys.get('Neck.quaternion'),head=keys.get('Head.quaternion')
 if(!neck||!head)return
 const q=new T.Quaternion(),rot=new T.Quaternion()
 const x=new T.Vector3(1,0,0),y=new T.Vector3(0,1,0),z=new T.Vector3(0,0,1)
 const direction=new T.Vector3(),hinge=new T.Vector3()
 const gait=clip.name==='Walk'||clip.name==='Run'
 const pelvis=keys.get('Hips.position')
 const lateral=gait&&pelvis?new T.LinearInterpolant(pelvis.times,pelvis.values,3):undefined
 const degrees=Math.PI/180
 const chain=['Neck','Head']
 if(lateral)chain.push('Waist','Chest')
 // Relax the A-pose in idle. Rotate the upper arm toward the ribs and
 // reduce the elbow flexion, leaving carry, reach and steering clips alone.
 if(clip.name==='Idle')chain.push('ArmL','ArmR','ForearmL','ForearmR')
 for(const name of chain){
  const track=keys.get(name+'.quaternion')
  if(!track)continue
  for(let i=0;i<track.times.length;i++){
   const time=track.times[i],t=time/clip.duration
   // Match both ends of the door and bus transitions to the held poses.
   const lift=pitch[clip.name]??(clip.name==='Settle'?
    T.MathUtils.lerp(pitch.Idle,pitch.Ride,smooth(.04,.96,t)):
    T.MathUtils.lerp(pitch.Idle,pitch.Drive,smooth(.04,.96,clip.name==='Exit'?1-t:t)))
   q.fromArray(track.values,4*i)
   if(name.startsWith('Arm')){
    // The two clavicles use mirrored local Y axes. Re-centre
    // the upper arm as the relaxed forearm opens away from it.
    q.premultiply(rot.setFromAxisAngle(y,name.endsWith('L')?-.105:.105))
    q.premultiply(rot.setFromAxisAngle(x,-.078))
   }
   if(name.startsWith('Forearm')){
    // Open the resting elbow a little in both planes. Counter the
    // inward deviation without twisting the wrist or moving its pivot.
    q.premultiply(rot.setFromAxisAngle(x,-.329))
    q.premultiply(rot.setFromAxisAngle(z,name.endsWith('L')?.086:-.104))
    // Both links point down local +Y. Remove swing in the measured
    // hinge plane, retaining twist and a small pole for the flex study.
    direction.copy(y).applyQuaternion(q)
    hinge.crossVectors(y,direction).normalize()
    q.premultiply(rot.setFromAxisAngle(hinge,.012-y.angleTo(direction)))
   }
   if(name==='Neck')q.multiply(rot.setFromAxisAngle(x,degrees*lift))
   if(name==='Head')q.premultiply(rot.setFromAxisAngle(x,-degrees*(lift+lift*.19)))
   if(lateral){
    // Shift the ribcage toward the loaded leg, with no displacement
    // of the pelvis or foot targets. Soften roll again above the waist.
    const roll=-.026*Math.tanh(lateral.evaluate(time)[0]/.021)
    const share=name==='Waist'?1:name==='Chest'?-.34:name==='Neck'?-.42:-.24
    q.premultiply(rot.setFromAxisAngle(z,share*roll))
   }
   q.normalize().toArray(track.values,4*i)
  }
 }
}

// Measured in the atlas bind frame. The centres of the two elbow sections
// are 61 mm behind the hinge. The knees are 29 mm behind theirs. Move the
// garment around the existing bones, pinning cuffs, hips, ankles and collar.
// Use a shear along Z so the section depth and Jacobian determinant stay
// unchanged. Transform normals with the inverse transpose of that shear.
function depth(x:number,y:number){
 if(y<.81)return -.022*smooth(.20,.49,y)*smooth(.81,.534,y)
 const sleeve=smooth(.135,.181,Math.abs(x))*smooth(.876,1.076,y)*smooth(1.448,1.17,y)
 return -.055*sleeve
}
const surfaces=new WeakMap<T.BufferGeometry,T.BufferGeometry>()
export function centreJoints(source:T.BufferGeometry){
 if(source.userData.centredJoints)return source
 const hit=surfaces.get(source)
 if(hit)return hit
 const g=source.clone(),{position:p,normal:n}=g.attributes
 const v=new T.Vector3(),e=.0001
 for(let i=0;i<p.count;i++){
  const x=p.getX(i),y=p.getY(i),dz=depth(x,y)
  if(!dz)continue
  p.setZ(i,p.getZ(i)+dz)
  v.fromBufferAttribute(n,i)
  v.x-=v.z*(depth(x+e,y)-depth(x-e,y))/(2*e)
  v.y-=v.z*(depth(x,y+e)-depth(x,y-e))/(2*e)
  v.normalize()
  n.setXYZ(i,v.x,v.y,v.z)
 }
 fitProportions(g)
 g.computeBoundingBox();g.computeBoundingSphere()
 g.userData={...source.userData,centredJoints:true}
 surfaces.set(source,g)
 return g
}
