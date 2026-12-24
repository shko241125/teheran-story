import assert from 'node:assert/strict'
import test from 'node:test'
import {crossings,signs,distanceToRim,drivingLimit} from '../src/limits'
import {extent,dist} from '../src/math'
import {neutral} from '../src/controls'
import {city,freshGame} from '../tools/driver'

test('boundary markers follow through roads at both round caps and both edges',()=>{
 const raw=crossings(city.data.roads)
 assert.equal(raw.length,106)
 const nodes=signs(raw)
 assert.equal(nodes.length,100)
 assert.equal(nodes.filter(p=>p.road.c<=1).length,12)
 for(const p of raw){
  assert.ok(Math.abs(extent(p.x,p.z)-300)<.019)
  assert.ok(p.span>=p.road.w-.01&&p.span<=p.road.w*1.856)
  assert.ok(extent(p.x-Math.sin(p.angle),p.z+Math.cos(p.angle))<299.1)
  assert.ok(nodes.some(q=>dist(p,q)<(p.span+q.span)*.5+1.37))
 }
 for(let i=0;i<nodes.length;i++)for(const p of nodes.slice(i+1)){
  const q=nodes[i]
  assert.ok(dist(p,q)>=(p.span+q.span)*.5+1.37)
 }
})
test('turning to face the city and moving along the edge clear the service limit cue',()=>{
 assert.equal(distanceToRim({x:1450,z:0},1,0,260),Infinity)
 for(const [x,z,yaw] of [[-1373,0,Math.PI/2],[1682,0,-Math.PI/2],[0,260,Math.PI],[471,-260,0]]){
  assert.ok(Math.abs(drivingLimit({x,z,yaw},100)-40)<.003)
  assert.equal(drivingLimit({x,z,yaw:yaw+Math.PI},80),Infinity)
  assert.equal(drivingLimit({x,z,yaw:yaw+Math.PI*.5},80),Infinity)
  assert.equal(drivingLimit({x,z,yaw},35),Infinity)
 }
})
test('a driver braking half a second after the signal can stop each car short of either end',async()=>{
 for(const kind of [0,1,2]){
  const g=await freshGame({mode:'roam',kind})
  g.driveStarted=true
  g.traffic.all=[]
  for(const west of [true,false]){
   g.teleport(g.spawnAt(west?-1178:1486,2,west),[40,49,32][kind])
   const f=neutral();f.throttle=1
   let mark=0
   for(let tick=1;tick<=780;tick++){
    const hint=g.approach
    if(!mark&&hint?.boundary&&hint.brake)mark=tick
    if(mark&&tick>=mark+30){f.throttle=0;f.brake=1}
    g.tick(f)
    assert.equal(g.shake,0)
    if(mark&&g.car.kmh===0)break
   }
   const room=300-extent(g.car.x,g.car.z)-g.vehicle.l*.5
   assert.ok(mark>0&&room>1.6&&room<14)
   assert.equal(g.car.kmh,0)
   g.teleport(g.spawnAt(g.car.x,2,!west),4)
   assert.equal(g.approach,null)
  }
 }
})
