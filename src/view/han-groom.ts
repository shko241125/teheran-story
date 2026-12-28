import * as T from 'three'
import {rng,smooth,TAU} from '../math'
import {filamentMaterial} from './han-filaments'
import {followers,Guide,knot,locks,Mane,segments} from './han-guide'
import {jacketDepth} from './hairContact'

const rows=segments*2+1,sides=9,ring=sides+1
const compactCount=6,fullIndices=locks*followers*(rows-1)*6,coreIndices=locks*(rows-1)*sides*6
const V=T.Vector3
// Double rolled elastic fitted over the cut at the base of the scan.
function tie(){
 const profile=[[0,-9],[17,-9],[19,-8],[20,-6],[19.6,-3],[19,-2],
  [19.5,-1],[20,1],[19,2],[20,4],[20,7],[19,9],[17,10],[0,10]]
 const g=new T.LatheGeometry(profile.map(([r,h])=>new T.Vector2(r*.001,h*.001)),36)
 g.scale(1,1,.94)
 g.translate(knot.x,knot.y,knot.z)
 const band=new T.Mesh(g,new T.MeshStandardMaterial({color:0x412f35,roughness:.67}))
 band.name='Han_Elastic'
 return band
}
function surface(count:number){
 const g=new T.BufferGeometry()
 for(const key of ['position','normal'])g.setAttribute(key,new T.BufferAttribute(new Float32Array(count*3),3).setUsage(T.DynamicDrawUsage))
 return g
}
function quad(index:number[],v:number,stride:number){
 index.push(v,v+1,v+stride,v+stride,v+1,v+stride+1)
}

// Tangent-oriented soft highlights, with a filtered pigment field that
// follows the sweep. Integer cycles meet at the duplicated radial seam.
function keratin(){
 const mat=new T.MeshStandardMaterial({roughness:.76})
 mat.name='Han_Groom'
 mat.onBeforeCompile=s=>{
  const vary='varying vec3 comb,flow;\n'
  s.vertexShader=vary+'attribute vec3 pigment,axis;\n'+s.vertexShader.replace('#include <begin_vertex>',`
   #include <begin_vertex>
   comb=pigment;
   flow=normalMatrix*axis;`)
  s.fragmentShader=vary+s.fragmentShader.replace('#include <color_fragment>',`
   float u=comb.x, v=comb.y, seed=comb.z;
   float winding=u+.009*sin(18.8*u+13.*v+23.*seed)+.023*sin(v*6.+seed*11.);
   float detail=1.-smoothstep(.004,.035,fwidth(winding));
   float fine=1.-smoothstep(.002,.011,fwidth(winding));
   vec3 line=6.2831853*fract(vec3(winding)*vec3(17.,43.,81.)+seed);
   float grain=dot(sin(line),vec3(.16*detail,.19*fine,.23*fine));
   float combShade=dot(sin(vec2(6.,11.)*6.2831853*winding),vec2(.11,.09));
   vec3 pigment=mix(vec3(.048,.028,.019),vec3(.116,.069,.044),seed);
   diffuseColor.rgb=pigment*(1.+grain+combShade)*(.65+.49*smoothstep(0.,.7,v));
   float band=1.-smoothstep(.009,.056,v);
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.026,.014,.015),band);`)
   .replace('#include <opaque_fragment>',`
    #if NUM_DIR_LIGHTS > 0
     // Approximate the transmitted lobe across an absorbing hair cylinder.
     // The optical path is shorter at grazing angles and near a tapered tip.
     vec3 eyeRay=normalize(vViewPosition),lightRay=directionalLights[0].direction;
     float rimPath=.22+1.83*abs(dot(normal,eyeRay))*(1.-.66*smoothstep(.43,.99,v));
     float rearBeam=smoothstep(.19,.96,-dot(eyeRay,lightRay));
     float incidence=1.-pow2(dot(normalize(flow),lightRay));
     vec3 through=exp(-vec3(1.12,1.94,2.76)*rimPath);
     outgoingLight+=min(directionalLights[0].color,vec3(3.5))*through*rearBeam*incidence*
       (.024+.051*v)*(1.-band)*clamp(.8+grain,.16,1.4);
     vec3 halfRay=lightRay+eyeRay;
     halfRay*=inversesqrt(max(.00001,dot(halfRay,halfRay)));
     float cut=dot(halfRay,normalize(flow));
     float gloss=exp(-67.*pow2(cut+.095))+.27*exp(-32.*pow2(cut-.19));
     float side=.21+.79*max(0.,dot(normal,halfRay));
     outgoingLight+=min(vec3(3.),directionalLights[0].color)*vec3(.035,.032,.031)*
      gloss*side*(1.+grain*1.3+combShade)*(1.-.9*band);
    #endif
    #include <opaque_fragment>`)
 }
 return mat
}

