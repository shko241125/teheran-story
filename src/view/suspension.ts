import * as T from 'three'
import {clamp} from '../math'

// Visual gain on the displacement already produced by Rapier. The taller
// service body moves more than the GT. No forces feed back into the solver.
const tune=[
 {pitch:.59,roll:.38},
 {pitch:.43,roll:.29},
 {pitch:.79,roll:.50}
] as const

/** Rotate the cabin and all passengers about the axle midpoint. An inverse
 * transform keeps the wheels, brake calipers and ground shadow in the
 * original contact frame, including suspension travel, steering and spin. */
export class Suspension {
 readonly gear=new T.Group()
 private readonly centre:T.Vector3
 private readonly span:number
 private readonly track:number
 private readonly bias:number
 private readonly angles=new T.Euler(0,0,0,'YXZ')
 private readonly attitude=new T.Quaternion()
 private readonly offset=new T.Vector3()
 constructor(private kind:number,visual:T.Object3D,wheels:T.Object3D[],shadow:T.Object3D){
  const left=wheels[0].position,right=wheels[1].position,rear=(wheels[2]??wheels[1]).position
  this.span=rear.z-left.z
  this.track=right.x-left.x||.52
  this.centre=new T.Vector3(0,left.y,(left.z+rear.z)*.5)
  // The body mass is centred at z=0, not necessarily midway between
  // axles. Remove the static front/rear spring bias (stiffness 40/s²).
  this.bias=9.81*this.centre.z/(40*this.span)
  this.gear.name='Axles'
  visual.add(this.gear)
  this.gear.add(...wheels,shadow)
 }
 reset(){
  this.gear.quaternion.identity()
  this.gear.position.set(0,0,0)
 }
 apply(root:T.Object3D,s:Float32Array,enabled:boolean){
  if(!enabled||s[24]!==4||s[30]<.86){this.reset();return}
  const a=s[20],b=s[21],c=s[22],d=s[23],gain=tune[this.kind]
  const fore=(a+b-c-d)*.5-this.bias
  const right=(b+d-a-c)*.5
  // Cancel diagonal warp and heave. Measured spring displacements already
  // carry compression, damping and rebound, even at a low render rate.
  const pitch=-gain.pitch*fore/this.span,roll=-gain.roll*right/this.track
  // The model's arch starts 42 mm above the tyre, with 5 mm of trim.
  // Reserve 2 mm for rounding. Never close a wheel gap by over 14 mm.
  const swing=(Math.abs(pitch)*this.span+Math.abs(roll)*this.track)*.5
  const room=clamp(.035-Math.max(a,b,c,d),0,.014)
  const scale=Math.min(1,room/Math.max(swing,.000001))
  this.angles.set(pitch*scale,0,roll*scale)
  const q=this.attitude.setFromEuler(this.angles)
  const t=this.offset.copy(this.centre).applyQuaternion(q).negate().add(this.centre)
  this.gear.quaternion.copy(q).invert()
  this.gear.position.copy(t).negate().applyQuaternion(this.gear.quaternion)
  root.position.add(t.applyQuaternion(root.quaternion))
  root.quaternion.multiply(q)
 }
}
