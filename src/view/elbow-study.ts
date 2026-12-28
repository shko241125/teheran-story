import * as T from 'three'

// An isolated fitting pose. Keep the shoulder, wrist roll and bone lengths
// from the current animation. Return both forearms before the mixer runs.
export class ElbowStudy {
 private joints:{joint:T.Object3D,hand:T.Object3D,rest:T.Quaternion}[]
 private from=new T.Vector3()
 private to=new T.Vector3()
 private axis=new T.Vector3()
 private turn=new T.Quaternion()
 private active=false
 degrees=0
 constructor(root:T.Object3D){
  this.joints=['L','R'].map(side=>({
   joint:root.getObjectByName('Forearm'+side)!,
   hand:root.getObjectByName('Hand'+side)!,
   rest:new T.Quaternion()
  }))
 }
 restore(){
  if(!this.active)return
  for(const {joint,rest} of this.joints)joint.quaternion.copy(rest)
  this.active=false
 }
 apply(){
  this.restore()
  if(!this.degrees)return
  for(const {joint,hand,rest} of this.joints){
   rest.copy(joint.quaternion)
   this.from.copy(joint.position).normalize()
   this.to.copy(hand.position).normalize().applyQuaternion(rest)
   this.axis.crossVectors(this.from,this.to)
   if(this.axis.lengthSq()<1e-8)this.axis.set(1,0,0).projectOnPlane(this.from)
   const angle=T.MathUtils.degToRad(this.degrees)-this.from.angleTo(this.to)
   joint.quaternion.premultiply(this.turn.setFromAxisAngle(this.axis.normalize(),angle))
  }
  this.active=true
 }
}
