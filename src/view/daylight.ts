import * as T from 'three'

/** Screen-space daylight for the world camera only. Keep the mirrors,
 * phone HUD and portrait cutaway out of the camera history. */
const vertexShader=`
 varying vec2 screenUV;
 void main(){
  screenUV=position.xy*.5+.5;
  gl_Position=vec4(position.xy,0.,1.);
 }
`
const inputs=`
 varying vec2 screenUV;
 uniform sampler2D radiance;
 uniform sampler2D sceneDepth;
 uniform vec2 pitch;
 uniform vec2 clipRange;
 float metres(float d){
  return clipRange.x/(1.-d*(1.-clipRange.x/clipRange.y));
 }
`

// Opposite horizon slopes cancel on a planar surface. Break the pair at
// depth discontinuities to keep the distant skyline off a nearby cheek.
const gather=inputs+`
 uniform float focal;
 float slope(vec2 q,float z,float radius){
  float gap=z-metres(texture2D(sceneDepth,q).r);
  float falloff=1.-smoothstep(radius*.82,radius*3.4,abs(gap));
  return gap*inversesqrt(radius*radius+gap*gap)*falloff;
 }
 float horizon(vec2 dir,float px,float z){
  vec2 d=dir*pitch*px;
  float r=px*z/focal;
  return clamp(slope(screenUV+d,z,r)+slope(screenUV-d,z,r)-.09,0.,1.);
 }
 vec3 bright(vec2 d){
  vec3 c=texture2D(radiance,screenUV+pitch*d).rgb;
  float v=dot(c,vec3(.213,.715,.072));
  return c*smoothstep(.95,2.6,v)/max(1.,v*.27);
 }
 void main(){
  float z=metres(texture2D(sceneDepth,screenUV).r);
  float ao=0.;
  if(z<74.){
   float r=clamp(focal*min(.44,.018+.045*z)/z,2.4,19.);
   ao=horizon(vec2(1.,0.),r*.53,z)+horizon(vec2(0.,1.),r*.53,z)
     +horizon(vec2(.707,.707),r,z)+horizon(vec2(-.707,.707),r,z);
   ao*=.25*(1.-smoothstep(29.,74.,z));
  }
  vec3 highlights=bright(vec2(-.8,-.8))+bright(vec2(.8,-.8))
                  +bright(vec2(.8,.8))+bright(vec2(-.8,.8));
  gl_FragColor=vec4(highlights/16.,1.-ao);
 }
`

