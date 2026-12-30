// Compile only the costumes and actions used by Teheran-ro. Keep all source
// material and generated GLBs out of version control (OpenGame GCD license).
import {strict as assert} from 'node:assert'
import {readFile,writeFile,rename} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import {NodeIO,Logger,Verbosity} from '@gltf-transform/core'
import {ALL_EXTENSIONS} from '@gltf-transform/extensions'
import {compactPrimitive,copyToDocument,meshopt,prune,resample,textureCompress,unpartition} from '@gltf-transform/functions'
import {MeshoptEncoder,MeshoptSimplifier} from 'meshoptimizer'
import sharp from 'sharp'

const looks=[
 ['office','seoyeon-park'],
 ['market','jiyoon-han'],
 ['elder','hyunwoo-jang'],
 ['leather','dante-ferraro','daehyun-jeong',1.516,1.515,-.017,.021,.08],
 ['coat','yusuf-el-masri','hyunwoo-jang',1.515,1.515,-.077,.08,.094],
 ['cafe','valeria-mamani','seoyeon-park',1.522,1.517,-.043,.012,.064],
 ['host','nino-gelashvili','jiyoon-han',1.52,1.52,-.018,-.009,.07],
 ['pack','ewan-macintyre','daehyun-jeong',1.53,1.523,.052,.021,.081],
 ['station','rustam-karimov','daehyun-jeong',1.496,1.518,-.063,.021,.081],
 ['utility','soojin-hwang'],
 ['rider','seoyeon-ahn']
]
const motionNames=[
 'breathing_idle','standing_idle','neutral_idle','happy_idle','look_around_idle','bored_idle',
 'standard_walk','happy_walk','swagger_walk','strut_walk','jogging',
 'salute','laughing','shrugging','two_hand_wave','clapping','cheering','excited',
 'waving','formal_bow','thumbs_up','acknowledging','head_nod_yes','pointing_forward','thankful'
]
const pins=JSON.parse(await readFile(new URL('./gcd-sources.json',import.meta.url)))
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.encoder':MeshoptEncoder})
const quiet=new Logger(Verbosity.ERROR)
const handoff=(source,target)=>{
 // Keep a single set of bone tracks on the office worker. Every other mesh
 // uses its own inverse bind matrices and the same Mixamo joint names.
 const nodes=new Map(target.getRoot().listNodes().map(n=>[n.getName(),n]))
 const buffer=target.getRoot().listBuffers()[0]
 const copy=a=>target.createAccessor().setType(a.getType()).setNormalized(a.getNormalized()).setArray(a.getArray().slice()).setBuffer(buffer)
 for(const clip of source.getRoot().listAnimations()){
  if(!motionNames.includes(clip.getName()))continue
  const a=target.createAnimation(clip.getName())
  for(const c of clip.listChannels()){
   const s=c.getSampler(),bone=nodes.get(c.getTargetNode().getName())
   assert.ok(bone)
   const sample=target.createAnimationSampler().setInput(copy(s.getInput())).setOutput(copy(s.getOutput())).setInterpolation(s.getInterpolation())
   a.addSampler(sample).addChannel(target.createAnimationChannel().setTargetNode(bone).setTargetPath(c.getTargetPath()).setSampler(sample))
  }
 }
 assert.equal(target.getRoot().listAnimations().length,motionNames.length)
}

function fit(primitive,head,look){
 const [,,source,bodyY,faceY,bodyZ,faceZ,radius]=look
 const get=k=>primitive.getAttribute(k).getArray()
 const pos=get('POSITION'),weights=get('WEIGHTS_0'),joints=get('JOINTS_0')
 const plane=head?faceY:bodyY
 const indices=primitive.getIndices()
 const src=indices.getArray(),dest=[]
 for(let i=0;i<src.length;i+=3){
  let keep=false
  for(let j=0;j<3;j++){
   const at=src[i+j]*3,x=pos[at],y=pos[at+1],z=pos[at+2]
   if(head){
    // Exclude the freight frame and armour mounted behind the two source heads.
    if(y>plane&&Math.abs(x)<.123&&(source!=='daehyun-jeong'||z>-.093))keep=true
   }else if(y<plane)keep=true
  }
  if(keep)dest.push(src[i],src[i+1],src[i+2])
 }
 indices.setArray(new Uint32Array(dest))
 // The two surfaces meet at the same elliptical section, with a short overlap
 // and identical neck weights. Blend back to the authored skin on either side.
 const unit=weights instanceof Uint16Array?65535:weights instanceof Uint8Array?255:1
 for(let k=0;k<pos.length/3;k++){
  const i=k*3,x=pos[i],y=pos[i+1],z=pos[i+2]
  const h=(y-plane)*(head?1:-1)
  const u=Math.max(0,Math.min(1,h/(head?.058:.04))),t=u*u*(3-2*u)
  const a=Math.atan2(z-(head?faceZ:bodyZ),x)
  // Constrain the rear edge of straps and hoods to the neck envelope.
  const bound=radius*(1+Math.min(.45,Math.max(0,h-.035)*6))
  const sx=head?Math.sign(x)*Math.min(Math.abs(x),bound):x
  const sz=head?Math.max(-bound,z-faceZ):z-bodyZ
  pos[i]=sx*t+(1-t)*radius*Math.cos(a)
  pos[i+1]=bodyY+(head?1:-1)*Math.max(-.004,h)
  pos[i+2]=bodyZ+sz*t+(1-t)*radius*1.1*Math.sin(a)
  if(h<.016){
   joints.set([31,0,0,0],4*k)
   weights.set([unit,0,0,0],4*k)
  }
 }
 compactPrimitive(primitive)
}

