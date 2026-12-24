/** Static release validation, including files looked up dynamically by the game. */
import assert from 'node:assert/strict'
import {readFile,readdir} from 'node:fs/promises'
import {gzipSync} from 'node:zlib'
import path from 'node:path'
import sharp from 'sharp'
const base=path.resolve(process.argv[2]||'dist')
const files=(await readdir(base,{recursive:true,withFileTypes:true})).filter(f=>f.isFile()).map(f=>path.relative(base,path.join(f.parentPath,f.name)))
const has=new Set(files)
const open=f=>readFile(path.join(base,f))
let total=0,transferred=0,glb=0,img=0,js=0
for(const name of files){
 const data=await open(name)
 total+=data.length
 const text=/\.(html|js|css|txt|json|svg|wasm|bin)$/.test(name)
 transferred+=text?gzipSync(data).length:data.length
 assert.ok(data.length>0&&data.length<25*1024*1024,name)
 assert.ok(!/(?:^|\/)\.env|\.map$|\.pbf$|\.blend$|\.log$|\.ts$|\.py$/.test(name),name)
 if(name.endsWith('.html')){
  const html=data.toString()
  for(const m of html.matchAll(/(?:href|src|srcset)="(\/[^"]+)"/g)){
   const target=m[1].slice(1).split('#')[0]
   if(target)assert.ok(has.has(target),name+' → '+target)
  }
 }
 if(name.endsWith('.js')){
  js+=data.length
  assert.ok(!data.toString().includes('/workspace/'),name)
  assert.ok(data.length<500000,name)
 }
 if(name.endsWith('.glb')){
  glb++
  assert.equal(data.toString('ascii',0,4),'glTF')
  assert.equal(data.readUInt32LE(4),2)
  assert.equal(data.readUInt32LE(8),data.length)
  const header=JSON.parse(data.toString('utf8',20,20+data.readUInt32LE(12)))
  const nodes=new Set(header.nodes.map(node=>node.name))
  if(/^models\/(hatch|sport|van)\.glb$/.test(name)){
   for(const key of ['seat_driver','steering','mirror_surface','wing_L','wing_R','door_L','door_R','wheel_FL','wheel_FR','wheel_RL','wheel_RR'])assert.ok(nodes.has(key),name+' → '+key)
  }
  if(name==='models/traffic.glb'){
   for(const id of ['hatch','sport','van']){
    const node=header.nodes.find(n=>n.name===id)
    const p=header.meshes[node.mesh].primitives
    assert.equal(p.length,1)
    for(const attr of ['TEXCOORD_0','TEXCOORD_1','COLOR_0','POSITION','NORMAL'])assert.ok(attr in p[0].attributes,id+' → '+attr)
   }
  }
  if(name==='models/minseo.glb'||name==='models/taeseong.glb'){
   const listener=name.endsWith('minseo.glb')
   assert.ok(header.skins.length)
   if(listener)assert(nodes.has('Cane'))
   for(const act of ['Idle','Walk','Answer',listener?'Board':'Drive'])assert.ok(header.animations.some(a=>a.name===act),name+' → '+act)
  }
  if(name==='models/isol.glb'){
   for(const side of ['.L','.R'])for(const bone of ['Clavicle','Arm','Forearm','Hand','Digits'])assert.ok(nodes.has(bone+side),name+' → '+bone+side)
   for(const act of ['Idle','Drive','Enter','Exit','Walk','Run','Repair'])assert.ok(header.animations.some(a=>a.name===act),act)
   assert.ok(header.skins.length)
  }
  assert.ok((header.images||[]).every(i=>!i.uri),'A model uses an external texture')
 }
 if(name.endsWith('.webp')){
  const m=await sharp(data).metadata()
  assert.ok(m.width>60&&m.height>60,name)
  if(name==='city/light.webp'){assert.equal(m.width,4096);assert.equal(m.height,1280)}
  img++
 }
}
const required=['fonts/THRKR.woff2','city/FORMAT.txt','city/world.json','city/cits.json','city/light.webp','THIRD-PARTY-NOTICES.txt','credits.html','index.html','arrival.webp','arrival-vertical.webp']
for(const asset of ['city','door','drive','pursuit','electric','foot','horn','impact','motor','relay','tire','radio','sensor','breaker','air','latch','cane','crosswalk','shuttle','reprise'])required.push('audio/'+asset+'.mp3')
for(const asset of ['street','lane','stone','tile','street-n','lane-n','tile-n','leaf0','leaf1','sky','probe-alley','probe-avenue','probe-station'])required.push('textures/'+asset+'.webp')
for(const id of ['hatch','van','sport']){
 for(const shot of ['front','side','door','cab','rim'])required.push('garage/'+id+'-'+shot+'.webp')
 required.push('models/'+id+'.glb','models/'+id+'-low.glb')
}
for(const f of [...required,'city/walk.bin','models/minseo.glb','models/taeseong.glb','models/traffic.glb','models/haru.glb','models/haru-low.glb','models/isol.glb','models/citizen.glb','models/citizen_f.glb','models/courier.glb'])assert.ok(has.has(f),f)
const wasm=await WebAssembly.instantiate(await open('drive.wasm'))
for(const entry of ['reserve','ground','scenery','place','drive','deflect'])assert.equal(typeof wasm.instance.exports[entry],'function')
const ground=await open('city/ground.bin')
assert.equal(ground.toString('ascii',0,4),'THR1')
let q=8,faces=0
for(let i=0;i<ground.readUInt32LE(4);i++){
 const n=ground.readUInt16LE(q+6),v=ground.readUInt32LE(q+8)
 assert.equal(v%3,0)
 q+=12+6*n
 for(let k=0;k<v;k++)assert.ok(ground.readUInt16LE(q+k*2)<n)
 q+=v*2;faces+=v/3
}
assert.equal(q,ground.length)
console.log({files:files.length,total,estimatedGzip:transferred,glb,img,js,faces})

