/** A continuous test through all seven city gates with live traffic. */
import assert from 'node:assert/strict'
import {freshGame} from './driver'
import {RaceDriver} from './race-driver'
import {copyState} from '../src/state'

const g=await freshGame({kind:1,mode:'roam',stage:10})
const pilot=new RaceDriver()
g.sideJob('sprint')
let peak=0,opened=0,stowed=0,confirmed=0
for(let i=0;i<60*220&&g.challenge;i++){
 const test=g.trial.air
 pilot.cap=g.goal>=3&&test.open&&!test.closed?11.6:29.5
 g.tick(pilot.action(g))
 peak=Math.max(peak,g.car.kmh)
 if(test.open&&!opened)opened=g.timer
 if(test.closed&&!stowed)stowed=g.timer
 if(test.verified&&!confirmed)confirmed=g.timer
}
console.log({goal:g.goal,peak,opened,stowed,confirmed,impacts:g.trial.impacts,time:g.timer,badges:g.state.badges})
assert.equal(g.goal,7)
assert(opened>0&&stowed>opened&&confirmed>stowed)
const saved=copyState(JSON.parse(JSON.stringify(g.state)))
assert(saved.badges.includes('aero'))
assert.equal(saved.pace?.kind,1)
assert.equal(saved.pace?.splits.length,7)
