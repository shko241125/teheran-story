import assert from 'node:assert/strict'
import test from 'node:test'
import {freshGame,city} from '../tools/driver'
import {replyDriver} from '../tools/reply-driver'
import {copyState,defaults} from '../src/state'
import {Reply,receiver,bestReceiver,stations,validity,threshold} from '../src/reply'
import {mastOffset} from '../src/content'
import {Pursuit} from '../src/pursuit'
import {neutral} from '../src/controls'
import type {TrafficCar} from '../src/traffic'
import {finale} from '../src/ui/panels'

test('every repeater has a solid base off the carriageway, leaving all westbound lanes and the refuge open',()=>{
 for(const [id,{x}] of stations.entries()){
  assert(city.data.refuges.some(([a,b])=>x>a+2&&x<b-2))
  const z=city.center(x)-mastOffset
  assert(city.blocked(x,z,.06))
  assert(!city.onRoad(x,z,.42))
  assert(!city.blocked(x,city.center(x),1.17))
  assert(!city.data.trees.some(([a,b])=>Math.hypot(x-a,z-b)<2.5))
  for(let i=0;i<=3;i++){
   const p=receiver(city,id,i)
   assert.equal(p.z,city.lane(x,i))
   assert(!city.blocked(x,p.z,1.2))
  }
  // The default loop changes when all eleven metres of a stopped bus
  // occupy that lane. A vehicle flowing east does not influence it.
  const loop=receiver(city,id)
  const car={x:x+87,z:city.lane(x+87,2),speed:17}
  const bus={...loop,x:x+11,speed:0,idx:0,direction:-1,kind:3} as TrafficCar
  assert.notEqual(bestReceiver(city,id,car,[bus]).lane,loop.lane)
  assert.equal(bestReceiver(city,id,car,[{...bus,direction:1}]).lane,loop.lane)
 }
})
test('copying requires a live reading and permits only one reply under a single deadline',()=>{
 const q=new Pursuit(),a={x:-111,z:city.lane(-111,2),speed:16,yaw:Math.PI/2}
 const r=new Reply()
 assert(!r.copy(q,.75,a,city))
 q.start(a,city)
 q.time=13
 assert(!r.copy(q,threshold-.001,a,city))
 q.inSight=false
 assert(!r.copy(q,threshold,a,city))
 q.inSight=true
 assert(r.copy(q,threshold,a,city))
 const first=r.target!
 assert(first&&q.acknowledge>0&&!q.alert)
 assert(!r.copy(q,1,a,city))
 const from={x:first.x+.22,z:first.z+3.1}
 const to={...from,x:first.x-.22,speed:18}
 assert.equal(r.step(city,14,to,{...from,speed:18}),'')
 assert.equal(r.step(city,15,from,to),'lane')
 assert.equal(r.target!.index,first.index+1)
 assert.equal(r.remaining,validity-2)
 assert.equal(r.feedback(15.22),'차선 이탈 · 다음 지점')
 assert.equal(r.feedback(17.45),'')
 assert.equal(r.step(city,13+validity,from,to),'expired')
 assert.equal(r.target,null)
 assert.equal(r.feedback(13+validity+1),'시간 초과 · 반송 종료')
 assert(!r.copy(q,.62,a,city))
})
test('a directional transmission at exactly 30 or 78 km/h counts at the centre crossing',()=>{
 for(const k of [29.98,30,78,78.01]){
  const r=new Reply()
  const p=r.target=receiver(city,1)
  const a={x:p.x+.21,z:p.z+2.67}
  const b={x:p.x-.21,z:p.z+2.31,speed:k/3.6}
  assert.equal(r.step(city,1,a,b),k<30?'slow':k>78?'speed':'done')
 }
})
test('the third route has an independent practice record and a replayable story branch',async()=>{
 const g=await freshGame({stage:5,choice:'avenue',sync:3,elapsed:41})
 for(const practice of [true,false]){
  if(practice)g.sideJob('drill',2)
  else{
   g.mode(true)
   assert.equal(g.state.choice,'avenue')
   for(const expected of ['side','reply']){
    const frame=neutral();frame.tap.add('route');g.tick(frame)
    assert.equal(g.state.choice,expected)
   }
  }
  const {input}=replyDriver(g)
  let resumed=false
  for(let i=0;i<60*43&&!g.page&&g.state.stage!==7;i++){
   g.tick(input())
   if(g.canListen&&g.escapeChoice==='reply'&&!g.receiver){assert.equal(g.target,null);assert.equal(g.route.length,0)}
   if(!g.receiver||resumed)continue
   assert.equal(g.target,g.receiver)
   assert.equal(g.route.at(-1)?.[0],g.receiver.x)
   g.save()
   const restart=await freshGame(copyState(g.state))
   assert(!restart.chase.active&&!restart.reply.spent)
   assert.equal(restart.training,practice)
   assert.equal(restart.escapeChoice,'reply')
   resumed=true
  }
  assert(resumed)
  if(practice){
   assert.equal(g.page,'ending');assert.equal(g.drillOutcome,'reply')
   assert.equal(g.state.elapsed,41)
   assert.equal(g.state.replyBest,g.drillTotal)
   assert.deepEqual(g.state.practiceBest,[0,0])
   assert(!g.state.received.includes('copy')&&!g.state.badges.includes('escape'))
   assert(finale(g).includes('명령 반송'))
  }else{
   assert.equal(g.state.stage,7)
   assert(g.state.received.includes('copy')&&g.state.received.includes('branchReply'))
   assert.equal(g.state.badges.filter(b=>b==='reply').length,1)
   const s=copyState(g.state)
   assert.equal(s.routeWin,'reply')
   assert.equal(s.replyBest,g.state.replyBest)
   g.setStage(10)
   assert(finale(g).includes('수신 시각'))
  }
 }
})
test('invalid or old saves default to the original two training times with no reply record',()=>{
 const s=copyState({...defaults(),choice:'<unsafe>',practice:2,practiceBest:[12.4,19],replyBest:Infinity})
 assert.equal(s.choice,'avenue');assert.equal(s.practice,'avenue')
 assert.deepEqual(s.practiceBest,[12.4,19]);assert.equal(s.replyBest,0)
})