function loft(){
 const g=surface(locks*ring*rows),index:number[]=[],pigment:number[]=[]
 const rand=rng(82181)
 for(let i=0;i<locks;i++){
  const seed=rand()*.69+.17
  for(let j=0;j<rows;j++)for(let k=0;k<=sides;k++){
   pigment.push(k/sides,j/(rows-1),seed)
   if(j<rows-1&&k<sides)quad(index,(i*rows+j)*ring+k,ring)
  }
 }
 // Append a second index range that connects every other row.
 for(let i=0;i<locks;i++)for(let j=0;j<rows-1;j+=2)for(let k=0;k<sides;k++)
  quad(index,(i*rows+j)*ring+k,ring*2)
 g.setIndex(index)
 g.setAttribute('pigment',new T.Float32BufferAttribute(pigment,3))
 g.setAttribute('axis',new T.BufferAttribute(new Float32Array(pigment.length),3).setUsage(T.DynamicDrawUsage))
 const mesh=new T.Mesh(g,keratin())
 mesh.name='Han_Groom'
 mesh.castShadow=mesh.receiveShadow=true
 return mesh
}

function fringe(){
 const g=surface(locks*followers*rows*2),index:number[]=[],attrs:number[]=[]
 const rand=rng(19782)
 for(let k=0;k<locks*followers;k++){
  const combShade=.05+.89*rand(),width=.000041+.000055*rand()
  for(let j=0;j<rows;j++){
   const v=j/(rows-1),a=.89*smooth(0,.09,v)*smooth(1,.84,v)
   for(const side of [-1,1])attrs.push(side*width*(1-.85*smooth(.68,1,v)),combShade,a)
   if(j<rows-1)quad(index,(k*rows+j)*2,2)
  }
 }
 for(let k=0;k<locks*compactCount;k++)for(let j=0;j<rows-1;j+=2)
  quad(index,(k*rows+j)*2,4)
 g.setIndex(index)
 g.setAttribute('filament',new T.Float32BufferAttribute(attrs,3))
 const mesh=new T.Mesh(g,filamentMaterial()),view=new T.Vector4(),p=new V()
 mesh.name='Han_Filaments'
 mesh.onBeforeRender=(renderer,scene,camera)=>{
  const height=renderer.getCurrentViewport(view).w
  mesh.material.uniforms.viewportHeight.value=height
  const d=-p.set(0,1.38,.13).applyMatrix4(mesh.matrixWorld).applyMatrix4(camera.matrixWorldInverse).z
  const compact=g.drawRange.start===fullIndices
  g.setDrawRange(g.drawRange.start,d>height*camera.projectionMatrix.elements[5]*.0016+.43?0:
   compact?index.length-fullIndices:fullIndices)
 }
 return mesh
}

const radial=Array.from({length:ring},(_,k)=>[Math.cos(TAU*k/sides),Math.sin(TAU*k/sides)])
// Precompute each filament's curl, spread and extra length. Only the
// parallel-transport frame and spring displacement change per frame.
function curls(){
 const rand=rng(33812),result=[]
 for(let k=0;k<locks*followers;k++){
  const phase=rand()*TAU,a=(Math.floor(k/locks)*7+rand())*TAU/followers,rate=5+rand()*8
  const extra=.005+rand()**2*.043,frizz=.0018+rand()**2*.0066
  for(let j=0;j<rows;j++){
   const u=j/(rows-1),angle=a+.45*Math.sin(phase+rate*u)
   const fan=frizz*(.7+.83*Math.sin(phase+7*u)**2)*smooth(0,.39,u)
   result.push({x:Math.cos(angle),z:Math.sin(angle),fan,drop:extra*smooth(.62,1,u)})
  }
 }
 return result
}
const detail=curls()

