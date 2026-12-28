import assert from 'node:assert/strict'
import test from 'node:test'
import {freshGame} from '../tools/driver'
import {neutral} from '../src/controls'
import {defaults,Save} from '../src/state'
import {fittingState,fittingView} from '../src/fitting'

test('New and legacy fitting links use the isolated preview slot',()=>{
 for(const id of [null,'driver','rose','isol','fit','fit-street','morning','signal','gt'])assert.equal(fittingView(id),null)
 assert.equal(fittingView('fit-walk'),'walk')
 assert.equal(fittingView('fit-driver'),'driver')
 assert.equal(fittingView('fit-face'),'isol')
 assert.equal(fittingView('han-face'),'isol')
 assert.equal(fittingView('han-hair'),'groom')
 assert.equal(fittingView('han-driver'),'driver')
 assert.equal(fittingView('han-walk'),'walk')
 assert.equal(fittingView('han-drive'),'drive')
 assert.equal(fittingView('han-grip'),'hands')
})

test('The cockpit link seats the player without modifying saved camera preferences',async()=>{
 const settings=defaults().settings
 const g=await freshGame(fittingState(settings,true))
 g.firstMotion()
 assert.equal(g.walking,false)
 assert.equal(g.state.kind,1)
 assert.equal(g.state.settings.view,3)
 assert.equal(settings.view,0)
})

test('The fitting starts beside the GT at Samseong and supports both transfers',async()=>{
 const g=await freshGame(fittingState(defaults().settings))
 g.firstMotion()
 assert.equal(g.walking,true)
 assert.equal(g.state.kind,1)
 assert.equal(g.story,false)
 for(const walking of [false,true]){
  const f=neutral()
  f.tap.add('enter')
  g.tick(f)
  for(let i=0;i<180;i++)g.tick(neutral())
  assert.equal(g.walking,walking)
  assert.equal(g.move,null)
 }
})

test('Fitting settings persist without changing the main or GT slots',async()=>{
 const kv=new Map<string,string>()
 const before=Object.getOwnPropertyDescriptor(globalThis,'localStorage')
 const storage={getItem:(k:string)=>kv.get(k)||null,setItem:(k:string,v:string)=>kv.set(k,v),removeItem:(k:string)=>kv.delete(k)}
 try{
  Object.defineProperty(globalThis,'localStorage',{value:storage,configurable:true})
  new Save().write({...defaults(),stage:4})
  new Save('gt').write({...defaults(),stage:8})
  const settings={...defaults().settings,reduced:true}
  new Save('fitting').write(fittingState(settings))
  assert.equal((await new Save('fitting').read()).settings.reduced,true)
  assert.equal((await new Save().read()).stage,4)
  assert.equal((await new Save('gt').read()).stage,8)
  assert.equal(kv.size,3)
 }finally{
  if(before)Object.defineProperty(globalThis,'localStorage',before)
  else Reflect.deleteProperty(globalThis,'localStorage')
 }
})
