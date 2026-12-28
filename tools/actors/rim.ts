import * as T from 'three'

// Offline only. Compare deformed fingers with the actual vehicle GLB,
// including switches, paddles and spokes. Units in the audit are mm.
const sin=Math.sin(Math.PI/9),cos=Math.cos(Math.PI/9)
function leather(p:T.Vector3){
 const d=Math.hypot(Math.hypot(p.x,p.y*cos-p.z*sin)-176,p.y*sin+p.z*cos)
 return Math.abs(d-17.5)<.1
}

const hit=new T.Vector3(),ray=new T.Ray()
function edge(a:T.Vector3,b:T.Vector3,t:T.Triangle){
 ray.origin.copy(a)
 // An unnormalised direction still describes the same ray.
 ray.direction.subVectors(b,a)
 return !!ray.intersectTriangle(t.a,t.b,t.c,false,hit)&&hit.distanceToSquared(a)<=ray.direction.lengthSq()
}
function cuts(t:T.Triangle,u:T.Triangle){
 return edge(t.a,t.b,u)||edge(t.b,t.c,u)||edge(t.c,t.a,u)
}

function wheelFaces(wheel:T.Object3D){
 const faces:{rim:boolean,triangle:T.Triangle,box:T.Box3}[]=[]
 const inverse=wheel.matrixWorld.clone().invert()
 wheel.traverse(item=>{
  if(!(item as T.Mesh).isMesh)return
  const matrix=new T.Matrix4().multiplyMatrices(inverse,item.matrixWorld)
  const geo=(item as T.Mesh).geometry as T.BufferGeometry
  const p=geo.attributes.position,idx=geo.index!
  const verts=Array.from({length:p.count},(_,i)=>
   new T.Vector3().fromBufferAttribute(p,i).applyMatrix4(matrix).multiplyScalar(1000))
  for(let k=0;k<idx.count;k+=3){
   const a=verts[idx.getX(k)],b=verts[idx.getX(k+1)],c=verts[idx.getX(k+2)]
   faces.push({rim:leather(a)&&leather(b)&&leather(c),
    triangle:new T.Triangle(a,b,c),box:new T.Box3().setFromPoints([a,b,c])})
  }
 })
 return faces
}

// Finger identity follows the rest-frame channels, independent of the
// pose. Restrict the four fingertips to the region below the webbing.
function digit(mesh:T.SkinnedMesh,i:number){
 const {position:p,skinIndex:bi,skinWeight:bw}=mesh.geometry.attributes
 const base=p.getX(i)<0?0:5
 for(let j=0;j<4;j++){
  if(bw.getComponent(i,j)>.5&&mesh.skeleton.bones[bi.getComponent(i,j)].name.startsWith('Thumb'))return base
 }
 if(p.getY(i)>.753)return -1
 const z=p.getZ(i)
 return base+(z<-.0388?1:z<-.02045?2:z<-.0027?3:4)
}

export function inspectGrip(actor:T.Object3D,wheel:T.Object3D){
 // Attached SkinnedMesh updates its inverse bind on updateMatrixWorld,
 // including when the car has just been replaced in the garage.
 actor.updateWorldMatrix(true,false)
 actor.updateMatrixWorld(true)
 wheel.updateWorldMatrix(true,true)
 const mesh=actor.getObjectByName('Han_Isol_2') as T.SkinnedMesh
 const faces=wheelFaces(wheel),local=wheel.matrixWorld.clone().invert().multiply(mesh.matrixWorld)
 if(!faces.some(face=>face.rim))throw new Error("Missing steering rim geometry")
 // Index faces by a 6 mm slab across the wheel. A pair spanning
 // several slabs is reported only at its first possible overlap.
 const slab=(x:number)=>Math.floor(x/6)
 const bins=new Map<number,typeof faces>()
 for(const f of faces){
  for(let x=slab(f.box.min.x);x<=slab(f.box.max.x);x++){
   if(!bins.has(x))bins.set(x,[])
   bins.get(x)!.push(f)
  }
 }
 const {position:p}=mesh.geometry.attributes,index=mesh.geometry.index!
 const gaps=Array<number>(10).fill(Infinity),pads=Array<number>(10).fill(0)
 const closest=new T.Vector3(),verts:T.Vector3[]=[],bounds=new T.Box3()
 for(let i=0;i<p.count;i++){
  if(Math.abs(p.getX(i))<.18||p.getY(i)>.831)continue
  const point=mesh.getVertexPosition(i,new T.Vector3()).applyMatrix4(local).multiplyScalar(1000)
  verts[i]=point
  const k=digit(mesh,i)
  if(k<0)continue
  let distance=Infinity
  bounds.set(point,point).expandByScalar(2)
  for(let x=slab(bounds.min.x);x<=slab(bounds.max.x);x++)for(const face of bins.get(x)??[]){
   if(!face.rim||!bounds.intersectsBox(face.box))continue
   const q=face.triangle.closestPointToPoint(point,closest)
   distance=Math.min(distance,q.distanceTo(point))
  }
  if(distance<1.5)pads[k]++
  gaps[k]=Math.min(gaps[k],distance)
 }
 let rim=0,other=0
 const tri=new T.Triangle()
 for(let j=0;j<index.count;j+=3){
  const a=verts[index.getX(j)],b=verts[index.getX(j+1)],c=verts[index.getX(j+2)]
  if(!a||!b||!c)continue
  tri.set(a,b,c)
  bounds.setFromPoints([a,b,c])
  for(let x=slab(bounds.min.x);x<=slab(bounds.max.x);x++)for(const face of bins.get(x)??[]){
   if(!bounds.intersectsBox(face.box)||x!==slab(Math.max(bounds.min.x,face.box.min.x)))continue
   if(cuts(tri,face.triangle)||cuts(face.triangle,tri)){
    if(face.rim)rim++
    else other++
   }
  }
 }
 return {rim,other,gaps,pads}
}
