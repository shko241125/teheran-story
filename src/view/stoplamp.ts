import * as T from 'three'
import {CARS} from '../drive'

/** The guide strips on the body sweep around the corner in both X and Z.
 * Recover the transverse coordinate from each face's most vertical edge.
 * A single byte per vertex is enough. The short boxed lamps on the van
 * use their physical dimensions in the shader instead. */
export function guideHeight(g:T.BufferGeometry){
 const p=g.getAttribute('position'),indices=g.index
 const weight=new Float32Array(p.count),row=new Uint8Array(p.count).fill(128)
 const edge=(a:number,b:number)=>{
  const h=p.getY(b)-p.getY(a)
  if(Math.abs(h)<.003)return
  const slope=Math.abs(h)/(.001+Math.hypot(p.getX(b)-p.getX(a),p.getZ(b)-p.getZ(a)))
  if(slope<.65)return
  if(slope>weight[a]){row[a]=h>0?0:255;weight[a]=slope}
  if(slope>weight[b]){row[b]=h>0?255:0;weight[b]=slope}
 }
 for(let i=0;i<(indices?.count??p.count);i+=3){
  const a=indices?.getX(i)??i,b=indices?.getX(i+1)??i+1,c=indices?.getX(i+2)??i+2
  edge(a,b);edge(b,c);edge(c,a)
 }
 return new T.Uint8BufferAttribute(row,1,true)
}

// The red housing remains visible between optical cells. Subpixel cells
// cross-fade into one luminous strip as the chase camera pulls away.
const lens=`
 #include <emissivemap_fragment>
 vec3 pLamp=vGuide.xyz;
 bool tower=lampConfig.z>.5&&pLamp.y<1.4;
 vec2 prism=tower ? vec2(abs(pLamp.x)*32.,pLamp.y*36.) :
   vec2((abs(pLamp.x)+lampConfig.x-pLamp.z)*lampConfig.y,vGuide.w);
 vec2 footprint=fwidth(prism);
 float principal=1.-smoothstep(.19,.85,max(footprint.x,footprint.y));
 vec2 cell=abs(fract(prism)-.5)*2.;
 float seat=1.-smoothstep(.78,.98,max(cell.x,cell.y));
 float guide=1.-smoothstep(.32,.96,cell.y);
 float iris=1.-smoothstep(.02,.77,length(cell*vec2(1.,1.38)));
 float reflector=tower?seat:mix(guide,seat,.45);
 float lensOn=smoothstep(.6,1.9,emissive.r);
 float power=mix(1.,.076+reflector*.82+iris*.95,principal);
 diffuseColor.rgb*=mix(.83,.23+.62*reflector,principal);
 totalEmissiveRadiance*=power;
 totalEmissiveRadiance+=vec3(1.13,.183,.078)*principal*iris*(.16+lensOn);
`

export function stopLamp(geo:T.BufferGeometry,mat:T.MeshStandardMaterial,kind:number){
 if(!geo.hasAttribute('guideHeight'))geo.setAttribute('guideHeight',guideHeight(geo))
 const config=new T.Vector3(CARS[kind].l*.5,kind===1?38:29,kind===2?1:0)
 const compile=mat.onBeforeCompile.bind(mat),key=mat.customProgramCacheKey()+'|stopLamp'
 mat.customProgramCacheKey=()=>key
 mat.onBeforeCompile=(shader,renderer)=>{
  compile(shader,renderer)
  shader.uniforms.lampConfig={value:config}
  const field='varying vec4 vGuide;\n'
  shader.vertexShader=field+'attribute float guideHeight;\n'+shader.vertexShader
   .replace('#include <begin_vertex>','#include <begin_vertex>\n vGuide=vec4(position,guideHeight);')
  shader.fragmentShader=field+'uniform vec3 lampConfig;\n'+shader.fragmentShader
   .replace('#include <emissivemap_fragment>',lens)
 }
}
