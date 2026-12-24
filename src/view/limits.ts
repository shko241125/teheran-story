import * as T from 'three'
import type {City} from '../city'
import {crossings,signs} from '../limits'
import {bar,frame,lambert,Pool,type Layers,type P3} from './mesh'

const steel=0x7c8b92,dark=0x2a353c,amber=0xffb923
function boards(){
 const c=document.createElement('canvas')
 c.width=1024;c.height=512
 const g=c.getContext('2d')!
 g.fillStyle='#07141c';g.fillRect(0,0,1024,512)
 g.fillStyle='#ffc141'
 g.fillRect(18,18,9,220);g.fillRect(997,18,9,220)
 g.beginPath();g.moveTo(240,208);g.lineTo(240,105);g.arc(175,105,65,0,Math.PI,true)
 g.lineTo(110,165)
 g.strokeStyle='#ffc141';g.lineWidth=25;g.stroke()
 g.beginPath();g.moveTo(51,153);g.lineTo(110,214);g.lineTo(169,153);g.fill()
 g.textAlign='center';g.textBaseline='middle'
 g.font='900 120px THRKR,sans-serif';g.fillText('복구 차량 회차',622,81,661)
 g.fillStyle='#eefff9'
 g.font='750 66px THRKR,sans-serif';g.fillText('일반 차량 통행 가능',620,188,660)
 for(let i=2;i<1024;i+=6)for(let j=0;j<256;j+=6){
  g.fillStyle='#000b';g.fillRect(i,j,3,3)
 }
 g.fillStyle='#ffc439';g.fillRect(9,265,1006,238)
 g.fillStyle='#10212d'
 for(const x of [3,73]){
  g.beginPath();g.moveTo(x+15,284);g.lineTo(x+53,284);g.lineTo(x+105,384);g.lineTo(x+53,484);g.lineTo(x+15,484);g.lineTo(x+68,384);g.fill()
 }
 g.font='900 158px THRKR,sans-serif';g.fillText('복구 구역 끝',598,391,763)
 const map=new T.CanvasTexture(c)
 map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
 return new T.MeshBasicMaterial({vertexColors:true,map,toneMapped:false})
}

/** The rescue team's service area is closed to the player. Through traffic
 * still uses the full road, so gantries leave all lanes clear. */
