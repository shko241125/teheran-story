import {Draw,type P3,type V4} from './mesh'

// THD1 is an aerial-only ribbon network, independent of the driving and
// pathfinding graph. Each vertex retains metric offsets for the lane paint.
export function ribbons(bytes:ArrayBuffer){
 const b=new DataView(bytes)
 if(bytes.byteLength<8||b.getUint32(0)!==0x54484431)throw Error('invalid roadway file')
 const count=b.getUint32(4,true),d=new Draw(true)
 let at=8
 for(let i=0;i<count;i++){
  const flags=b.getUint8(at),w=b.getUint8(at+1)/8,n=b.getUint16(at+2,true)
  if(!w||n<2||at+8+n*6>bytes.byteLength)throw Error('invalid roadway path')
  at+=8
  const sel=flags&3,viaduct=!!(flags&4),one=!!(flags&8),rail=sel===3
  const spec:V4=[w,flags>>4,sel,one?1:0]
  const xy:P3[]=[]
  for(let j=0;j<n;j++,at+=6){
   xy.push([b.getInt16(at,true)*.25,b.getInt16(at+4,true)*.25,b.getInt16(at+2,true)*.25])
  }
  const off=xy.map((p,j)=>{
   const a=xy[Math.max(0,j-1)],q=xy[Math.min(n-1,j+1)]
   const t=Math.atan2(q[2]-a[2],q[0]-a[0])
   const dx=-Math.sin(t),dz=Math.cos(t)
   const point=(u:number,h:number):P3=>[p[0]+dx*u,p[1]+h,p[2]+dz*u]
   return point
  })
  let length=0,post=24
  for(let j=1;j<n;j++){
   const a=xy[j-1],p=xy[j],u=off[j-1],v=off[j]
   const l=Math.hypot(p[0]-a[0],p[2]-a[2]),half=w/2
   // Keep the same lateral coordinate along both sides of each join.
   d.quad(u(half,0),v(half,0),v(-half,0),u(-half,0),0xffffff,[length,half,length+l,-half],spec)
   length+=l
   if(!viaduct)continue
   const h=rail?1.23:1.77
   for(const s of [-1,1]){
    const r=s*half
    const a=s<0?v:u,b=s<0?u:v
    d.quad(a(r,-h),b(r,-h),b(r,.37),a(r,.37),0x617075)
    d.quad(a(r,.37),b(r,.37),b(r-s*.49,.37),a(r-s*.49,.37),0xbfbeb1)
   }
   if(length>post){
    const [x,y,z]=p
    d.pole(x,y-29,z,29-h*.49,w*.109,w*.134,0x838a8b,5)
    post+=51
   }
  }
 }
 if(at!==bytes.byteLength)throw Error('extra roadway data')
 const g=d.make()
 g.setAttribute('lane',g.getAttribute('detail'))
 g.deleteAttribute('detail')
 return g
}
