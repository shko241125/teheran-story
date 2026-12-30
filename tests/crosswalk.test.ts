import test from 'node:test'
import assert from 'node:assert/strict'
import {city,freshGame} from '../tools/driver'
import {FootTraffic,Traffic} from '../src/traffic'
import {walkways} from '../src/crosswalk'
import {dist} from '../src/math'
import {neutral} from '../src/controls'
import {avenueState,guideState,fittingView} from '../src/fitting'
import {defaults} from '../src/state'
import {expressionAt} from '../src/field-talk'

test('Opposing walkers pass on separate sides and a stationary person can be overtaken',()=>{
 for(const walking of [true,false]){
  const crowd=new FootTraffic(city)
  crowd.people.length=0
  const spawn=(x:number,walk:boolean)=>crowd.add({x,z:city.center(x)+21},1,walk)
  const a=spawn(1346,true),b=spawn(1354,walking)
  a.speed=b.speed=1.41;a.dir=1;b.dir=-1
  let minimum=Infinity
  for(let i=0;i<(walking?320:540);i++){
   const before={x:a.x,z:a.z}
   crowd.step(1/60,{x:1350,z:0})
   minimum=Math.min(minimum,dist(a,b))
   assert.ok(dist(before,a)<.033&&!city.blocked(a.x,a.z,.32)&&!city.onRoad(a.x,a.z,.3))
  }
  assert.ok(minimum>.77&&a.x>b.x+2)
  assert.equal(a.dir,1)
  if(!walking)assert.equal(b.x,1354)
 }
})
test('All painted avenue crossings have at least one clear walking path',()=>{
 const routes=walkways(city)
 assert.equal(new Set(routes.map(r=>r.j.id)).size,city.junctions.length)
 assert.equal(routes.length,15)
 for(const r of routes)for(const x of r.lanes){
  assert.ok(Math.abs(x-r.x)<2.2)
  for(let i=-36;i<=36;i++)assert.ok(!city.blocked(x,r.z+i*.5,.35))
 }
})
test('A pedestrian phase never flashes green before clearance, jumps upward or restarts in the tail of a cycle',()=>{
 const t=new Traffic(city)
 const road=walkways(city)[0],j=road.j
 // A car finishing a turn keeps the pedestrian signal red.
 // Flush intersection occupancy left by the constructor's traffic warm-up.
 t.lanes.length=0
 t.advance(.01,-9999)
 const car=t.all[0]
 t.all.length=1
 Object.assign(car,{x:road.x,z:road.z,idx:0,speed:3})
 let last=0,starts=0
 for(let k=0;k<700;k++){
  t.time=k/10
  if(k===300)t.all.length=0
  t.beginWalk(j,-9999,road.x,road.z)
  const light=t.pedestrian(j,-9999,false)
  if(k<300)assert.equal(light,0)
  if(light){
   if(!last){starts++;assert.equal(light,27)}
   else assert.ok(light<=last)
   assert.equal(t.aspect(j,-9999,true),'stop')
  }
  last=light
 }
 assert.equal(starts,1)
})
test('A red or dark head holds the queue, then a protected green allows both walkers to finish',async()=>{
 assert.equal(fittingView('crosswalk'),'crosswalk')
 const g=await freshGame(avenueState(defaults().settings,'crosswalk'))
 const walkers=g.people.people.filter(p=>p.journey&&Math.abs(p.x+1041)<3)
 assert.equal(walkers.length,2)
 const j=walkers[0].journey!.road.j
 const initial=walkers.map(p=>p.z)
 assert.ok(g.walking&&g.traffic.pedestrian(j,g.voltage,false)===0)
 const input=neutral()
 for(let i=0;i<45;i++)g.tick(input)
 assert.deepEqual(walkers.map(p=>p.z),initial)
 let joined=0,arrived=0
 for(let i=0;i<2300;i++){
  const state=walkers.map(p=>p.journey!.leg)
  g.tick(input)
  assert.ok(dist(walkers[0],walkers[1])>1.15)
  for(const [k,p] of walkers.entries()){
   if(p.journey!.leg==='cross'){
    if(state[k]!==p.journey!.leg){
     joined++
     assert.ok(g.traffic.pedestrian(j,g.voltage,false)>0)
     assert.equal(g.traffic.beginWalk(j,j.x+1,p.x,j.z),false)
    }
    assert.equal(g.traffic.aspect(j,g.voltage,true),'stop')
    for(const car of g.traffic.all)if(!car.idx&&Math.abs(car.z-p.z)<1.5)
     assert.ok(Math.abs(car.x-p.x)>(car.transit?5.7:2.5))
   }
   if(state[k]==='cross'&&p.journey!.leg==='exit'){
    arrived++
    assert.ok(Math.abs(initial[k]-p.z)>35)
   }
  }
  if(arrived===2)break
 }
 assert.deepEqual([joined,arrived],[2,2])
})
test('Field dialogue follows the repair, yields to the player and cannot loop after success',async()=>{
 const g=await freshGame(guideState(defaults().settings)),talk=g.fieldTalk
 const input=neutral()
 g.tick(input)
 const line=()=>talk.current
 assert.equal(line()?.job.look,'station')
 assert.ok(expressionAt(talk,'station',g.time+.29,false)[0]>0)
 for(let i=0;i<180;i++)g.tick(input)
 assert.ok(line()?.reply)
 assert.equal(expressionAt(talk,'station',g.time,false)[0],0)
 input.tap.add('use');g.tick(input);input.tap.clear()
 assert.ok(g.fixing)
 assert.equal(line()?.gesture,'head_nod_yes')
 for(let i=0;i<150;i++)g.tick(input)
 assert.ok(line()?.success)
 assert.equal(line()?.gesture,'salute')
 assert.deepEqual(expressionAt(talk,'station',g.time,true),[0,0,0,0])
 for(let i=0;i<230;i++)g.tick(input)
 assert.equal(line(),undefined)
})
