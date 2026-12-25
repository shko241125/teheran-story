import {clamp} from './math'
export type Tap='use'|'enter'|'reset'|'camera'|'route'|'leftLamp'|'rightLamp'|'hazard'|'horn'|'map'|'pause'|'mute'|'look'|'mode'|'wing'|'shop'|'bell'
export interface Frame {
 throttle:number;turn:number;brake:number;hand:boolean;sprint:boolean;touch:boolean
 lookX:number;lookY:number;back:boolean;tap:Set<Tap>
}
export const neutral=():Frame=>({throttle:0,turn:0,brake:0,hand:false,sprint:false,touch:false,lookX:0,lookY:0,back:false,tap:new Set()})
const keys:Record<string,Tap>={Digit1:'wing',Digit2:'shop',Digit3:'bell',Numpad1:'wing',Numpad2:'shop',Numpad3:'bell',KeyE:'use',KeyF:'enter',KeyR:'reset',KeyC:'camera',KeyQ:'route',KeyH:'horn',Comma:'leftLamp',Period:'rightLamp',Slash:'hazard',KeyM:'map',KeyP:'pause',Escape:'pause',KeyV:'mute',KeyG:'mode'}
const held=new Set(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','KeyW','KeyS','KeyA','KeyD','Space','ShiftLeft','ShiftRight','KeyB','KeyX','KeyJ','KeyL'])
export type TouchKey=Tap|'gas'|'slow'|'drift'|'stick'|'sprint'|'orbit'|'brake'|'back'
type Contact={key:TouchKey;ox:number;oy:number;x:number;y:number}
export class Controls{
 pressed=new Set<string>()
 touches=new Map<number,Contact>()
 taps=new Set<Tap>()
 mobile=false
 stickX=0;stickY=0
 dx=0;dy=0
 stickRadius=53
 stickCX=0;stickCY=0
 paused=false
 onTap=(key:Tap)=>{this.taps.add(key)}
 onInteraction=()=>{}
 layout=(x:number,y:number):TouchKey=>'orbit'
 constructor(private area:HTMLElement){
  this.mobile=matchMedia('(pointer: coarse)').matches||navigator.maxTouchPoints>0 && innerWidth<1024
  window.addEventListener('keydown',e=>{
   if(e.metaKey||e.altKey||e.ctrlKey)return
   if(e.target instanceof HTMLInputElement && e.code!=='Escape')return
   if(e.code in keys||held.has(e.code)){
    if(this.paused&&!(e.code in keys))return
    e.preventDefault()
    if(e.repeat)return
    this.onInteraction()
    this.pressed.add(e.code)
    if(e.code in keys)this.onTap(keys[e.code])
   }
  })
  window.addEventListener('keyup',e=>{this.pressed.delete(e.code)})
  window.addEventListener('blur',()=>this.clear())
  area.addEventListener('contextmenu',e=>e.preventDefault())
  area.addEventListener('pointerdown',e=>{
   if(this.paused)return
   e.preventDefault()
   if(e.pointerType!=='mouse')this.mobile=true
   this.onInteraction()
   const key=this.layout(e.clientX,e.clientY)
   if(key==='stick'&&this.held('stick'))return
   // The contact can already have ended when a queued down event is
   // delivered after a slow frame. Preserve the tap in that case.
   try{area.setPointerCapture?.(e.pointerId)}
   catch(err){if((err as Error)?.name!=='NotFoundError')throw err}
   const hitPad=key==='stick'&&Math.hypot(e.clientX-this.stickCX,e.clientY-this.stickCY)<this.stickRadius*1.52
   // Press either visible arrow directly. Outside the pad, the thumb's
   // first contact becomes a temporary origin for a relative drag.
   const c={key,ox:hitPad?this.stickCX:e.clientX,oy:hitPad?this.stickCY:e.clientY,x:e.clientX,y:e.clientY}
   this.touches.set(e.pointerId,c)
   if(key==='stick')this.moveStick(c)
   if(!['gas','slow','drift','stick','orbit','sprint','brake','back'].includes(key))this.onTap(key as Tap)
  })
  area.addEventListener('pointermove',e=>{
   const c=this.touches.get(e.pointerId)
   if(!c)return
   if(c.key==='orbit'){this.dx+=e.clientX-c.x;this.dy+=e.clientY-c.y}
   c.x=e.clientX;c.y=e.clientY
   if(c.key==='stick')this.moveStick(c)
   if(c.key==='gas'||c.key==='slow'){
    const at=this.layout(c.x,c.y)
    if(at==='gas'||at==='slow')c.key=at
   }
  })
  const release=(e:PointerEvent)=>{
   if(this.touches.get(e.pointerId)?.key==='stick')this.stickX=this.stickY=0
   this.touches.delete(e.pointerId)
  }
  area.addEventListener('pointerup',release);area.addEventListener('pointercancel',release)
  area.addEventListener('lostpointercapture',release)
  window.addEventListener('resize',()=>this.clear())
 }
 private moveStick(c:Contact){
  const x=(c.x-c.ox)/this.stickRadius,y=(c.oy-c.y)/this.stickRadius
  this.stickX=clamp(x,-1,1);this.stickY=clamp(y,-1,1)
 }
 held(key:TouchKey){
  for(const c of this.touches.values())if(c.key===key)return true
  return false
 }
 clear(){
  this.taps.clear();this.pressed.clear();this.touches.clear();this.stickX=this.stickY=this.dx=this.dy=0
 }
 read(walk:boolean):Frame{
  const k=(a:string,b:string)=>+(this.pressed.has(a)||this.pressed.has(b))
  const dead=(v:number)=>Math.sign(v)*clamp((Math.abs(v)-.07)/.93,0,1)
  const gas=this.held('gas'),slow=this.held('slow')
  const forward=!!k('KeyW','ArrowUp')||gas,reverse=!!k('KeyS','ArrowDown')||slow
  const input={
   throttle:clamp(Number(forward)-Number(reverse)+(walk?dead(this.stickY):0),-1,1),
   turn:clamp(k('KeyD','ArrowRight')-k('KeyA','ArrowLeft')+dead(this.stickX),-1,1),
   brake:+(this.pressed.has('KeyB')||this.held('brake')||(!walk&&forward&&reverse)),
   hand:this.pressed.has('Space')||this.held('drift'),
   sprint:!!k('ShiftLeft','ShiftRight')||this.held('sprint')||(walk&&Math.hypot(this.stickX,this.stickY)>.82),
   touch:this.mobile,lookX:this.dx+6.3*(Number(this.pressed.has('KeyL'))-Number(this.pressed.has('KeyJ'))),lookY:this.dy,back:this.pressed.has('KeyX')||this.held('back'),tap:this.taps
  }
  this.dx=this.dy=0;this.taps=new Set()
  return input
 }
}
