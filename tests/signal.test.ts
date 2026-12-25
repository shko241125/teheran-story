import assert from 'node:assert/strict'
import test from 'node:test'
import {neutral,type Tap} from '../src/controls'
import {readMorning,type MorningSave} from '../src/daybreak'
import type {Game} from '../src/game'
import {choices,invitation,padKeys,readSignal,Signal,tokens} from '../src/signal'
import {copyState,defaults,Save,type Progress} from '../src/state'
import {freshGame} from '../tools/driver'

const roam=()=>({...defaults(),mode:'roam' as const,stage:10})
const card=():MorningSave=>({
 phase:'post',elapsed:0,clock:180,walkTime:85,cursor:3,scores:[3,2,1],take:0,
 index:2,order:4,balance:.96,manual:true
})
const tap=(g:Game,key:Tap)=>{
 const f=neutral()
 f.tap.add(key)
 g.tick(f)
}
const advance=(g:Game,n:number)=>{
 const f=neutral()
 for(let i=0;i<n;i++)g.tick(f)
}
async function resume(g:Game){
 g.save()
 return freshGame(copyState(JSON.parse(JSON.stringify(g.state))))
}

// Read visible cues as a player would. Each fresh cue also has to select
// the corresponding recorded sound, even with a slower assisted playback.
function hear(g:Game){
 const s=g.dawn.signal!
 assert.equal(s.stage,'listen')
 const cues:number[]=[]
 let previous=-1
 const f=neutral()
 for(let i=0;i<510&&s.stage==='listen';i++){
  g.tick(f)
  if(s.focus>=0&&s.focus!==previous){
   cues.push(s.focus)
   assert.equal(s.tape?.id,s.focus)
   assert.equal(s.tape?.stage,'signal')
  }
  previous=s.focus
 }
 assert(s.ready)
 assert.deepEqual(cues,s.row)
 return cues
}
function finishRows(g:Game){
 const s=g.dawn.signal!
 for(let n=s.round;n<3;n++){
  const cues=hear(g)
  assert.equal(s.round,n)
  assert.equal(s.assistance,0)
  assert.equal(s.hint,-1)
  for(const cue of cues)tap(g,padKeys[cue])
  assert.equal(s.stage,'found')
  assert.equal(s.found,n+1)
  assert(s.line[1].includes(tokens[n]))
  tap(g,'use')
  assert.equal(s.stage,'found','the last pad cannot skip the confirmation')
  advance(g,29);tap(g,'use')
 }
 assert.equal(s.stage,'invite')
}

test('seeded rows use three distinct opening cues, with no repeats across boundaries',()=>{
 for(const seed of [...Array.from({length:128},(_,i)=>i),0x7fffffff]){
  const rows=invitation(seed),flat=rows.flat()
  assert.deepEqual(rows,invitation(seed))
  assert.deepEqual(rows.map(row=>row.length),[3,4,5])
  for(const row of rows)assert.deepEqual([...row.slice(0,3)].sort(),[0,1,2])
  assert(flat.every((cue,i)=>cue!==flat[i-1]))
 }
})

test('invalid stages, completion counts, counters, scores, and unrelated saves cannot resume a signal',async()=>{
 const signal=new Signal(217).snapshot()
 const base={...card(),phase:'signal',signal,scores:[0,0,0]}
 assert.deepEqual(readSignal(signal),signal)
 for(const patch of [
  {stage:'constructor'},{seed:NaN},{seed:-1},{seed:0x80000000},{round:-1},{round:3},
  {filled:-1},{filled:1},{stage:'input',filled:3},{stage:'listen',round:2,filled:6},
  {stage:'found',filled:2},{stage:'reply',round:1,filled:4},{stage:'invite',round:2,filled:4},
  {stage:'done',round:0,filled:3},{choice:3},{choice:.5},{time:Infinity},{time:-.001},
  {assistance:3},{assistance:-1},{wrong:'1'},{wrong:1000},{extra:1.1},{extra:1000},
  {returnToCard:'false'},{returnToCard:1},{returnToCard:null},{assistance:2,wrong:0,extra:0},
  {stage:'input',assistance:2,wrong:1,extra:0},{stage:'input',assistance:1,wrong:0,extra:0}
 ]){
  const bad={...signal,...patch}
  assert.equal(readSignal(bad),undefined)
  assert.equal(readMorning({...base,signal:bad}),undefined)
 }
 assert.equal(readMorning({...base,signal:undefined}),undefined)
 assert.equal(readMorning({...card(),signal}),undefined)
 assert.equal(readMorning({...base,signal:{...signal,returnToCard:true}}),undefined)
 assert.equal(copyState({...roam(),dawn:base,stage:4}).dawn,undefined)
 assert.equal(copyState({...roam(),dawn:base,activity:'chips'}).dawn,undefined)
 assert.equal(copyState({...roam(),promises:[1,2]}).promises,undefined)
 assert.deepEqual(copyState({...roam(),badges:['promise'],promises:[2,0,0,3,'1',-1]}).promises,[2,0])
 const g=await freshGame()
 assert.equal(g.dawn.beginSignal(g),false)
 assert(!g.dawn.active&&!g.state.dawn)
})

