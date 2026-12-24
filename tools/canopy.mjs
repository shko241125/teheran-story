/** Produce two compact street tree meshes from Poly Haven CC0 canopy
 * samples. The twig and leaf atlas is drawn here. Coordinates are in
 * tree heights, with a root at (0,0,0). Input licences in credits.html. */
import assert from 'node:assert/strict'
import {writeFile} from 'node:fs/promises'
import {NodeIO,Document,Logger,Accessor} from '@gltf-transform/core'
import {EXTMeshoptCompression,ALL_EXTENSIONS} from '@gltf-transform/extensions'
import {reorder,prune} from '@gltf-transform/functions'
import {MeshoptSimplifier as sm,MeshoptEncoder as en,MeshoptDecoder as de} from 'meshoptimizer'
import {Vector3} from 'three'
import sharp from 'sharp'
const path=(process.env.CITY_DATA||'/workspace/data')+'/trees/'
const clamp=t=>Math.min(1,Math.max(0,t))
const smooth=t=>{const u=clamp(t);return u*u*(3-2*u)}
let seed=424121
const r=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296)
const keys=['tree_small_02','island_tree_02']

// Sixteen sprays of different density, branch angle and leaf size.
// Interleave shadowed leaves with brighter fresh growth at the ends.
function fan(i){
 let out=''
 const blade=(x,y,a,length,fat,brightness)=>{
  const l=length*.48
  const color=[104,157,59].map((v,k)=>Math.round(v*brightness+[r()*23,0,6*r()][k]))
  const detail=r()
  out+=`<g transform="translate(${x} ${y}) rotate(${a})">
   <path fill="rgb(${color.join(',')})" d="M0 0 C${-fat} ${-l*.49} ${-fat*.72} ${-l*1.51} 0 ${-length} Q${fat*1.4} ${-l} 0 0Z"/>
   <path stroke="#afbd7e" stroke-opacity=".46" stroke-width="${.56+detail*.41}" fill="none" d="M0 0 Q1 ${-l} 0 ${-length*.88}"/>
   <path fill="#e2ebae" fill-opacity=".13" d="M0 0 Q${fat*1.4} ${-l} 0 ${-length}Z"/></g>`
 }
 const width=62+r()*14,phase=r()*23,dx=r()*11-5
 const length=i%4===0?172:190
 const strokes=[],leaves=[]
 // Units in the atlas only. Four by four cells of 256 square pixels.
 const stem=(a,b,size)=>strokes.push(`<path d="M${a.join(' ')} L${b.join(' ')}" fill="none" stroke="#615437" stroke-linecap="round" stroke-width="${size}"/>`)
 const main=t=>[128+Math.sin(phase+t*4.1)*10+dx*(t-.5),230-length*t]
 for(let j=0;j<14;j++)stem(main(j/14),main((j+1)/14),3.2-j*.14)
 for(let j=0;j<10;j++){
  const sign=j%2===0?1:-1,t=.03+j*.091
  const [u,v]=main(t)
  const reach=(width+13*r())*(.55+.49*Math.sin(.49+t*3.6))
  const climb=(24+23*r())*(1-t*.41)
  const point=q=>[u+reach*sign*q,v-climb*(q+.12*Math.sin(3*q))]
  stem([u,v],point(1),1.8)
  const count=i%3===0?5:7
  for(let k=0;k<count;k++){
   const f=.17+k*.79/(count-1)
   const [x,y]=point(f)
   const a=sign*(k===count-1?55:(k%2?9:85)+20*r())
   const l=17+15*r(),w=l*(.32+r()*.24)
   leaves.push([x,y,a,l,w,.55+.36*r()+.32*f])
  }
 }
 leaves.push([...main(1),8,25,8,1.12])
 out+=strokes.join('')
 for(const l of leaves)blade(...l)
 return `<g transform="translate(${(i%4)*256} ${Math.floor(i/4)*256})">${out}</g>`
}
const art=`<svg width="1024" height="1024" viewBox="0 0 1024 1024" xmlns="http://www.w3.org/2000/svg">${Array.from({length:16},(_,i)=>fan(i)).join('')}</svg>`
await sharp(Buffer.from(art)).webp({quality:89,alphaQuality:92,effort:6}).toFile('public/textures/spray.webp')
for(const [i,key] of keys.entries()){
 await sharp(path+key+'/textures/'+key+'_diff_1k.jpg').resize(524,524).webp({quality:80}).toFile('public/textures/bark'+i+'.webp')
}

