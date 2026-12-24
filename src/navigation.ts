import type {City} from './city'
import {type XZ,type Point,lineLength,len,lerp,segment,toXZ} from './math'
type Link={id:number;end:number;cost:number;rev:boolean}
type Vertex={p:XZ;links:Link[]}
type Edge={path:XZ[];from:number;to:number;road:number;length:number;curve:number[]}
type Anchor={edge:Edge;p:XZ;s:number;i:number}
function section(a:Anchor,toEnd:boolean){
 const line=a.edge.path
 return toEnd?[a.p,...line.slice(a.i+1)]:[a.p,...line.slice(0,a.i+1).reverse()]
}
function shorten(line:XZ[]){
 const result:XZ[]=[]
 for(const p of line){
  if(result.length&&len(result[result.length-1],p)<.15)continue
  if(result.length>1){
   const a=result[result.length-2],b=result[result.length-1]
   const t=segment(...b,...a,...p)
   if(Math.hypot(lerp(a[0],p[0],t)-b[0],lerp(a[1],p[1],t)-b[1])<.26)result.pop()
  }
  result.push(p)
 }
 return result
}
/** Weighted roadmap for the navigator. The game permits turning around and
 * travelling through a side lane in either direction during the outage. */
export class Navigation {
 private vertices:Vertex[]=[]
 private edges:Edge[]=[]
 private component=new Set<number>()
 constructor(readonly city:City){
  const dict=new Map<string,number>()
  const vertex=(p:XZ)=>{
   const id=p.join(',')
   if(!dict.has(id)){dict.set(id,this.vertices.length);this.vertices.push({p,links:[]})}
   return dict.get(id)!
  }
  for(const [road,path] of city.data.graph){
   const a=vertex(path[0]),b=vertex(path[path.length-1]),id=this.edges.length
   const length=lineLength(path),c=city.data.roads[road].c,cost=length*[.78,.86,.96,1,1.68][c]
   const curve=[0]
   for(let i=1;i<path.length;i++)curve.push(curve[i-1]+len(path[i-1],path[i]))
   this.vertices[a].links.push({id,end:b,cost,rev:false})
   this.vertices[b].links.push({id,end:a,cost,rev:true})
   this.edges.push({from:a,to:b,path,road,length,curve})
  }
  const stack=[this.edges.find(e=>e.road===0)!.from]
  while(stack.length){
   const id=stack.pop()!
   if(this.component.has(id))continue
   this.component.add(id)
   for(const l of this.vertices[id].links)stack.push(l.end)
  }
 }
 get coverage(){return {all:this.vertices.length,connected:this.component.size}}
 private anchor(p:XZ):Anchor{
  let result!:Anchor,score=1e10
  for(const edge of this.edges){
   if(!this.component.has(edge.from))continue
   const road=this.city.data.roads[edge.road]
   for(let i=0;i<edge.path.length-1;i++){
    const a=edge.path[i],b=edge.path[i+1],t=segment(...p,...a,...b)
    const x=lerp(a[0],b[0],t),z=lerp(a[1],b[1],t)
    const dist=Math.hypot(x-p[0],z-p[1])-road.w*.5+road.c*.6
    if(dist<score){score=dist;result={edge,p:[x,z],s:lerp(edge.curve[i],edge.curve[i+1],t),i}}
   }
  }
  return result
 }
 route(from:Point,to:Point):XZ[]{
  const start=this.anchor(toXZ(from)),finish=this.anchor(toXZ(to))
  if(start.edge===finish.edge){
   const [a,b]=start.s<finish.s?[start,finish]:[finish,start]
   const pts=[a.p,...a.edge.path.slice(a.i+1,b.i+1),b.p]
   return shorten([toXZ(from),...start===a?pts:pts.reverse(),toXZ(to)])
  }
  const costs=new Float64Array(this.vertices.length).fill(Infinity)
  const previous=new Map<number,Link>(),work=new Set<number>()
  const a=start.edge.from,b=start.edge.to
  costs[a]=start.s;costs[b]=start.edge.length-start.s;work.add(a);work.add(b)
  let final=-1,limit=Infinity
  while(work.size){
   let best=-1,f=Infinity
   for(const id of work){
    const d=costs[id]+.765*len(this.vertices[id].p,finish.p)
    if(d<f){f=d;best=id}
   }
   if(f>=limit || best<0)break
   work.delete(best)
   if(best===finish.edge.from||best===finish.edge.to){
    const w=costs[best]+(best===finish.edge.from?finish.s:finish.edge.length-finish.s)
    if(w<limit){limit=w;final=best}
   }
   for(const l of this.vertices[best].links){
    const next=costs[best]+l.cost
    if(next<costs[l.end]){
     costs[l.end]=next
     previous.set(l.end,{...l,end:best});work.add(l.end)
    }
   }
  }
  if(final===-1)return [toXZ(from),toXZ(to)]
  let current=final
  const middle:XZ[][]=[]
  while(previous.has(current)){
   const link=previous.get(current)!
   const path=this.edges[link.id].path
   middle.unshift(link.rev?[...path].reverse():path)
   current=link.end
  }
  return shorten([toXZ(from),...section(start,current===b),...middle.flat(),...section(finish,final===finish.edge.to).reverse(),toXZ(to)])
 }
}

