import {clamp,smooth} from '../math'

// A dimensionless estimate of incident light. The street and studio use
// their own light intensities. Display exposure and post effects stay out.
export function illumination(sky:number,sun:number,ambient:number,direct:number,
                             cabin:number,forward:number){
 const diffuse=ambient*(.13+.87*sky)
 const beam=direct*(.06+.94*sun)*(.55+.45*sky)*(.53+.47*clamp(forward,0,1))
 return Math.max(0,(diffuse+beam)*(1-.71*clamp(cabin,0,1)))
}

// Model two stages. A brief low-pass filters small patches of sun,
// then the muscle closes faster than it opens. The shader consumes mm.
export class Pupil {
 readonly radius={value:2.39}
 incident=1.95
 update(dt:number,light:number){
  if(dt<=0||!Number.isFinite(dt+light))return
  // Integrate only elapsed game time. Substeps bound the error at low FPS.
  for(let t=Math.min(.25,dt);t>1e-8;t-=1/120){
   const step=Math.min(t,1/120)
   this.incident+=(Math.max(0,light)-this.incident)*-Math.expm1(-step/.115)
   const target=3.36-1.62*smooth(.015,1.55,Math.log1p(this.incident))
   const tau=target<this.radius.value?.265:.83
   this.radius.value+=(target-this.radius.value)*-Math.expm1(-step/tau)
  }
 }
}

type Pixels={width:number,height:number,data:ArrayLike<number>}

// Read the baked sky, barrier and ground channels once when the light field
// is loaded. Keep a low-resolution copy, never read the rendered frame.
export function meterImage(image:HTMLImageElement|Pixels){
 if('data' in image)return image
 const canvas=document.createElement('canvas')
 canvas.width=1024;canvas.height=320
 const ctx=canvas.getContext('2d')
 if(!ctx)return
 // A height channel must retain the original discrete sample until
 // the visibility test. Smooth only the resulting light values.
 ctx.imageSmoothingEnabled=false
 ctx.drawImage(image,0,0,canvas.width,canvas.height)
 return ctx.getImageData(0,0,canvas.width,canvas.height)
}
export function streetLight(field:Pixels|undefined,x:number,y:number,z:number,ambient:number,direct:number,
                            cabin:number,forward:number){
 if(!field)return illumination(.77,.5,ambient,direct,cabin,forward)
 const {width,height,data}=field
 const u=clamp((x+1600)/3520*width-.5,0,width-1)
 const v=clamp((z+550)/1100*height-.5,0,height-1)
 const i=Math.floor(u),j=Math.floor(v)
 let flux=0
 // Interpolate light after the height test. Interpolating barrier heights
 // instead causes tall buildings to cast a shadow into the neighbouring cell.
 for(let b=0;b<2;b++)for(let a=0;a<2;a++){
  const k=4*(Math.min(height-1,j+b)*width+Math.min(width-1,i+a))
  const weight=(a?u-i:1-u+i)*(b?v-j:1-v+j)
  const access=data[k]/255
  const sky=access+(1-access)*smooth(0,31,y+10-data[k+2]/3.7)
  const sun=smooth(-1.35,1.5,y+10.72-data[k+1])
  flux+=weight*illumination(sky,sun,ambient,direct,cabin,forward)
 }
 return flux
}
