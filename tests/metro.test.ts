import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {City,type WorldData} from '../src/city'
import {metroLayout,stairLength} from '../src/metro'

const raw:WorldData=JSON.parse(readFileSync('public/city/world.json','utf8'))
const before=structuredClone(raw.stairs)
const city=new City(raw,JSON.parse(readFileSync('public/city/cits.json','utf8')))
const adjusted=city.data.stairs.filter((row,index)=>row!==raw.stairs[index])

test('three entrance adjustments preserve the source, building polygons and signal points',()=>{
 assert.deepEqual(raw.stairs,before)
 assert.equal(city.data.buildings,raw.buildings)
 assert.equal(city.data.signals,raw.signals)
 assert.deepEqual(adjusted.map(r=>r[5]+r[4]).sort(),['선릉1','선릉4','역삼8'])
 assert.deepEqual(metroLayout(city.data).stairs,city.data.stairs)
 const [x,z,nx,nz,,,w]=adjusted.find(r=>r[5]==='역삼')!
 assert(nz>.99&&Math.abs(x+nz*stairLength/2+1035.71)<.05,'the upper landing faces east')
 const dx=-1040.2-x,dz=-18.6-z
 assert(Math.abs(dx*nx+dz*nz)-w/2>1.3,'signal 007 has clear space beside the parapet')
})

test('entrance collision, approach, pavement and the released half-metre walking map agree',()=>{
 const data=readFileSync('public/city/walk.bin'),width=data.readUInt16LE(4)
 const grid=new Uint8Array(width*data.readUInt16LE(6))
 let cursor=0
 for(const n of data.subarray(16)){
  const end=cursor+(n&63)+1
  grid.fill(n>>6,cursor,end)
  cursor=end
 }
 assert.equal(cursor,grid.length)
 for(const [x,z,nx,nz,,,w] of adjusted){
  const at=(u:number,v:number):[number,number]=>[x+nz*u+nx*v,z-nx*u+nz*v]
  for(const u of [-3.68,0,3.68])assert(city.blocked(...at(u,0),.001))
  for(let u=4.3;u<=7.03;u+=.1){
   assert(!city.blocked(...at(u,0),.37))
   assert(!city.onRoad(...at(u,0),.25))
  }
  for(const v of [-w/2-.3,w/2+.3])for(let u=-3.7;u<=3.7;u+=.1)
   assert(!city.blocked(...at(u,v),.12))
  for(let i=Math.round(x*2)-18;i<=Math.round(x*2)+18;i++)
   for(let j=Math.round(z*2)-18;j<=Math.round(z*2)+18;j++){
    const cell=i-data.readInt16LE(8)*2+width*(j-data.readInt16LE(10)*2)
    assert.equal(grid[cell]===0,city.blocked(i/2,j/2,.505),'stale walking map at '+i/2+', '+j/2)
   }
 }
})
