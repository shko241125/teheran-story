// Transcode the CC0 material library for web delivery.
import sharp from 'sharp'
import {readFile, mkdir} from 'node:fs/promises'
import {HDRLoader} from 'three/addons/loaders/HDRLoader.js'
import {FloatType} from 'three'
const dest='public/textures/'
const cache=(process.env.CITY_DATA||'/workspace/data')+'/materials/'
await mkdir(dest,{recursive:true})
for(const [key,name,size] of [['clean_asphalt','street',1536],['asphalt_02','lane',1024],['granite_tile','tile',1024],['concrete_pavement_03','stone',1024]]){
 await sharp(cache+key+'_Diffuse.jpg').resize(size,size).webp({quality:88}).toFile(dest+name+'.webp')
 await sharp(cache+key+'_nor_gl.jpg').resize(768,768).webp({quality:82}).toFile(dest+name+'-n.webp')
}
await sharp(cache+'grass_ground_Diffuse.jpg').resize(768,768).webp({quality:81}).toFile(dest+'grass.webp')
const source=await readFile(cache+'kloofendal_48d_partly_cloudy_puresky_hdri.hdr')
const {width,height,data}=new HDRLoader().setDataType(FloatType).parse(source.buffer.slice(source.byteOffset,source.byteOffset+source.byteLength))
console.log(width,height,data.length)
const sky=new Uint8Array(width*height*3)
for(let i=0;i<width*height;i++){
 for(let c=0;c<3;c++){
  const v=data[i*4+c]
  const mapped=(v*(2.51*v+.03))/(v*(2.43*v+.59)+.14)
  sky[i*3+c]=Math.round(Math.max(0,Math.min(1,mapped))**(1/2.2)*255)
 }
}
await sharp(sky,{raw:{width,height,channels:3}}).webp({quality:92}).toFile(dest+'sky.webp')
console.log('Samples',Array.from({length:9},(_,i)=>[...data.slice(4*width*100*i,4*width*100*i+3)]))

const treePath=(process.env.CITY_DATA||'/workspace/data')+'/trees/lod/'
for(const [index,key] of ['tree_small_02','island_tree_02'].entries()){
 const layers=[]
 for(let i=0;i<3;i++){
  const input=await sharp(treePath+key+'-'+i+'.png').resize(512,512).png().toBuffer()
  layers.push({input,left:i*512,top:0})
 }
 await sharp({create:{width:1536,height:512,channels:4,background:'#00000000'}}).composite(layers).webp({quality:88,alphaQuality:90}).toFile(dest+'leaf'+index+'.webp')
}
