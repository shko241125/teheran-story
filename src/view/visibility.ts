import * as T from 'three'
import {tileKey} from './mesh'

// Keep one draw per material while skipping whole groups of geometry.
// Vertices stay resident. The index or instance streams are compacted
// only when a tile enters or leaves the frustum.
interface Tile {
 members:number[]
 bounds:T.Box3
 aerial:boolean
 visible:boolean
 // Street replacement tiles additionally obey the exact local LOD band.
 lod?:[number,number,number,number]
}
function getTile(tiles:Map<number,Tile>,key:number,aerial=false){
 let tile=tiles.get(key)
 if(!tile){
  tile={members:[],bounds:new T.Box3(),aerial,visible:false}
  tiles.set(key,tile)
 }
 return tile
}
type Selection=(camera:T.PerspectiveCamera,frustum:T.Frustum)=>void

function compact(list:Map<number,Tile>,attributes:T.BufferAttribute[],finish:(count:number)=>void,local?:{value:T.Vector3}):Selection{
 const groups=[...list.values()].map(t=>{
  const data=attributes.map(a=>{
   const {array,itemSize}=a
   const block=new (array.constructor as T.TypedArrayConstructor)(t.members.length*itemSize)
   for(let i=0,j=0;i<t.members.length;i++){
    const k=t.members[i]*itemSize
    for(let m=0;m<itemSize;m++)block[j++]=array[k+m]
   }
   return block
  })
  const size=t.members.length
  t.members=[]
  return {t,data,size}
 })
 for(const a of attributes)a.setUsage(T.DynamicDrawUsage)
 let first=true
 return (camera,volume)=>{
  const long=camera.far>2000
  let dirty=first
  first=false
  for(let i=0;i<groups.length;i++){
   const t=groups[i].t
   let show=(!t.aerial||long)&&volume.intersectsBox(t.bounds)
   if(show&&t.lod&&local){
    const focus=local.value,lod=t.lod
    const dx=focus.x-lod[0],dz=focus.y-lod[1],r=lod[2]*focus.z+lod[3]-.02
    show=dx*dx+dz*dz>=r*r
   }
   if(show!==t.visible){dirty=true;t.visible=show}
  }
  if(!dirty)return
  let count=0
  for(let k=0;k<groups.length;k++){
   const g=groups[k]
   if(!g.t.visible)continue
   for(let j=0;j<attributes.length;j++){
    const a=attributes[j]
    a.array.set(g.data[j],count*a.itemSize)
   }
   count+=g.size
  }
  finish(count)
  if(!count)return
  for(const a of attributes){
   a.clearUpdateRanges()
   a.addUpdateRange(0,count*a.itemSize)
   a.needsUpdate=true
  }
 }
}
export class HorizonCulling {
 private readonly views:Selection[]=[]
 private readonly matrix=new T.Matrix4()
 private readonly frustum=new T.Frustum()
 // This runs before WebGLRenderer updates its GPU attributes. Mirror and
 // main cameras can therefore use independent selections in a single tick.
 prepare=(camera:T.PerspectiveCamera)=>{
  this.matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
  this.frustum.setFromProjectionMatrix(this.matrix)
  // Large-scale world shaders compress only camera-space z after 880m,
  // with the near and lateral clip planes unchanged. The short mirror
  // frustum does not reach that range and retains its own far clip.
  if(camera.far>=1280&&camera.far<2000)this.frustum.planes[4].constant+=49000
  for(const update of this.views)update(camera,this.frustum)
 }
 surface(mesh:T.Mesh,local?:{value:T.Vector3},aerial=false){
  const g=mesh.geometry,idx=g.index!,pos=g.getAttribute('position')
  const bands=g.getAttribute('detail')
  const tiles=new Map<number,Tile>(),p=new T.Vector3()
  for(let j=0;j<idx.count;j+=3){
   const a=idx.getX(j)
   let tile:Tile
   if(bands){
    const x=bands.getX(a),z=bands.getY(a),r=bands.getZ(a)
    tile=getTile(tiles,(x+30000)*131072+2*(z+30000)+(r>500?1:0))
    if(!tile.lod)tile.lod=[x,z,r,bands.getW(a)]
   }else{
    const x=pos.getX(a),z=pos.getZ(a)
    const near=Math.max(Math.abs(x),Math.abs(z))<4800
    tile=getTile(tiles,tileKey(x,z,near?350:1312)+(near?1000000:0),aerial)
   }
   for(let i=0;i<3;i++){
    const k=idx.getX(j+i)
    // Use the whole triangle for bounds, even at a tile seam.
    tile.bounds.expandByPoint(p.fromBufferAttribute(pos,k))
    tile.members.push(j+i)
   }
  }
  this.views.push(compact(tiles,[idx],count=>g.setDrawRange(0,count),local))
 }
 instances(mesh:T.Mesh<T.InstancedBufferGeometry>,streetCount:number,isForest=false){
  const g=mesh.geometry
  const names=isForest?['base','crown']:['placement','volume','paint']
  const attrs=names.map(key=>g.getAttribute(key) as T.BufferAttribute)
  const [base,size]=attrs
  const tiles=new Map<number,Tile>(),p=new T.Vector3()
  for(let j=0;j<g.instanceCount;j++){
   const x=base.getX(j),y=base.getY(j),z=base.getZ(j)
   const reach=isForest?Math.max(size.getX(j)*.25,size.getY(j)*.5):Math.hypot(size.getX(j),size.getZ(j))*.51
   const h=isForest?size.getY(j)*.5+reach:size.getY(j)
   const aerial=isForest||j>=streetCount
   const key=tileKey(x,z,isForest?327:256)+(aerial?1000000:0)
   const tile=getTile(tiles,key,aerial)
   tile.bounds.expandByPoint(p.set(x-reach,isForest?y-reach:y,z-reach))
   tile.bounds.expandByPoint(p.set(x+reach,y+h,z+reach))
   tile.members.push(j)
  }
  this.views.push(compact(tiles,attrs,count=>g.instanceCount=count))
 }
}
