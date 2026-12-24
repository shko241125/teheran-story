/** No repositioning. Approach each camera in traffic, park at the HUD
 * pullover, then follow the on-foot route to the terminal and back. */
import assert from 'node:assert/strict'
import {freshGame,drive,walk} from './driver'
import {neutral} from '../src/controls'
import {dist,toPoint} from '../src/math'
import {nearBody} from '../src/traffic'
import {limit} from './cruise'
import {cameraPosition,lookouts,bearing,startingPose} from '../src/lens'
const kind=Number(process.argv[2])||0,wait=Number(process.argv[3])||0
const g=await freshGame({kind,mode:'roam',stage:10})
let impacts=0,contacts=0,label=''
g.sound=e=>{if(e==='impact')impacts++}
for(let n=0;n<60*wait;n++)g.tick(neutral())
g.sideJob('survey')
for(let n=0;n<60*400&&g.challenge;n++){
 const t=g.target!
 const current=[g.nextLookout,t.name,g.walking,g.viewfinder].join(' ')
 if(current!==label||n%1200===0){
  label=current
  console.log(g.time.toFixed(2),current,g.player.x.toFixed(2),g.player.z.toFixed(2),g.route.length,g.prompt?.msg||'-')
 }
 if(g.viewfinder>=0){
  const i=g.viewfinder,view=lookouts[i],origin=cameraPosition(g.city,i)
  assert(!g.recordPhoto(i,startingPose(origin,view),9/16))
  assert(g.recordPhoto(i,{...bearing(origin,view),zoom:[3.8,13.55,5.55][i]},9/16))
  continue
 }
 let f=neutral()
 if(!g.move){
  if(!g.walking){
   if(dist(g.car,t)<6&&g.car.kmh<5)f.tap.add('enter')
   else f=drive(g,t,limit(g),true,t.x<g.car.x+1.5)
  }else{
   if(g.traffic.all.some(v=>nearBody(g.person,v,v.kind,.05)))contacts++
   if(g.canSurvey)f.tap.add('use')
   else if(t.name==='내 차'&&dist(g.person,g.car)<4.3)f.tap.add('enter')
   else{
    const point=g.route.find(([x,z])=>Math.hypot(x-g.person.x,z-g.person.z)>.52)
    f=walk(g,point?toPoint(point):t,.1)
   }
  }
 }
 g.tick(f)
}
console.log('result',kind,wait,g.time.toFixed(2),g.photoCount,impacts,contacts,g.state.badges)
assert.equal(g.challenge,'')
assert.equal(g.photoCount,3)
assert.ok(g.state.badges.includes('skyline'))