// The history matrix transports a visible point to its previous pixel.
// Sample this frame only, with a shutter capped in seconds and pixels.
const composite=inputs+`
 uniform mat4 previousFromCurrent;
 uniform float shutter;
 uniform float protect;
 uniform float dawn;
 uniform sampler2D diffuseLight;
 float edgeLuma(vec3 c){
  float y=max(0.,dot(c,vec3(.25,.65,.1)));
  return y/(.31+y);
 }
 vec3 antialias(vec3 center,vec2 uv){
  float m=edgeLuma(center);
  vec3 north=texture2D(radiance,uv+vec2(0.,pitch.y)).rgb;
  vec3 south=texture2D(radiance,uv-vec2(0.,pitch.y)).rgb;
  vec3 west=texture2D(radiance,uv-vec2(pitch.x,0.)).rgb;
  vec3 east=texture2D(radiance,uv+vec2(pitch.x,0.)).rgb;
  float n=edgeLuma(north),s=edgeLuma(south),w=edgeLuma(west),e=edgeLuma(east);
  float hi=max(m,max(max(n,s),max(w,e))),lo=min(m,min(min(n,s),min(w,e)));
  if(hi-lo<max(.034,.093*hi))return center;
  // Follow the edge through the diagonal pixels. A subpixel line with
  // two equal neighbours has no dominant direction, so use its coverage.
  float nw=edgeLuma(texture2D(radiance,uv+vec2(-pitch.x,pitch.y)).rgb);
  float ne=edgeLuma(texture2D(radiance,uv+pitch).rgb);
  float sw=edgeLuma(texture2D(radiance,uv-pitch).rgb);
  float se=edgeLuma(texture2D(radiance,uv+vec2(pitch.x,-pitch.y)).rgb);
  vec2 edge=vec2(sw+se-nw-ne+2.*(s-n),ne+se-nw-sw+2.*(e-w));
  float amount=max(abs(edge.x),abs(edge.y));
  vec2 along=pitch*edge/max(.005,amount);
  float isolation=abs((s+n+e+w)*.25-m)/(hi-lo);
  vec3 filtered=.5*(texture2D(radiance,uv-along*.88).rgb+texture2D(radiance,uv+along*.88).rgb);
  vec3 tangent=mix(center,filtered,.48);
  vec3 across=(north+south+west+east)*.25;
  // Avoid spreading a specular outlier onto an unrelated silhouette.
  across=min(across,center+vec3(.81));
  return mix(tangent,across,.06+.52*smoothstep(.19,.88,isolation));
 }
 void main(){
  vec2 uv=screenUV;
  float d=texture2D(sceneDepth,uv).r;
  float z=metres(d);
  vec3 base=texture2D(radiance,uv).rgb;
  vec3 lit=antialias(base,uv);
  vec4 field=texture2D(diffuseLight,uv);
  float sky=step(.99999994,d);
  // A short, depth-limited softening of distant silhouettes. Exclude
  // nearby roofs and signs in front of the same patch of sky.
  float distant=smoothstep(81.,440.,z)*(1.-sky);
  if(distant>.01){
   vec2 r=pitch*(.65+.95*distant);
   vec3 veil=lit;float sum=1.;
   for(int k=0;k<4;k++){
    vec2 tap=uv+r*vec2((k==0||k==2)?-1.:1.,k<2?-1.:1.);
    float ok=smoothstep(.42,.84,metres(texture2D(sceneDepth,tap).r)/z);
    veil+=texture2D(radiance,tap).rgb*ok;sum+=ok;
   }
   lit=mix(lit,veil/sum,.57*distant);
   vec3 mist=mix(vec3(.51,.685,.9),vec3(.86,.565,.383),dawn);
   lit=mix(lit,mist,distant*(.078+.061*dawn));
  }
  float moving=shutter*smoothstep(protect,protect*1.45,z)*(1.-sky);
  if(moving>.001){
   vec4 old=previousFromCurrent*vec4(uv*2.-1.,d*2.-1.,1.);
   vec2 delta=(old.xy/max(.01,old.w)*.5+.5-uv)*moving;
   float span=length(delta/pitch);
   if(span>.42&&old.w>.0){
    delta*=min(1.,5.5/span);
    vec3 smear=lit;float total=1.;
    for(int k=1;k<=4;k++){
     vec2 sampleUV=uv+delta*(float(k)*.25);
     float other=metres(texture2D(sceneDepth,sampleUV).r);
     float weight=(1.-smoothstep(.09,.32,abs(other-z)/z))*(1.-.17*float(k));
     smear+=texture2D(radiance,sampleUV).rgb*weight;total+=weight;
    }
    lit=mix(lit,smear/total,.64*smoothstep(.4,2.3,span));
   }
  }
  float deltaAO=(1.-field.a)*(1.-sky);
  lit*=1.-.35*deltaAO;
  vec2 a=pitch*vec2(2.,3.4),b=vec2(-a.y*pitch.x/pitch.y,a.x*pitch.y/pitch.x);
  vec3 bloom=field.rgb*1.4;
  bloom+=texture2D(diffuseLight,uv+a).rgb+texture2D(diffuseLight,uv-a).rgb;
  bloom+=texture2D(diffuseLight,uv+b).rgb+texture2D(diffuseLight,uv-b).rgb;
  bloom+=.42*(texture2D(diffuseLight,uv+a*2.35).rgb+texture2D(diffuseLight,uv-a*2.35).rgb
             +texture2D(diffuseLight,uv+b*2.35).rgb+texture2D(diffuseLight,uv-b*2.35).rgb);
  lit+=.029*bloom;
  gl_FragColor=vec4(lit,1.);
  if(sky<.5){
   #include <tonemapping_fragment>
  }
  // A slight cool lift in the shade, neutral midtones and warm sun.
  vec3 c=gl_FragColor.rgb;
  float l=dot(c,vec3(.213,.715,.072));
  c=mix(vec3(l),c,1.045);
  c*=mix(vec3(.983,1.,1.026),vec3(1.018,1.002,.979),smoothstep(.12,.81,l));
  c=(c-.24)*1.027+.24+vec3(.002,.003,.005);
  vec2 edge=uv*2.-1.;
  c*=1.-.102*smoothstep(.31,2.,dot(edge,edge));
  gl_FragColor=vec4(max(c,vec3(0.)),1.);
  #include <colorspace_fragment>
 }
`

