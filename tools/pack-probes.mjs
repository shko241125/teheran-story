// Pack the reflectionProbe captures (Seolleung, Centerfield, Yeoksam,
// columns at 92/-4, -587/7 and -1084/5, 3.25 m above the pavement).
// One extra sampler per reflective material. WebP rows start at the top.
import sharp from 'sharp'
import {join} from 'node:path'
const [source,out='public/textures/probe-west.webp']=process.argv.slice(2)
const width=1536,height=768
const tiles=[]
for(const [i,name] of ['seolleung','center','yeoksam'].entries()){
 const input=join(source,'probe-'+name+'.webp'),meta=await sharp(input).metadata()
 if(meta.width!==width||meta.height!==height)throw Error('Expected a 1536 × 768 equirectangular capture')
 tiles.push({input,left:0,top:i*height})
}
await sharp({create:{width,height:height*3,channels:3,background:'#000'}})
 .composite(tiles).webp({quality:94,effort:5}).toFile(out)
