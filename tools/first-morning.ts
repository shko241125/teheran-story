/** Drive the morning episode using the normalized player inputs only.
 * RESUME checks a saved and rehydrated session at each requested beat. */
import assert from 'node:assert/strict'
import {freshGame,walk} from './driver'
import {neutral} from '../src/controls'
import {dist,toPoint} from '../src/math'
import {copyState} from '../src/state'
import {centre} from '../src/daybreak'
import {writeFileSync} from 'node:fs'
let g=await freshGame({mode:'roam',stage:10,badges:['clear']})
let delay=+(process.env.DELAY||0),manual=!!process.env.BYHAND,early=+(process.env.EARLY||0)
let misses=+(process.env.MISSES||0)
for(let i=0;i<delay*60;i++)g.traffic.advance(1/60,g.voltage)
assert(g.dawn.start(g))
let last='',stall=0,oldx=0,check=new Set<string>(),restore=process.env.RESUME?.split(',')||[], log:any[]=[]
let s=0
for(;s<60*330;s++){
 let f=neutral(),d=g.dawn,r=g.ride,p=g.person
 let mode=d.line?r.phase+'-'+(d.cursor+(d.take>0?.5:0)):d.phase
 if(last!==mode||s%600===0){
  console.log((s/60).toFixed(2),mode,p.x.toFixed(1),p.z.toFixed(1),JSON.stringify(d.scores),d.gap.toFixed(2),d.balance.toFixed(2),d.auto,r.here,r.bus?.speed.toFixed(2))
  last=mode
 }
 if(d.phase==='post'||!d.active)break
 if(restore.includes(mode)&&!check.has(mode)&&d.elapsed>.6){
  check.add(mode)
  g.save()
  let state=copyState(g.state)
  assert(state.dawn, 'Invalid save '+mode)
  const before={...g.person}
  g=await freshGame(state)
  console.log('resumed',mode,g.dawn.phase,dist(before,g.person).toFixed(3))
  continue
 }
 if(d.line&&r.seated&&d.cursor<3&&d.cursor>=misses&&d.sampleNow&&d.gap<=centre+early)f.tap.add('use')
 if(d.buffer&&Math.abs(d.aim-d.marker)<.01)f.tap.add('use')
 if(d.walking){
  const t=d.objective(g)!
  if(dist(p,t)<1.73&&d.close(g))f.tap.add('use')
  else if(manual){
   const q=g.route.slice(1).find(e=>dist(p,toPoint(e))>.98)
   f=walk(g,q?toPoint(q):t,.45)
   if(!process.env.DASH&&d.carrying)f.sprint=false
  }else if(!d.auto)f.tap.add('route')
  if(Math.abs(p.x-oldx)<.0001)stall++
  else stall=0
  oldx=p.x
  if(stall>194){console.log('stuck',g.route,p,g.camYaw);break}
 }
 if(d.phase==='edit'&&d.elapsed>1)f.tap.add('use')
 if(d.recording&&s%30===0)console.log('take',d.cursor,d.elapsed.toFixed(2),d.gap.toFixed(1))
 if(process.env.TRACE&&(!d.line||d.locked)&&s%6===0)log.push([s/60,mode,p.x,p.z,p.yaw,d.gap,d.elapsed,d.balance,d.drift])
 g.tick(f)
}
if(process.env.TRACE)writeFileSync(process.env.TRACE,JSON.stringify(log))
console.log('done',g.dawn.phase,s/60,g.state.badges,g.dawn.balance)
assert.equal(g.dawn.phase,'post')
assert(g.state.badges.includes('morning'))
assert.deepEqual([...check].sort(),[...new Set(restore)].sort())
assert.deepEqual(g.state.postcards,[0])
