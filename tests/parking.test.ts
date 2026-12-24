import test from 'node:test'
import assert from 'node:assert/strict'
import {parks} from '../src/content'
import {parkingPosition,sweptPaths} from '../src/parking'
import {freshGame} from '../tools/driver'
import {neutral} from '../src/controls'

test('bay-local signs match the driver on both sides and when facing backward',()=>{
 parks.forEach((bay,i)=>{
  for(const reversed of [true,false]){
   const q={...bay,yaw:bay.yaw+(reversed?Math.PI:0)}
   const near=parkingPosition(q,i)
   assert.equal(near.ready,true)
   q.x-=bay.side*3
   const miss=parkingPosition(q,i)
   assert.equal(miss.ready,false)
   assert.ok(miss.tip.includes(reversed?'뒤로':'앞으로'))
   q.x=bay.x;q.z+=bay.side
   const outer=parkingPosition(q,i)
   assert.equal(outer.ready,false)
   assert.ok(outer.tip.includes(reversed?'오른쪽':'왼쪽'))
  }
 })
})
test('the steering aid bends both projected traces without steering the car',()=>{
 const near=parkingPosition(parks[0],0)
 for(const direction of [false,true])for(const kind of [0,1,2]){
  const [left,right]=sweptPaths(near,0,kind,direction)
  assert.ok(left[0]<0&&right[0]>0)
  assert.equal(left.at(-2),left[0])
  assert.ok(direction?left.at(-1)!>0:left.at(-1)!<0)
  const curves=sweptPaths(near,-.4,kind,direction)
  assert.ok(curves[0].at(-2)!>1.2)
  assert.ok(curves[1].at(-2)!>1.2)
 }
})
test('the hold must be continuous, and exiting cancels a hold',async()=>{
 const g=await freshGame({mode:'roam'})
 g.sideJob('park',0)
 g.teleport(parks[0])
 const f=neutral();f.brake=1
 for(let i=0;i<75;i++)g.tick(f)
 assert.ok(g.gateTime>1)
 f.tap.add('enter');g.tick(f)
 assert.equal(g.gateTime,0)
 assert.equal(g.challenge,'park')
})
