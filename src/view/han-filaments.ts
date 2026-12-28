import * as T from 'three'
import {rng,smooth} from '../math'

// Ribbon centres live in bind space. The tangent is carried in the normal
// channel so the same four bone transforms move both, including TailTip's
// contact correction. Expand perpendicular to the projected strand only.
const vertex=/* glsl */`
#include <common>
#include <skinning_pars_vertex>
attribute vec3 filament;
uniform float viewportHeight;
varying vec3 fibre;
varying float across;
void main(){
 #include <beginnormal_vertex>
 #include <skinbase_vertex>
 #include <skinnormal_vertex>
 #include <begin_vertex>
 #include <skinning_vertex>
 #include <project_vertex>
 vec3 view=normalize(-mvPosition.xyz);
 vec3 tangent=normalize(normalMatrix*objectNormal);
 vec3 widthAxis=cross(view,tangent);
 float span=max(.001,length(widthAxis));
 float metres=2.*max(.01,gl_Position.w)/(viewportHeight*projectionMatrix[1][1]);
 float radius=abs(filament.x)/metres;
 float spread=max(.84,radius+.49);
 across=sign(filament.x)*spread;
 mvPosition.xyz+=widthAxis*(across*metres/span);
 gl_Position=projectionMatrix*mvPosition;
 float lod=1.-smoothstep(.00086,.0032,metres);
 fibre=vec3(radius,filament.y,filament.z*lod*smoothstep(.02,.29,span));
 vFibreT=tangent;
 vFibreV=view;
}
`
const vary='varying vec3 vFibreT, vFibreV;\n'
const fragment=/* glsl */`
#include <common>
uniform vec3 ambientLightColor;
#if NUM_DIR_LIGHTS > 0
 struct DirectionalLight {vec3 direction;vec3 color;};
 uniform DirectionalLight directionalLights[NUM_DIR_LIGHTS];
#endif
varying vec3 fibre;
varying float across;
void main(){
 // Integrate the interval covered by a hair over a pixel, rather than
 // rounding each hair up to an opaque line at medium range.
 float px=clamp(fwidth(across),.8,1.41);
 float a=max(-fibre.x,across-.5*px);
 float b=min( fibre.x,across+.5*px);
 float coverage=max(b-a,0.)/px*fibre.z;
 if(coverage<.002)discard;
 vec3 tint=mix(vec3(.022,.010,.008),vec3(.137,.079,.047),fibre.y);
 vec3 incoming=vec3(.45)+ambientLightColor*.15;
 vec3 shine=vec3(0.);
 #if NUM_DIR_LIGHTS > 0
  vec3 l=directionalLights[0].direction;
  vec3 light=min(directionalLights[0].color,vec3(3.2));
  vec3 t=normalize(vFibreT);
  vec3 h=l+vFibreV;
  float longitudinal=dot(h,t)*inversesqrt(max(.0001,dot(h,h)));
  incoming+=light*.19*sqrt(max(0.,1.-pow2(dot(t,l))));
  shine=light*exp(-88.*pow2(longitudinal+.09))*.012;
  float back=smoothstep(.18,.97,-dot(l,vFibreV))*(1.-pow2(dot(t,l)));
  shine+=light*back*vec3(.095,.054,.032)*(.64+.5*fibre.y);
 #endif
 gl_FragColor=vec4(tint*incoming+shine,coverage);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}
`

export function filamentMaterial(){
  const material=new T.ShaderMaterial({
   uniforms:T.UniformsUtils.merge([T.UniformsLib.lights,{viewportHeight:{value:1}}]),
   vertexShader:vary+vertex,fragmentShader:vary+fragment,lights:true,
   transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true
  })
  material.name='Han_Filaments'
  return material
}

type Guide={ids:number[],wisp:boolean}
type Row={a:number,b:number,t:number}
type Node={a:number,b:number,dx:number,dy:number,dz:number,follow:number}

/** One translucent draw per nearby Han. Rows are recovered from UVs after
 * meshopt reordering. Per guide we transport a lateral axis along the
 * polyline so the finer hairs do not flip at a change in curvature. */
