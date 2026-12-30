import * as T from 'three'
import {clamp} from '../math'

// GCD rigs name their bones consistently, but the hips-to-neck vector in
// the rest pose varies between outfits. Measure it before turning the model.
export function restPitch(scene:T.Object3D){
 const pos=(name:string)=>scene.getObjectByName('mixamorig'+name)!.getWorldPosition(new T.Vector3())
 const up=pos('Neck').sub(pos('Hips'))
 return Math.atan2(up.z,up.y)
}

// The authored waiting poses sometimes recline even on the reference rig.
// Split compensation over the spine, keeping the gaze and foot tracks intact.
const rest:Record<string,number>={breathing_idle:2,neutral_idle:7,happy_idle:4,bored_idle:3}
const weight:Record<string,number>={
 'mixamorigSpine.quaternion':.67,'mixamorigSpine1.quaternion':.33,
 'mixamorigNeck.quaternion':-.62,'mixamorigHead.quaternion':-.38
}
export function fitMotion(clip:T.AnimationClip,pitch:number){
 const rad=Math.PI/180
 const bias=clamp(1.26*(-2.2*rad-pitch)+(rest[clip.name]??0)*rad,-2*rad,15*rad)
 const q=new T.Quaternion(),axis=new T.Vector3(1,0,0)
 const tracks=clip.tracks.map(t=>{
  if(!weight[t.name])return t
  const copy=t.clone(),offset=new T.Quaternion().setFromAxisAngle(axis,bias*weight[t.name])
  for(let i=0;i<copy.values.length;i+=4){
   q.fromArray(copy.values,i).premultiply(offset).normalize().toArray(copy.values,i)
  }
  return copy
 })
 return new T.AnimationClip(clip.name,clip.duration,tracks)
}