await Promise.all([sm.ready,en.ready,de.ready])
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.encoder':en,'meshopt.decoder':de})
const out=new Document().setLogger(new Logger(Logger.Verbosity.WARN))
const scene=out.createScene('Avenue');out.getRoot().setDefaultScene(scene)
const buffer=out.createBuffer()
const attr=(type,a,normalized=false)=>out.createAccessor().setType(type).setArray(a).setBuffer(buffer).setNormalized(normalized)
function batch(name){
 const positions=[],normals=[],uvs=[],colors=[],indices=[]
 const vert=(p,n,c,uv)=>{
  positions.push(...p);normals.push(...n);uvs.push(...uv)
  colors.push(...c.map(x=>Math.round(clamp(x)*255)))
  return positions.length/3-1
 }
 function save(){
  const prim=out.createPrimitive()
   .setAttribute('POSITION',attr(Accessor.Type.VEC3,Float32Array.from(positions)))
   .setAttribute('NORMAL',attr(Accessor.Type.VEC3,Float32Array.from(normals)))
   .setAttribute('COLOR_0',attr(Accessor.Type.VEC3,Uint8Array.from(colors),true))
   .setAttribute('TEXCOORD_0',attr(Accessor.Type.VEC2,Float32Array.from(uvs)))
   .setIndices(attr(Accessor.Type.SCALAR,Uint16Array.from(indices)))
  assert(positions.length/3<=65535)
  scene.addChild(out.createNode(name).setMesh(out.createMesh(name).addPrimitive(prim)))
  console.log(name,positions.length/3,'vertices',indices.length/3,'faces')
 }
 return {vert,indices,save}
}
for(const [i,key] of keys.entries()){
 const src=await io.read(path+key+'/'+key+'.gltf')
 const parts=src.getRoot().listMeshes()[0].listPrimitives()
 const trunk=parts[i?0:2],small=parts[i?2:0],leaves=parts[1]
 const maxH=i?3.39:4.53
 const at=([x,y,z])=>{
  const f=clamp(y/maxH)
  if(i){
   const width=.28+.55*smooth((f-.18)*3.8)
   return new Vector3(x*width/maxH,f+.075*Math.sin(f*Math.PI),(z-f*1.48)*width/maxH)
  }
  return new Vector3((x-.09*f)*.94/maxH,f,(z-.9*f)*.94/maxH)
 }
 const bark=batch('bark'+i)
 for(const m of [trunk,small]){
  const big=m===trunk
  const p=m.getAttribute('POSITION')
  const pos=p.getArray()
  const remap=sm.generatePositionRemap(pos,3)
  const orig=Uint32Array.from(m.getIndices().getArray())
  const idx=big?orig:orig.map(n=>remap[n])
  const [tri,err]=sm.simplify(idx,pos,3,(big?1320:630)*3,.065,['Prune','Permissive'])
  console.log('reduction',i,big,idx.length/3,tri.length/3,err)
  const normals=m.getAttribute('NORMAL'),uv=m.getAttribute('TEXCOORD_0')
  const lookup=new Map()
  for(const v of tri){
   if(!lookup.has(v)){
    const q=at(p.getElement(v,[])),n=normals.getElement(v,[])
    const ao=(big?.89:.57)*(1-.22*smooth(q.y*2))*(.55+.45*smooth(q.y*15))
    const tone=[ao,.98*ao,.96*ao]
    const u=big?uv.getElement(v,[]):[q.x*2+q.y*7,q.z+q.y*2]
    lookup.set(v,bark.vert(q.toArray(),n,tone,u))
   }
   bark.indices.push(lookup.get(v))
  }
 }
 bark.save()
 const leaf=batch('crown'+i)
 const pos=leaves.getAttribute('POSITION'),p=pos.getArray()
 // A sparse sampling of the source foliage gives the crown real depth
 // without drawing millions of leaves. Meshoptimizer redistributes
 // representatives over the exterior branches as well as the core.
 const samples=sm.simplifyPoints(p,3,i?594:470)
 for(const k of samples){
  const origin=at(pos.getElement(k,[]))
  const first=origin.clone().sub(new Vector3(0,i?.655:.70,0))
  const height=origin.y
  const outside=clamp(first.length()*2.62)
  const ao=.45+.32*outside+.31*clamp((height-.46)*2)+.22*r()
  const tone=[ao*(.86+.19*r()),ao,ao*(.71+.27*r())]
  // The bough bends out and slightly up. A fold along its centre keeps
  // the leaf fans visible from the side.
  const ang=Math.atan2(first.z,first.x)+r()*2.35-1.17
  const elevation=r()*1.24+(height-.88)*2.06
  const cos=Math.cos(ang),sin=Math.sin(ang)
  const dir=new Vector3(cos*Math.cos(elevation),Math.sin(elevation),sin*Math.cos(elevation))
  const tangent=new Vector3(sin,0,-cos).applyAxisAngle(dir,r()*2.7-1.35)
  const up=new Vector3().crossVectors(tangent,dir)
  const n=first.normalize().addScaledVector(up,.28).add(new Vector3(0,1.33,0)).normalize()
  const h=(i?.167:.155)*(.88+.55*r()),w=h*(.75+.34*r())
  const tile=Math.floor(r()*16),u0=tile%4,v0=Math.floor(tile/4)
  const add=(x,v)=>{
   const point=origin.clone().addScaledVector(dir,h*(v-.49)).addScaledVector(tangent,w*(x-.5))
   if(x===.5)point.addScaledVector(up,h*.151)
   return leaf.vert(point.toArray(),n.toArray(),tone,[(u0+x)*.25,(v0+1-v)*.25])
  }
  const a=add(0,0),b=add(.5,0),c=add(1,0),d=add(0,1),e=add(.5,1),f=add(1,1)
  leaf.indices.push(a,b,e,a,e,d,b,c,f,b,f,e)
 }
 leaf.save()
}
out.getRoot().getAsset().generator='Teheran Blackout | City trees'
await out.transform(reorder({encoder:en,target:'size',cleanup:false}),prune({keepLeaves:true,keepAttributes:true}))
out.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({method:EXTMeshoptCompression.EncoderMethod.QUANTIZE})
const src=await io.writeBinary(out)
const check=(await io.readBinary(src)).getRoot()
assert.equal(check.listNodes().length,4)
await writeFile('public/models/trees.glb',src)
console.log('trees.glb',src.length)
