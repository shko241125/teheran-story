import * as T from 'three'
import type {Game} from '../game'
import {clamp} from '../math'
import type {CarView} from './assets'

const amber=new T.Color(0xff8819),reflect=new T.Color(0xff302b),white=new T.Color(0xe3edf4)
const match=(v:T.Color,c:T.Color)=>Math.abs(v.r-c.r)+Math.abs(v.g-c.g)+Math.abs(v.b-c.b)<.009

/** Tag the pre-existing reflector meshes in the Blender export. Using
 * vertex colours alone would also illuminate the seat-belt release, deck
 * lettering and the controls. Coordinates are local to each moving part.
 * The first two components sequence outwards from each lamp's inner edge. */
export function circuits(geom:T.BufferGeometry,piece:string,kind:number){
 const p=geom.getAttribute('position'),c=geom.getAttribute('color')
 if(!c||!p)return
 const body=piece==='Body',door=piece==='door_L'||piece==='door_R'
 const attr=new T.Uint8BufferAttribute(new Uint8Array(p.count*4),4,true)
 const test=new T.Color()
 if(body||door)for(let i=0;i<p.count;i++){
  const x=p.getX(i),u=Math.abs(x),z=p.getZ(i),y=p.getY(i)
  test.setRGB(c.getX(i),c.getY(i),c.getZ(i))
  const orange=match(test,amber)
  if(body&&z>1.7&&u>.27&&match(test,white)){
   attr.setZ(i,1);continue
  }
  if(body&&kind===2&&orange&&y>1.6){
   attr.setW(i,x>0?1:.48);continue
  }
  const rear=body&&z>1.7&&u>.28&&(orange||match(test,reflect))
  const nose=body&&z< -1.7&&orange
  if(!rear&&!nose&&!(door&&orange))continue
  const threshold=door?(u-.14)*6.55:rear?kind===0?(u-.411)*3.8:kind===1?(u-.446)*2.68:(u-.659)*4.65:(u-.28)*1.25
  attr.setComponent(i,x<0?0:1,clamp(threshold,.11,.94))
 }
 return attr
}

/** An extra vertex attribute avoids a separate draw per bulb. Geometry
 * is shared across clones. Materials and electrical state belong to each
 * vehicle, so a following van cannot flash the player's turn signals. */
export class Bulbs{
 readonly drive=new T.Vector4()
 constructor(car:CarView){
  car.visual.traverse(o=>{
   if(!(o instanceof T.Mesh))return
   const mat=o.material as T.MeshStandardMaterial
   if(mat.name!=='Trim')return
   const geom=o.geometry
   if(!geom.hasAttribute('circuit')){
    const a=circuits(geom,o.parent?.name||'',car.kind)
    if(a)geom.setAttribute('circuit',a)
   }
   mat.onBeforeCompile=shader=>{
    shader.uniforms.vehiclePower={value:this.drive}
    shader.vertexShader='attribute vec4 circuit; uniform vec4 vehiclePower; varying vec2 vPower;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
     #include <begin_vertex>
     float flux = (circuit.x>0.0&&vehiclePower.x>=circuit.x||circuit.y>0.0&&vehiclePower.y>=circuit.y)?1.0:0.0;
     if (circuit.w>0.0 && vehiclePower.w>0.0)
       flux=(circuit.w>.75)==(vehiclePower.w>.75)?1.0:.12;
     vPower=vec2(flux,circuit.z*vehiclePower.z);
    `)
    shader.fragmentShader='varying vec2 vPower;\n'+shader.fragmentShader.replace('#include <emissivemap_fragment>',`
     #include <emissivemap_fragment>
     totalEmissiveRadiance+=vec3(4.2,.993,.024)*vPower.x+vec3(2.1,2.42,2.5)*vPower.y;
    `)
   }
   mat.customProgramCacheKey=()=>'thr-vehicle-bulbs'
  })
 }
 tick(g:Game){
  const f=g.indicators,t=g.time
  const roof=g.state.kind===2&&(f.signal===2||g.story&&g.chase.active)
  this.drive.set(f.phase(t,-1),f.phase(t,1),g.car.snap[28]<0||g.car.speed<-.34?1:0,
   roof?(g.state.settings.reduced||t%1.4<.7?1:.48):0)
 }
}
