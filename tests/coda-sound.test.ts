import test from 'node:test'
import assert from 'node:assert/strict'
import {Mixer} from '../src/sound'
import {cues,passage} from '../src/coda'
import {defaults} from '../src/state'
import type {Game} from '../src/game'

test('end sequence can pause, mute, resume from its exact playhead, and keep effects without score',()=>{
 // Observe AudioContext scheduling. No synthesis or reproduction in this test.
 const g={state:defaults()} as Game
 const m=new Mixer(g)
 type Stamp={name:string;when:number;offset:number;length:number;stop?:number}
 const starts:Stamp[]=[]
 const gain=()=>({connect(){},disconnect(){},gain:{value:0,
  setValueAtTime(){},setTargetAtTime(){},cancelScheduledValues(){},linearRampToValueAtTime(){}}})
 const context={
  currentTime:8,
  createGain:gain,
  createBufferSource(){
   let tag:Stamp
   return {buffer:{id:''},connect(){},disconnect(){},
    start(when:number,offset:number,length:number){
     starts.push(tag={name:this.buffer.id,when,offset,length})
    },
    stop(at:number){tag.stop=at}
   }
  }
 }
 const library=new Map(cues.map(([,id])=>[id,{id,duration:id==='reprise'?24:id==='cane'||id==='crosswalk'?6:id==='shuttle'?18:1}]))
 Object.assign(m,{ctx:context,out:gain(),samples:library,preloaded:true})
 m.film(0)
 assert.equal(starts.length,cues.length)
 const first=starts[0]
 assert.deepEqual(first,{name:'reprise',offset:0,length:24,when:8})
 context.currentTime+=.03;m.film(.03)
 assert.equal(starts.length,cues.length)
 m.pause(true)
 assert(starts.every(s=>s.stop!==undefined))
 starts.length=0
 context.currentTime=50
 m.film(8)
 assert.deepEqual(starts[0],{name:'reprise',offset:8,length:16,when:50})
 const cane=starts.find(s=>s.name==='cane')!
 assert(Math.abs(cane.offset-2.04)<1e-6&&cane.when===50)
 g.state.settings.sound=false
 m.film(8.6)
 assert(starts.every(s=>s.stop!==undefined))
 starts.length=0
 context.currentTime=101
 g.state.settings.music=false;g.state.settings.sound=true
 m.film(21.12)
 assert(!starts.some(s=>s.name==='reprise'))
 assert(starts.some(s=>s.name==='shuttle'&&s.offset>4))
 m.endFilm()
 assert(starts.every(s=>s.stop!==undefined))
})

test('the recording changes what the passenger and driver say at the crossing',()=>{
 assert.equal(passage(2,true),passage(2,false))
 for(const t of [7,11,16])assert.notEqual(passage(t,true)?.[3],passage(t,false)?.[3])
 assert.equal(passage(23,true),passage(23,false))
})
