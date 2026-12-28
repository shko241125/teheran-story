import * as T from 'three'
import {smooth} from '../math'
import {relief} from './complexion'
import {nape} from './han-lobe'

// Cross sections of Han's pinna in bind-space mm. Start above the concha,
// go behind the ear, round the lobe, and return beside the temple. Each
// row defines a rim point in (depth,height), then lateral positions from
// the bowl through the antihelix, scapha, outer roll and buried edge.
const sections=[
 [22, 25, 69,70,71,72,74,75,74,76,81,81,76],
 [29, 24, 69,71,73,74,76,77,76,79,84,84,80],
 [35, 21, 69,71,73,77,79,79,82,84,87,87,81],
 [38, 15, 69,71,74,78,81,82,83,84,87,87,81],
 [39,  7, 69,71,75,79,82,82,82,83,86,86,79],
 [37, -3, 69,71,76,80,82,82,81,82,84,84,79],
 [35.2,-11.3, 69,71,77,80,81,80,80,81,82,81,74],
 [31.4,-18.3, 69,70,76,79,80,79,79,79,79,78,70],
 [24.2,-23.9, 68,69,75,78,77,77,77,77,77,76,68],
 [15.2,-26.4, 68,69,74,76,75,75,76,76,75,74,67],
 [10,-25, 67,67,71,73,73,73,74,74,72,70,64],
 [ 7,-20, 68.8,69.4,70,70.5,71,72,71,71,70,68,62],
 [ 5,-12, 68.8,69.4,69.8,70,70.4,71,71,70,69,67,62],
 [ 4, -3, 68.8,69.3,69.7,70,70,70,70,70,69,67,62],
 [ 6,  7, 68.8,69.1,69.3,69.6,69.6,69.6,69,69,69,67,63],
 [ 8, 16, 67,69,71,70,69,69,70,71,71,69,64],
 [13, 22, 69,71,72,71,71,72,72,74,76,75,69],
 [18, 24, 69,71,72,71,72,74,73,74,79,79,72],
]
const radii=[0,.18,.32,.44,.51,.60,.69,.76,.87,.94,1]
const bell=(x:number,y:number)=>Math.exp(-x*x-y*y)
const cubic=(a:number,b:number,c:number,d:number,t:number)=>
 b+.5*t*(c-a+t*(2*a-5*b+4*c-d+t*(3*(b-c)+d-a)))

let shape:T.BufferGeometry|undefined