test('replay preserves correct inputs, slows playback and restores hints in the isolated signal save',async()=>{
 const kv=new Map<string,string>()
 const before=Object.getOwnPropertyDescriptor(globalThis,'localStorage')
 const storage={
  getItem:(k:string)=>kv.get(k)??null,
  setItem:(k:string,v:string)=>kv.set(k,v),
  removeItem:(k:string)=>kv.delete(k)
 }
 try{
  Object.defineProperty(globalThis,'localStorage',{value:storage,configurable:true})
  new Save().write({...defaults(),stage:3,badges:['field']})
  new Save(true).write({...roam(),dawn:card(),badges:['morning'],firstOrder:4})
  const slot=new Save('signal')
  assert.equal((await slot.read()).stage,0)
  const g=await freshGame(roam())
  g.record=data=>slot.write(data)
  assert(g.dawn.beginSignal(g,true,217))
  assert.equal(g.dawn.signal!.returnToCard,false)
  tap(g,'use');tap(g,'bell')
  assert.equal(g.dawn.signal!.filled,0)
  const row=hear(g),s=g.dawn.signal!
  const initial=s.speed
  tap(g,padKeys[row[0]])
  tap(g,padKeys[(row[1]+1)%3])
  assert(s.miss&&s.wrong===1&&s.filled===1&&s.hint===-1)
  tap(g,'route')
  assert.equal(s.extra,1)
  assert(s.speed>initial)
  advance(g,60)
  assert(s.tape)
  g.save()
  const h=await freshGame(await new Save('signal').read())
  h.record=data=>slot.write(data)
  const r=h.dawn.signal!
  assert.equal(r.time,0,'rejoin at the beginning of the interrupted recording')
  assert.deepEqual(hear(h),row)
  assert.equal(r.filled,1)
  assert.equal(r.hint,row[1])
  tap(h,padKeys[row[1]])
  const j=await freshGame(await new Save('signal').read())
  j.record=data=>slot.write(data)
  const next=j.dawn.signal!
  assert.equal(next.hint,row[2])
  assert(next.wrong===1&&next.extra===1&&next.filled===2)
  tap(j,padKeys[next.hint])
  advance(j,166)
  finishRows(j)
  tap(j,'shop')
  assert(!j.state.badges.includes('promise'))
  tap(j,'use')
  assert.equal(next.stage,'done')
  assert.deepEqual(j.state.promises,[1])
  assert(j.state.badges.includes('promise')&&!j.state.badges.includes('perfectEar'))
  const done=await freshGame(await new Save('signal').read())
  assert.equal(done.dawn.signal!.stage,'done')
  assert.deepEqual(done.state.promises,[1])
  tap(done,'route')
  const again=done.dawn.signal!
  assert.equal(again.stage,'intro')
  assert(again.filled===0&&again.extra===0&&again.wrong===0&&again.assistance===0)
  assert(!again.returnToCard)
  tap(done,'enter')
  assert(!done.dawn.active&&!done.walking&&!done.state.dawn)
  assert.deepEqual(done.state.promises,[1])
  const main=await new Save().read(),morning=await new Save(true).read()
  assert.equal(main.stage,3)
  assert.deepEqual(main.badges,['field'])
  assert.deepEqual(morning.dawn,card())
  assert(!main.promises&&!morning.promises)
 }finally{
  if(before)Object.defineProperty(globalThis,'localStorage',before)
  else Reflect.deleteProperty(globalThis,'localStorage')
 }
})

test('the story postcard opens all three replies and preserves its recording on restart or return',async()=>{
 const g=await freshGame({...roam(),dawn:{...card(),phase:'play',elapsed:11.99},badges:['clear']})
 advance(g,1)
 assert.equal(g.dawn.phase,'post')
 assert.deepEqual(g.state.postcards,[4])
 tap(g,'camera')
 assert(g.dawn.signal!.returnToCard)
 tap(g,'use')
 finishRows(g)
 const ends=new Set<string>()
 for(let i=0;i<choices.length;i++){
  const h=await resume(g)
  tap(h,padKeys[i])
  const s=h.dawn.signal!
  assert.equal(s.choice,i)
  assert.deepEqual(s.line,['이솔',choices[i][1]])
  advance(h,162)
  assert.deepEqual(s.line,['민서',choices[i][2]])
  const j=await resume(h)
  assert.equal(j.dawn.signal!.choice,i)
  advance(j,171)
  assert.equal(j.dawn.signal!.line[1],choices[i][3])
  if(i===0)advance(j,205)
  else tap(j,'use')
  assert.equal(j.dawn.signal!.stage,'done')
  ends.add(j.dawn.signal!.line[1])
  assert.deepEqual(j.state.promises,[i])
  for(const badge of ['morning','promise','perfectEar'])assert.equal(j.state.badges.filter(v=>v===badge).length,1)
  tap(j,'route')
  assert(j.dawn.signal!.returnToCard)
  assert.equal(j.dawn.signal!.stage,'intro')
  tap(j,'enter')
  assert.equal(j.dawn.phase,'post')
  assert(!j.dawn.signal)
  assert.deepEqual(j.dawn.scores,card().scores)
  assert.equal(j.dawn.order,4)
  const k=await resume(j)
  assert.equal(k.dawn.phase,'post')
  assert.deepEqual(k.state.promises,[i])
  tap(k,'enter')
  assert(!k.dawn.active&&!k.walking)
  assert.deepEqual(k.state.postcards,[4])
 }
 assert.equal(ends.size,3)
})

