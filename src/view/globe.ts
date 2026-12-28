import * as T from 'three'

// Han's measured socket fit in glTF metres. Sample more parallels in
// front of the iris and close each end with one vertex, avoiding UV seams.
const latitudes=[.09,.17,.235,.306,.36,.42,.48,.54,.61,.69,.78,.9,1.08,1.34,1.67,2.09,2.57,2.91]
const segments=40
const cache=new Map<number,T.BufferGeometry>()
export function eyeGeometry(head:number){
 const existing=cache.get(head)
 if(existing)return existing
 const pos:number[]=[],norm:number[]=[],index:number[]=[],weights:number[]=[],joints:number[]=[]
 const make=(side:number,x:number,y:number,z:number)=>{
  const id=pos.length/3
  pos.push(side*.0289+.0168*x,1.5899+.0125*y,-.05595+.0117*z)
  const n=new T.Vector3(x/16.8,y/12.5,z/11.7).normalize()
  norm.push(n.x,n.y,n.z)
  joints.push(head,0,0,0)
  weights.push(1,0,0,0)
  return id
 }
 for(const side of [-1,1]){
  const pole=make(side,0,0,-1)
  let start=0
  for(const a of latitudes){
   const prev=start
   start=pos.length/3
   for(let i=0;i<segments;i++){
    const phi=-2*Math.PI*i/segments
    make(side,Math.sin(a)*Math.cos(phi),Math.sin(a)*Math.sin(phi),-Math.cos(a))
    const j=(i+1)%segments
    if(!prev)index.push(pole,start+i,start+j)
    else index.push(prev+i,start+i,start+j,prev+i,start+j,prev+j)
   }
  }
  const rear=make(side,0,0,1)
  for(let i=0;i<segments;i++)index.push(rear,start+(i+1)%segments,start+i)
 }
 const g=new T.BufferGeometry()
 g.name='Han optical shells'
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 g.setAttribute('normal',new T.Float32BufferAttribute(norm,3))
 g.setAttribute('skinIndex',new T.Uint16BufferAttribute(joints,4))
 g.setAttribute('skinWeight',new T.Float32BufferAttribute(weights,4))
 g.setIndex(index)
 g.computeBoundingBox();g.computeBoundingSphere()
 cache.set(head,g)
 return g
}
