import test from 'node:test'
import assert from 'node:assert/strict'
import {signal} from '../src/traffic'
import {crossingClock,cuts} from '../src/coda'
import {signalAhead} from '../src/advice'
import {neutral} from '../src/controls'
import {freshGame} from '../tools/driver'

test('stop lamps and the display wait for the last crossing car after a phase change',async()=>{
 const g=await freshGame({kind:2,stage:10,mode:'roam'})
 const west=g.traffic.lanes.find(l=>!l.idx&&l.dir===-1)!
 const stop=west.stops.find(s=>Math.abs(s.j.x+510)<5)!
 const j=stop.j
 g.teleport(g.spawnAt(stop.at+21,3),16)
 const phase=((j.x-185)*.066+180)%30
 g.traffic.time=60-phase+1
 assert.equal(signal(j,g.traffic.time,g.voltage,true),'go')
 const zone=stop.zone!
 zone.side=true
 assert.equal(g.traffic.aspect(j,g.voltage,true),'stop')
 const before=g.car.speed
 const caution=signalAhead(g)!
 assert.equal(caution.name,j.name)
 assert.ok(caution.cross&&caution.stop&&caution.brake)
 assert.ok(Math.abs(caution.meters-(21-g.vehicle.l*.5))<.002)
 assert.equal(g.car.speed,before)
 zone.side=false
 assert.equal(g.traffic.aspect(j,g.voltage,true),'go')
 assert.equal(signalAhead(g)!.stop,false)
 g.traffic.time+=24
 zone.main=true
 assert.equal(g.traffic.aspect(j,g.voltage,false),'stop')
 zone.main=false
 assert.equal(g.traffic.aspect(j,g.voltage,false),'go')
 g.teleport(g.spawnAt(stop.at+21,3),-2)
 assert.equal(signalAhead(g),null)
 g.teleport({x:j.x,z:j.z,yaw:0},11)
 assert.equal(signalAhead(g),null)
})

test('all approach lamps match the active lane state while traffic moves through intersections',async()=>{
 const g=await freshGame({stage:10,mode:'roam'})
 g.teleport(g.spawnAt(-432,2))
 let delayed=0
 for(let n=0;n<2400;n++){
  g.tick(neutral())
  if(n%6!==0)continue
  for(const j of g.city.junctions){
   for(const along of [true,false]){
    const n=g.traffic.pedestrian(j,g.voltage,along)
    assert.equal(g.traffic.pedestrian(j,j.x+1,along),-1)
    if(n>0){
     assert.equal(g.traffic.aspect(j,g.voltage,!along),'stop')
     assert.equal(g.traffic.aspect(j,g.voltage,along),'go')
     assert(Number.isInteger(n)&&n<=31)
    }
   }
  }
  for(const l of g.traffic.lanes)for(const s of l.stops){
   assert.equal(s.state,g.traffic.aspect(s.j,g.voltage,!l.idx))
   if(!s.zone||!(l.idx?s.zone.main:s.zone.side))continue
   assert.equal(s.state,'stop')
   if(signal(s.j,g.traffic.time,g.voltage,!l.idx)==='go')delayed++
  }
 }
 assert.ok(delayed>0)
})


test('at Yeoksam the walking figure outlasts the final step and goes red before departure',()=>{
 let prev=31
 for(let i=0;i<1440;i++){
  const t=i/60,n=crossingClock(t)
  if(t<1.03)assert.equal(n,-1)
  else if(t<cuts[1]||t>=cuts[5])assert.equal(n,0)
  else{
   assert(n>0&&n<=prev)
   prev=n
  }
 }
})
