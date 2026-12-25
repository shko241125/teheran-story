import * as T from 'three'
import type {District} from './environment'

/** Portraits always have an empty foreground. Keep the skin, hair and
 * glasses at native resolution. Sample the city (already tone mapped)
 * at low resolution behind a single aperture, including moving traffic.
 * The original light camera casts one shared set of shadows. */
const castLayer=27
const vertex=`
 varying vec2 coord;
 void main(){
   coord=position.xy*.5+.5;
   gl_Position=vec4(position.xy,0.,1.);
 }
`
const fragment=`
 uniform sampler2D plate;
 uniform vec2 footprint;
 varying vec2 coord;
 void main(){
   // Golden angle disc in display space. Weight highlights in linear light.
   vec2 offset=vec2(0.,1.);
   vec3 sum=vec3(0.);
   float total=0.;
   for(int i=0;i<18;i++){
     float w=sqrt((float(i)+.5)/18.);
     vec3 c=texture2D(plate,coord+offset*w*footprint).rgb;
     float brightness=max(max(c.r,c.g),c.b);
     float f=1.+1.8*smoothstep(.69,1.,brightness);
     sum+=c*c*f;
     total+=f;
     offset=mat2(-.737369,.67549,-.67549,-.737369)*offset;
   }
   vec3 rgb=sqrt(sum/total);
   float edge=dot(coord-.5,coord-.5);
   gl_FragColor=vec4(rgb*(.954-.49*edge),1.);
 }
`
const mask=(o:T.Object3D)=>o.layers.mask
export class Portrait {
 private readonly uniforms={plate:{value:new T.FramebufferTexture(2,2)},footprint:{value:new T.Vector2()}}
 private readonly region=new T.Vector4()
 private readonly disc=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
  uniforms:this.uniforms,vertexShader:vertex,fragmentShader:fragment,
  depthTest:false,depthWrite:false,toneMapped:false
 }))
 private actors:T.Object3D[]=[]
 constructor(private d:District){
  this.disc.layers.set(castLayer)
  this.disc.frustumCulled=false
  this.disc.renderOrder=-100000
  this.disc.name='Portrait background'
  d.scene.add(this.disc)
 }
 private isolate(root:T.Object3D){
  root.traverse(o=>{
   if(o instanceof T.Mesh){
    o.layers.set(castLayer)
    this.actors.push(o)
   }
  })
 }
 render(lead:T.Object3D,listener:T.Object3D,third?:T.Object3D){
  const {camera,scene,sun,hemi,canvas,renderer:r}=this.d
  const scale=this.d.quality===2?.41:.34
  const w=Math.max(1,Math.floor(canvas.width*scale)),h=Math.max(1,Math.floor(canvas.height*scale))
  const tex=this.uniforms.plate
  if(tex.value.image.width!==w||tex.value.image.height!==h){
   tex.value.dispose()
   tex.value=new T.FramebufferTexture(w,h)
   tex.value.minFilter=tex.value.magFilter=T.LinearFilter
  }
  const radius=T.MathUtils.clamp(Math.min(canvas.width,canvas.height)*.012,3,13.5)
  this.uniforms.footprint.value.set(radius/canvas.width,radius/canvas.height)
  const original=mask(camera),sm=mask(sun),hm=mask(hemi),shadow=sun.shadow.camera
  const shadows=mask(shadow),auto=r.shadowMap.autoUpdate,reset=r.info.autoReset
  const pixels=r.getPixelRatio()
  r.getViewport(this.region)
  try{
   this.isolate(lead);this.isolate(listener)
   if(third?.visible)this.isolate(third)
   shadow.layers.enable(castLayer)
   sun.layers.enable(castLayer);hemi.layers.enable(castLayer)
   r.setViewport(0,0,w/pixels,h/pixels)
   r.render(scene,camera)
   r.copyFramebufferToTexture(tex.value)
   r.setViewport(this.region)
   r.info.autoReset=false
   r.shadowMap.autoUpdate=false
   camera.layers.set(castLayer)
   r.render(scene,camera)
  }finally{
   camera.layers.mask=original
   sun.layers.mask=sm;hemi.layers.mask=hm
   shadow.layers.mask=shadows
   r.shadowMap.autoUpdate=auto
   r.info.autoReset=reset
   r.setViewport(this.region)
   for(const obj of this.actors)obj.layers.set(0)
   this.actors.length=0
  }
 }
}
