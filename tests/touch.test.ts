import assert from 'node:assert/strict'
import test from 'node:test'
import {Controls} from '../src/controls'
import {Dawn} from '../src/daybreak'
import {defaults,copyState} from '../src/state'
import {HUD} from '../src/ui/hud'
import {freshGame} from '../tools/driver'

// Exercise the real canvas hit regions and pointer handlers. Stub only paint.
function pad(w=390,h=844,signals=false,walking=false,bottom=0,pedals=false){
 const win=Object.assign(new EventTarget(),{devicePixelRatio:2}),area=new EventTarget()
 Object.assign(globalThis,{window:win,innerWidth:w,innerHeight:h,Path2D:class{},
  matchMedia:()=>({matches:true}),document:{documentElement:{}},
  getComputedStyle:()=>({getPropertyValue:(s:string)=>s==='--safe-b'?String(bottom):'0'})})
 const controls=new Controls(area as HTMLElement)
 const c=new Proxy({measureText:()=>({width:110})},{get:(obj,k)=>Reflect.get(obj,k)??(()=>{})})
 const state=defaults()
 Object.assign(state.settings,{signals,pedals,view:3})
 const g={walking,state,car:{speed:0,kmh:0},indicators:{phase:()=>false,signal:0},
  prompt:{key:'F',msg:'차량 탑승'},ride:{active:false},dawn:{active:false},chase:{active:false}}
 const hud=Object.assign(Object.create(HUD.prototype),{g,c,controls,canvas:{},hits:[]})
 controls.layout=(x,y)=>hud.hit(x,y)
 hud.resize();hud.buttons();hud.context();hud.utility();hud.speed()
 const point=(type:string,id:number,x:number,y:number)=>{
  area.dispatchEvent(Object.assign(new Event('pointer'+type),{pointerId:id,pointerType:'touch',clientX:x,clientY:y}))
 }
 const stick=(type:string,x:number,y:number)=>point(type,1,controls.stickCX+controls.stickRadius*x,controls.stickCY-controls.stickRadius*y)
 return {hud:hud as HUD,controls,point,stick}
}

test('only the visible disc starts movement, capture preserves direction and a second thumb can brake',()=>{
 const {controls:c,point,stick}=pad()
 stick('down',.78,.78);stick('move',0,.9)
 const look=c.read(false)
 assert.ok(look.lookX<0);assert.equal(look.throttle,0)
 stick('up',0,.9)
 stick('down',0,.11)
 assert.equal(c.read(false).throttle,0)
 stick('move',0,.48)
 const f=c.read(false)
 assert.ok(f.throttle>.3&&f.throttle<.6)
 stick('move',.04,1.4)
 const fast=c.read(false)
 assert.ok(fast.throttle>.99);assert.equal(fast.turn,0)
 stick('move',1.2,1.2)
 const diagonal=c.read(false)
 assert.ok(diagonal.turn>.6&&diagonal.throttle>.6)
 assert.ok(Math.abs(diagonal.turn-diagonal.throttle)<1e-8)
 point('down',2,336,782)
 const brake=c.read(false)
 assert.equal(brake.brake,1);assert.equal(brake.throttle,0);assert.equal(brake.turn,diagonal.turn)
 point('cancel',2,336,782)
 stick('move',-.93,-.09)
 assert.equal(c.read(false).throttle,0)
 stick('move',0,-.97)
 assert.equal(c.read(false).throttle,-1)
 stick('cancel',0,-.97)
 assert.equal(c.read(false).throttle,0)
})

test('walking speed rises continuously around the full circle including the run transition with both cups',()=>{
 const {controls:c,stick}=pad(390,844,false,true)
 const dawn=new Dawn()
 for(const mode of ['','carry'] as const){
  dawn.phase=mode
  let last=0
  stick('down',0,0)
  for(let i=0;i<=100;i++){
   stick('move',-.006*i,.008*i)
   const f=c.read(true)
   const v=dawn.pace(f)*Math.hypot(f.turn,f.throttle)
   assert.ok(v>=last-1e-8&&v-last<.26)
   assert.ok(Math.abs(.8*f.turn+.6*f.throttle)<1e-8)
   last=v
  }
  assert.ok(Math.abs(last-(mode?3.47:5.5))<1e-8)
  stick('up',0,0)
 }
})

test('stick and function targets stay within safe edges and clear prompts in both orientations',()=>{
 for(const [w,h,safe] of [[320,480,0],[390,844,34],[412,915,0],[844,390,21],[568,320,0],[720,540,0],[540,540,0]]){
  for(const walk of [true,false])for(const signals of [false,true]){
   const {hud,controls:c}=pad(w,h,signals,walk,safe)
   const scale=c.stickRadius/69
   for(const [i,a] of hud.hits.entries()){
    assert.ok((a.x+a.w/2)*scale<=w&&(a.x-a.w/2)>=0)
    assert.ok((a.y+a.h/2)*scale<=h-safe&&(a.y-a.h/2)>=0)
    assert.equal(hud.hit(a.x*scale,a.y*scale),a.key)
    for(const b of hud.hits.slice(0,i)){
     const dx=Math.abs(a.x-b.x)-(a.w+b.w)/2,dy=Math.abs(a.y-b.y)-(a.h+b.h)/2
     assert.ok(dx>=0||dy>=0,w+'×'+h+' '+a.key+' overlaps '+b.key)
    }
   }
  }
 }
})

test('old saves get the circular default and optional pedal controls survive a round trip',()=>{
 const old=copyState({version:1,stage:4,settings:{steer:.8}})
 assert.equal(old.settings.pedals,false)
 assert.equal(old.settings.steer,.8)
 old.settings.pedals=true
 const state=copyState(JSON.parse(JSON.stringify(old)))
 assert.equal(state.settings.pedals,true);assert.equal(state.stage,4)
 const {controls:c,point}=pad(390,844,false,false,0,state.settings.pedals)
 point('down',3,336,780)
 assert.equal(c.read(false).throttle,1)
 point('move',3,263,790)
 assert.equal(c.read(false).throttle,-1)
})

test('one-stick drive advances a simulated car, brake holds without reversing, then a downward press reverses',async()=>{
 const {controls:c,point,stick}=pad()
 const game=await freshGame({kind:1,mode:'roam'})
 const run=(n:number)=>{for(let i=0;i<n;i++)game.tick(c.read(false))}
 stick('down',0,.97);run(72)
 assert.ok(game.car.speed>2)
 point('down',2,336,782);run(120)
 assert.ok(Math.abs(game.car.speed)<.25)
 stick('up',0,0);point('up',2,336,782)
 stick('down',0,-.97);run(45)
 assert.ok(game.car.speed<-.3)
})
