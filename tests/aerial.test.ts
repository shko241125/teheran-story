import test from 'node:test'
import assert from 'node:assert/strict'
import {city} from '../tools/driver'
import {AerialLens} from '../src/aerial'
import {stationAccess} from '../src/content'
import {dist} from '../src/math'
import {Chart} from '../src/ui/chart'
import {stations} from '../src/ui/map'

test('terrain taps recover the same street coordinates at every station, pitch and heading',()=>{
 for(const station of stationAccess){
  const lens=new AerialLens(city,station,390,844)
  for(let i=0;i<8;i++){
   lens.rotate(Math.PI/4)
   for(let j=0;j<2;j++){
    lens.pitch()
    for(const offset of [-58,0,73]){
     const target={x:station.x+offset,z:station.z+offset*.5}
     const {x,y,visible}=lens.project(target)
     assert.ok(visible)
     const hit=lens.groundAt(x,y)
     assert.ok(hit&&dist(hit,target)<.03)
    }
   }
  }
 }
})

test('overview reframes the three stations when the device changes orientation',()=>{
 const lens=new AerialLens(city,stationAccess[0],1024,768)
 lens.fit()
 for(const [w,h] of [[320,568],[390,844],[412,839],[568,320],[844,390],[1366,768],[1024,1024]]){
  lens.resize(w,h)
  assert.equal(lens.tilt,0)
  assert.equal(lens.overview,true)
  for(const [x,z] of stations){
   const p=lens.project({x,z})
   assert.ok(p.visible&&p.x>30&&p.x<w-30&&p.y>75&&p.y<h-75)
  }
 }
 lens.visit(stationAccess[1])
 assert.equal(lens.overview,false)
 assert.ok(lens.tilt>0)
})

test('combined pan and pinch follow the midpoint and clamp unsafe zoom and pan',()=>{
 const lens=new AerialLens(city,stationAccess[1],800,510)
 const anchor=lens.groundAt(427,251)!
 lens.drag(427,251,469,284,1.22)
 const p=lens.project(anchor)
 assert.ok(Math.hypot(p.x-469,p.y-284)<1)
 const focus={...lens.focus}
 lens.zoom(100)
 assert.equal(lens.altitude,260)
 lens.zoom(.001)
 assert.equal(lens.altitude,4800)
 assert.ok(dist(focus,lens.focus)<.01)
 lens.move(100000,100000)
 assert.ok(Math.abs(lens.focus.x)<=1760&&Math.abs(lens.focus.z)<=354)
})

test('the aerial map uses the street map station access points and playable boundary',()=>{
 const chart:Chart=Object.assign(Object.create(Chart.prototype),{
  game:{city},draw(){},onSelect(){},zoom:1
 })
 for(const [i,[x,z]] of stations.entries()){
  chart.choose(x,z,1.2)
  assert.deepEqual(chart.selection,stationAccess[i])
 }
 chart.choose(-270,5,1.4)
 assert.ok(chart.selection)
 assert.equal(chart.center,chart.selection)
 chart.choose(0,510,1.4)
 assert.equal(chart.selection,undefined)
})
