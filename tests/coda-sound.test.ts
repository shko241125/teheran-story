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

test('cabin loop follows the passenger bus without running the parked motor or depending on the music toggle',()=>{
 const state=defaults()
 state.settings.sound=true;state.settings.volume=.68
 const bus={speed:0},ride={riding:false,bus}
 const g={state,driveStarted:true,walking:true,ride,car:{speed:23,slip:5,snap:new Float32Array(32)},chase:{active:false}} as unknown as Game
 const m=new Mixer(g)
 const param=()=>({value:0,setTargetAtTime(n:number){this.value=n}})
 const track=()=>({channel:{gain:param()},track:{playbackRate:param()}})
 const motor=track(),road=track(),air=track(),tire=track(),city=track(),cabin=track()
 const loops=new Map(Object.entries({motor,electric:road,cabin,tire,drive:air,city}))
 const out={gain:param()}
 Object.assign(m,{ctx:{currentTime:1},loops,out})
 const volume=(t:ReturnType<typeof track>)=>t.channel.gain.value
 m.sync(true)
 const outdoor=volume(city)
 assert.equal(volume(cabin),0)
 ride.riding=true;m.sync(true)
 assert(volume(city)<outdoor&&volume(cabin)>0)
 const parked=volume(cabin),atStop=cabin.track.playbackRate.value
 bus.speed=13;state.settings.music=false
 m.sync(true)
 assert(volume(cabin)>parked&&cabin.track.playbackRate.value>atStop)
 for(const t of [motor,road,tire,air])assert.equal(volume(t),0)
 ride.riding=false;m.sync(true)
 assert.equal(volume(cabin),0)
 assert.equal(volume(city),outdoor)
 state.settings.sound=false;m.sync(true)
 assert.equal(out.gain.value,0)
})