export function shutterTime(dt:number,cut:boolean){
 return cut||dt<=0||dt>.095?0:Math.min(.55,.006/dt)
}

export class Daylight{
 readonly linear={value:0}
 private readonly color=new T.WebGLRenderTarget(1,1,{
  type:T.HalfFloatType,depthTexture:new T.DepthTexture(1,1,T.UnsignedIntType)
 })
 private readonly scatter=new T.WebGLRenderTarget(1,1,{depthBuffer:false})
 private readonly size=new T.Vector2()
 private readonly previous=new T.Matrix4()
 private readonly current=new T.Matrix4()
 private readonly last=new T.Vector3()
 private readonly forward=new T.Vector3()
 private readonly direction=new T.Vector3()
 private readonly camera=new T.OrthographicCamera(-1,1,1,-1,0,1)
 private valid=false
 private readonly uniforms={
  radiance:{value:this.color.texture},sceneDepth:{value:this.color.depthTexture},
  diffuseLight:{value:this.scatter.texture},pitch:{value:new T.Vector2()},
  focal:{value:0},clipRange:{value:new T.Vector2()},shutter:{value:0},
  previousFromCurrent:{value:new T.Matrix4()},protect:{value:0},dawn:{value:0}
 }
 private readonly lightPass=this.pass(gather,false)
 private readonly finishPass=this.pass(composite,true)
 private readonly triangle=new T.Mesh(new T.BufferGeometry().setAttribute('position',
  new T.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3)),this.lightPass)
 private pass(fragmentShader:string,final:boolean){
  return new T.ShaderMaterial({vertexShader,fragmentShader,uniforms:this.uniforms,
   depthTest:false,depthWrite:false,toneMapped:final})
 }
 invalidate(){this.valid=false}
 render(r:T.WebGLRenderer,scene:T.Scene,cam:T.PerspectiveCamera,quality:number,dt:number,protect:number,dawn:number){
  if(!quality||!r.extensions.has('EXT_color_buffer_float')&&!r.extensions.has('EXT_color_buffer_half_float')){
   if(this.color.width>1){
    this.color.dispose();this.scatter.dispose()
    this.color.setSize(1,1);this.scatter.setSize(1,1)
   }
   this.invalidate()
   r.render(scene,cam)
   return
  }
  const {x:w,y:h}=r.getDrawingBufferSize(this.size),u=this.uniforms
  const divisor=quality===2?2:3
  if(this.color.width!==w||this.color.height!==h)this.invalidate()
  this.color.setSize(w,h)
  this.scatter.setSize(Math.ceil(w/divisor),Math.ceil(h/divisor))
  u.pitch.value.set(1/w,1/h)
  u.clipRange.value.set(cam.near,cam.far)
  u.focal.value=h*cam.projectionMatrix.elements[5]*.5
  u.dawn.value=dawn
  cam.getWorldDirection(this.direction)
  this.current.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse)
  const cut=!this.valid||this.last.distanceToSquared(cam.position)>16||
   this.direction.dot(this.forward)<.975||u.protect.value!==protect
  u.protect.value=protect
  u.shutter.value=shutterTime(dt,cut)
  u.previousFromCurrent.value.copy(this.current).invert().premultiply(this.previous)
  this.previous.copy(this.current);this.last.copy(cam.position);this.forward.copy(this.direction)
  this.valid=dt>0
  const target=r.getRenderTarget(),reset=r.info.autoReset
  try{
   r.setRenderTarget(this.color)
   this.linear.value=1
   r.render(scene,cam)
   this.linear.value=0
   r.info.autoReset=false
   this.triangle.frustumCulled=false
   this.triangle.material=this.lightPass
   r.setRenderTarget(this.scatter)
   r.render(this.triangle,this.camera)
   this.triangle.material=this.finishPass
   r.setRenderTarget(target)
   r.render(this.triangle,this.camera)
  }finally{
   this.linear.value=0
   r.setRenderTarget(target)
   r.info.autoReset=reset
  }
 }
}
