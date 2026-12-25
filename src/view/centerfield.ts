import {polygonCenter,type Building} from '../city'
import {len,type XZ} from '../math'
import {frame,type Draw,type V4} from './mesh'

const west='836753662',east='836753661'
export const isCenterfield=(b:Building)=>b.id===west||b.id===east

/** Both mapped footprints begin with the north perimeter, running east.
 * Derive each local frame from that edge and the original polygon centre.
 * The west polygon has an additional vertex on its southern frontage. */
export function centerfieldPlan(b:Building){
 const [x,z]=polygonCenter(b.xy)
 const [a,q,r]=b.xy
 const theta=Math.atan2(q[1]-a[1],q[0]-a[0])
 const w=len(a,q),depth=len(q,r)
 const outline:XZ[]=[]
 for(let i=0;i<4;i++){
  const side=frame(x,0,z,theta+i*Math.PI/2)
  const u=(i%2?depth:w)*.5,v=(i%2?w:depth)*.5
  // Three shallow planes and a narrow bevel. The slight change of
  // normals separates the three reflections even from a moving car.
  for(const [p,t] of [[u-1.15,v-.87],[u*.36,v],[-u*.36,v],[1.15-u,v-.87]]){
   const [xx,,zz]=side.pt(p,0,t)
   outline.push([xx,zz])
  }
 }
 return {x,z,w,depth,theta,outline}
}

type Trim={crown:Draw,street:Draw,seed:number}
const pale=0xd6d1bf,satin=0xafa798,edge=0x788992,shade=0x344b58
const lobbyHeight=11.36

// Sweep only the three visible faces of each projecting rim. Shared
// mitre points close the bevels without internal end caps or overlaps.
function rim(d:Draw,plan:ReturnType<typeof centerfieldPlan>,y:number,height:number,scale:number,color:number){
 const {x,z,outline}=plan
 const outer=outline.map(([u,v]):XZ=>[x+(u-x)*scale,z+(v-z)*scale])
 const hi=y+height
 for(let i=0;i<outer.length;i++){
  const j=(i+1)%outer.length
  const a=outer[j],b=outer[i],p=outline[j],q=outline[i]
  d.wall(a,b,y,hi,color)
  d.quad([a[0],hi,a[1]],[b[0],hi,b[1]],[q[0],hi,q[1]],[p[0],hi,p[1]],color)
  d.quad([p[0],y,p[1]],[q[0],y,q[1]],[b[0],y,b[1]],[a[0],y,a[1]],color)
 }
}

/** An inset plant room with twin cooling banks. The fan and its grille
 * share one upward-facing surface per section instead of complete tubes. */
function plant(d:Draw,f:ReturnType<typeof frame>,h:number){
 f.box(d,0,h-1.04,0,30,.44,27,0x9fa6a4)
 for(const sign of [-1,1]){
  f.box(d,sign*9.25,h-.6,0,8.33,.64,22.73,edge)
  f.box(d,sign*3.94,h-.59,0,1.8,.52,23.6,satin)
  for(let i=0;i<5;i++){
   const v=(i-2)*4.44
   f.box(d,sign*9.25,h-.22,v,7.68,.14,3.94,0x839194)
   for(const offset of [-1.91,1.91]){
    const u=sign*9.25+offset
    const fan=(k:number)=>f.pt(u+Math.sin(k*Math.PI/5)*1.63,h-.12,v+Math.cos(k*Math.PI/5)*1.63)
    const hub=f.pt(u,h-.12,v)
    for(let k=0;k<10;k++)d.tri(hub,fan(k),fan(k+1),k%2?0x25323a:0x303f48)
    const grille=(x:number,z:number)=>f.pt(u+x,h-.072,v+z)
    for(let j=-1;j<=1;j++){
     const x=j*.84,r=j===0?1.61:1.37
     d.quad(grille(x-.06,r),grille(x+.06,r),grille(x+.06,-r),grille(x-.06,-r),0x819297)
    }
   }
  }
 }
}

/** Street and distant renderer use identical world coordinates. Infill
 * stores the culling tile in detail and negative U for glass. */
