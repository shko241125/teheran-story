/** Run on the actual road mesh and traffic. No time or position skips. */
import {freshGame,drive} from './driver'
import {neutral,type Tap} from '../src/controls'
import {dist} from '../src/math'
import assert from 'node:assert/strict'
const jobs=process.argv.slice(2).map(Number)
for(const kind of jobs.length?jobs:[0,1,2]){
 const g=await freshGame({mode:'roam',stage:10,kind}),d=g.dawn
 const tap=(k:Tap)=>{const f=neutral();f.tap.add(k);g.tick(f)}
 const wait=(n:number)=>{for(let i=0;i<n;i++)g.tick(neutral())}
 d.beginDelivery(g)
 const v=d.delivery!
 let stopped=0
 for(let i=0;i<60*390&&d.road;i++){
  const t=v.target,goal=v.goal(g),dd=goal.x-g.car.x
  if(v.parked(g)&&g.car.kmh<=5){tap('enter');wait(80);break}
  const x=g.car.x
  const lane=x> -880?2:3
  const target=t&&(x-t.x<113)?(t.low+t.high)/7.2:12.3
  const input=drive(g,{x:goal.x,z:g.city.lane(goal.x,lane)},target,!t)
  if(i%60===0&&process.env.TRACE)console.log(i/60,Math.round(x),g.car.kmh,Math.round(g.car.z),v.hits)
  stopped=g.car.kmh<2?stopped+1:0
  if(stopped>480||dd>20)break
  g.tick(input)
 }
 const result={kind,seconds:+v.seconds.toFixed(1),x:Math.round(g.car.x),stamps:v.stamps,hits:v.hits,left:Math.round(d.balance*100),phase:d.phase}
 console.log(result)
 assert.equal(d.phase,'carry')
 tap('route')
 for(let i=0;i<1500&&d.auto;i++)g.tick(neutral())
 console.log('walk',g.time.toFixed(1),dist(g.player,g.passenger).toFixed(2),d.close(g),d.balance.toFixed(3))
 assert(d.close(g));tap('use');wait(642)
 assert.equal(String(d.phase),'toast');tap((['wing','shop','bell'] as Tap[])[kind])
 assert.equal(d.delivery?.choice,kind)
 assert(g.state.badges.includes('cups'))
 console.log('PASS',kind,g.state.coffeeBest,g.state.badges)
}
