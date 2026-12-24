import * as T from 'three'
import type {Game} from '../game'
import {cache,mats} from './assets'
import {CARS} from '../drive'
import {dist,clamp} from '../math'

/** A saved run is a visual aid only. It has no physics object, light or
 * shadow and never enters traffic, radar, steering or the collision grid. */
export class Ghost{
 private shapes=new Map<number,T.Object3D>()
 private active?:T.Object3D
 private paint=new T.ShaderMaterial({
  transparent:true,depthWrite:false,toneMapped:false,
  uniforms:{fade:{value:0}},
  vertexShader:`
   varying vec3 N;
   varying vec3 V;
   varying float band;
   void main(){
    N=normalMatrix*normal;
    vec4 p=modelViewMatrix*vec4(position,1.);
    V=-p.xyz;
    band=position.y;
    gl_Position=projectionMatrix*p;
   }
  `,
  fragmentShader:`
   varying vec3 N;
   varying vec3 V;
   varying float band;
   uniform float fade;
   void main(){
    vec3 n=normalize(N);
    float rim=pow(1.-abs(dot(normalize(V),n)),2.);
    float glint=.13*smoothstep(.59,.91,cos(45.*band));
    float lum=.47+rim*.58+glint+max(n.y,0.)*.22;
    gl_FragColor=vec4(vec3(.21,1.,.83)*lum,fade*(.28+.54*rim+glint));
   }
  `
 })
 constructor(private scene:T.Object3D){}
 update(g:Game){
  if(this.active)this.active.visible=false
  const p=g.ghost
  if(!p)return
  const d=dist(g.player,p)
  if(d<2.7||d>162)return
  const id=g.state.pace!.kind
  let shape=this.shapes.get(id)
  if(!shape){
   shape=cache.get(CARS[id].id+'-low')!.scene.clone(true)
   mats(shape,(mesh,_)=>{
    mesh.material=this.paint;mesh.castShadow=false;mesh.receiveShadow=false;mesh.renderOrder=3
   })
   this.scene.add(shape);this.shapes.set(id,shape)
  }
  this.active=shape;shape.visible=true
  const {pitch,roll}=g.city.grade(p.x,p.z,p.yaw)
  shape.position.set(p.x,g.city.surface(p.x,p.z)+.017,p.z)
  shape.rotation.set(pitch,p.yaw,roll,'YXZ')
  this.paint.uniforms.fade.value=clamp(Math.min((d-2.7)*.34,(162-d)*.04),0,1)
 }
}
