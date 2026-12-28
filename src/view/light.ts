import * as T from 'three'
import {meterImage,streetLight} from './photometry'
import {mats} from './assets'

const vertex=`
 varying vec3 fieldPoint;
 varying vec3 fieldNormal;
`
const feed=`
 #include <project_vertex>
 vec4 fp=vec4(transformed,1.);
 #ifdef USE_INSTANCING
  fp=instanceMatrix*fp;
 #endif
 fieldPoint=(modelMatrix*fp).xyz;
 fieldNormal=inverseTransformDirection(transformedNormal,viewMatrix);
`
const field=`
 varying vec3 fieldPoint;
 varying vec3 fieldNormal;
 uniform sampler2D cityField;
 uniform float firstLight;
`
// The height texture and the building grid are fixed in metres. There is
// no large sun map re-rendered as the camera moves along the avenue.
const apply=`
 #include <lights_fragment_end>
 vec3 Nf=normalize(fieldNormal);
 vec2 Fuv=(fieldPoint.xz+Nf.xz*1.12+vec2(1600.,550.))/vec2(3520.,1100.);
 vec3 access=texture2D(cityField,Fuv).rgb;
 float barrier=access.g*255.-10.;
 float localHeight=max(0.,fieldPoint.y-(access.b*255./3.7-10.));
 float shade=smoothstep(-1.35,1.5,fieldPoint.y-barrier+.72);
 float ao=mix(access.r,1.,smoothstep(.0,31.,localHeight));
 reflectedLight.directDiffuse*=mix(vec3(.055,.090,.151),vec3(1.),shade)*mix(.68,1.,ao);
 reflectedLight.directSpecular*=mix(.053,1.,shade);
 reflectedLight.indirectDiffuse*=mix(.13,1.06,ao)*mix(vec3(.91,.985,1.11),vec3(1.),shade);
 reflectedLight.indirectSpecular*=mix(.62,1.,shade)*mix(.51,1.,ao);
`
export class UrbanLight{
 private noonMeter?:ReturnType<typeof meterImage>
 private dawnMeter?:ReturnType<typeof meterImage>
 atEye(p:T.Vector3,ambient:number,direct:number,cabin:number,forward:number){
  return streetLight(this.dawn.value&&this.dawnMeter?this.dawnMeter:this.noonMeter,
    p.x,p.y,p.z,ambient,direct,cabin,forward)
 }
 private normal?:T.Texture
 private morning?:T.Texture
 private preparing?:Promise<void>
 readonly dawn={value:0}
 private readonly field={value:null as T.Texture|null}
 async sunrise(){
  if(this.morning)return
  if(!this.preparing){
   this.preparing=new T.TextureLoader().loadAsync('/city/dawn.webp').then(map=>{
    map.flipY=false;map.generateMipmaps=false;map.minFilter=T.LinearFilter
    this.dawnMeter=meterImage(map.image as HTMLImageElement)
    this.morning=map
    if(this.dawn.value)this.field.value=map
   }).finally(()=>this.preparing=undefined)
  }
  return this.preparing
 }
 timeOfDay(early:boolean){
  this.dawn.value=+early
  this.field.value=(early&&this.morning?this.morning:this.normal)||null
 }
 panoramas:T.Texture[]=[]
 private seen=new WeakSet<T.Material>()
 async prepare(){
  const loader=new T.TextureLoader()
  const [data,...probes]=await Promise.all(['city/light','textures/probe-avenue','textures/probe-station','textures/probe-alley','textures/probe-west'].map(k=>loader.loadAsync('/'+k+'.webp')))
  this.noonMeter=meterImage(data.image as HTMLImageElement)
  this.normal=data;this.panoramas=probes;this.timeOfDay(!!this.dawn.value)
  for(const tex of probes){tex.colorSpace=T.SRGBColorSpace;tex.wrapS=T.RepeatWrapping}
  data.flipY=false;data.generateMipmaps=false;data.minFilter=T.LinearFilter
 }
 bind(node:T.Object3D){
  mats(node,(_,mat)=>{
   if(this.seen.has(mat)||!(mat instanceof T.MeshLambertMaterial||mat instanceof T.MeshStandardMaterial))return
   this.seen.add(mat)
   const key=mat.name==='Traffic'?'URBAN_TRAFFIC':mat.name.startsWith('Window')?'URBAN_GLASS':mat.name.startsWith('Obsidian')?'URBAN_SHINY':mat.name==='Paint'?'URBAN_COAT':''
   const hook=mat.onBeforeCompile.bind(mat),code=mat.customProgramCacheKey()+'|urban'+key
   mat.customProgramCacheKey=()=>code
   mat.onBeforeCompile=(shader,r)=>{
    hook(shader,r)
    shader.uniforms.cityField=this.field
    shader.uniforms.firstLight=this.dawn
    shader.vertexShader=vertex+shader.vertexShader.replace('#include <project_vertex>',feed)
    shader.fragmentShader=field+shader.fragmentShader.replace('#include <lights_fragment_end>',apply)
    if(key||shader.fragmentShader.includes('windowMaterial(')){
     shader.uniforms.streetPanorama={value:this.panoramas[0]}
     shader.uniforms.junctionPanorama={value:this.panoramas[1]}
     shader.uniforms.westPanorama={value:this.panoramas[3]}
     shader.uniforms.lanePanorama={value:this.panoramas[2]}
     shader.fragmentShader=probes+shader.fragmentShader
     if(key)shader.fragmentShader='#define '+key+'\n'+shader.fragmentShader.replace('#include <opaque_fragment>',coat)
    }
   }
  })
 }
}

