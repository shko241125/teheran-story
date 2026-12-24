import * as T from 'three'
import type {City} from '../city'
import {stationNo} from '../city'
import {lookouts} from '../lens'
import {dist,rng,type XZ} from '../math'
import {Draw,type P3,type V4} from './mesh'
import type {District} from './environment'

// One atlas for both faces of every street directory, including the
// three backup stations. The front and rear are legible from the pavement.
const w=320,h=512
const blue='#0a243d',paper='#f9f9ed',mint='#6ffff0',citron='#e0ff54'
const names=['SAMSEONG','SEOLLEUNG','YEOKSAM']
const cx=160
type Pen=CanvasRenderingContext2D
function label(c:Pen,s:string,x:number,y:number,size:number,ink:string,align:CanvasTextAlign='left',width=277){
 c.fillStyle=ink;c.textAlign=align;c.textBaseline='middle'
 c.font='800 '+size+'px THRKR, sans-serif'
 c.fillText(s,x,y,width)
}
function box(c:Pen,x:number,y:number,w:number,h:number,col:string){
 c.fillStyle=col;c.fillRect(x,y,w,h)
}
function dot(c:Pen,x:number,y:number,r:number,col:string){
 c.fillStyle=col;c.beginPath();c.arc(x,y,r,0,2*Math.PI);c.fill()
}
function polygon(c:Pen,pts:XZ[],col:string){
 c.beginPath();c.moveTo(...pts[0])
 for(let j=1;j<pts.length;j++)c.lineTo(...pts[j])
 c.closePath();c.fillStyle=col;c.fill()
}
function map(c:Pen,city:City,index:number){
 const {terminal:p,station}=lookouts[index]
 box(c,0,0,w,h,paper)
 box(c,0,0,w,116,blue)
 dot(c,46,52,29,'#168962')
 label(c,String(219+index),46,53,24,paper,'center')
 label(c,station+'역',91,51,41,paper)
 label(c,names[index]+'   /   2호선',94,91,16,mint)
 c.save()
 c.beginPath();c.rect(0,117,w,305);c.clip()
 c.translate(cx,267);c.scale(.687,.687);c.translate(-p.x,-p.z)
 const near=(pt:XZ)=>Math.abs(pt[0]-p.x)<345&&Math.abs(pt[1]-p.z)<345
 for(const park of city.data.parks)if(park.some(near))polygon(c,park,'#99d0a2')
 for(const b of city.data.buildings)if(near(b.xy[0]))polygon(c,b.xy,b.h>45?'#879aaa':'#bac8cd')
 c.lineJoin='round';c.lineCap='round'
 for(const road of city.data.roads){
  if(!road.xy.some(near))continue
  c.beginPath();c.moveTo(...road.xy[0])
  for(let i=1;i<road.xy.length;i++)c.lineTo(...road.xy[i])
  c.strokeStyle=road.w>19?'#ebba62':'#ffffff';c.lineWidth=Math.max(4,road.w*.84);c.stroke()
 }
 for(const [x,z] of city.data.stairs)if(near([x,z]))dot(c,x,z,6,'#018456')
 c.restore()
 box(c,95,213,130,31,blue);label(c,station+'역 주변',cx,228.5,18,paper,'center')
 dot(c,cx,267,15,paper);dot(c,cx,267,11,'#ec492a');dot(c,cx,267,4,paper)
 box(c,0,422,w,90,'#217765')
 label(c,'테헤란로 보행 안내',22,454,30,paper)
 label(c,'© OpenStreetMap contributors',22,490,14,mint)
}

