import * as T from 'three'

// Metallic flakes change the apparent depth of the pigment as the camera
// crosses a panel. Leave the transparent top coat to Three's physical BRDF.
const pigment=`
 float paintFace=clamp(dot(normal,normalize(vViewPosition)),0.,1.);
 float paintFlop=smoothstep(.08,.96,paintFace);
 vec3 enamel=diffuseColor.rgb;
 float chroma=max(max(enamel.r,enamel.g),enamel.b)-min(min(enamel.r,enamel.g),enamel.b);
 float depth=mix(.66,.36,smoothstep(.015,.23,chroma));
 diffuseColor.rgb=enamel*mix(depth,1.09,paintFlop);
 diffuseColor.rgb+=sqrt(enamel)*vec3(.068,.096,.123)*paintFlop*paintFlop;

 // A few flakes catch the light on close inspection. Anchor the pattern to
 // each moving part. Fade it continuously below pixel resolution before
 // computing the hash, so distant vehicles don't sparkle in motion.
 float flakeWeight=1.-smoothstep(.32,1.,length(fwidth(paintPoint)));
 if(flakeWeight>0.){
   vec3 seed=fract(floor(paintPoint)*vec3(.1031,.1030,.0973));
   seed+=dot(seed,seed.yzx+33.33);
   float sparkle=fract((seed.x+seed.y)*seed.z);
   float flash=smoothstep(.93,1.,sparkle);
   diffuseColor.rgb+=(.057*sqrt(enamel)+vec3(.017))*flakeWeight*(flash-.035)*paintFace;
 }
 #include <lights_physical_fragment>
`

// Studio.ts places a thin light ring 4.02m up at a radius of 7.7m. The
// filtered room probe misses that narrow highlight. Intersect each reflected
// ray with its cylinder and soften the strip at grazing angles. In the street
// the district panoramas replace this entirely at shader compile time.
const rig=`
 #ifndef URBAN_COAT
   vec3 eyeToPanel=-(vec4(vViewPosition,0.)*viewMatrix).xyz;
   vec3 panel=cameraPosition+eyeToPanel;
   vec3 ray=transformDirectionByInverseViewMatrix(reflect(-normalize(vViewPosition),normal),viewMatrix);
   float a=max(.0001,dot(ray.xz,ray.xz));
   float b=dot(panel.xz,ray.xz);
   float dist=(sqrt(max(0.,b*b+a*(7.7*7.7-dot(panel.xz,panel.xz))))-b)/a;
   float h=panel.y+dist*ray.y;
   float blur=.15+.52*fwidth(h);
   float band=1.-smoothstep(0.,blur,abs(h-4.02));
   outgoingLight+=vec3(.70,.94,1.)*(.082/blur)*band*(.43+.63*(1.-paintFace));
 #endif
 #include <opaque_fragment>
`

/** Set up each cloned paint material once, before UrbanLight adds its probes. */
export function autoFinish(mat:T.MeshStandardMaterial,kind:number){
 if(!(mat instanceof T.MeshPhysicalMaterial))return
 mat.clearcoat=.92
 mat.clearcoatRoughness=kind===2?.071:.119
 mat.metalness=kind===1?.62:kind===2?.32:.42
 mat.roughness=kind===1?.284:.3
 const hook=mat.onBeforeCompile.bind(mat),key=mat.customProgramCacheKey()+'|autoFinish'
 mat.customProgramCacheKey=()=>key
 mat.onBeforeCompile=(shader,renderer)=>{
  hook(shader,renderer)
  const varying='varying vec3 paintPoint;\n'
  shader.vertexShader=varying+shader.vertexShader.replace('#include <begin_vertex>',
    '#include <begin_vertex>\n paintPoint=position*155.;')
  shader.fragmentShader=varying+shader.fragmentShader
   .replace('#include <lights_physical_fragment>',pigment)
   .replace('#include <opaque_fragment>',rig)
 }
}