function shell(){
 if(shape)return shape
 const points:number[]=[],uv:number[]=[],indices:number[]=[],field:number[]=[]
 const n=sections.length,steps=n*2
 const section=(i:number)=>sections[(i+n)%n]
 const add=(side:number,r:number,x:number,z:number,y:number)=>{
  // The left temple sits 1 mm medial to the right, 3 mm at the crown.
  const inset=side<0?1.1+1.8*smooth(4,19,y):0
  // Cover the two projecting islands on the rear wall of the scan.
  // The medial edge disappears into the cheek under the sideburn.
  const cap=smooth(5,15,y)*smooth(22,29,z)*smooth(40,30,z)*smooth(1,.86,r)
  const rim=smooth(15,21,y)*smooth(10,18,z)*smooth(29,22,z)
  // Gaussian ridges for the branching antihelix and antitragus.
  const arc=bell((z-24.4+.134*y+.061*y*y)/3.15,(y-1)/8)
  const fork=bell((z-24.8+.24*y)/3.2,(y-10)/5)
  const edge=bell((y-4.8+.38*(z-17))/2,(z-14)/6.2)
  const bowl=bell((z-16.2)/6.1,(y+2.4)/5)
  const tip=bell((z-17.8)/3.4,(y+10.3)/2.9)
  const lower=bell((z-26+.18*y+.065*y*y)/2.4,(y-4)/8)
  const upper=bell((z-20-.74*y+.045*y*y)/2.6,(y-11)/4)
  const shadow=bell((z-17.4-.44*y)/4.8,(y-11+.3*(z-15))/2.2)
  const raised=3.6*cap+3.5*rim+2.8*arc+2*fork+3*edge+1.7*tip-.67*bowl+2.6*lower+3.4*upper
  // A single continuous tragus curve bridges radial sections. Limiting
  // its slope prevents the rim folding over itself in a three-quarter view.
  const tragus=68.6+2.85*bell((z-8.4)/4.7,(y+2)/8)-(z-14)/7
  const front=smooth(4,7,z)*smooth(21,17,z)*smooth(11,5,Math.abs(y+2))*smooth(1,.82,r)
  const lateral=(x+raised)*(1-front)+tragus*front
  points.push(.001*side*(lateral-inset),.001*(1574+y),.001*z)
  uv.push(z,y)
  field.push(r,Math.max(lower,upper,edge,tip),bowl+shadow)
 }
 for(const side of [1,-1]){
  const center=points.length/3
  add(side,0,68.3,17,0)
  function face(a:number,b:number,c:number){
   if(side===1)indices.push(a,b,c)
   else indices.push(a,c,b)
  }
  // The back of the helix rolls in quickly, then the lobule narrows
  // toward the neck. Keep the final edge well inside the atlas.
  const faceRings=2*radii.length-6
  const returns=[
   // radius, medial offset, posterior offset at the lobe, skin coordinate
   [1.006,1.6,.48,1.019],[1.001,3.7,.96,1.041],[.956,6.2,1.82,1.066],
   [.873,9.1,2.64,1.103],[.49,0,1.1,1.30],
  ]
  for(let j=1;j<=faceRings+returns.length;j++){
   const u=Math.min(10,j<=4?j:(j+4)*.5),m=Math.floor(u),f=u-m
   const back=returns[j-faceRings-1]
   const r=back?back[0]:radii[m]*(1-f)+radii[Math.ceil(u)]*f
   const ring=points.length/3
   for(let i=0;i<steps;i++){
    const k=Math.floor(i/2)
    const sample=(col:number)=>cubic(section(k-1)[col],section(k)[col],section(k+1)[col],section(k+2)[col],(i%2)*.5)
    const x=(p:number)=>p>0?sample(1+Math.min(radii.length,p)):68.3
    const outward=back?(back[1]?x(10)-back[1]:52):cubic(x(m-1),x(m),x(m+1),x(m+2),f)
    const rear=smooth(17,28,sample(0))*smooth(6,-11,sample(1))
    const y=r*sample(1)
    const join=bell((y+11.6)/4.3,(sample(0)-35)/2.9)
    const z=17+r*(sample(0)-17)+rear*(back?back[2]+1.1*join:0)
    add(side,back?back[3]:r,outward,z,y)
    const a=ring+i,b=ring+(i+1)%steps
    if(j===1)face(center,a,b)
    else {face(a-steps,a,b);face(a-steps,b,b-steps)}
   }
  }
 }
 const geometry=new T.BufferGeometry()
 geometry.setAttribute('position',new T.Float32BufferAttribute(points,3))
 geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 geometry.setAttribute('earRadius',new T.Float32BufferAttribute(field,3))
 geometry.setIndex(indices)
 geometry.computeVertexNormals()
 // Skin softens small changes of slope near the concha.
 const normals=geometry.getAttribute('normal'),near=Array.from({length:normals.count},()=>new Set<number>())
 for(let i=0;i<indices.length;i+=3)for(let k=0;k<3;k++){
  const a=indices[i+k],b=indices[i+(k+1)%3]
  near[a].add(b)
  near[b].add(a)
 }
 const sum=new T.Vector3(),neighbor=new T.Vector3()
 const copy=normals.clone()
 near.forEach((adj,i)=>{
  sum.fromBufferAttribute(copy,i).multiplyScalar(adj.size*.27)
  for(const j of adj)sum.add(neighbor.fromBufferAttribute(copy,j))
  sum.normalize()
  normals.setXYZ(i,sum.x,sum.y,sum.z)
 })
 shape=geometry
 return shape
}