function silhouette(c:Pen,index:number,x:number,baseline:number,scale:number,ink:string){
 c.save()
 c.translate(x,baseline);c.scale(scale,scale)
 if(index===0){
  polygon(c,[[-31,0],[-21,-144],[-8,-203],[-3,-211],[-3,-181],[3,-181],[3,-211],[8,-203],[21,-144],[31,0]],ink)
  polygon(c,[[-27,0],[-6,-142],[-14,-106],[-17,0]],'#39a5a8')
 }else if(index===1){
  box(c,-9,-114,18,114,ink)
  box(c,-29,-138,58,25,ink)
  box(c,-22,-147,44,9,ink)
  box(c,-29,-130,58,6,'#298896')
  box(c,-3,-204,6,64,ink)
  dot(c,0,-205,5.5,ink)
  polygon(c,[[-95,0],[-28,-23],[19,-22],[103,0]],ink)
 }else{
  for(let j=0;j<6;j++){
   const x=-55+j*8,roof=34+j*31
   box(c,x,-roof,113-16*j,roof,ink)
   box(c,x+2,-roof+3,10,roof-3,'#218b9a')
  }
 }
 c.restore()
}
function camera(c:Pen,i:number){
 const v=lookouts[i]
 box(c,0,0,w,h,blue);box(c,0,0,w,74,citron)
 label(c,'옥상 카메라',21,40,33,blue)
 label(c,'0'+(i+1),296,40,49,blue,'right')
 dot(c,29,99,7,mint)
 label(c,v.station+'역   '+names[i],47,100,18,mint)
 const sky=c.createLinearGradient(0,132,0,343)
 sky.addColorStop(0,'#0a243d');sky.addColorStop(1,'#206882')
 c.fillStyle=sky;c.fillRect(0,126,320,248)
 dot(c,214,212,52,'#ffb056')
 const rand=rng(i+219)
 for(let x=0;x<w;){
  const h=15+rand()*61,b=14+rand()*22
  box(c,x,353-h,b,h,'#2e8696');x+=b+1
 }
 silhouette(c,i,cx,353,1.06,paper)
 box(c,0,353,w,27,blue)
 label(c,v.shot,cx,384,32,paper,'center')
 box(c,15,422,290,74,citron)
 box(c,42,448,44,28,blue)
 box(c,54,441,20,11,blue)
 dot(c,64,462,11.5,citron);dot(c,64,462,7.5,blue)
 label(c,'세 장의 서울',108,461,28,blue)
}
function poster(c:Pen,i:number){
 const base=['#f18a3f','#118673','#4959ab'][i]
 box(c,0,0,w,h,base)
 label(c,['여름 한낮','숲 속 산책','해 질 무렵'][i],24,56,48,paper)
 label(c,['잠실에서','남산에서','삼성에서'][i],24,111,37,paper)
 label(c,['JAMSIL','NAMSAN','SAMSEONG'][i],26,161,26,citron)
 dot(c,198,272,76,'#ffda74')
 for(let j=0;j<4;j++){
  dot(c,10+j*92,470+(j%2?0:-24),89,'#233d67')
 }
 silhouette(c,i,cx,454,1.23,blue)
 box(c,0,426,w,86,blue)
 label(c,'도시 기록전   /   서울',22,470,26,paper)
}
function atlas(city:City){
 const canvas=document.createElement('canvas')
 canvas.width=w*3;canvas.height=h*3
 const c=canvas.getContext('2d')!
 const uv:V4[]=[]
 for(let j=0;j<9;j++){
  const index=j%3,x=index*w,y=Math.floor(j/3)*h
  c.save();c.translate(x,y)
  c.beginPath();c.rect(0,0,w,h);c.clip()
  if(j<3)camera(c,index)
  else if(j<6)map(c,city,index)
  else poster(c,index)
  const g=c.createLinearGradient(0,0,w,h)
  g.addColorStop(0,'#bdedff40');g.addColorStop(.46,'#eef9ff15');g.addColorStop(.465,'#ecf6ff00');g.addColorStop(1,'#86bdb212')
  c.fillStyle=g;c.fillRect(0,0,w,h);c.restore()
  uv.push([(x+2)/(3*w),1-(y+h-2)/(3*h),(x+w-2)/(3*w),1-(y+2)/(3*h)])
 }
 const t=new T.CanvasTexture(canvas)
 t.colorSpace=T.SRGBColorSpace;t.anisotropy=4
 return {uv,t}
}

export function directories(view:District){
 const {city,layers}=view
 const {uv,t}=atlas(city)
 const d=new Draw(),anchors:number[]=[]
 for(const k of city.places){
  if(k.kind!=='kiosk')continue
  const i=lookouts.findIndex(v=>dist(k,v.terminal)<1.4)
  const station=stationNo(k.x)-219
  const a=Math.cos(k.a),b=Math.sin(k.a)
  for(const s of [1,-1]){
   const cell=i>=0?i:s===1?station+3:6+k.variant%3
   const pt=(u:number,v:number):P3=>{
    const dx=s*(u*a-b*.198),dz=s*(u*b+a*.198)
    const x=k.x+dx,z=k.z+dz
    return [x,city.height(x,z)+.106+v,z]
   }
   for(let vertex=0;vertex<4;vertex++)anchors.push(k.x,k.z)
   d.quad(pt(-.536,.844),pt(.536,.844),pt(.536,2.55),pt(-.536,2.55),i>=0?0xffffff:0xeceff4,uv[cell])
  }
 }
 // The complete directory layer is 448 triangles, cheaper as one call.
 // Distance-based cut-off follows the separately instanced bodies.
 const material=new T.MeshBasicMaterial({map:t,vertexColors:true,toneMapped:false})
 const screen=d.mesh(material,false,false)
 screen.name='보도 단말 화면'
 screen.geometry.setAttribute('anchor',new T.Float32BufferAttribute(anchors,2))
 const range={value:145}
 material.onBeforeCompile=shader=>{
  shader.uniforms.directoryRadius=range
  shader.vertexShader='attribute vec2 anchor; uniform float directoryRadius;\n'+shader.vertexShader.replace(
   '#include <project_vertex>',
   '#include <project_vertex>\nif(distance(cameraPosition.xz,anchor)>directoryRadius) gl_Position=vec4(2.,2.,2.,1.);')
 }
 const update=()=>{range.value=145*layers.scale}
 screen.onBeforeRender=update
 view.scene.add(screen)
}
