import * as T from 'three'
import {CARS} from '../drive'

// The radii and widths follow make_wheel in tools/vehicles/build_vehicles.py.
// The mould codes are fictional. The nominal size is rounded for the sidewall.
export const wheelProfiles=[
 {width:.218,rim:.732,code:'ONSAE  /  EV',size:'215/45 R18'},
 {width:.254,rim:.745,code:'SEONYUL  /  GT',size:'255/35 R20'},
 {width:.247,rim:.658,code:'IEUM  /  V',size:'245/50 R19'}
] as const

let stamp:T.DataTexture|undefined

// One linear, single-channel relief atlas for all twelve wheels. Rows 0–2
// are unwrapped sidewalls. Row 3 spans the road contact surface. Author at
// startup using the same bundled Barlow face as the instrument panel.
function tyreAtlas(){
 if(stamp)return stamp
 const canvas=document.createElement('canvas')
 canvas.width=2048;canvas.height=256
 const c=canvas.getContext('2d')!
 const gray=(v:number)=>'rgb('+v+','+v+','+v+')'
 const box=(x:number,y:number,w:number,h:number,v:number)=>{
  c.fillStyle=gray(v);c.fillRect(x,y,w,h)
 }
 box(0,0,2048,256,80)
 c.textBaseline='middle';c.textAlign='center'
 for(const [i,profile] of wheelProfiles.entries()){
  const row=i*64
  const mould=(text:string,x:number,y:number,px:number,limit:number)=>{
   c.save()
   c.translate(x,row+y)
   c.scale(1.28,i===2?.75:.88)
   c.font='italic 800 '+px+'px Barlow, sans-serif'
   for(const [offset,tint] of [[2,27],[-1,166],[0,119]]){
    c.fillStyle=gray(tint);c.fillText(text,offset,offset,limit/1.28)
   }
   c.restore()
  }
  for(const y of [9,52]){
   box(0,row+y,2048,1,127);box(0,row+y+1,2048,1,38)
  }
  for(let j=0;j<256;j++){
   const x=j*8
   box(x,row+4,3,j%4===0?5:3,103)
   if(Math.abs(x-1024)<180||Math.abs(x-511)<105||Math.abs(x-1537)<105||x<215||x>1833)continue
   box(x,row+17,2,28,96);box(x+2,row+17,1,28,59)
  }
  mould(profile.code,1024,31,41,322)
  mould(profile.size,511,31,28,172)
  mould('RADIAL',1537,23,21,142)
  mould('OUTSIDE',1537,41,16,142)
  mould('T  /  '+(20+i),119,31,37,136)
  mould('SEOUL',1929,31,33,161)
 }
 // Four circumferential water channels, shoulder blocks and their fine
 // secondary cuts. The overlap at both ends keeps the repeat seamless.
 for(const y of [207,217,231,241]){
  box(0,y-2,2048,1,106);box(0,y-1,2048,2.5,22)
 }
 for(let j=-1;j<=32;j++)for(const s of [-1,1]){
  const cut=(x:number,dist:number,shift:number,to:number,w:number,tint:number)=>{
   c.beginPath();c.moveTo(j*64+x,224+s*dist);c.lineTo(j*64+x+shift,224+s*to)
   c.lineWidth=w;c.strokeStyle=gray(tint);c.stroke()
  }
  cut(7,8,11,28,6.5,22);cut(11,9,11,27,1.5,121)
  cut(32,9,5,16,2,39);cut(41,17,7,26,2,32)
  cut(54,17,6,25,1.5,56)
  cut(53,.4,-11,7,3.5,31);cut(27,3,-7,7,1.5,47)
 }
 const rgba=c.getImageData(0,0,2048,256).data,red=new Uint8Array(2048*256)
 for(let i=0;i<red.length;i++)red[i]=rgba[i*4]
 stamp=new T.DataTexture(red,2048,256,T.RedFormat)
 stamp.name='Wheel moulds'
 stamp.wrapS=T.RepeatWrapping;stamp.generateMipmaps=true
 stamp.magFilter=T.LinearFilter;stamp.minFilter=T.LinearMipMapLinearFilter
 stamp.anisotropy=4;stamp.needsUpdate=true
 return stamp
}