export function centerfield(d:Draw,b:Building,base:number,trim?:Trim,tile?:V4){
 const plan=centerfieldPlan(b)
 const {outline,x,z,theta}=plan,h=b.h
 const sill=base+lobbyHeight,roof=base+h,screen=roof-7.25
 const glass=(a:XZ,q:XZ,low:number,high:number,levels:number,bays:number,col:number,kind:number)=>{
  if(tile)d.wall(q,a,low,high,col,[-1,0,-1-bays,levels],tile)
  else d.wall(q,a,low,high,col,[0,0,bays,levels],[kind,levels,trim!.seed,low])
 }
 if(tile)for(let i=0;i<b.xy.length;i++){
  const a=b.xy[i],q=b.xy[(i+1)%b.xy.length]
  glass(a,q,base-6,sill,1,Math.max(1,Math.round(len(a,q)/2)),0x687e88,7)
 }
 d.roof(b.xy,sill,0x888d8d,tile)
 for(let i=0;i<outline.length;i++){
  const a=outline[i],q=outline[(i+1)%outline.length]
  const corner=i%4===3,middle=i%4===1
  const span=len(a,q),bays=Math.max(1,Math.round(span/1.51))
  const tint=corner?0x527281:middle?0x7794a0:0x94b0ba
  glass(a,q,sill,screen,b.l-4,bays,tint,corner?8:9)
  glass(a,q,screen,roof,2,bays,corner?0x465965:0x718997,8)
  if(!trim)continue
  const {street,crown}=trim
  const face=frame((a[0]+q[0])/2,base,(a[1]+q[1])/2,Math.atan2(a[1]-q[1],a[0]-q[0]))
  // A narrow parapet surrounds a recessed mechanical deck.
  face.face(crown,0,h-.65,.036,span,.46,shade)
  face.face(crown,0,h-7.3,.085,span,.34,satin)
  face.face(street,0,lobbyHeight+.54,.075,span,.26,shade)
  if(corner)continue
  // Folded sun blades. Only the three visible faces are generated.
  // Wide paired blades frame each crease and reach the roofline.
  for(let j=0;j<=bays;j++){
   const u=(j/bays-.5)*span
   const joint=middle&&(j===0||j===bays)
   if(joint){
    face.box(crown,u,h*.5+lobbyHeight*.5-.15,.14,.94,h-lobbyHeight-.3,.42,shade,undefined,true)
    for(const sign of [-1,1]){
     face.box(crown,u+sign*.379,h*.5+lobbyHeight*.5-.15,.36,.212,h-lobbyHeight-.3,.32,pale,undefined,true)
    }
    continue
   }
   if((i%4===0&&j===0)||(i%4===2&&j===bays))continue
   const post=j===0||j===bays
   const width=post?.122:.069,project=post?.4:j%3===0?.307:.23
   const start=lobbyHeight+.43,end=h-.42
   const pairs=[[-width,-.015],[-width*.62,project],[width*.62,project],[width,-.015]]
   for(let k=0;k<3;k++){
    const [s,t]=pairs[k],[m,n]=pairs[k+1]
    const [ax,,az]=face.pt(u+s,0,t),[bx,,bz]=face.pt(u+m,0,n)
    street.wall([ax,az],[bx,bz],base+start,base+end,k===1?pale:k===0?edge:satin)
   }
  }
  // Horizontal ventilation slots behind the louvres at the crown.
  for(let row=0;row<7;row++)face.face(street,0,h-1.05-row*.38,.056,span-.21,.166,shade)
 }
 d.roof(outline,roof-1.25,0x727e83,tile)
 // Inner side of the screen is visible from the surrounding rooftops.
 for(let i=0;i<outline.length;i++){
  d.wall(outline[i],outline[(i+1)%outline.length],roof-1.25,roof,0x8b9599,undefined,tile)
 }
 if(trim){
  rim(trim.crown,plan,roof-.42,.42,1.009,pale)
  rim(trim.street,plan,sill-.06,.48,1.016,satin)
  plant(trim.street,frame(x,base,z,theta),h)
 }
 return plan
}

// Original monoline lettering for the covered entrance. Each stroke is a
// single quad in the existing close-range tile, with no font texture.
const glyphs:Record<string,number[][]>={
 C:[[4,6,0,6,0,0,4,0]],E:[[4,6,0,6,0,0,4,0],[0,3,3.5,3]],
 N:[[0,0,0,6,4,0,4,6]],T:[[0,6,4,6],[2,6,2,0]],
 R:[[0,0,0,6,3,6,4,5,4,4,3,3,0,3],[2,3,4,0]],
 F:[[0,0,0,6,4,6],[0,3,3.5,3]],I:[[2,0,2,6]],L:[[0,6,0,0,4,0]],
 D:[[0,0,0,6,2.7,6,4,4.7,4,1.3,2.7,0,0,0]]
}
export function centerfieldCanopy(mid:Draw,close:Draw,x:number,y:number,z:number,angle:number){
 const f=frame(x,y,z,angle)
 f.box(mid,0,5.86,4.54,15.8,1.13,.24,shade)
 for(const sign of [-1,1])f.box(mid,0,5.86+sign*.552,4.678,15.9,.065,.08,satin)
 const name='CENTERFIELD'
 for(let i=0;i<name.length;i++){
  for(const path of glyphs[name[i]])for(let j=2;j<path.length;j+=2){
   const u=path[j-2],v=path[j-1],a=path[j],b=path[j+1],n=Math.hypot(a-u,b-v)
   const dx=(a-u)*.274/n,dy=(b-v)*.274/n
   const point=(p:number,q:number)=>f.pt((i-5)*.914+(p-2)*.121,5.86+(q-3)*.116,4.67)
   close.quad(point(u-dx+dy,v-dy-dx),point(a+dx+dy,b+dy-dx),
    point(a+dx-dy,b+dy+dx),point(u-dx-dy,v-dy+dx),0xf4e2b8)
  }
 }
}
