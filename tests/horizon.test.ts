import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import * as T from 'three'
import {skyline,infill,treetops} from '../src/view/horizon'
import {ribbons} from '../src/view/decks'
import {HorizonCulling} from '../src/view/visibility'
import {freshGame} from '../tools/driver'

test('Seoul surface uses bounded, upward-facing triangles and real-world tower anchors',async()=>{
 const b=await readFile('public/city/horizon.bin')
 assert.equal(b.toString('ascii',0,4),'THH1')
 const n=b.readUInt32LE(4),tri=b.readUInt32LE(8),count=b.readUInt32LE(12)
 assert.ok(n>10000&&n<65535)
 assert.ok(tri>25000)
 assert.ok(count>=3000)
 const ix=16+n*8,start=ix+tri*6
 assert.equal(b.length,start+count*16)
 for(let i=ix;i<start;i+=6){
  const a=b.readUInt16LE(i),c=b.readUInt16LE(i+2),d=b.readUInt16LE(i+4)
  assert.ok(Math.max(a,c,d)<n)
  const x=(v:number)=>b.readInt16LE(16+v*8)
  const z=(v:number)=>b.readInt16LE(20+v*8)
  const area=(x(c)-x(a))*(z(d)-z(a))-(z(c)-z(a))*(x(d)-x(a))
  assert.ok(area<0)
 }
 const landmarks=[],counts=[0,0,0,0]
 let groundOnly=0,masts=0
 for(let i=start;i<b.length;i+=16){
  const shape=b.readUInt16LE(i+14)&15
  const height=b.readInt16LE(i+6)/4
  assert.ok(height>0&&height<630&&shape<6)
  const flags=b.readUInt16LE(i+14)
  counts[(flags>>4)&7]++
  if(flags&128)groundOnly++
  if(shape===5){
   masts++
   assert.deepEqual([b.readInt16LE(i),b.readInt16LE(i+2),height],[-3149,-6781,60])
  }
  if(shape===3||shape===4)landmarks.push([shape,b.readInt16LE(i),b.readInt16LE(i+2),height])
 }
 assert.equal(masts,1)
 assert.equal(groundOnly,10558)
 assert.deepEqual(counts,[6327,6675,2,1871])
 assert.deepEqual(landmarks,[[3,4830,862,555],[4,-3083,-6762,237]])
 const bytes=Uint8Array.from(b).buffer
 const city=skyline(bytes,new T.Texture())
 assert.equal(city.children.length,3)
 const instances=(city.children[1] as T.Mesh).geometry as T.InstancedBufferGeometry
 assert.ok(instances.instanceCount>count)
 for(const k of ['placement','volume','paint']){
  const data=instances.getAttribute(k)
  assert.equal(data.count,instances.instanceCount)
  assert.ok(data.array.every(Number.isFinite))
 }
 assert.throws(()=>skyline(bytes.slice(0,-2),new T.Texture()),/truncated/)
})

test('distant building substitutes use the current street culling bands',async()=>{
 const game=await freshGame()
 const focus={value:new T.Vector3(32.5,-10,.83)}
 const mesh=infill(game.city,focus)
 assert.equal(mesh.material.uniforms.localTiles,focus)
 const src=mesh.geometry.getAttribute('detail')
 assert.ok(src.count>50000)
 for(let j=0;j<src.count;j++){
  const ground=src.getZ(j)===438
  assert.ok(ground||src.getZ(j)===950)
  assert.ok(Math.abs(src.getW(j)-(ground?145:156.2))<.001)
 }
})