test('the album deduplicates replies and either a replay or a miss disqualifies a perfect run',async()=>{
 let state:Progress=roam()
 for(const [choice,wrong,extra] of [[1,0,1],[2,1,0],[1,1,1],[0,0,0]]){
  // Re-enter just before the last line. The save contains only awards
  // and replies actually granted on earlier completions.
  const signal={...new Signal(217).snapshot(),choice,wrong,extra,stage:'reply',round:2,filled:5,time:8.794}
  const g=await freshGame(copyState({...state,dawn:{...card(),phase:'signal',signal,scores:[0,0,0]}}))
  advance(g,1)
  assert.equal(g.dawn.signal!.stage,'done')
  assert.equal(g.state.badges.includes('perfectEar'),!wrong&&!extra)
  state=copyState(g.state)
 }
 assert.deepEqual(state.promises,[1,2,0])
 assert.deepEqual(state.badges.filter(k=>k==='promise'||k==='perfectEar'),['promise','perfectEar'])
})

test('a newer IndexedDB backup restores the signal slot after an older or damaged local mirror',async()=>{
 // Emulate the asynchronous get/put boundary used by Save. Persist
 // structured clones so mutating a live game cannot change a stored turn.
 const rows=new Map<string,unknown>(),mirror=new Map<string,string>()
 function response<T>(result:T){
  const request={result,onsuccess:undefined as undefined|(()=>void)}
  queueMicrotask(()=>request.onsuccess?.())
  return request
 }
 const store={
  get:(key:string)=>response(structuredClone(rows.get(key))),
  put:(record:unknown,key:string)=>rows.set(key,structuredClone(record))
 }
 const storage={
  getItem:(key:string)=>mirror.get(key)??null,
  setItem:(key:string,v:string)=>mirror.set(key,v),
  removeItem:(key:string)=>mirror.delete(key)
 }
 const db={open:()=>response({transaction:()=>({objectStore:()=>store})})}
 const original=['localStorage','indexedDB'].map(k=>[k,Object.getOwnPropertyDescriptor(globalThis,k)] as const)
 try{
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:storage})
  Object.defineProperty(globalThis,'indexedDB',{configurable:true,value:db})
  const main=new Save(),morning=new Save(true),signal=new Save('signal')
  for(const slot of [main,morning,signal])await slot.read()
  main.write({...defaults(),stage:4})
  morning.write({...roam(),dawn:card()})
  const game=await freshGame(roam())
  game.record=s=>signal.write(s)
  game.dawn.beginSignal(game,true,198)
  const old=[...mirror.entries()].find(([_,v])=>JSON.parse(v).data.dawn?.phase==='signal')!
  tap(game,'use')
  assert.equal(rows.size,3)
  for(const fallback of [old[1],'broken json']){
   mirror.set(old[0],fallback)
   const restored=await new Save('signal').read()
   assert.equal(restored.dawn?.signal?.seed,198)
   assert.equal(restored.dawn?.signal?.stage,'listen')
  }
  mirror.clear()
  assert.equal((await new Save().read()).stage,4)
  assert.deepEqual((await new Save(true).read()).dawn,card())
  assert.equal((await new Save('signal').read()).dawn?.signal?.stage,'listen')
 }finally{
  for(const [key,descriptor] of original){
   if(descriptor)Object.defineProperty(globalThis,key,descriptor)
   else Reflect.deleteProperty(globalThis,key)
  }
 }
})

test('a player can back out from an assisted replay on the postcard without losing the album',async()=>{
 const signal={...new Signal(0,true).snapshot(),stage:'input',wrong:999,extra:999,assistance:2,filled:1}
 const g=await freshGame(copyState({...roam(),dawn:{...card(),phase:'signal',signal},
  badges:['clear','morning','promise'],firstOrder:4,postcards:[4,3],promises:[2]}))
 const s=g.dawn.signal!
 tap(g,padKeys[(s.hint+1)%3])
 tap(g,'route')
 assert.equal(s.stage,'listen')
 assert.equal(s.filled,1)
 assert.equal(s.wrong,999)
 assert.equal(s.extra,999)
 assert.equal(s.assistance,2)
 const h=await resume(g)
 assert.equal(h.dawn.signal!.stage,'listen')
 tap(h,'enter')
 assert.equal(h.dawn.phase,'post')
 assert(!h.dawn.signal)
 assert.deepEqual(h.state.postcards,[4,3])
 assert.deepEqual(h.state.promises,[2])
 assert(!h.state.badges.includes('perfectEar'))
 tap(h,'camera')
 assert.equal(h.dawn.signal!.stage,'intro')
})
