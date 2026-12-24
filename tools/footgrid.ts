/** Offline 0.5 m pedestrian clearance grid. Rebuild after changing the
 * footprint, interchange, platform or streetscape data. See city/FORMAT.txt. */
import {readFileSync,writeFileSync} from 'node:fs'
import {City} from '../src/city'
import {extent} from '../src/math'
const read=(name:string)=>JSON.parse(readFileSync('public/city/'+name+'.json','utf8'))
const city=new City(read('world'),read('cits'))
const W=6336,H=1216,X=-1430,Z=-304
const stripes=city.junctions.flatMap(j=>{
 const values=j.approaches.filter(a=>a.side==='W'||a.side==='E').map(a=>.5*(a.stop[0][0]+a.stop[1][0]))
 const a=Math.min(...values),b=Math.max(...values)
 return b-a>22?[a+5.4,b-5.4]:[(a+b)*.5]
})
const levels=[0,0,0,0],codes:number[]=[]
let last=-1,length=0
for(let j=0;j<H;j++)for(let i=0;i<W;i++){
 const x=X+i*.5,z=Z+j*.5
 let type=0
 if(extent(x,z)<299.21&&!city.blocked(x,z,.505)){
  if(Math.abs(z-city.center(x))<16.39){
   type=stripes.some(k=>Math.abs(k-x)<2.36)?1:3
  }else type=city.onRoad(x,z)?2:1
 }
 levels[type]++
 if(type!==last||length===64){
  if(length)codes.push((last<<6)|(length-1))
  length=0
 }
 last=type;length++
}
if(length)codes.push((last<<6)|(length-1))
const header=Buffer.alloc(16)
header.write('TBF1')
header.writeUInt16LE(W,4);header.writeUInt16LE(H,6)
header.writeInt16LE(X,8);header.writeInt16LE(Z,10)
header.writeUInt16LE(2,12)
console.log({points:W*H,levels,packed:codes.length+16})
writeFileSync('public/city/walk.bin',Buffer.concat([header,Buffer.from(codes)]))