test('near, mirror and rooftop cameras retain their own horizon tiles, even across repeated renders',async()=>{
 const read=async(name:string)=>Uint8Array.from(await readFile('public/city/'+name+'.bin')).buffer
 const bytes=await read('woodland')
 const grove=treetops(bytes)
 const group=new HorizonCulling()
 group.instances(grove,0,true)
 const full=grove.geometry.instanceCount
 assert.equal(full,36351)
 const g=grove.geometry,dim=g.getAttribute('crown')
 let planted=0
 for(let j=0;j<full;j++){
  if(dim.getZ(j)<4)planted++
  assert.ok(dim.getX(j)>0&&dim.getY(j)>0&&dim.getZ(j)<6)
 }
 assert.equal(planted,22514)
 assert.throws(()=>treetops(bytes.slice(0,bytes.byteLength-8)),/truncated/)
 const venues=JSON.parse(await readFile('public/city/venues.json','utf8'))
 const scene=skyline(await read('horizon'),new T.Texture(),group,venues,await read('decks'))
 const roads=(scene.children[3] as T.Mesh).geometry
 const stadium=(scene.children[2] as T.Mesh).geometry
 assert.ok(stadium.getAttribute('position').array.every(Number.isFinite))
 const land=(scene.children[0] as T.Mesh).geometry
 const blocks=(scene.children[1] as T.Mesh).geometry as T.InstancedBufferGeometry
 const cam=new T.PerspectiveCamera()
 const frame=(h:number,fov:number,far:number,x:number,z:number)=>{
  cam.fov=fov;cam.far=far;cam.near=far>2000?3.75:.19
  cam.aspect=16/9;cam.updateProjectionMatrix()
  cam.position.set(1294,h,-221)
  cam.lookAt(x,h,z);cam.updateMatrixWorld(true)
  group.prepare(cam)
  const ix=land.index!
  assert.ok(land.drawRange.count<ix.count&&land.drawRange.count>3)
  assert.equal(land.drawRange.count%3,0)
  return [land.drawRange.count,blocks.instanceCount,g.instanceCount]
 }
 const east=()=>frame(248,17,48000,4830,862)
 const original=east()
 assert.ok(roads.drawRange.count>5000&&roads.drawRange.count%3===0)
 assert.ok(g.instanceCount>0&&g.instanceCount<full*.25)
 const first=Array.from(land.index!.array.slice(0,land.drawRange.count))
 const version=land.index!.version
 east()
 assert.equal(version,land.index!.version)
 const street=frame(4,55,1350,4830,862)
 assert.equal(street[2],0)
 assert.equal(roads.drawRange.count,0)
 assert.ok(street[1]>0)
 // The actual street camera can see hills beyond the ordinary clip.
 const mirror=frame(4,34,323,-1129,65)
 assert.equal(mirror[2],0)
 assert.ok(mirror[0]<street[0])
 assert.deepEqual(east(),original)
 assert.deepEqual(Array.from(land.index!.array.slice(0,land.drawRange.count)),first)
})


test('the eastern river crossing stays connected between the two extraction windows',async()=>{
 const b=await readFile('public/city/decks.bin')
 const refs=new Map<number,number[]>()
 let k=8,bridges=0
 for(let i=0;i<b.readUInt32LE(4);i++){
  const flags=b[k],count=b.readUInt16LE(k+2),ref=b.readUInt32LE(k+4)
  if(flags&4)bridges++
  const z=refs.get(ref)||[]
  k+=8
  for(let j=0;j<count;j++,k+=6)z.push(b.readInt16LE(k+2)*.25)
  refs.set(ref,z)
 }
 assert.equal(bridges,74)
 assert.equal(k,b.byteLength)
 for(const way of [844484886,1193259448]){
  const points=refs.get(way)!
  assert.ok(Math.min(...points)<-900&&Math.max(...points)>-860)
  assert.ok(points.slice(1).every((z,i)=>Math.abs(z-points[i])<=24.25))
 }
 const data=Uint8Array.from(b).buffer
 const g=ribbons(data)
 assert.ok(g.getAttribute('position').array.every(Number.isFinite))
 assert.equal(g.getAttribute('lane').count,g.getAttribute('position').count)
 assert.throws(()=>ribbons(data.slice(0,-1)),/invalid roadway/)
})
