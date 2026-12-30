import test from 'node:test'
import assert from 'node:assert/strict'
import {freshGame} from '../tools/driver'
import {neutral} from '../src/controls'
import {guidePost,kit} from '../src/content'
import {defaults,Save} from '../src/state'
import {guideState,fittingView} from '../src/fitting'
import {GuideCues} from '../src/view/field-guide'

test('The Samseong mechanic reacts once to arrival on foot and once to pickup',()=>{
 const cues=new GuideCues()
 assert.equal(cues.next(1,false,8,false),undefined)
 assert.equal(cues.next(1,true,8,false),'waving')
 assert.equal(cues.next(1,true,5,false),undefined)
 assert.equal(cues.next(2,true,1,false),'thumbs_up')
 assert.equal(cues.next(2,true,1,false),undefined)
 assert.equal(cues.next(3,false,1,false),undefined)
 assert.equal(cues.next(1,true,9,true),undefined)
 assert.equal(cues.next(2,true,1,true),undefined)
 assert.equal(new GuideCues().next(2,true,1,false),undefined)
})

test('The playable guide sample activates the real terminal without depending on a render or network',async()=>{
 assert.equal(fittingView('ss05'),'ss05')
 const g=await freshGame(guideState(defaults().settings))
 g.firstMotion()
 assert.ok(g.story&&g.walking)
 assert.equal(g.city.blocked(guidePost.x,guidePost.z,.31),false)
 assert.equal(g.prompt?.key,'E')
 const f=neutral()
 f.tap.add('use')
 g.tick(f)
 assert.equal(g.fixing?.target,kit)
 for(let i=0;i<180;i++)g.tick(neutral())
 assert.equal(g.state.stage,2)
 assert.ok(g.state.badges.includes('field'))
})

test('The sample leaves the story and Isol preview saves unchanged',async()=>{
 const kv=new Map<string,string>()
 const before=Object.getOwnPropertyDescriptor(globalThis,'localStorage')
 const storage={getItem:(k:string)=>kv.get(k)||null,setItem:(k:string,v:string)=>kv.set(k,v),removeItem:(k:string)=>kv.delete(k)}
 try{
  Object.defineProperty(globalThis,'localStorage',{value:storage,configurable:true})
  new Save().write({...defaults(),stage:7})
  new Save('fitting').write({...defaults(),stage:10,mode:'roam'})
  new Save('ss05').write(guideState(defaults().settings))
  assert.equal((await new Save('ss05').read()).stage,1)
  assert.equal((await new Save().read()).stage,7)
  assert.equal((await new Save('fitting').read()).stage,10)
  assert.equal(kv.size,3)
 }finally{
  if(before)Object.defineProperty(globalThis,'localStorage',before)
  else Reflect.deleteProperty(globalThis,'localStorage')
 }
})