const rubber=`
 // Local X follows the axle. Flip sidewall lettering on the right face
 // while the continuous tread keeps a single phase across the tyre.
 float radial=length(wheelLocal.yz);
 float band=clamp((radial-wheelShape.y)/(wheelShape.x-wheelShape.y),0.,1.);
 float turn=atan(wheelLocal.z,wheelLocal.y+1e-7)*.159154943;
 vec2 side=vec2(.5-sign(wheelLocal.x)*turn,(wheelShape.w+max(2.,62.-70.*band))/256.);
 vec2 tread=vec2(.5+turn,(224.+30.*wheelLocal.x/wheelShape.z)/256.);
 bool rolling=radial>wheelShape.x*.958;
 float sampleValue=texture2D(wheelStamp,rolling?tread:side).r;
 float relief=.14+8.75*sampleValue*sampleValue;
 outgoingLight*=mix(1.,relief,wheelNear*smoothstep(.01,.14,band));
`

const metal=`
 float r=length(wheelLocal.yz)/wheelShape.y;
 float axle=abs(wheelLocal.x)/wheelShape.z;
 float detail=1.-smoothstep(.007,.038,fwidth(r));
 // Isolate the actual friction face behind the spokes. Keep the caliper,
 // wheel nuts and vent holes on their existing independent geometry.
 if(axle>.547&&axle<.579&&r>.46&&r<.778){
  float phase=atan(wheelLocal.z,wheelLocal.y)*.159154943;
  float tool=sin(r*451.)*.074+sin(r*177.)*.082;
  float notch=abs(fract(phase*11.+r*.9+.125)-.5);
  float slot=(1.-smoothstep(.022,.057,notch))*smoothstep(.48,.52,r)*(1.-smoothstep(.73,.754,r));
  float swept=.86+.16*cos(phase*12.566)+tool-.54*slot;
  outgoingLight*=mix(1.,swept,wheelNear*detail);
 }
 if(axle>.96&&r>.88&&r<.99){
  float bead=1.-smoothstep(.002,.012,abs(r-.954));
  outgoingLight*=mix(1.,1.12-.7*bead,wheelNear*detail);
 }
`

// Apply once per cloned car, with two wheel-only materials shared by the
// four corners. The body also uses Alloy, so its material must stay intact.
export function fitWheels(wheels:T.Object3D[],kind:number,atlas:T.Texture=tyreAtlas()){
 const spec=wheelProfiles[kind],radius=CARS[kind].r
 const shape=new T.Vector4(radius,radius*spec.rim,spec.width*.5,64*kind)
 const fitted=new Map<T.Material,T.Material>()
 function detail(source:T.Material){
  const isTyre=source.name==='Rubber'
  if(!isTyre&&source.name!=='Alloy')return source
  const known=fitted.get(source)
  if(known)return known
  // Freeze this hook before UrbanLight independently wraps the shared
  // body material and the wheel clone. Calling the live body hook here
  // would inject the scene-light varyings twice on the alloy.
  const mat=source.clone(),compile=source.onBeforeCompile.bind(source)
  const key=source.customProgramCacheKey()+'|wheel-'+source.name
  mat.customProgramCacheKey=()=>key
  mat.onBeforeCompile=(shader,renderer)=>{
   compile(shader,renderer)
   shader.uniforms.wheelShape={value:shape}
   if(isTyre)shader.uniforms.wheelStamp={value:atlas}
   const field='varying vec3 wheelLocal;\n'
   shader.vertexShader=field+shader.vertexShader.replace('#include <begin_vertex>',
    '#include <begin_vertex>\n wheelLocal=position;')
   shader.fragmentShader=field+'uniform vec4 wheelShape;\n'+(isTyre?'uniform sampler2D wheelStamp;\n':'')+
    shader.fragmentShader.replace('#include <opaque_fragment>',`
     float wheelNear=1.-smoothstep(3.,11.,length(vViewPosition));
     if(wheelNear>0.){
      ${isTyre?rubber:metal}
     }
     #include <opaque_fragment>
    `)
  }
  fitted.set(source,mat)
  return mat
 }
 for(const wheel of wheels)wheel.traverse(obj=>{
  if(obj instanceof T.Mesh)obj.material=Array.isArray(obj.material)?obj.material.map(detail):detail(obj.material)
 })
}