// A second skinned surface uses diffuse colour sampled from the unscaled
// atlas. This permits aggressive edge collapses without stretching UV islands.
async function distant(doc,prim){
 const simple=prim.clone()
 const diffuse=prim.getMaterial().getBaseColorTexture()
 const {data,info:{width,height}}=await sharp(diffuse.getImage()).removeAlpha().raw().toBuffer({resolveWithObject:true})
 const uv=prim.getAttribute('TEXCOORD_0'),count=uv.getCount()
 const color=new Uint8Array(count*3),xy=[]
 for(let i=0;i<count;i++){
  uv.getElement(i,xy)
  const at=3*(Math.min(width-1,Math.max(0,Math.floor(xy[0]*width)))+width*Math.min(height-1,Math.max(0,Math.floor(xy[1]*height))))
  for(let k=0;k<3;k++)color[3*i+k]=Math.round(255*(data[at+k]/255)**2.2)
 }
 simple.setAttribute('COLOR_0',doc.createAccessor().setType('VEC3').setNormalized(true).setArray(color).setBuffer(doc.getRoot().listBuffers()[0]))
 simple.setAttribute('TEXCOORD_0',null)
 simple.setMaterial(doc.createMaterial('AvenueDistant').setRoughnessFactor(.84).setMetallicFactor(0))
 const index=prim.getIndices(),pos=prim.getAttribute('POSITION').getArray()
 const [tris]=MeshoptSimplifier.simplifyWithAttributes(new Uint32Array(index.getArray()),pos,3,Float32Array.from(color,x=>x/255),3,
  [.008,.008,.008],null,3*Math.min(prim.getAttribute('POSITION').getCount()<28000?1800:4600,Math.floor(index.getCount()/9)),.018,['Permissive','RegularizeLight','Prune'])
 simple.setIndices(index.clone().setArray(tris))
 compactPrimitive(simple)
 return simple
}

function reduce(prim,faces){
 const p=prim.getAttribute('POSITION').getArray()
 const uv=prim.getAttribute('TEXCOORD_0'),tex=uv.getArray()
 const coords=Float32Array.from(tex,x=>uv.getNormalized()?x/65535:x)
 const original=prim.getIndices()
 const protectedFace=Uint8Array.from({length:p.length/3},(_,i)=>p[3*i+1]>1.584&&p[3*i+1]<1.736&&Math.abs(p[3*i])<.105&&p[3*i+2]>-.015?1:0)
 const [index]=MeshoptSimplifier.simplifyWithAttributes(new Uint32Array(original.getArray()),p,3,
  coords,2,[.025,.025],protectedFace,Math.min(faces,Math.floor(original.getCount()/3))*3,.016,['Prune','RegularizeLight'])
 original.setArray(index)
 compactPrimitive(prim)
 prim.getMaterial().setNormalTexture(null).setMetallicRoughnessTexture(null).setOcclusionTexture(null)
  .setRoughnessFactor(.79).setMetallicFactor(0)
}

