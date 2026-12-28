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
 const [viewport,angles,pupil,key,section]=['viewport','angles','pupil','key','section'].map(n=>ctx.getUniformLocation(program,n))
 const trace=document.querySelector<HTMLButtonElement>('#rays')!
 const guide=document.querySelector<HTMLElement>('#guide')!
 const toggle=(show:boolean)=>{
  trace.setAttribute('aria-pressed',String(show))
  trace.textContent=show?'확대 보기':'광선 보기'
  guide.hidden=!show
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
  ctx.drawArrays(ctx.TRIANGLES,0,3)
 }
 let frame=0
 const schedule=()=>{if(!frame)frame=requestAnimationFrame(()=>{frame=0;draw()})}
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
  schedule()
 }
 canvas.onlostpointercapture=()=>{drag=undefined}
 trace.onclick=()=>{toggle(guide.hidden);schedule()}
 document.querySelectorAll<HTMLButtonElement>('.row button').forEach(btn=>{
  btn.onclick=()=>{
   const params=btn.dataset.preset?.split(',')
   if(!params)toggle(false)
   sliders.forEach((el,i)=>{el.value=params?.[i]??el.defaultValue})
   schedule()
  }
 })
 sliders.forEach(el=>{el.oninput=schedule})
 new ResizeObserver(schedule).observe(canvas)
 window.addEventListener('resize',schedule)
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
