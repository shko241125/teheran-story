import {readFile} from 'node:fs/promises'
import sharp from 'sharp'
const dawn=process.argv.includes('--dawn')
const bytes=await readFile((process.env.CITY_DATA||'/workspace/data')+(dawn?'/dawn.rgb':'/lightfield.rgb'))
for(let i=0;i<bytes.length;i+=3){
 bytes[i]=Math.min(255,(bytes[i]+3)&~7)
 bytes[i+1]=Math.min(255,(bytes[i+1]+1)&~1)
 bytes[i+2]=(bytes[i+2]+2)&~3
}
const map=sharp(bytes,{raw:{width:4096,height:1280,channels:3}})
const info=await map.clone().webp({lossless:true,effort:4}).toFile(dawn?'public/city/dawn.webp':'public/city/light.webp')
console.log(info)
if(process.env.QA_DIR&&!dawn){
 const small=await map.clone().resize(2048,640,{kernel:'nearest'}).webp({lossless:true,effort:4}).toFile(process.env.QA_DIR+'/light2048.webp')
 console.log(small)
}