// Bind-space landmarks measured in each near mesh. Only the speaking
// primitive gets GPU morph targets; the colour-only distance mesh stays lean.
const landmarks={
 station:[1.650,1.579,.017],host:[1.666,1.598,.048],
 utility:[1.686,1.616,.075],rider:[1.670,1.600,.084]
}
function expression(doc,mesh,name,prim){
 const [eye,lip,front]=landmarks[name]
 const positions=prim.getAttribute('POSITION').getArray()
 const channels=['Speech','Smile','Brow','Lids']
 const data=channels.map(()=>new Float32Array(positions.length))
 const ramp=x=>Math.max(0,Math.min(1,x))
 const bell=x=>Math.exp(-x*x)
 for(let i=0;i<positions.length;i+=3){
  const x=positions[i],y=positions[i+1],z=positions[i+2],u=Math.abs(x)
  if(u>.076||y<lip-.065||y>eye+.055||z<front)continue
  const mask=ramp((z-front)/.02)*ramp((.076-u)/.018)
  const jaw=mask*bell(u/.039)*ramp((lip+.002-y)/.009)*ramp((y-lip+.065)/.026)
  const lips=mask*bell((y-lip)/.013)*bell(x/.025)
  const corner=mask*bell((u-.022)/.014)*bell((y-lip)/.014)
  const side=Math.sign(x)
  data[0][i]=-.0013*side*lips
  data[0][i+1]=-.008*jaw+.0012*lips
  data[0][i+2]=.0018*lips-.0015*jaw
  data[1][i]=.0034*side*corner
  data[1][i+1]=.0048*corner+.0017*mask*bell((y-eye+.018)/.014)*bell((u-.035)/.018)
  data[2][i+1]=.004*mask*bell((y-eye-.021)/.011)*bell((u-.029)/.019)*(1+.12*side)
  const lid=mask*bell((u-.033)/.014)*bell((y-eye)/.011)
  data[3][i+1]=-lid*Math.tanh((y-eye)/.003)*.0056
  data[3][i+2]=.001*lid
 }
 const parent=mesh.listParents().find(p=>p.propertyType==='Node')
 const head=doc.createMesh(name+'-expression').setWeights([0,0,0,0]).setExtras({targetNames:channels})
 mesh.removePrimitive(prim)
 head.addPrimitive(prim)
 const node=doc.createNode(name+'-face').setMesh(head).setSkin(parent.getSkin())
 // Use siblings. With a single distant primitive GLTFLoader makes the
 // parent a Mesh, so hiding it would also hide the detailed actor.
 assert.ok(parent.getParentNode())
 parent.getParentNode().addChild(node)
 data.forEach((array,i)=>{
  assert.ok(array.some(v=>Math.abs(v)>.001),name+' '+channels[i])
  const attribute=doc.createAccessor(channels[i]).setBuffer(doc.getRoot().listBuffers()[0]).setType('VEC3').setArray(array)
  prim.addTarget(doc.createPrimitiveTarget().setName(channels[i]).setAttribute('POSITION',attribute))
 })
}

export async function bakeStreet(download,motion){
 await Promise.all([MeshoptEncoder.ready,MeshoptSimplifier.ready])
 const stamp=createHash('sha256').update(await readFile(new URL(import.meta.url))).update(JSON.stringify(pins)).update(motion).digest('hex')
 const root='public/models/mission/street-'
 for(const look of looks){
  const [name,body,head]=look
  const output=root+name+'.glb',marker='.cache/street-'+name
  const sha=b=>createHash('sha256').update(b).digest('hex')
  try{
   if(await readFile(marker,'utf8')===stamp+sha(await readFile(output)))continue
  }catch(e){if(e.code!=='ENOENT')throw e}
  const load=async key=>(await io.readBinary(await download(key,pins[key]))).setLogger(quiet)
  const doc=await load(body),mesh=doc.getRoot().listMeshes()[0]
  const bodyPrim=mesh.listPrimitives()[0]
  if(name==='office')handoff(await io.readBinary(motion),doc)
  if(head){
   const source=await load(head)
   for(const d of [doc,source]){
    assert.equal(d.getRoot().listSkins()[0].listJoints()[31].getName(),'mixamorig:Neck')
   }
   const first=source.getRoot().listMeshes()[0].listPrimitives()[0]
   fit(first,true,look)
   reduce(first,7800)
   const face=copyToDocument(doc,source,[first]).get(first)
   mesh.addPrimitive(face)
   fit(bodyPrim,false,look)
  }
  reduce(bodyPrim,head?10000:name==='utility'||name==='station'?19700:14900)
  for(const prim of mesh.listPrimitives())mesh.addPrimitive(await distant(doc,prim))
  if(landmarks[name])expression(doc,mesh,name,mesh.listPrimitives()[head?1:0])
  await doc.transform(unpartition(),prune(),resample(),
   textureCompress({encoder:sharp,resize:[1024,1024],targetFormat:'jpeg',quality:89}),
   meshopt({encoder:MeshoptEncoder,level:'medium'}))
  const baked=await io.writeBinary(doc)
  await writeFile(output+'.tmp',baked)
  await rename(output+'.tmp',output)
  await writeFile(marker,stamp+sha(baked))
  console.log('Avenue',name,mesh.listPrimitives().map(p=>p.getIndices().getCount()/3),baked.length)
 }
}
