import * as T from 'three'
import {model} from './assets'
import {lambert,texture,type Layers} from './mesh'

type Spec={x:number;z:number;t:number;transform:T.Matrix4;shade:T.Color}
type TreePart=T.InstancedMesh<T.BufferGeometry,T.MeshLambertMaterial>
type Clock={value:number}

// Switch the real tree and its three baked views with matching coverage.
// The noise is locked to individual pixels so pulling up at a light does
// not cause the foliage to sparkle. Shadow passes use the same cut.
const inject=(mat:T.MeshLambertMaterial|T.MeshDepthMaterial,near:boolean,focus:{value:T.Vector3},clock?:Clock)=>{
 const key=mat.customProgramCacheKey()+'|grove'+Number(near)+Number(!!clock)
 const hook=mat.onBeforeCompile.bind(mat)
 mat.customProgramCacheKey=()=>key
 mat.onBeforeCompile=(s,r)=>{
  hook(s,r)
  s.uniforms.treeBand=focus
  if(clock)s.uniforms.treeClock=clock
  s.vertexShader=`
   ${near?'':'attribute vec4 detail;'}
   ${clock?'uniform float treeClock;':''}
   varying float leafTransition;
   uniform vec3 treeBand;
  `+s.vertexShader.replace('#include <begin_vertex>',`
   #include <begin_vertex>
   vec2 treeAt=${near?'instanceMatrix[3].xz':'detail.xy'};
   float radial=distance(treeAt,treeBand.xy);
   leafTransition=clamp(.5+(treeBand.z-radial)/6.,0.,1.);
   ${clock?`
    float windPhase=dot(treeAt,vec2(.23,.077))+position.y*1.98;
    float t=treeClock*1.91;
    float tip=smoothstep(.32,1.,position.y);
    float breeze=.005*sin(windPhase+t)+.0017*sin(windPhase*1.206+t*2.68+position.z*16.);
    transformed.xz+=tip*breeze*vec2(1.,.54);
   `:''}
  `).replace('#include <project_vertex>',`
   #include <project_vertex>
   if(leafTransition${near?'<=0.':'>=1.'})gl_Position=vec4(2.,2.,2.,1.);
  `)
  s.fragmentShader='varying float leafTransition;\n'+s.fragmentShader.replace('#include <alphatest_fragment>',`
   #include <alphatest_fragment>
   if(leafTransition>.0 && leafTransition<1.){
    float noise=fract(52.982*fract(dot(floor(gl_FragCoord.xy),vec2(.06711,.00584))));
    if(noise${near?'>=':'<'}leafTransition)discard;
   }
  `)
 }
}
export class Grove{
 private specs:Spec[]=[]
 sprays!:T.Texture
 private focus={value:new T.Vector3(0,0,-9)}
 private pairs:TreePart[][]=[]
 private active=new Int32Array(2)
 private previous=new T.Vector3(1e4,0,0)
 visibleCount=0
 constructor(readonly clock:Clock){}
 async prepare(layers:Layers){
  const [trees,spray,...barks]=await Promise.all([model('trees'),texture('spray'),texture('bark0'),texture('bark1')])
  for(const t of [spray,...barks])t.flipY=false
  this.sprays=spray
  spray.wrapT=spray.wrapS=T.ClampToEdgeWrapping
  for(let i=0;i<2;i++){
   const trunk=lambert({map:barks[i],side:T.DoubleSide})
   trunk.color.setRGB(1.22,1.17,1.095)
   const leaves=lambert({map:spray,side:T.DoubleSide,alphaTest:.295})
   leaves.onBeforeCompile=s=>{
    s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_begin>',`
     #include <normal_fragment_begin>
     if(!gl_FrontFacing)normal=-normal;
    `).replace('#include <color_fragment>',`
     #include <color_fragment>
     diffuseColor.rgb*=vec3(.475,.413,.54);
     diffuseColor.rgb=mix(diffuseColor.rgb,vec3(dot(diffuseColor.rgb,vec3(.299,.587,.114))),.155);
     totalEmissiveRadiance+=diffuseColor.rgb*.073;
    `)
   }
   this.pairs[i]=[trunk,leaves].map((mat,j)=>{
    const k=(j===0?'bark':'crown')+i
    const obj=trees.scene.getObjectByName(k)
    if(!(obj instanceof T.Mesh))throw Error('missing tree '+k)
    // Up to 56 roots within 44 m in the dense park in this district.
    const mesh:TreePart=new T.InstancedMesh(obj.geometry,mat,96)
    mesh.name='street • '+k
    mesh.receiveShadow=true;mesh.castShadow=true
    mesh.frustumCulled=false
    mesh.count=0
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    const depth=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,alphaTest:mat.alphaTest,map:mat.map,side:T.DoubleSide})
    mesh.customDepthMaterial=depth
    for(const m of [mat,depth])inject(m,true,this.focus,j?this.clock:undefined)
    if(j)mesh.setColorAt(0,new T.Color())
    layers.scene.add(mesh)
    return mesh
   })
  }
 }
 far(mat:T.MeshLambertMaterial,layers:Layers){
  const depth=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,map:mat.map,alphaTest:mat.alphaTest,side:T.DoubleSide})
  inject(mat,false,this.focus)
  inject(depth,false,this.focus)
  for(const {mesh} of layers.items)if(mesh instanceof T.Mesh&&mesh.material===mat)mesh.customDepthMaterial=depth
 }
 plant(t:number,x:number,y:number,z:number,h:number,a:number,c:number){
  const transform=new T.Matrix4().makeRotationY(-a)
  transform.scale(new T.Vector3(h,h,h))
  transform.setPosition(x,y-.093,z)
  const lum=.80+.225*Math.sin(x*347.72+z*155.137)**2
  const red=.85+.42*Math.sin(z*18.4+x*2.437)**2
  this.specs.push({x,z,t,transform,shade:new T.Color(c).multiply(new T.Color(lum*red,lum,lum*1.14))})
 }
 update(x:number,z:number,detail:number){
  const cut=[-4,23,37][detail]
  this.focus.value.set(x,z,cut)
  if(Math.abs(this.previous.x-x)<.44&&Math.abs(this.previous.y-z)<.44&&this.previous.z===cut)return
  this.previous.set(x,z,cut);this.active.fill(0)
  if(cut>0)for(const spec of this.specs){
   if((spec.x-x)**2+(spec.z-z)**2>(cut+4)**2)continue
   const {t,transform,shade}=spec,n=this.active[t]
   if(n>=96)continue
   const [trunk,crown]=this.pairs[t]
   trunk.setMatrixAt(n,transform);crown.setMatrixAt(n,transform)
   crown.setColorAt(n,shade)
   this.active[t]++
  }
  this.visibleCount=this.active[0]+this.active[1]
  for(const [i,pair] of this.pairs.entries())for(const mesh of pair){
   mesh.count=this.active[i]
   mesh.visible=mesh.count>0
   mesh.instanceMatrix.needsUpdate=true
   if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true
  }
 }
}
