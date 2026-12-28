import * as T from 'three'
import {smooth} from '../math'

// The stretch panel bridges the inside of the sleeve as the two pads
// approach. Roll the selvage under the surface on all four sides.
// Local X follows the hinge, Y runs between pads and Z bisects the bend.
function knit(){
 const geo=new T.PlaneGeometry(2,2,24,18)
 const p=geo.attributes.position
 for(let i=0;i<p.count;i++){
  const x=p.getX(i),y=p.getY(i)
  const arch=1-x*x
  const lip=9*y*y-3*Math.exp(-y*y*10)
  p.setXYZ(i,x*.031,y*.016,(26+arch*(52+lip))*.001)
 }
 geo.computeVertexNormals()
 return geo
}
const up=new T.Vector3(),down=new T.Vector3(),axis=new T.Vector3()
const across=new T.Vector3(),forward=new T.Vector3(),frame=new T.Matrix4()
let panel:T.BufferGeometry|undefined
let yarn:T.MeshStandardMaterial|undefined

export class SleeveFold {
 private mesh?:T.Mesh
 constructor(private hinge:T.Object3D,private wrist:T.Object3D){}
 update(angle:number){
  const load=smooth(1.93,2.36,angle)
  if(!load){
   if(this.mesh)this.mesh.visible=false
   return
  }
  if(!this.mesh){
   panel??=knit()
   yarn??=new T.MeshStandardMaterial({color:0xe7bfc7,roughness:.94,side:T.DoubleSide})
   this.mesh=new T.Mesh(panel,yarn)
   this.mesh.name='SleeveFold'+this.hinge.name.slice(-1)
   this.hinge.parent!.add(this.mesh)
  }
  // Use the humerus frame so the insert follows either arm even during
  // rapid steering. No dependence on the camera or the last frame.
  up.copy(this.hinge.position).normalize().negate()
  down.copy(this.wrist.position).normalize().applyQuaternion(this.hinge.quaternion)
  axis.crossVectors(up,down).normalize()
  across.subVectors(up,down).normalize()
  forward.addVectors(up,down).normalize()
  this.mesh.visible=true
  this.mesh.position.copy(this.hinge.position)
  this.mesh.quaternion.setFromRotationMatrix(frame.makeBasis(axis,across,forward))
  this.mesh.scale.set(.7+.3*load,1,.37+.63*load)
 }
}