export function boundaries(city:City,layers:Layers){
 const hardware=new Pool(168),display=new Pool(168),paint=new Pool(156)
 for(const b of signs(crossings(city.data.roads))){
  const {x,z,angle,span,road}=b
  const y=city.height(x,z),f=frame(x,y,z,angle)
  const d=hardware.at(x,z),p=display.at(x,z)
  const ground=(u:number,v:number,h=0):P3=>{
   const [a,,c]=f.pt(u,0,v)
   return [a,city.height(a,c)+h,c]
  }
  const half=span*.5+.51
  const major=road.c<=1
  for(const side of [-1,1]){
   const u=side*half
   const [a,h,c]=ground(u,-.86)
   if(!major&&city.blocked(a,c,.19,false))continue
   const post=major||side===1&&b.dot>.48
   const top=major?7.46:post?h-y+2.56:h-y+1.11
   const r=major?.189:.086
   d.pole(a,h-.26,c,top+y-h+.26,r,r*.85,steel,major?8:5)
   d.pole(a,h,c,.92,1.44*r,1.44*r,dark,6)
   for(let k=0;k<2;k++)f.box(d,u,h-y+.4+k*.34,-.86,r*2.94,.165,r*2.94,amber)
   if(!major&&post){
    f.box(d,u,top-.31,-.86,2.27,.646,.128,dark)
    f.face(p,u,top-.31,-.784,2.24,.58,0xffffff,[0,.003,1,.497])
   }
  }
  if(major){
   // Two trusses, a maintenance tray and an LED variable message sign.
   const n=2*Math.ceil(half/1.69)
   for(const v of [-1.22,-.53]){
    for(const h of [5.95,7.24])f.box(d,0,h,v,half*2+.32,.14,.15,steel)
    for(let j=0;j<n;j++){
     const u=(2*j/n-1)*half
     bar(d,f.pt(u,j%2?7.24:5.95,v),f.pt(u+half*2/n,j%2?5.95:7.24,v),.069,steel)
    }
   }
   f.box(d,0,5.99,-.88,half*2+.56,.12,.94,dark)
   const u=span*.235,w=Math.min(10.4,span*.468),h=w*.254
   f.box(d,u,6.98,-.43,w+.27,h+.24,.5,dark)
   f.box(d,u,7.11+h*.5,-.28,w+.37,.053,.81,steel)
   f.face(p,u,6.98,-.166,w,h,0xffffff,[0,.503,1,.997])
   for(const dir of [-1,1]){
    for(let k=0;k<2;k++){
     const a=u+dir*(w*.5+.47+.41*k)
     f.box(d,a,7.37,-.87,.405,.37,.47,dark)
     f.box(d,a,7.36,-.618,.305,.242,.092,amber)
    }
    for(let k=0;k<3;k++)f.box(d,u+dir*w*(.092+k*.19),6.94,-.727,.1,h+.24,.12,steel)
   }
  }
  if(b.dot<.44)continue
  const marks=paint.at(x,z),n=Math.floor((span-.36)/.95)
  for(let j=0;j<n;j++){
   const a=(j-n*.5)*.95
   if(major&&road.c===0&&Math.abs(a)<1.28)continue
   const k=major?1.49:.77
   marks.quad(ground(a,k+.47,.028),ground(a+.52,k+.47,.028),ground(a+.83,k,.028),ground(a+.31,k,.028),amber)
  }
 }
 hardware.finish(layers,lambert({side:T.DoubleSide}),292,true)
 display.finish(layers,boards(),294,false,false)
 paint.finish(layers,lambert({side:T.DoubleSide,polygonOffset:true,polygonOffsetUnits:-3,polygonOffsetFactor:-1.7}),97)
 warning(city,layers)
}

// A waist-high line appears at the actual collision boundary only as the
// player walks/drives up to it. In alleys the curved rim can cross sidewalks.
function warning(city:City,layers:Layers){
 const line=new Pool(96)
 let u=0
 const pt=(x:number,z:number):P3=>[x,city.height(x,z)-.06,z]
 let prev=pt(-1113,-300)
 const next=(p:P3)=>{
  const end=u+Math.hypot(p[0]-prev[0],p[2]-prev[2])
  const high=(a:P3):P3=>[a[0],a[1]+1.27,a[2]]
  line.at(p[0],p[2]).quad(prev,p,high(p),high(prev),0xffffff,[u,0,end,1])
  u=end;prev=p
 }
 for(let i=1;i<=845;i++)next(pt(-1113+3*i,-300))
 for(let i=1;i<=316;i++)next(pt(1422+300*Math.sin(Math.PI*i/316),-300*Math.cos(Math.PI*i/316)))
 for(let i=1;i<=845;i++)next(pt(1422-3*i,300))
 for(let i=1;i<=316;i++)next(pt(-1113-300*Math.sin(Math.PI*i/316),300*Math.cos(Math.PI*i/316)))
 const shader=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,
  vertexShader:`
  varying vec3 wp;
  varying vec2 edge;
  void main(){
   edge=uv;
   wp=position;
   gl_Position=projectionMatrix * modelViewMatrix * vec4(position,1.);
  }`,
  fragmentShader:`
  varying vec3 wp;
  varying vec2 edge;
  void main(){
   float alpha=1.-smoothstep(8.,28.,length(cameraPosition-wp));
   float v=edge.y;
   float band=1.-smoothstep(.013,.025,abs(v-.48));
   float bar=1.-smoothstep(.17,.212,abs(fract(edge.x*.9-v*.67)-.5));
   float seam=1.-smoothstep(.06,.073,abs(v-.68));
   gl_FragColor=vec4(1.,.46,.039,alpha*(band*.75+seam*bar*.81+.27*pow(1.-v,2.)));
   #include <colorspace_fragment>
  }`})
 shader.forceSinglePass=true
 line.finish(layers,shader,53,false,false)
}