const detail=`
 #include <normal_fragment_maps>
 vec2 mm=earChart.xy;
 float radius=earChart.z;
 float dorsal=smoothstep(7.,17.,mm.x);
 float roll=dorsal*smoothstep(-19.,-3.,mm.y);
 float groove=(radius-.69)*13.;
 float scapha=exp(-groove*groove)*roll;
 vec2 pit=(mm-vec2(18.2,13.7))/vec2(6.3,1.7);
 pit.y+=.7*pit.x+.85*pit.x*pit.x;
 float crescent=exp(-dot(pit,pit));
 vec2 lowerFold=(mm-vec2(21.,-8.))/vec2(4.8,1.7);
 lowerFold.y-=.92*lowerFold.x+.42*lowerFold.x*lowerFold.x;
 float notch=exp(-dot(lowerFold,lowerFold));
 float branch=earForm.x;
 float fossa=earForm.y;

 vec2 crease=(mm-vec2(16.4,2.9))/vec2(6.1,1.55);
 crease.y+=1.48*crease.x+.63*crease.x*crease.x;
 float fold=exp(-dot(crease,crease));
 float bowl=1.-smoothstep(.18,.46,radius);
 vec2 duct=(mm-vec2(12.4,-1.1))/vec2(2.65,5.3);
 duct.x+=.35*duct.y-.41*duct.y*duct.y;
 float canal=exp(-dot(duct,duct));
 float root=smoothstep(.87,1.,radius);
 float attachment=smoothstep(.973,1.11,radius);
 float crown=smoothstep(15.,24.,mm.y);
 // Unroll the skin tile past the rim. Projecting onto a single plane
 // would stretch pores into horizontal streaks when the surface turns.
 vec2 dermal=mm;
 dermal.x+=dorsal*max(0.,radius-.986)*89.;
 vec3 skinPatch=texture2D(earPatch,dermal/16.).rgb*2.-1.;
 float grain=skinPatch.b*(1.-.29*root);
 // Keep slopes in chart space as the character turns.
 vec3 a=cross(normal,dFdx(-vViewPosition)),b=cross(dFdy(-vViewPosition),normal);
 vec3 du=b*dFdx(dermal.x)+a*dFdy(dermal.x),dv=b*dFdx(dermal.y)+a*dFdy(dermal.y);
 float strength=.19*inversesqrt(max(1e-20,max(dot(du,du),dot(dv,dv))));
 normal=normalize(normal+strength*(du*skinPatch.r+dv*skinPatch.g));
 diffuseColor.rgb*=vec3(1.)-vec3(.06,.15,.14)*bowl-vec3(.49,.58,.57)*canal;
 diffuseColor.rgb*=max(.24,1.+.22*branch-.32*fossa-.38*notch-.52*fold-.37*crescent);
 diffuseColor.rgb*=max(.36,1.-.47*scapha-.28*root-.49*crown);
 diffuseColor.rgb*=1.+.35*grain;
 roughnessFactor=.64+.08*grain;
 vec3 behind=vec3(earForm.z,mm.yx);
${nape}
`

// One shared geometry, separate material uniforms for the street and studio.
export function installEars(root:T.Object3D,cabin:{value:number}){
 const head=root.getObjectByName('Head')
 if(!head||!root.getObjectByName('Han_Isol')||head.getObjectByName('Han_Ears'))return
 const atlas=root.getObjectByName('Han_Isol_1')
 if(!(atlas instanceof T.SkinnedMesh))return
 const index=atlas.skeleton.bones.indexOf(head as T.Bone)
 if(index<0)return
 const mat=new T.MeshStandardMaterial({color:0xd2a392,roughness:.67})
 mat.name='Han_Cartilage'
 mat.customProgramCacheKey=()=> 'Han_Cartilage'
 mat.onBeforeCompile=shader=>{
  shader.uniforms.earPatch={value:relief()}
  shader.uniforms.earCabin=cabin
  const vary='varying vec3 earChart; varying vec3 earForm;\n'
  shader.vertexShader=vary+'attribute vec3 earRadius;\n'+shader.vertexShader.replace(
   '#include <begin_vertex>','#include <begin_vertex>\n earChart=vec3(uv,earRadius.x);earForm=vec3(earRadius.yz,abs(position.x)*1000.);')
  shader.fragmentShader=vary+'uniform float earCabin; uniform sampler2D earPatch;\n'+shader.fragmentShader
   .replace('#include <normal_fragment_maps>',detail)
   .replace('#include <opaque_fragment>',`
    float rim=smoothstep(.74,.9,radius)*(1.-root)*roll;
    outgoingLight-=totalSpecular*.79;
    // Diffusion softens direct light along the tragus and thin outer rim.
    float scattering=.18+.35*(1.-smoothstep(11.,17.,mm.x))+.08*rim;
    outgoingLight=mix(outgoingLight,diffuseColor.rgb*(.31+.1*earCabin),scattering);
    outgoingLight+=diffuseColor.rgb*(.04+.16*earCabin);
    outgoingLight+=vec3(.025,.009,.006)*rim;
    float hollow=smoothstep(1.015,1.115,radius);
    float sulcus=(radius-1.088+.007*sin(.4*mm.y))/.033;
    float ridge=exp(-sulcus*sulcus)*dorsal;
    float wrap=smoothstep(.982,1.033,radius)*(1.-hollow);
    outgoingLight+=diffuseColor.rgb*vec3(.065,.014,.006)*wrap;
    outgoingLight*=vec3(1.,1.-.16*attachment,1.-.24*attachment)
      *(1.-.56*attachment)*(1.-.49*hollow)*(1.-.43*ridge);
    #include <opaque_fragment>
   `)
 }
 const ears=new T.Mesh(shell(),mat)
 ears.name='Han_Ears'
 ears.receiveShadow=true
 ears.applyMatrix4(atlas.skeleton.boneInverses[index])
 head.add(ears)
 return ears
}
