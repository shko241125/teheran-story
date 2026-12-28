import {Pupil} from './view/photometry'
import {macroFragment,macroVertex} from './view/macro'

const canvas=document.querySelector('canvas')!
const sliders=[...document.querySelectorAll('input')]
const meters=document.querySelectorAll('output')
const gl=canvas.getContext('webgl2',{antialias:false,alpha:false,depth:false})
const error=document.querySelector('aside')!
function start(ctx:WebGL2RenderingContext){
 const program=ctx.createProgram()!
 for(const [type,source] of [[ctx.VERTEX_SHADER,macroVertex],[ctx.FRAGMENT_SHADER,macroFragment]] as const){
  const shader=ctx.createShader(type)!
  ctx.shaderSource(shader,source)
  ctx.compileShader(shader)
  if(!ctx.getShaderParameter(shader,ctx.COMPILE_STATUS))throw Error(ctx.getShaderInfoLog(shader)??'shader')
  ctx.attachShader(program,shader)
  ctx.deleteShader(shader)
 }
 ctx.linkProgram(program)
 if(!ctx.getProgramParameter(program,ctx.LINK_STATUS))throw Error(ctx.getProgramInfoLog(program)??'program')
 ctx.useProgram(program)
 const [viewport,angles,pupil,key,section,brightness]=['viewport','angles','pupil','key','section','brightness'].map(n=>ctx.getUniformLocation(program,n))
 const trace=document.querySelector<HTMLButtonElement>('#rays')!
 const guide=document.querySelector<HTMLElement>('#guide')!
 const toggle=(show:boolean)=>{
  trace.setAttribute('aria-pressed',String(show))
  trace.textContent=show?'확대 보기':'광선 보기'
  guide.hidden=!show
 }
 const lightButtons=document.querySelectorAll<HTMLButtonElement>('[data-light]')
 const reflex=new Pupil()
 let target=0,previous=0,remaining=0
 const manual=()=>{
  target=remaining=0
  lightButtons.forEach(btn=>btn.setAttribute('aria-pressed','false'))
 }
 const draw=()=>{
  const [x,y,d,k]=sliders.map(i=>i.valueAsNumber)
  const values=[x+'°',y+'°',d.toFixed(2)+' mm',k.toFixed(2)+' mm']
  meters.forEach((m,i)=>{m.value=values[i]})
  const scale=Math.min(2,devicePixelRatio,1440/Math.max(1,canvas.clientWidth,canvas.clientHeight))
  const w=Math.max(1,Math.round(canvas.clientWidth*scale)),h=Math.max(1,Math.round(canvas.clientHeight*scale))
  if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
  ctx.viewport(0,0,w,h)
  ctx.uniform2f(viewport,w,h)
  ctx.uniform2f(angles,x*Math.PI/180,y*Math.PI/180)
  ctx.uniform1f(pupil,d/2)
  ctx.uniform1f(key,k)
  ctx.uniform1i(section,guide.hidden?0:1)
  ctx.uniform1f(brightness,target>0&&target<1?.73:1)
  ctx.drawArrays(ctx.TRIANGLES,0,3)
 }
 let frame=0
 const schedule=()=>{
  if(frame)return
  frame=requestAnimationFrame(()=>{
   frame=0
   if(remaining>0){
    const now=performance.now(),dt=Math.min(.25,(now-previous)/1000)
    previous=now
    const diameter=sliders[2].value
    reflex.update(dt,target)
    sliders[2].valueAsNumber=Math.round(reflex.radius.value*100)/50
    remaining-=dt
    if(remaining>0)schedule()
    if(remaining>0&&diameter===sliders[2].value&&!dirty)return
   }
   dirty=false
   draw()
  })
 }
 let dirty=false
 const refresh=()=>{dirty=true;schedule()}
 lightButtons.forEach(button=>{
  button.onclick=()=>{
   if(!target)reflex.radius.value=sliders[2].valueAsNumber*.5
   target=Number(button.dataset.light)
   previous=performance.now()
   remaining=target<1?4.8:2.2
   lightButtons.forEach(b=>b.setAttribute('aria-pressed',String(b===button)))
   refresh()
  }
 })
 let drag:{id:number,x:number,y:number,h:number,v:number}|undefined
 canvas.onpointerdown=e=>{
  if(drag)return
  canvas.setPointerCapture(e.pointerId)
  drag={id:e.pointerId,x:e.clientX,y:e.clientY,h:sliders[0].valueAsNumber,v:sliders[1].valueAsNumber}
 }
 canvas.onpointermove=e=>{
  if(drag?.id!==e.pointerId)return
  const ratio=72/Math.max(1,Math.min(canvas.clientWidth,canvas.clientHeight))
  const setAngle=(el:HTMLInputElement,degrees:number)=>{
   el.valueAsNumber=Math.max(Number(el.min),Math.min(Number(el.max),Math.round(degrees)))
  }
  setAngle(sliders[0],drag.h+(e.clientX-drag.x)*ratio)
  setAngle(sliders[1],drag.v-(e.clientY-drag.y)*ratio)
  refresh()
 }
 canvas.onlostpointercapture=()=>{drag=undefined}
 trace.onclick=()=>{toggle(guide.hidden);refresh()}
 document.querySelectorAll<HTMLButtonElement>('.row button').forEach(btn=>{
  btn.onclick=()=>{
   const params=btn.dataset.preset?.split(',')
   manual()
   if(!params)toggle(false)
   sliders.forEach((el,i)=>{el.value=params?.[i]??el.defaultValue})
   refresh()
  }
 })
 sliders.forEach((el,i)=>{el.oninput=()=>{if(i===2)manual();refresh()}})
 new ResizeObserver(refresh).observe(canvas)
 window.addEventListener('resize',refresh)
 draw()
}
try{
 if(!gl)throw Error('WebGL 2')
 start(gl)
 canvas.addEventListener('webglcontextlost',event=>{event.preventDefault();error.hidden=false})
 canvas.addEventListener('webglcontextrestored',()=>location.reload())
}catch(reason){
 error.hidden=false
 console.error(reason)
}
