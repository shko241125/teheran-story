/** Original ironwork, recessed slots, bolts, embossed fins and a broken
 * asphalt seal. Height is drawn alongside colour; normals are openGL. */
import sharp from 'sharp'
const S=1024,dest='public/textures/'
let seed=53
const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
const art=['','']
function group(t){for(let j=0;j<2;j++)art[j]+=t?`<g transform="${t}">`:'</g>'}
function shape(t,c,h){
 art[0]+=`<${t} fill="#${c}"/>`
 art[1]+=`<${t} fill="rgb(${h},${h},${h})"/>`
}
function slab(x,y,w,d,col,h,r=0){
 shape(`rect x="${x}" y="${y}" width="${w}" height="${d}" rx="${r}"`,col,h)
}
function dot(x,y,r,col,h){
 shape(`circle cx="${x}" cy="${y}" r="${r}"`,col,h)
}
const disc=(r,c,n)=>dot(0,0,r,c,n)
function bolt(x,y,s=1){
 group(`translate(${x} ${y}) scale(${s})`)
 disc(8,'202221',58);disc(6,'968474',161);disc(4,'514a43',128)
 slab(-4,-1.15,8,2.3,'282726',75)
 group()
}
function orbit(n,draw,phase=0){
 for(let j=0;j<n;j++){group(`rotate(${j*360/n+phase})`);draw(j);group()}
}
// Tree pit. Ring beams supported by 72 tapering spokes. The two half
// panels can be lifted independently around the trunk.
group('translate(256 256)')
slab(-250,-250,500,500,'655d55',123,9)
slab(-247,-247,494,494,'a6a29b',143,7)
slab(-230,-230,460,460,'252628',78,4)
slab(-226,-226,452,452,'585852',145,3)
slab(-218,-218,436,436,'2c2923',34,2)
orbit(4,()=>{
 for(let j=-210;j<=210;j+=15){
  const v=Math.sqrt(Math.max(0,216**2-j**2))
  if(217-v>4)slab(j-3,-219,6,219-v,'605f59',130,2)
 }
})
disc(218,'5c5c53',141);disc(210,'1a1b16',52)
orbit(72,j=>slab(-3,-213,6,j%2?78:117,j%3?'68655c':'737064',146,2))
for(const r of [178,133,97]){
 disc(r,'696860',146);disc(r-6,'161917',19)
 if(r>97)orbit(r===133?36:72,()=>slab(-3,-r+2,6,45,'616156',137,1.6))
}
disc(86,'5b4935',44)
for(let i=0;i<380;i++){
 const b=rand()*Math.PI*2,r=Math.sqrt(rand())*83
 dot(Math.sin(b)*r,Math.cos(b)*r,1+rand()*3,rand()>.5?'806346':'372d28',65)
}
orbit(2,()=>slab(-1,-229,2,138,'292925',76))
orbit(4,()=>bolt(-206,-206,1.28))
group()
// Anti-slip utility cover. The central lightning bolt is the rescue crew mark.
group('translate(768 256)')
disc(249,'414143',119);disc(245,'545557',114);disc(235,'242322',93)
disc(223,'756f68',151);disc(217,'514d49',123);disc(207,'262627',75)
disc(201,'6c6863',151);disc(195,'373533',114)
for(const [n,r] of [[36,173],[30,134],[22,95]]){
 orbit(n,()=>{
  group(`translate(0 -${r}) rotate(30)`)
  slab(-7,-15,15,30,'78746e',164,5)
  slab(-5,-13,11,26,'66625f',162,4)
  group()
 },r/2)
}
disc(75,'75716a',149);disc(69,'414443',103)
shape('path d="M-4 -51 L-36 6 L-5 6 L-18 50 L37 -12 L8 -12 L24 -51Z"','928977',184)
orbit(3,()=>{
 slab(-26,-197,52,35,'605f5a',128,6);slab(-19,-191,38,18,'171919',36,5)
 bolt(0,212,.89)
})
group()
// Parallel drainage channels with crossbars, double-hinged frame.
group('translate(256 659)')
slab(-250,-137,500,274,'545454',118,8);slab(-243,-131,486,262,'868582',144,8)
slab(-229,-121,458,242,'202221',72,3);slab(-224,-116,448,232,'6c6b65',150,3)
for(let i=-9;i<=9;i++){
 for(const y of [-1,1]){
  group(`translate(${22.5*i} ${y*56}) rotate(${i%2===0?2:-2})`)
  slab(-7,-50,14,101,'47433f',105,4)
  slab(-6,-47,12,95,'111211',33,3)
  group()
 }
}
for(const s of [-1,1])for(const d of [-1,1]){
 bolt(s*235,d*98,.88)
 slab(s*150-18,d*120-9,36,18,'343435',101,2)
 slab(s*150-15,d*120-6,30,12,'928f88',160,1)
}
group()
// Sidewalk inspection lids and a small hydrant cap.
group('translate(127 912)')
slab(-119,-104,238,208,'4b4b4a',100,7)
slab(-114,-99,228,198,'918779',143,4)
slab(-103,-90,206,180,'353736',86,5)
for(const s of [-1,1]){
 slab(99*s-47*s-49,-87,98,174,'63635f',129,3)
 for(let y=-72;y<=72;y+=18)for(let x=0;x<4;x++){
  const u=19+x*22
  if(x===3&&Math.abs(y)<25)continue
  group(`translate(${u*s} ${y}) rotate(-35)`)
  slab(-7,-3,14,6,'99968c',165,3)
  group()
 }
 slab(85*s-7,-24,14,48,'222524',51,4)
}
group()
group('translate(387 912)')
disc(105,'494746',111);disc(101,'957e59',143);disc(94,'373a3b',93)
disc(89,'a07838',148);disc(78,'524b43',103)
orbit(12,()=>slab(-4,-71,8,27,'967d59',152,2))
disc(38,'948262',170);disc(30,'453423',109);dot(0,0,16,'775e47',140)
group()
// Narrow irregular pavement repair seams. Alpha clipped at distance.
group('translate(512 512)')
for(let i=0;i<3;i++){
 let x=i===0?22:i===1?150:348,y=i===0?125:i===1?132:236
 for(let j=0;j<150;j++){
  const a=rand()*2-1+(i===0?.14:1.41)
  const d=3+rand()*7,u=x+Math.cos(a)*d,v=y+Math.sin(a)*d
  if(u<12||u>500||v<12||v>501)break
  group(`translate(${x} ${y}) rotate(${a*180/Math.PI})`)
  slab(-1,-2,d+2,3+rand()*2,'474648',122,1.5)
  slab(-1,-1,d+2,1.4+rand(),'242327',117,.7)
  group()
  x=u;y=v
 }
}
group()
const raster=async(str,bg='')=>sharp(Buffer.from(`<svg viewBox="0 0 1024 1024" xmlns="http://www.w3.org/2000/svg" width="2048" height="2048">${bg}${str}</svg>`)).resize(S,S).ensureAlpha().raw().toBuffer()
const color=await raster(art[0])
const height=await raster(art[1],'<rect x="0" y="0" width="1024" height="1024" fill="#808080"/>')
const normal=Buffer.alloc(S*S*3)
for(let i=0;i<S*S;i++){
 const a=i*4,l=height[a]
 const dx=((height[a-4]??l)-(height[a+4]??l))*.017
 const dy=((height[a+4*S]??l)-(height[a-4*S]??l))*.017
 const t=127/Math.hypot(dx,dy,1),grain=rand()*18-9
 for(let c=0;c<3;c++){
  normal[i*3+c]=Math.round(128+[dx,dy,1][c]*t)
  if(!color[a+3])continue
  const occlusion=.86+Math.min(1,l/145)*.27
  color[a+c]=Math.max(1,Math.min(255,color[a+c]*occlusion+grain))
 }
}
await sharp(color,{raw:{width:S,height:S,channels:4}}).webp({quality:86,alphaQuality:91}).toFile(dest+'iron.webp')
await sharp(normal,{raw:{width:S,height:S,channels:3}}).webp({quality:88}).toFile(dest+'iron-n.webp')
