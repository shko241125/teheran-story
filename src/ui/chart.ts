import {clamp,extent,dist,type Point} from '../math'
import type {Objective} from '../content'
import {chips,parks,kit,center,yeoksam,posco,seolleung,stationAccess} from '../content'
import {stations} from './map'
import type {Game} from '../game'
import type {Atlas} from './map'
import {ink,milk,acid,dim,disk,path,round,label,glyph} from './paint'

type Finger={x:number;y:number;sx:number;sy:number}
export class Chart {
 private ctx: CanvasRenderingContext2D
 private pan:Point={x:150,z:0}
 private zoom=.5
 private w=0
 private h=0
 private pointers=new Map<number,Finger>()
 private moved=false
 private fit=1
 private resizeObserver?:ResizeObserver
 private tap?:Objective
 onSelect:(s:Objective|null)=>void=()=>{}
 constructor(readonly canvas:HTMLCanvasElement,readonly atlas:Atlas,readonly game:Game){
  this.ctx=canvas.getContext('2d')!
  const local=(e:PointerEvent|WheelEvent)=>{
   const r=canvas.getBoundingClientRect()
   return {x:e.clientX-r.left,y:e.clientY-r.top}
  }
  canvas.addEventListener('wheel',e=>{
   e.preventDefault()
   const {x,y}=local(e)
   this.magnify(Math.exp(-e.deltaY*.0017),x,y)
  },{passive:false})
  canvas.addEventListener('pointerdown',e=>{
   canvas.setPointerCapture?.(e.pointerId)
   if(!this.pointers.size)this.moved=false
   else this.moved=true
   const {x,y}=local(e)
   this.pointers.set(e.pointerId,{x,y,sx:x,sy:y})
  })
  canvas.addEventListener('pointermove',e=>{
   const f=this.pointers.get(e.pointerId)
   if(!f)return
   const {x,y}=local(e)
   if(Math.hypot(x-f.sx,y-f.sy)>6)this.moved=true
   if(this.pointers.size===1){
    this.pan.x-=(x-f.x)/this.zoom
    this.pan.z-=(y-f.y)/this.zoom
    this.draw()
   }else if(this.pointers.size===2){
    const a=Array.from(this.pointers.values()).find(a=>a!==f)!
    const scale=Math.hypot(a.x-x,a.y-y)/Math.max(20,Math.hypot(a.x-f.x,a.y-f.y))
    this.magnify(scale,(a.x+x)/2,(a.y+y)/2)
   }
   f.x=x;f.y=y
  })
  canvas.addEventListener('pointerup',e=>{
   if(!this.pointers.has(e.pointerId))return
   this.pointers.delete(e.pointerId)
   if(!this.moved){
    const {x,y}=local(e)
    this.choose(this.pan.x+(x-this.w/2)/this.zoom,this.pan.z+(y-this.h/2)/this.zoom)
   }
  })
  for(const s of ['pointercancel','lostpointercapture'])canvas.addEventListener(s,e=>this.pointers.delete((e as PointerEvent).pointerId))
  if(typeof ResizeObserver!=='undefined'){
   this.resizeObserver=new ResizeObserver(()=>this.size());this.resizeObserver.observe(canvas)
  }
  this.size()
 }
 size(){
  const out=this.canvas,ratio=Math.min(devicePixelRatio||1,2)
  const w=out.clientWidth,h=out.clientHeight
  if(w<5||h<5)return
  const init=!this.w,wasFit=this.zoom===this.fit
  this.w=w;this.h=h;this.fit=Math.min(w/3250,h/714)
  out.width=Math.round(w*ratio);out.height=Math.round(h*ratio)
  this.ctx.setTransform(ratio,0,0,ratio,0,0)
  if(init||wasFit)this.zoom=this.fit
  if(init&&w<540)this.follow()
  else this.draw()
 }
 dispose(){this.resizeObserver?.disconnect();this.pointers.clear()}
 get selection(){return this.tap}
 get center(){return this.tap??(this.zoom===this.fit?this.game.player:this.pan)}
 choose(x:number,z:number,aerialZoom?:number){
  const zoom=aerialZoom??this.zoom
  const city=this.game.city
  if(extent(x,z)>309){
   this.tap=undefined;this.onSelect(null);this.draw();return
  }
  const target=[...chips,...parks,kit,center,yeoksam,posco,seolleung]
    .sort((a,b)=>dist(a,{x,z})-dist(b,{x,z}))[0]
  const stationIndex=stations.findIndex(([u,v])=>Math.hypot(x-u,z-v)<Math.min(34,17/zoom))
  if(stationIndex!==-1){
   this.tap=stationAccess[stationIndex]
  }else if(dist(target,{x,z})<Math.min(55,15/zoom)){
   this.tap=target
  }else{
   const near=city.closest(x,z)
   if(city.blocked(x,z,1.3)){
    if(!near||extent(near.x,near.z)>297){this.tap=undefined;this.onSelect(null);this.draw();return}
    x=near.x;z=near.z
   }
   this.tap={x,z,name:(near?.road?.name||'내가 찍은')+' 목적지'}
  }
  if(aerialZoom)this.select(this.tap)
  else{this.onSelect(this.tap);this.draw()}
 }
 follow(){
  this.pan={x:this.game.player.x,z:this.game.player.z}
  this.zoom=Math.max(.68,Math.min(1.38,this.w/580));this.draw()
 }
 overview(){this.pan={x:154.5,z:0};this.zoom=this.fit;this.draw()}
 select(p:Objective){
  this.pan={x:p.x,z:p.z};this.zoom=Math.max(this.zoom,.91);this.tap=p;this.onSelect(p);this.draw()
 }
 magnify(ratio:number,x=this.w/2,y=this.h/2){
  const next=clamp(this.zoom*ratio,this.fit,3.9)
  this.pan.x+=(x-this.w/2)*(1/this.zoom-1/next)
  this.pan.z+=(y-this.h/2)*(1/this.zoom-1/next)
  this.zoom=next;this.draw()
 }
 draw(){
  const c=this.ctx,w=this.w,h=this.h,k=this.zoom
  const limit=(u:number,a:number,b:number)=>a<b?clamp(u,a,b):(a+b)*.5
  this.pan.x=limit(this.pan.x,-1530+w*.33/k,1840-w*.33/k)
  this.pan.z=limit(this.pan.z,-491+h*.27/k,491-h*.27/k)
  this.atlas.large(c,this.game,w,h,this.pan,k)
  const dest=this.tap
  if(dest){
   const x=w*.5+(dest.x-this.pan.x)*k,y=h*.5+(dest.z-this.pan.z)*k
   disk(c,x,y,13,'#e3ff5588',acid)
   glyph(c,'solidpin',x,y-15,31,acid)
  }
  const x=31,y=33
  disk(c,x,y,19,'#071822c9','#aec6d477')
  c.save();c.translate(x,y);c.rotate(.366)
  path(c,[0,-15,6,1,0,-2,-6,1],acid)
  c.restore()
  label(c,'N',x-2,y+8,11,milk,800,'center')
  const metres=[20,50,100,250,500].find(a=>a*k>=40)??500
  const bar=metres*k
  round(c,12,h-42,bar+20,32,5,'#071822d9')
  label(c,metres+' m',22,h-30,11.2,milk,680)
  path(c,[22,h-21,22,h-17,22+bar,h-17,22+bar,h-21],undefined,dim,1.5,false)
 }
}

