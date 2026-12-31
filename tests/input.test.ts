import assert from 'node:assert/strict'
import test from 'node:test'
import {Controls} from '../src/controls'
function setup(){
 const win=new EventTarget(),area=new EventTarget()
 class Input {}
 for(const [key,value] of Object.entries({window:win,matchMedia:()=>({matches:true}),HTMLInputElement:Input,innerWidth:390})){
  Object.defineProperty(globalThis,key,{configurable:true,value})
 }
 const input=new Controls(area as HTMLElement)
 input.pedals=true
 input.layout=(x,y)=>x<163&&y>450?'stick':x>315?'gas':x>220?'slow':'orbit'
 input.stickCX=80;input.stickCY=650;input.stickRadius=46
 const pointer=(action:string,pointerId:number,clientX:number,clientY:number)=>{
  area.dispatchEvent(Object.assign(new Event('pointer'+action),{pointerId,pointerType:'touch',clientX,clientY}))
 }
 const key=(action:string,code:string,repeat=false)=>win.dispatchEvent(Object.assign(new Event('key'+action),{code,repeat}))
 return {input,pointer,key,win,area}
}
test('a pause touch suppresses its compatibility click only on the driving surface',()=>{
 const {input,area,pointer,win}=setup()
 input.layout=()=> 'pause'
 let taps=0
 input.onTap=key=>{assert.equal(key,'pause');input.paused=true;taps++}
 pointer('down',1,350,34)
 const start=new Event('touchstart',{cancelable:true})
 area.dispatchEvent(start)
 pointer('up',1,350,34)
 assert.equal(taps,1)
 assert.equal(start.defaultPrevented,true)
 assert.equal(win.dispatchEvent(new Event('touchstart',{cancelable:true})),true)
})
test('two fingers can steer by tapping and dragging while accelerating or switching to reverse',()=>{
 const {input:k,pointer:p}=setup()
 p('down',7,367,625);p('down',16,124,650)
 let f=k.read(false)
 assert.ok(f.turn>.9&&f.throttle===1&&f.touch)
 p('move',7,244,645);p('move',16,49,650)
 f=k.read(false)
 assert.ok(f.turn<-.6&&f.throttle===-1)
 p('cancel',7,244,645)
 f=k.read(false)
 assert.equal(f.throttle,0);assert.ok(f.turn<-.6)
 p('up',16,42,660)
 assert.equal(k.read(false).turn,0)
})
test('joystick, look, sprint, blur and cancel reset independently',()=>{
 const {input,pointer,win}=setup()
 pointer('down',0,80,607);pointer('down',1,205,420);pointer('move',1,215,422)
 const f=input.read(true)
 assert.ok(f.throttle>.88&&f.sprint);assert.equal(f.lookX,10)
 assert.equal(input.read(true).lookX,0)
 pointer('cancel',1,215,422)
 assert.equal(input.held('stick'),true)
 win.dispatchEvent(new Event('blur'));assert.equal(input.held('stick'),false)
 pointer('down',12,133,493)
 assert.equal(input.read(true).turn,0)
 pointer('move',12,87,451)
 assert.ok(input.read(true).turn<-.97)
 input.clear();assert.equal(input.read(true).throttle,0)
})
test('keyboard holds and single press actions survive a fixed-step render loop',()=>{
 const {input,key}=setup()
 key('down','ArrowUp');key('down','KeyF');key('down','KeyD')
 assert.ok(input.read(false).tap.has('enter'))
 key('down','KeyF',true)
 const f=input.read(false)
 assert.ok(!f.tap.has('enter'));assert.equal(f.turn,1);assert.equal(f.throttle,1)
 key('up','ArrowUp');key('up','KeyD');key('down','KeyB')
 assert.equal(input.read(false).brake,1)
 input.clear();assert.equal(input.read(false).brake,0)
})

test('pressing S while W remains down commands the brake instead of coasting',()=>{
 const {input,key}=setup()
 key('down','KeyW');key('down','KeyS')
 assert.equal(input.read(false).brake,1)
 assert.equal(input.read(true).brake,0)
 key('up','KeyW')
 const held=input.read(false)
 assert.equal(held.brake,0);assert.equal(held.throttle,-1)
})
