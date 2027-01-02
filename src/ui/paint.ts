import {TAU} from '../math'

export const ink='#101d24', acid='#e3ff55', aqua='#58f3da', coral='#ff6652', milk='#f8fcfd', dim='#bfd0dd'
export const panel='rgba(9, 20, 29, .88)',glass='rgba(9, 20, 29, .77)',edge='rgba(242,251,255,.21)'
export type Ctx=CanvasRenderingContext2D
type Color=string|CanvasGradient
export function path(c:Ctx,p:number[],fill?:Color,stroke?:Color,width=1,close=true){
 c.beginPath()
 for(let i=0;i<p.length;i+=2)i?c.lineTo(p[i],p[i+1]):c.moveTo(p[i],p[i+1])
 if(close)c.closePath()
 if(fill){c.fillStyle=fill;c.fill()}
 if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.stroke()}
}
export function round(c:Ctx,x:number,y:number,w:number,h:number,r:number,fill:Color,stroke?:Color,width=1){
 c.beginPath()
 c.roundRect(x,y,w,h,r)
 c.fillStyle=fill;c.fill()
 if(stroke){c.lineWidth=width;c.strokeStyle=stroke;c.stroke()}
}
export function disk(c:Ctx,x:number,y:number,r:number,fill?:Color,stroke?:Color,width=1,start=0,end=TAU){
 c.beginPath();c.arc(x,y,r,start,end)
 if(fill){c.fillStyle=fill;c.fill()}
 if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.stroke()}
}
export function shade(c:Ctx,power=.33,size=9,y=3){
 c.shadowColor=power?'rgba(0,8,15,'+power+')':'transparent';c.shadowBlur=size;c.shadowOffsetY=y
}
export function linear(c:Ctx,x:number,y:number,u:number,v:number,...stops:string[]){
 const g=c.createLinearGradient(x,y,u,v)
 stops.forEach((color,i)=>g.addColorStop(i/(stops.length-1),color));return g
}
export function type(c:Ctx,size:number,weight=650,number=false){
 c.font=number?'italic 800 '+size+'px Barlow, sans-serif':weight+' '+size+'px THRKR, "Noto Sans CJK KR", sans-serif'
}
export function label(c:Ctx,s:string,x:number,y:number,size:number,color=milk,weight=650,align:CanvasTextAlign='left',max?:number,number=false){
 type(c,size,weight,number)
 c.textAlign=align;c.textBaseline='middle';c.fillStyle=color
 if(max!==undefined)c.fillText(s,x,y,max)
 else c.fillText(s,x,y)
}
export function measure(c:Ctx,s:string,size:number,weight=650,number=false){
 type(c,size,weight,number);return c.measureText(s).width
}
export const paths={
 bus:'M7 3h10q3 0 3 3v12a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6q0-3 3-3ZM4 7h16M4 14h16m-13 2.5h1m8 0h1m-11 3v1.7m12-1.7v1.7',
 bell:'M4 17c2-2 2-4 2-7a6 6 0 0 1 12 0c0 3 0 5 2 7ZM10 20c1 2 3 2 4 0M12 2v1',
 fast:'M2 5l9 7-9 7ZM12 5l9 7-9 7Z',
 bolt:'M14.6 1 3 14h7l-1.2 9L21 9.6h-7.6Z',
 pause:'M5.5 4h4.8v16H5.5zM14 4h4.7v16H14z',
 play:'M6 3.3 21 12 6 20.7Z',
 solidpin:'M20 10c0 5.3-8 12-8 12s-8-6.7-8-12a8 8 0 1 1 16 0M15 10a3 3 0 1 0-6 0 3 3 0 0 0 6 0',
 pin:'M20 10c0 5.3-8 12-8 12s-8-6.7-8-12a8 8 0 1 1 16 0M15 10a3 3 0 1 0-6 0 3 3 0 0 0 6 0',
 sound:'M3 9H7l5-4v14l-5-4H3zM15.8 8.8a4.5 4.5 0 0 1 0 6.4M18 5.4a9 9 0 0 1 0 13.2',
 horn:'M4 9h6l8-5v16l-8-5H4zM4 9H2v6h2M6 15l1 5h3l-1-5M21 9v6M23 7v10',
 mute:'M3 9H7l5-4v14l-5-4H3zM16 9l5 6m-5 0 5-6',
 sun:'M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0M12 2v2m0 16v2M2 12h2m16 0h2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4M4.9 19.1l1.4-1.4m11.4-11.4 1.4-1.4',
 layers:'M2 7l10-5 10 5-10 5L2 7ZM2 12l10 5 10-5M2 17l10 5 10-5',
 map:'m2.6 5 6.2-2 6.4 2.6 6.2-2V19l-6.2 2-6.4-2.6-6.2 2ZM8.8 3v15.4m6.4-12.8V21',
 arrow:'M5 12h14m-6-6 6 6-6 6',
 left:'M19 12H5m6-6-6 6 6 6',
 check:'M4 12.5 9.5 18 20 6',
 camera:'M3 7h4l2-3h6l2 3h4a1 1 0 0 1 1 1v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8a1 1 0 0 1 1-1M16 13a4 4 0 1 1-8 0 4 4 0 0 1 8 0',
 car:'M3 18H2v-5l2.5-3 2-5h11l2 5 2.5 3v5H3Zm1.5-8h15M5 14h2.5m9 0H19M4 18v2m16-2v2',
 door:'M5 2.8h10l4 5V21H5ZM5 10h14m-10 4h3',
 accelerator:'M8 3h8a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2m2 4v10m4-10v10',
 slow:'M4 6h16a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2m3 4v4m5-4v4m5-4v4',
 drift:'M19.6 2.6 22 9.7 10.1 14 7.7 7Zm-9 9.6C-4 14 14 20 3 22m14-9c-9.9 3.6 6.8 6.4-3.5 9',
 rear:'M2 11 4 6h16l2 5-2 6H4zm5 4 5-5 5 5',
 hand:'M7 11V5a1.5 1.5 0 0 1 3 0v5-7a1.5 1.5 0 0 1 3 0v7-5a1.5 1.5 0 0 1 3 0v6-3a1.5 1.5 0 0 1 3 0v8a6 6 0 0 1-6 6H9l-6-7q-1.3-3 1-3l3 2z',
 radio:'M2 11v2m4-6v10m4-14v18m4-14v10m4-12v14m4-9v4',
 badge:'M19 9a7 7 0 1 1-14 0 7 7 0 0 1 14 0M8 15l-1.5 7L12 19l5.5 3L16 15M9.5 9l2 2 3-3.4',
 chip:'M5 5h14v14H5zM9 9h6v6H9zM9 2v3m6-3v3M9 19v3m6-3v3M2 9h3m-3 6h3m14-6h3m-3 6h3',
 flag:'M5 22V3c5-3 9 3 15 0v10c-6 3-10-3-15 0',
 target:'M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0M2 12h4m12 0h4M12 2v4m0 12v4M14 12a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
 alert:'M2 20 12 3 22 20Zm10-11v4m0 3v.3',
 run:'M15 3a1.5 1.5 0 1 1-3 0 1.5 1.5 0 1 1 3 0M5 11l3-4h5l3 4h5m-8-4-3 7 6 2v6M10 14l-4 6H2',
 route:'M12 22V10l7-7m-6 0h6v6M5 3l5 5M5 9V3h5',
 close:'M5 5l14 14M19 5 5 19',
 add:'M4 12h16M12 4v16',
 minus:'M4 12h16',
 settings:'M3 6h6m4 0h8M3 12h12m4 0h2M3 18h3m4 0h11M13 6a2 2 0 1 1-4 0 2 2 0 1 1 4 0m6 6a2 2 0 1 1-4 0 2 2 0 1 1 4 0m-9 6a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
 fullscreen:'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6',
 info:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 11v6m0-10v.2',
 back:'M4 10a8 8 0 1 1 2 8M4 4v6h6',
 compass:'m3 20 6-14 12-3-5 13Z M9 6l7 10',
} as const
export type Icon=keyof typeof paths
const fills=new Set<Icon>(['bolt','play','pause','solidpin'])
const cache=new Map<string,Path2D>()
export function glyph(c:Ctx,name:Icon,x:number,y:number,size:number,color=milk,weight=2){
 let g=cache.get(name);if(!g){g=new Path2D(paths[name]);cache.set(name,g)}
 c.save();c.translate(x-size*.5,y-size*.5);c.scale(size/24,size/24)
 c.lineJoin='round';c.lineCap='round'
 if(fills.has(name)){c.fillStyle=color;c.fill(g,'evenodd')}
 else{c.strokeStyle=color;c.lineWidth=weight;c.stroke(g)}
 c.restore()
}
export function svg(name:Icon,size=21){
 return '<svg width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="'+(fills.has(name)?'currentColor':'none')+'" stroke="'+(fills.has(name)?'none':'currentColor')+'" fill-rule="evenodd" stroke-width="1.95" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+paths[name]+'"/></svg>'
}
export const decimal=(n:number)=>('0'+Math.floor(n)).slice(-2)
export const seconds=(n:number)=>decimal(n/60)+':'+decimal(n%60)
export const lengthLabel=(m:number)=>m>=1000?(m/1000).toFixed(1)+' km':Math.ceil(m)+' m'

