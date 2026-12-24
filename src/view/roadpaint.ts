import * as T from 'three'
import type {City} from '../city'
import {laneOffset} from '../city'
import {extent,lineLength,along,rng} from '../math'
import {Pool,lambert,type P3,type V4,type Layers} from './mesh'
const words=['강남역','삼성역','선릉역','역삼역','잠실역','영동대로','삼성로','선릉로','언주로','논현로','버스','천천히','양보','50','30','◇']
// Paint contours are rasters of our bundled typeface. No map tile, street
// photograph or manufacturer's artwork is sampled.
function atlas(){
 const canvas=document.createElement('canvas')
 canvas.width=1024;canvas.height=1024
 const c=canvas.getContext('2d')!
 const uv:V4[]=[]
 for(const [j,text] of words.entries()){
  const x=j%8*128,y=Math.floor(j/8)*512
  uv.push([(x+1)/1024,1-(y+510)/1024,(x+127)/1024,1-(y+1)/1024])
  c.save()
  c.translate(x+64,y+256)
  c.textAlign='center';c.textBaseline='middle'
  c.fillStyle='#f5f1e5';c.strokeStyle='#f2eee2'
  if(j<=12){
   const n=text.length
   c.scale(1,3.7/n)
   c.font='900 125px THRKR,sans-serif'
   for(let k=0;k<n;k++)c.fillText(text[k],0,(k-(n-1)/2)*133+5,107)
  }else{
   c.scale(1,4)
   if(j===15){
    c.beginPath()
    c.moveTo(0,-57);c.lineTo(52,0);c.lineTo(0,57);c.lineTo(-52,0);c.closePath()
    c.lineJoin='round';c.lineWidth=8;c.stroke()
   }else{
    c.beginPath();c.arc(0,0,55,0,Math.PI*2);c.lineWidth=8;c.stroke()
    c.font='900 69px THRKR,sans-serif'
    c.fillText(text,0,4,84)
   }
  }
  c.restore()
 }
 const t=new T.CanvasTexture(canvas)
 t.colorSpace=T.SRGBColorSpace;t.anisotropy=8
 return {uv,t}
}
export function roadWords(city:City,layers:Layers){
 const {uv,t}=atlas()
 const pool=new Pool(138)
 const mark=(x:number,z:number,dx:number,dz:number,kind:number,width:number,length:number)=>{
  const d=pool.at(x,z)
  const corner=(side:number,s:number):P3=>{
   const u=x+dx*s-dz*side,v=z+dz*s+dx*side
   return [u,city.height(u,v)+.016,v]
  }
  const w=width*.5,k=Math.ceil(length/1.96)
  const [x0,y0,x1,y1]=uv[kind]
  for(let i=0;i<k;i++){
   const a=length*(i/k-.5),b=length*((i+1)/k-.5)
   d.quad(corner(-w,a),corner(w,a),corner(w,b),corner(-w,b),0xffffff,[x0,y0+(y1-y0)*i/k,x1,y0+(y1-y0)*(i+1)/k])
  }
 }
 for(const j of city.junctions)for(const arm of j.approaches){
  if(arm.side!=='W'&&arm.side!=='E')continue
  const dir=arm.side==='E'?-1:1
  const pos=(arm.stop[0][0]+arm.stop[1][0])*.5
  const slope=(city.center(pos+1)-city.center(pos-1))*.5
  const left=j.x>1240?5:j.x>670&&j.x<960?6:j.x>0&&j.x<200?7:j.x< -426&&j.x> -596?8:j.x< -970?9:-1
  const through=dir<0?(j.x>210?2:j.x> -970?3:0):(j.x>1240?4:j.x>94?1:2)
  const stencil=(i:number,before:number,k:number,width=2.02,l=6.84)=>{
   const x=pos-dir*before,z=city.center(x)+dir*laneOffset(i)
   mark(x,z,dir,dir*slope,k,width,l)
  }
  if(left>=0){
   stencil(0,28.44,left)
   stencil(1,28.44,through)
   stencil(2,28.44,through)
   stencil(3,28.44,left)
   for(let i=0;i<4;i++)stencil(i,67.43,13,2.12,4.75)
   stencil(3,112,10,1.76,5.29)
  }
  for(let i=0;i<4;i++)stencil(i,45.27,15,1.4,3.57)
 }
 const r=rng(5638)
 for(const [i,rd] of city.data.roads.entries()){
  if(!i||rd.c>3||rd.w<5.5)continue
  const l=lineLength(rd.xy)
  if(l<54)continue
  for(let s=16+r()*22;s<l-16;s+=82+r()*21){
   const [x,z]=along(rd.xy,s),[u,v]=along(rd.xy,s+1)
   if(extent(x,z)>306||Math.abs(z-city.center(x))<55)continue
   const bigger=city.closest(x,z,rd.c-1)
   if(bigger&&bigger.d<bigger.road.w*.5+rd.w*.42+2.5)continue
   if(city.data.cross.some(([a,b])=>Math.hypot(a-x,b-z)<13))continue
   if(city.traffic.junctions.some(j=>Math.hypot(x-j.x,z-j.z)<48))continue
   for(const sign of [-1,1]){
    const dx=sign*(u-x),dz=sign*(v-z)
    const side=rd.w<9?rd.w*.246:2.15
    const speed=rd.c===1?13:14
    mark(x-dz*side,z+dx*side,dx,dz,r()>.71?11:speed,1.69,4.63)
   }
  }
 }
 const m=lambert({map:t,alphaTest:.448,polygonOffset:true,polygonOffsetFactor:-1.4,polygonOffsetUnits:-1.65})
 m.onBeforeCompile=shader=>{
  shader.vertexShader='varying vec2 paintAt;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n paintAt=position.xz;')
  shader.fragmentShader='varying vec2 paintAt;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
   #include <color_fragment>
   float variation=fract(52.982*fract(dot(floor(paintAt*34.),vec2(.06711,.00584))));
   float nearby=1.-smoothstep(7.,25.,length(cameraPosition.xz-paintAt));
   diffuseColor.rgb*=.88+nearby*(variation-.62)*.41;
   diffuseColor.a*=1.-nearby*step(.988,variation)*.68;
  `)
 }
 pool.finish(layers,m,130)
}

/** Warning tiles have a grid of raised dots, guide tiles have long ribs.
 * Heights are sampled at each corner, including on the Yeoksam incline. */
export function tactile(city:City,layers:Layers){
 const pool=new Pool(134)
 const quad=(x:number,z:number,dx:number,dz:number,width:number,length:number,guide:boolean)=>{
  const p=(u:number,v:number):P3=>{
   const tx=x+dx*u-dz*v,tz=z+dz*u+dx*v
   return [tx,city.height(tx,tz)+.122,tz]
  }
  const w=width*.5,l=length*.5
  const tint=guide?0xf4c652:0xf9ba45
  const row=guide?60:0
  pool.at(x,z).quad(p(-w,l),p(w,l),p(w,-l),p(-w,-l),tint,[0,row,width/.3,row+length/.3])
 }
 const warning=(x:number,z:number,u:number,v:number,w:number)=>{
  if(city.onRoad(x,z,.08)||city.blocked(x,z,.3))return
  const [a,b]=[x-v*.398,z+u*.398]
  quad(a,b,u,v,w,.6,false)
  const [c,d]=[x-v*1.62,z+u*1.62]
  if(!city.blocked(c,d,.32)&&!city.onRoad(c,d,.1))quad(c,d,u,v,.3,1.8,true)
 }
 for(const j of city.junctions){
  const arms=j.approaches.filter(a=>a.side==='E'||a.side==='W')
  const ends=arms.map(a=>(a.stop[0][0]+a.stop[1][0])*.5)
  const wide=Math.abs(ends[0]-ends[1])>22
  for(const arm of arms){
   if(!wide&&arm.side!=='E')continue
   const x=wide?(arm.stop[0][0]+arm.stop[1][0])*.5+(arm.side==='E'?-5.4:5.4):(ends[0]+ends[1])*.5
   for(const sign of [-1,1]){
    warning(x,city.center(x)+sign*16.72,sign,0,5.1)
   }
  }
 }
 for(const [x,z,angle,w] of city.data.cross){
  const ex=Math.cos(angle),ez=Math.sin(angle)
  if(extent(x,z)>309||Math.abs(z-city.center(x))<18)continue
  for(const s of [-1,1])warning(x-ez*s*(w/2+.24),z+ex*s*(w/2+.24),ex*s,ez*s,w<7?2.4:3)
 }
 for(const [x,z,nx,nz,,,w] of city.data.stairs){
  const px=x+nz*4.32,pz=z-nx*4.32
  quad(px,pz,nx,nz,Math.max(1.8,Math.floor((w-.5)/.3)*.3),.6,false)
  quad(px+nz*1.5,pz-nx*1.5,nx,nz,.3,2.4,true)
 }
 const material=lambert({side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1.23,polygonOffsetUnits:-2})
 material.onBeforeCompile=shader=>{
  shader.vertexShader='varying vec2 tactileUV;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n tactileUV=uv;')
  shader.fragmentShader='varying vec2 tactileUV;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
   #include <color_fragment>
   vec2 f=fract(tactileUV);
   vec2 q=fract(tactileUV*vec2(6.))-.5;
   if(tactileUV.y>50.)q=vec2(fract(f.x*4.)-.5,max(0.,abs(f.y-.5)-.382)*5.);
   float rim=1.-smoothstep(.156,.364,length(q));
   float fade=1.-smoothstep(.11,.43,length(fwidth(tactileUV)));
   float join=1.-smoothstep(.002,.037,min(min(f.x,f.y),min(1.-f.x,1.-f.y)));
   diffuseColor.rgb*=1.+(rim*(.18-1.48*q.x-.98*q.y)-join*.35)*fade;
  `)
 }
 pool.finish(layers,material,94)
}