// Conservative broad phase. Even at the widest shoulder, jacketDepth
// stays below 151 mm, and below 119 mm in the central 54 mm strip.
function outside(p:T.Vector3){
 if(p.y>1.50||p.z>.17||(Math.abs(p.x)<.054&&p.z>.136))return p.z
 const fold=.011*smooth(1.428,1.454,p.y)*smooth(1.50,1.46,p.y)
 return Math.max(p.z,jacketDepth(p.x,p.y,true)+.005+fold)
}
export class HanGroom {
 readonly core=loft()
 readonly hairs=fringe()
 readonly motion=new Mane()
 compact=typeof matchMedia!=='undefined'&&matchMedia('(pointer: coarse)').matches
 private toChest=new T.Matrix4()
 private chestToWorld=new T.Matrix4()
 private chest:T.Bone
 private head:T.Bone
 private headInverse:T.Matrix4
 private chestInverse:T.Matrix4
 private centres=Array.from({length:rows},()=>new V())
 private tangent=new V()
 private x=new V()
 private z=new V()
 private pt=new V()
 private norm=new V()
 constructor(skeleton:T.Skeleton,private actor:T.Object3D){
  this.chest=skeleton.getBoneByName('Chest')!
  this.head=skeleton.getBoneByName('Head')!
  this.headInverse=skeleton.boneInverses[skeleton.bones.indexOf(this.head)]
  this.chestInverse=skeleton.boneInverses[skeleton.bones.indexOf(this.chest)]
  const band=tie()
  band.applyMatrix4(this.headInverse)
  this.head.add(band)
  for(const mesh of [this.core,this.hairs]){
   mesh.frustumCulled=false
   mesh.applyMatrix4(this.chestInverse)
   this.chest.add(mesh)
  }
  this.update(0,false,true)
 }
 // Skip subpixel followers in distant gameplay shots. Keep their spring
 // history so the first close frame is already settled. Studio shots
 // and the exported pose sweep can still request a full-resolution mesh.
 update(dt:number,seated:boolean,quiet:boolean,camera?:T.PerspectiveCamera,height=0,load?:number){
  this.head.updateWorldMatrix(true,false)
  this.chestToWorld.multiplyMatrices(this.chest.matrixWorld,this.chestInverse)
  this.toChest.copy(this.chestToWorld).invert().multiply(this.head.matrixWorld).multiply(this.headInverse)
  this.motion.update(this.toChest,this.chestToWorld,this.actor,dt,seated,quiet,load)
  let fine=true,compact=this.compact
  if(camera){
   const eye=this.pt.set(0,1.38,.13).applyMatrix4(this.chestToWorld)
   const scale=height*camera.projectionMatrix.elements[5],distance=eye.distanceTo(camera.position)
   fine=distance<scale*.0016+.7
   compact||=distance>scale*.001
  }
  this.hairs.visible=fine
  const stride=compact?2:1
  this.core.geometry.setDrawRange(compact?coreIndices:0,coreIndices/stride)
  this.hairs.geometry.setDrawRange(compact?fullIndices:0,compact?locks*compactCount*segments*6:fullIndices)
  for(let i=0;i<locks;i++)this.sweep(this.motion.guides[i],i,fine,stride)
  const a=this.core.geometry.attributes,b=this.hairs.geometry.attributes
  a.position.needsUpdate=a.normal.needsUpdate=a.axis.needsUpdate=true
  if(fine)for(const field of [b.position,b.normal] as T.BufferAttribute[]){
   field.clearUpdateRanges()
   if(compact)field.addUpdateRange(0,locks*compactCount*rows*6)
   field.needsUpdate=true
  }
 }
 private sweep(guide:Guide,i:number,fine:boolean,stride:number){
  const {nodes,radius}=guide,{x,z,tangent:t,pt,norm,centres:c}=this
  const a=this.core.geometry.attributes,b=this.hairs.geometry.attributes
  const pos=b.position.array,dir=b.normal.array,seat=this.motion.seat
  const bulk=a.position.array,normals=a.normal.array,axes=a.axis.array
  for(let j=0;j<rows;j+=stride){
   const k=j>>1
   c[j].copy(nodes[k])
   if(j%2)c[j].lerp(nodes[k+1],.5).multiplyScalar(1.125)
    .addScaledVector(nodes[Math.max(0,k-1)],-.0625)
    .addScaledVector(nodes[Math.min(segments,k+2)],-.0625)
  }
  x.set(1,0,0).transformDirection(this.toChest)
  for(let j=0;j<rows;j+=stride){
   const u=j/(rows-1),centre=c[j]
   t.subVectors(c[Math.min(rows-1,j+stride)],c[Math.max(0,j-stride)]).normalize()
   z.crossVectors(t,x).normalize()
   x.crossVectors(z,t).normalize()
   const width=radius*(.61+.52*smooth(.03,.37,u))*(1-.997*smooth(.46,1,u))**1.46
   const depth=width*(.69+.15*guide.shade)
   for(let k=0;k<ring;k++){
    const [l,h]=radial[k],v=(i*rows+j)*ring+k
    pt.copy(centre).addScaledVector(x,l*width).addScaledVector(z,h*depth)
    norm.copy(x).multiplyScalar(l*depth).addScaledVector(z,h*width).normalize()
    const start=v*3
    if(seat.active)pt.z=seat.depth(pt.x,pt.y,pt.z,.0012)
    bulk[start]=pt.x;bulk[start+1]=pt.y;bulk[start+2]=outside(pt)
    normals[start]=norm.x;normals[start+1]=norm.y;normals[start+2]=norm.z
    axes[start]=t.x;axes[start+1]=t.y;axes[start+2]=t.z
   }
   if(!fine)continue
   // Interleave locks within each layer. Mobile uploads just the prefix.
   for(let k=0;k<(stride===2?compactCount:followers);k++){
    const v=(k*locks+i)*rows+j,d=detail[v]
    pt.copy(centre).addScaledVector(x,d.x*(width+d.fan)).addScaledVector(z,d.z*(depth+d.fan))
     .addScaledVector(guide.fibres[k].displacement,u*u).addScaledVector(t,d.drop)
    if(seat.active)pt.z=seat.depth(pt.x,pt.y,pt.z,.0012)
    pt.z=outside(pt)
    const r=v*6
    pos[r]=pos[r+3]=pt.x;pos[r+1]=pos[r+4]=pt.y;pos[r+2]=pos[r+5]=pt.z
    dir[r]=dir[r+3]=t.x;dir[r+1]=dir[r+4]=t.y;dir[r+2]=dir[r+5]=t.z
   }
  }
 }
}