// A narrow clear-coat response, with parallax sampled from six original
// district probes in world coordinates. The broad lobe still uses the
// renderer's filtered sky illumination. No new cube capture per frame.
const probes=`
 uniform sampler2D streetPanorama;
 uniform sampler2D junctionPanorama;
 uniform sampler2D lanePanorama;
 uniform sampler2D westPanorama;
 // Intersect the reflected ray with the local street canyon. Each
 // capture has a surveyed road height. Ground-facing reflections travel
 // a shorter distance than high windows. Blend out before each boundary.
 vec3 localProbe(vec3 fallback,vec3 at,vec3 ray){
  vec3 origin=vec3(92.,7.412,-4.);
  float row=2.;
  if(at.x< -247.){origin=vec3(-587.,25.576,7.);row=1.;}
  if(at.x< -835.){origin=vec3(-1084.,31.871,5.);row=0.;}
  vec3 offset=at-origin;
  float zone=(1.-smoothstep(65.,246.,abs(offset.x)))
            *(1.-smoothstep(34.,87.,abs(offset.z)))
            *(1.-smoothstep(55.,124.,offset.y));
  if(zone<.001)return fallback;
  vec3 delta=clamp(offset,vec3(-91.,-3.08,-31.),vec3(91.,66.,31.));
  vec3 lo=vec3(-141.,-3.25,-49.),hi=vec3(141.,112.,49.);
  vec3 exitPlane=mix(lo,hi,step(vec3(0.),ray));
  vec3 distances=abs(exitPlane-delta)/max(vec3(.00001),abs(ray));
  float t=min(min(distances.x,distances.y),distances.z);
  vec3 corrected=normalize(delta+ray*t);
  vec3 d=normalize(mix(ray,corrected,.47*(1.-smoothstep(40.,105.,abs(offset.x)))));
  vec2 st=vec2(atan(d.z,d.x)*.15915494+.5,asin(clamp(d.y,-1.,1.))*.31830989+.5);
  st.y=(row+clamp(st.y,.014,.986))/3.;
  return mix(fallback,texture2D(westPanorama,st).rgb,.85*zone);
 }
`
const coat=`
 #ifdef URBAN_TRAFFIC
 if(fleetInfo.x>.5){
 #endif
 vec3 viewDirCity=normalize(vViewPosition);
 vec3 R=transformDirectionByInverseViewMatrix(reflect(-viewDirCity,normal),viewMatrix);
 float up=R.y;
 float falloff=1.-smoothstep(.28,.96,abs(up));
 R.xz-=vec2(.17*R.z,.092*R.x)*sin(fieldPoint.x*.016+fieldPoint.z*.007)*falloff;
 R.y+=.074*sin(fieldPoint.x*.031+fieldPoint.z*.046)*falloff;
 vec2 pano=equirectUv(normalize(R));
 float junction=min(min(abs(fieldPoint.x-1421.),abs(fieldPoint.x+1065.)),abs(fieldPoint.x-80.));
 float blend=1.-smoothstep(32.,154.,junction);
 float tight=smoothstep(29.,74.,abs(fieldPoint.z));
 vec3 environment=mix(mix(texture2D(streetPanorama,pano).rgb,texture2D(junctionPanorama,pano).rgb,blend),texture2D(lanePanorama,pano).rgb,tight);
 environment=localProbe(environment,fieldPoint,normalize(R));
 environment=environment*vec3(1.1,1.18,1.36)*(.74+1.25*max(0.,up));
 if(firstLight>.0){
  float low=1.-smoothstep(.08,.74,abs(up));
  vec3 gold=vec3(1.38,.774,.38);
  float facing=max(0.,dot(normalize(R),vec3(.98154,.19123,-.00358)));
  environment*=mix(vec3(.618,.737,.916),gold,.6*facing*low);
  environment+=gold*(.85*pow(facing,89.)+2.4*pow(facing,888.));
 }
 float glossPower=1.-clamp(dot(normal,viewDirCity),.0,1.);
 float fres=glossPower*glossPower;
 #ifdef URBAN_TRAFFIC
  if(fleetInfo.x>2.5)outgoingLight=outgoingLight*.48+environment*(.037+.081*fres);
  else if(fleetInfo.x>1.5){
   float blind=step(.6,abs(localBody.x))*(1.-smoothstep(.058,.083,abs(localBody.z-panelEdges.y)));
   outgoingLight=mix(outgoingLight*.62+environment*(.124+.247*fres),vec3(.007,.012,.019)+environment*.033,blind);
  }
  else{
   float varnish=.085+.28*fres;
   outgoingLight=outgoingLight*mix(.68,.98,clamp(Nf.y+.42,0.,1.))*(1.-varnish*.49)+environment*varnish;
  }
 }
 #elif defined( URBAN_GLASS )
  outgoingLight=outgoingLight*.61+environment*(.122+.255*fres);
 #elif defined( URBAN_SHINY )
  outgoingLight=outgoingLight*.64+environment*(.135+.29*fres);
 #else
  float facingGround=clamp(Nf.y+.42,0.,1.);
  float varnish=.073+.249*fres;
  outgoingLight=outgoingLight*mix(.68,.97,facingGround)*(1.-varnish*.48)+environment*varnish;
 #endif
 #include <opaque_fragment>
`