export class Filaments{
 readonly mesh:T.SkinnedMesh<T.BufferGeometry,T.ShaderMaterial>
 readonly starts:number[]=[]
 private nodes:Node[]=[]
 private position:T.BufferAttribute
 private rest:T.BufferAttribute
 private source:T.BufferAttribute
 private tangent:T.BufferAttribute
 private centres:Float32Array
 constructor(hair:T.SkinnedMesh,rest:T.BufferAttribute,guides:Guide[]){
  this.source=hair.geometry.attributes.position as T.BufferAttribute
  this.rest=rest
  const {uv,skinIndex,skinWeight}=hair.geometry.attributes
  const index:number[]=[],joints:number[]=[],weights:number[]=[],fibre:number[]=[]
  const point=(i:number)=>new T.Vector3().fromBufferAttribute(rest,i)
  const emit=(first:number,i:number,a:number,b:number,offset:T.Vector3,follow:number,
              radius:number,tint:number,opacity:number,u:number)=>{
   this.nodes.push({a,b,dx:offset.x,dy:offset.y,dz:offset.z,follow})
   const vertex=2*(first+i)
   if(i)index.push(vertex-2,vertex-1,vertex,vertex,vertex-1,vertex+1)
   for(const s of [-1,1]){
    for(let k=0;k<4;k++){
     joints.push(skinIndex.getComponent(a,k))
     weights.push(skinWeight.getComponent(a,k))
    }
    const width=radius*(1-.92*smooth(.68,1,u))
    fibre.push(s*width,tint,opacity*smooth(0,.13,u)*(1-smooth(.90,1,u)))
   }
  }
  for(const guide of guides){
   const sorted=[...guide.ids].sort((a,b)=>uv.getY(b)-uv.getY(a)||uv.getX(a)-uv.getX(b))
   const rows:Row[]=[],centres:T.Vector3[]=[]
   for(let n=0;n<sorted.length;n+=2){
    const a=sorted[n],b=sorted[n+1]
    if(b===undefined||uv.getY(a)!==uv.getY(b))break
    rows.push({a,b,t:1-uv.getY(a)})
    centres.push(point(a).lerp(point(b),.5))
   }
   if(rows.length<5)continue
   const root=centres[0],tip=centres.at(-1)!
   const seed=Math.round(root.x*1e5)+149*Math.round(tip.y*1e5)+51*Math.round(root.z*1e5)
   const rand=rng(seed)
   const sign=Math.sign(root.x)||1,temple=tip.y>1.5
   let axis=new T.Vector3(temple?0:1,0,temple?1:0)
   const frames=centres.map((p,i)=>{
    const t=centres[Math.min(centres.length-1,i+1)].clone().sub(centres[Math.max(i-1,0)]).normalize()
    axis=axis.clone().addScaledVector(t,-t.dot(axis)).normalize()
    const n=new T.Vector3().crossVectors(t,axis)
    if(temple?n.x*sign<0:n.z<0)n.negate()
    return {axis,n}
   })
   const count=guide.wisp?2:temple?3:4
   for(let f=0;f<count;f++){
    const first=this.nodes.length
    this.starts.push(first)
    const phase=rand()*6.28,fan=(f+rand())/count-.5
    const len=1-(temple?.19:.035)*rand(),rate=6+rand()*7
    const radius=(.000058+rand()*.000062)*(temple?.78:1)
    const tint=.12+rand()*.74,loose=.13*(rand()-.5)
    const spread=guide.wisp?.0018:temple?.0027:.0116
    // End the loose hairs beyond the blunt scanned tip. Keep a rear
    // offset so the lateral sweep cannot hook underneath the jacket.
    const extra=temple?0:4+Math.floor(rand()*4)
    const drop=temple?0:.018+.042*rand()
    const last=Math.round(len*(rows.length-1))+extra
    for(let i=0;i<=last;i++){
     const j=Math.min(i,last-extra)
     const {a,b,t}=rows[j],u=i/last
     const {axis,n}=frames[j]
     const bow=smooth(0,.31,t)*spread
     const fanOut=fan*(.82+.39*u)+.19*Math.sin(phase+rate*t)
     const height=.24+.34*Math.sin(phase+.69*rate*t)**2
     const offset=axis.clone().multiplyScalar(fanOut*bow).addScaledVector(n,bow*height)
     if(!temple){
      offset.z=Math.max(offset.z,bow*.19)
      if(i>j){
       const tail=(i-j)/extra
       offset.y-=drop*tail
       offset.x+=(-.014-.19*tip.x+.012*fan)*tail+.0028*Math.sin(tail*3.14)
       offset.z+=tail*(.005-.017*tail+.009*fan)
      }
     }
     emit(first,i,a,b,offset,loose*smooth(.15,1,t),radius,tint,.81+.15*Math.sin(phase+t*6),u)
    }
   }
   // Fill only the low, blunt lock where the reconstructed volume ends.
   // These shorter tufts share its last skin weights and bend history.
   if(tip.y<1.269){
    const {a,b}=rows.at(-1)!
    for(let k=0;k<12;k++){
     const first=this.nodes.length
     this.starts.push(first)
     const phase=6.28*rand(),sheet=rand()-.5
     const width=.000078+.000095*rand(),tint=.05+.61*rand()
     const reach=.043+.041*rand(),follow=.15*sheet
     const finish=-.037+.029*sheet+.008*Math.sin(phase)
     for(let i=0;i<=13;i++){
      const u=i/13,arc=u*(2-u)
      const x=(finish-tip.x)*arc+.010*sheet+.003*Math.sin(phase+u*5)
      const y=.028-u*reach
      const z=.009-.020*u+.004*Math.sin(phase*.72+u*3)
      emit(first,i,a,b,new T.Vector3(x,y,z),follow,width,tint,.91,u)
     }
    }
   }
  }
  this.starts.push(this.nodes.length)
  const geometry=new T.BufferGeometry()
  this.centres=new Float32Array(this.nodes.length*3)
  const field=()=>new T.BufferAttribute(new Float32Array(this.nodes.length*6),3).setUsage(T.DynamicDrawUsage)
  this.position=field();this.tangent=field()
  geometry.setAttribute('position',this.position)
  geometry.setAttribute('normal',this.tangent)
  geometry.setAttribute('skinIndex',new T.Uint16BufferAttribute(joints,4))
  geometry.setAttribute('skinWeight',new T.Float32BufferAttribute(weights,4))
  geometry.setAttribute('filament',new T.Float32BufferAttribute(fibre,3))
  geometry.setIndex(index)
  const material=filamentMaterial()
  this.mesh=new T.SkinnedMesh(geometry,material)
  this.mesh.name='Han_Filaments'
  this.mesh.bind(hair.skeleton,hair.bindMatrix)
  this.mesh.frustumCulled=false
  const viewport=new T.Vector4(),p=new T.Vector3()
  const head=hair.skeleton.getBoneByName('Head')!,indices=index.length
  this.mesh.onBeforeRender=(renderer,scene,camera)=>{
   const height=renderer.getCurrentViewport(viewport).w
   material.uniforms.viewportHeight.value=height
   const distance=-p.setFromMatrixPosition(head.matrixWorld).applyMatrix4(camera.matrixWorldInverse).z
   geometry.setDrawRange(0,distance>height*camera.projectionMatrix.elements[5]*.0016+.43?0:indices)
  }
  hair.add(this.mesh)
  this.update()
 }
 update(){
  const g=this.source.array,r=this.rest.array,c=this.centres
  for(let i=0;i<this.nodes.length;i++){
   const {a,b,dx,dy,dz,follow}=this.nodes[i]
   const j=a*3,k=b*3
   c[3*i]=(g[j]+g[k])*.5+dx+follow*(g[j]-r[j])
   c[3*i+1]=(g[j+1]+g[k+1])*.5+dy
   c[3*i+2]=(g[j+2]+g[k+2])*.5+dz+follow*(g[j+2]-r[j+2])
  }
  for(let s=1;s<this.starts.length;s++){
   const first=this.starts[s-1],end=this.starts[s]
   for(let i=first;i<end;i++){
    const j=3*Math.max(first,i-1),k=3*Math.min(i+1,end-1)
    const x=c[k]-c[j],y=c[k+1]-c[j+1],z=c[k+2]-c[j+2]
    const inv=1/(Math.sqrt(x*x+y*y+z*z)||1)
    for(let a=2*i;a<2*i+2;a++){
     this.position.setXYZ(a,c[3*i],c[3*i+1],c[3*i+2])
     this.tangent.setXYZ(a,x*inv,y*inv,z*inv)
    }
   }
  }
  this.position.needsUpdate=this.tangent.needsUpdate=true
 }
}
