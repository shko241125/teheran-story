import {PerspectiveCamera,Vector3} from 'three'
import {clamp,type Point} from './math'

type Ground={height(x:number,z:number):number}
const rad=Math.PI/180
const minimum=260,maximum=4800

/** A view independent of the driving and photo cameras. Heading zero looks
 * along -Z. The explicit up axis also keeps a vertical view well defined. */
export class AerialLens{
 readonly camera=new PerspectiveCamera(48,1,3.75,48000)
 readonly focus:Point={x:0,z:0}
 heading=0
 tilt=39
 altitude=365
 overview=false
 width=1
 height=1
 constructor(readonly ground:Ground,point:Point,w:number,h:number){
  this.resize(w,h)
  this.visit(point)
 }
 resize(w:number,h:number){
  this.width=Math.max(w,1)
  this.height=Math.max(h,1)
  this.camera.aspect=this.width/this.height
  this.camera.fov=clamp(48/Math.sqrt(this.camera.aspect*.79),44,66)
  this.camera.updateProjectionMatrix()
  if(this.overview)this.fit()
  else this.update()
 }
 visit(p:Point){
  this.overview=false
  this.heading=p.x>720?-1.03:p.x< -650 ? .99 : -.42
  this.tilt=39
  this.altitude=365
  this.center(p)
 }
 fit(){
  this.overview=true
  this.tilt=0
  const portrait=this.width<this.height
  this.heading=portrait?Math.PI/2:0
  // Reserve the ends of the corridor for labels and touch controls.
  const span=portrait?Math.max(4080,950/this.camera.aspect):Math.max(1360,3540/this.camera.aspect)
  this.altitude=span/(2*Math.tan(this.camera.fov*rad/2))
  this.center({x:154.5,z:0})
 }
 private center(p:Point){
  this.focus.x=clamp(p.x,-1450,1760)
  this.focus.z=clamp(p.z,-354,354)
  this.update()
 }
 update(){
  const {focus:p,heading:a,camera:c,altitude:h}=this
  const y=this.ground.height(p.x,p.z),t=this.tilt*rad,d=h*Math.tan(t)
  c.position.set(p.x-d*Math.sin(a),y+h,p.z+d*Math.cos(a))
  c.up.set(Math.sin(a)*Math.cos(t),Math.sin(t),-Math.cos(a)*Math.cos(t))
  c.lookAt(p.x,y,p.z)
  c.updateMatrixWorld()
 }
 project(p:Point){
  const v=new Vector3(p.x,this.ground.height(p.x,p.z),p.z).project(this.camera)
  return {x:(v.x+1)*this.width*.5,y:(1-v.y)*this.height*.5,visible:v.z>=-1&&v.z<=1}
 }
 /** Intersect the pointer ray with the street surface, not a tower roof. */
 groundAt(x:number,y:number):Point|null{
  const eye=this.camera.position
  const ray=new Vector3(2*x/this.width-1,1-2*y/this.height,0).unproject(this.camera).sub(eye).normalize()
  if(ray.y>-.08)return null
  let elevation=this.ground.height(this.focus.x,this.focus.z)
  for(let i=0;i<9;i++){
   const t=(elevation-eye.y)/ray.y
   const point={x:eye.x+ray.x*t,z:eye.z+ray.z*t}
   const next=this.ground.height(point.x,point.z)
   if(Math.abs(next-elevation)<.005)return point
   elevation=next
  }
  return null
 }
 move(dx:number,dy:number){
  this.overview=false
  const a=this.heading
  this.center({x:this.focus.x+dx*Math.cos(a)-dy*Math.sin(a),z:this.focus.z+dx*Math.sin(a)+dy*Math.cos(a)})
 }
 drag(x:number,y:number,u:number,v:number,factor=1){
  const fixed=this.groundAt(x,y)
  this.overview=false
  this.altitude=clamp(this.altitude/factor,minimum,maximum)
  this.update()
  const next=this.groundAt(u,v)
  if(fixed&&next)this.center({x:this.focus.x+fixed.x-next.x,z:this.focus.z+fixed.z-next.z})
 }
 zoom(factor:number){
  this.drag(this.width/2,this.height/2,this.width/2,this.height/2,factor)
 }
 rotate(angle:number){
  this.overview=false
  this.heading+=angle
  this.update()
 }
 pitch(){
  this.overview=false
  this.tilt=this.tilt?0:39
  this.update()
 }
}
