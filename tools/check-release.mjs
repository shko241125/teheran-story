/** Static release validation, including files looked up dynamically by the game. */
import assert from 'node:assert/strict'
import {readFile,readdir} from 'node:fs/promises'
import {gzipSync} from 'node:zlib'
import path from 'node:path'
import sharp from 'sharp'
const base=path.resolve(process.argv[2]||'dist')
const files=(await readdir(base,{recursive:true,withFileTypes:true})).filter(f=>f.isFile()).map(f=>path.relative(base,path.join(f.parentPath,f.name)))
const has=new Set(files)
for(const id of ['han_isol','doha','ian','agent','rival','npc_office_m','npc_office_f','npc_hoodie','npc_jogger','npc_elder','npc_padded',
 'hatch','sport','van','sedan','suv','taxi','truck','patrol','bus','scooter']){
 assert.ok(has.has('models/ro/'+id+'.glb'),id)
}
assert.ok(has.has('models/ro/README_KO.txt'))
assert.ok(has.has('models/mission/ss05.glb'))
const cast=['office','market','elder','leather','coat','cafe','host','pack','station','utility','rider']
for(const id of cast)assert.ok(has.has('models/mission/street-'+id+'.glb'),id)
assert.equal(files.filter(f=>f.startsWith('models/mission/')).length,cast.length+1)
let streetBytes=0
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
   const target=m[1].slice(1).split(/[?#]/)[0]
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
  if(name.startsWith('models/mission/street-')){
   streetBytes+=data.length
   assert.ok(data.length<2500000,name)
   assert.equal(header.skins[0].joints.length,52)
   assert.ok(header.images.every(i=>i.bufferView!==undefined)&&header.buffers.every(b=>!b.uri))
   const clips=(header.animations||[]).map(a=>a.name).sort()
   assert.deepEqual(clips,name.endsWith('street-office.glb')?[
    'breathing_idle','standing_idle','neutral_idle','happy_idle','look_around_idle','bored_idle',
    'salute','laughing','shrugging','two_hand_wave','clapping','cheering','excited',
    'standard_walk','happy_walk','swagger_walk','strut_walk','jogging','waving','formal_bow',
    'thumbs_up','acknowledging','head_nod_yes','pointing_forward','thankful'
   ].sort():[],name)
   const expressive=/street-(station|rider|host|utility)\.glb$/.test(name)
   // Each quantized surface has its own bind transform, sharing the rig.
   assert.equal(header.skins.length,expressive?2:1,name)
   for(const skin of header.skins)assert.deepEqual(skin.joints,header.skins[0].joints,name)
   const targets=header.meshes.filter(m=>m.primitives.some(p=>p.targets?.length))
   assert.equal(targets.length,expressive?1:0,name)
   if(expressive){
    assert.deepEqual(targets[0].extras.targetNames,['Speech','Smile','Brow','Lids'])
    assert.equal(targets[0].primitives[0].targets.length,4)
   }
   let near=0,far=0
   for(const prim of header.meshes.flatMap(m=>m.primitives)){
    const n=header.accessors[prim.indices].count/3
    const simple=header.materials[prim.material].name.startsWith('AvenueDistant')
    for(const attr of ['POSITION','NORMAL','JOINTS_0','WEIGHTS_0',simple?'COLOR_0':'TEXCOORD_0'])
     assert.ok(attr in prim.attributes,name+' '+attr)
    if(simple)far+=n
    else near+=n
   }
   assert.ok(near>25000&&near<81000&&far>3000&&far<7000,name)
  }
  if(name==='models/mission/ss05.glb'){
   assert.ok(data.length<4500000&&header.skins.length===1)
   assert.deepEqual(header.animations.map(a=>a.name).sort(),['breathing_idle','thumbs_up','waving'])
   assert.ok(header.images.every(i=>i.bufferView!==undefined))
   assert.ok(header.buffers.every(b=>!b.uri))
  }
  if(/^models\/(hatch|sport|van)\.glb$/.test(name)){
   const weave=header.materials.findIndex(material=>material.name==='Weave')
   const cloth=header.meshes.flatMap(mesh=>mesh.primitives).filter(p=>p.material===weave)
   assert.ok(weave>=0&&cloth.length===1&&'COLOR_0' in cloth[0].attributes,name+' upholstery')
   for(const key of ['seat_driver','steering','mirror_surface','wing_L','wing_R','door_L','door_R','wheel_FL','wheel_FR','wheel_RL','wheel_RR'])assert.ok(nodes.has(key),name+' → '+key)
  }
  if(name==='models/shadows.glb'||name==='models/trees.glb'){
   const required=name.endsWith('trees.glb')?['bark0','bark1','crown0','crown1']:
    ['hatch','sport','van'].flatMap(id=>['Body','door_L','door_R','wheel_FL','wheel_FR','closed'].map(tag=>id+'_'+tag))
   assert.deepEqual(nodes,new Set(required),name)
   for(const node of header.nodes){
    const p=header.meshes[node.mesh].primitives
    assert.ok(p.length===1&&header.accessors[p[0].indices].count>96,node.name)
    if(name.endsWith('trees.glb'))for(const attr of ['TEXCOORD_0','COLOR_0','POSITION','NORMAL'])assert.ok(attr in p[0].attributes,node.name+' → '+attr)
   }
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
  if(/^models\/(citizen|citizen_f|courier)\.glb$/.test(name)){
   assert.ok(header.animations.some(a=>a.name==='Ride'),name)
  }
  if(name==='models/dawn.glb'){
   for(const key of ['Dove','Head','Feet','WingL','WingR','FoldL','FoldR','Cafe','Bakehouse','Handle','Slat','Bicycle','Fork','PedalL','PedalR','Bell','Front','Rear','Crank'])assert.ok(nodes.has(key),key)
  }
  if(name==='models/dawn-rider.glb')assert.ok(header.animations.some(a=>a.name==='Pedal'))
  if(name==='models/haru-cabin.glb'){
   for(const mat of ['Seat','Cabin','Window','Sheet','Lamps'])assert.ok(header.materials.some(m=>m.name===mat),mat)
   for(const k of [0,1])for(const j of [0,1])assert.ok(nodes.has('leaf_'+k+'_'+j))
  }
  if(name==='models/isol-day.glb'||name==='models/minseo.glb'){
   const lead=name.endsWith('isol-day.glb')
   for(const node of lead?['CoffeeR','CoffeeL','Thumb.L','Thumb.R']:['CoffeeL','Thumb.L'])assert.ok(nodes.has(node),name+' → '+node)
   for(const act of lead?['Walk','Run','Ride','Settle','Collect','Hold','Carry','Serve','Enjoy','Salute']:['Accept','Enjoying'])assert.ok(header.animations.some(a=>a.name===act),name+' → '+act)
  }
  if(name==='models/isol.glb'||name==='models/isol-fit.glb'||name==='models/isol-han.glb'){
   for(const side of ['.L','.R'])for(const bone of ['Clavicle','Arm','Forearm','Hand','Digits'])assert.ok(nodes.has(bone+side),name+' → '+bone+side)
   for(const act of ['Idle','Drive','Enter','Exit','Walk','Run','Repair','Ride','Settle'])assert.ok(header.animations.some(a=>a.name===act),act)
   assert.ok(header.skins.length)
  }
  if(name==='models/isol-han.glb'){
   const parts=header.meshes.flatMap(mesh=>mesh.primitives)
   for(const part of ['Han_Atlas','Han_Detail','Han_Locks','Han_Eyes'])assert.ok(header.materials.some(mat=>mat.name===part),part)
   assert.equal(parts.length,4)
   const bySlot=name=>parts.find(p=>header.materials[p.material].name===name)
   assert.ok('TEXCOORD_0' in bySlot('Han_Locks').attributes,'combed UV set')
   assert.deepEqual(header.meshes[0].extras.targetNames,['CurlL','RollL','CurlR','RollR'])
   const hand=bySlot('Han_Detail')
   assert.ok('TEXCOORD_0' in hand.attributes,'nail and fold masks')
   assert.equal(hand.targets.length,4)
   assert.ok(hand.targets.every(t=>'NORMAL' in t&&'POSITION' in t))
   const fitted=!!bySlot('Han_Atlas').extras?.fittedSurface
   if(base.endsWith('dist')){
    assert(fitted&&bySlot('Han_Atlas').extras.freeTail,'missing fitted yoke')
    assert.equal(header.accessors[bySlot('Han_Atlas').indices].count,50670*3)
   }
   const triangles=parts.reduce((sum,p)=>sum+header.accessors[p.indices].count,0)/3
   assert(triangles<(fitted?74000:58000))
   if(fitted)assert(triangles>70000&&data.length<3800000,'surface budget')
   assert.equal(header.skins[0].joints.length,38)
   assert.equal(header.images.length,1)
  }
  assert.ok((header.images||[]).every(i=>!i.uri),'A model uses an external texture')
 }
 if(name.endsWith('.webp')){
  const m=await sharp(data).metadata()
  assert.ok(m.width>60&&m.height>60,name)
  if(name==='city/light.webp'||name==='city/dawn.webp'){assert.equal(m.width,4096);assert.equal(m.height,1280)}
  if(name==='city/skyfield.webp'){assert.equal(m.width,3072);assert.equal(m.height,2048)}
  if(name==='textures/probe-west.webp'){assert.equal(m.width,1536);assert.equal(m.height,2304)}
  if(name.startsWith('textures/iron')){assert.equal(m.width,1024);assert.equal(m.height,1024)}
  img++
 }
}
const required=['models/isol-han.glb','models/isol-fit.glb','models/isol-day.glb','models/dawn.glb','models/dawn-rider.glb','city/dawn.webp','models/shadows.glb','models/trees.glb','city/horizon.bin','city/decks.bin','city/venues.json','city/skyfield.webp','city/woodland.bin','fonts/THRKR.woff2','city/FORMAT.txt','city/world.json','city/cits.json','city/light.webp','THIRD-PARTY-NOTICES.txt','credits.html','updates.html','character.html','iris.html','index.html','arrival.webp','arrival-vertical.webp']
for(const asset of ['sidewalk','wings','cyclebell','storefront','morning','cup','cabin','busbell','passcard','city','door','drive','pursuit','electric','foot','horn','impact','motor','relay','tire','radio','sensor','breaker','air','latch','cane','crosswalk','shuttle','reprise'])required.push('audio/'+asset+'.mp3')
for(const asset of ['street','lane','stone','tile','street-n','lane-n','tile-n','stone-n','iron','iron-n','grass','bark0','bark1','spray','leaf0','leaf1','sky','probe-alley','probe-avenue','probe-station','probe-west'])required.push('textures/'+asset+'.webp')
for(const shot of ['front','side','back','roof','door','cab'])required.push('garage/crew-'+shot+'.webp')
for(const id of ['hatch','van','sport']){
 for(const shot of ['front','side','door','cab','rim','hands'])required.push('garage/'+id+'-'+shot+'.webp')
 required.push('models/'+id+'.glb','models/'+id+'-low.glb')
}
for(const f of [...required,'city/walk.bin','models/minseo.glb','models/taeseong.glb','models/traffic.glb','models/haru.glb','models/haru-low.glb','models/haru-cabin.glb','models/isol.glb','models/citizen.glb','models/citizen_f.glb','models/courier.glb'])assert.ok(has.has(f),f)
// Include both sides of before/after sliders, even inside closed details.
const updates=(await open('updates.html')).toString()
for(const [,asset] of updates.matchAll(/(?:src|poster)="\/(log\/[^"]+)"/g))assert(has.has(asset),asset)
// Isol can be examined without booting the campaign, city or drivetrain.
const study=(await open('character.html')).toString()
assert.match((await open('index.html')).toString(),/href="\/character.html"/)
assert.match(study,/src="\/assets\/study-[^"]+\.js"/)
assert.doesNotMatch(study,/assets\/index-|drive\.wasm|city\/world/)
assert.deepEqual([...study.matchAll(/data-view="([^"]+)"/g)].map(m=>m[1]),['face','body','hair','nape','seat','grip'])
// The standalone shader must also work on a cold visit, without the city.
const lab=(await open('iris.html')).toString()
const modules=[...lab.matchAll(/(?:src|href)="\/(assets\/[^"]+\.js)"/g)].map(m=>m[1])
assert(modules.some(m=>m.startsWith('assets/iris-')))
const chunks=await Promise.all(modules.map(open))
assert(chunks.reduce((bytes,chunk)=>bytes+chunk.length,0)<20000,'iris study loaded the game')
assert.equal(chunks.filter(chunk=>chunk.includes('HanOptics hanOptics')).length,1)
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
const decks=await open('city/decks.bin')
assert.equal(decks.toString('ascii',0,4),'THD1')
let tracks=8
for(let i=0;i<decks.readUInt32LE(4);i++){
 const n=decks.readUInt16LE(tracks+2)
 assert.ok(n>=2&&decks[tracks+1]>0&&decks.readUInt32LE(tracks+4)>0)
 tracks+=8+6*n
}
assert.equal(tracks,decks.length)
const venues=JSON.parse((await open('city/venues.json')).toString())
assert.equal(venues.license,'ODbL-1.0')
assert.equal(Object.keys(venues.rings).length,18)
for(const [key,p] of Object.entries(venues.rings)){
 assert.ok(venues.ways[key].length&&p.length>=4)
 for(const [x,z] of p)assert.ok(x>1750&&x<2880&&z> -990&&z<240)
}
const skyline=await open('city/horizon.bin')
assert.equal(skyline.toString('ascii',0,4),'THH1')
const vertices=skyline.readUInt32LE(4),land=skyline.readUInt32LE(8),districts=skyline.readUInt32LE(12)
assert.ok(vertices>12000&&vertices<=65535&&land>25000&&districts>14100)
const idx=16+vertices*8
assert.equal(skyline.length,idx+land*6+districts*16)
for(let i=idx;i<idx+land*6;i+=2)assert.ok(skyline.readUInt16LE(i)<vertices)
const canopy=await open('city/woodland.bin')
assert.equal(canopy.toString('ascii',0,4),'THF1')
assert.equal(canopy.length,8+canopy.readUInt32LE(4)*8)
const crowns=canopy.readUInt32LE(4)
assert.ok(crowns>30000)
assert.ok(streetBytes<22*1024*1024)
console.log({files:files.length,streetBytes,total,estimatedGzip:transferred,glb,img,js,faces,land,districts,crowns})

