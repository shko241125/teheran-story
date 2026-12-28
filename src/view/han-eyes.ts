import {eyeField} from './eye-field'
import {eyeGeometry} from './globe'
import type * as T from 'three'

// Both closed eye surfaces share a draw call and a gaze target. The target
// translates in head space, but each globe turns about its own fixed pivot.
// Dimensions in metres match tools/actors/han_eyes.py after glTF export.
const varyingEye=`
 varying vec3 orbitMM;
 varying vec2 irisMM;
 varying vec2 marginMM;
 varying float eyeSide;
 varying vec3 eyeViewer;
`

const rotateEye=`
 mat4 pivot=getBoneMatrix(headIndex);
 vec3 travel=transpose(mat3(pivot))*(getBoneMatrix(gazeIndex)[3].xyz-pivot[3].xyz);
 // Follow the actual animated margins (blink, lower-lid tightening
 // and driving overlay) in head space, independently of eye rotation.
 vec3 down=transpose(mat3(pivot))*(getBoneMatrix(blinkIndex)[3].xyz-pivot[3].xyz);
 vec3 up=transpose(mat3(pivot))*(getBoneMatrix(lidIndex)[3].xyz-pivot[3].xyz);
 marginMM=clamp(vec2(down.y,up.y)*1000.,vec2(-9.,0.),vec2(0.,2.));
 vec2 turn=clamp(travel.xy/vec2(.00169,.00068),vec2(-1.),vec2(1.))*vec2(.141,.094);
 vec2 st=sin(turn),ct=cos(turn);
 vec3 axis=vec3(sign(position.x)*.0289,1.5899,-.05595);
 vec3 shape=vec3(.0168,.0125,.0117);
 eyeSide=sign(position.x);
 irisMM=(position.xy-axis.xy)*1000.;
 vec3 q=(position-axis)/shape;
 q.yz=mat2(ct.y,st.y,-st.y,ct.y)*q.yz;
 q.xz=mat2(ct.x,st.x,-st.x,ct.x)*q.xz;
 // Smooth 0.21 mm cap tapers to zero before the animated lid seam.
 float bulge=max(0.,1.-dot(irisMM,irisMM)/42.25)*step(q.z,0.);
 vec3 eyePoint=axis+q*shape;
 eyePoint.z-=.00021*bulge*bulge;
 orbitMM=q*shape*1000.;
 mat4 skinMatrix=bindMatrixInverse*pivot*bindMatrix;
 objectNormal=mat3(skinMatrix)*normalize(q/shape);
 vec3 viewRay=-(modelViewMatrix*skinMatrix*vec4(eyePoint,1.)).xyz;
 eyeViewer=transpose(mat3(modelViewMatrix*skinMatrix))*viewRay;
 // Undo gaze rotation for refraction. A highlight is attached to the
 // cornea, independently of the position of the aperture in head space.
 eyeViewer.xz=mat2(ct.x,-st.x,st.x,ct.x)*eyeViewer.xz;
 eyeViewer.yz=mat2(ct.y,-st.y,st.y,ct.y)*eyeViewer.yz;
 eyeViewer.z=-eyeViewer.z;
`

const surface=`
 float eyePixel=length(fwidth(orbitMM.xy))*.7071;
 vec2 opening=hanAperture(orbitMM.xy,marginMM,eyeSide);
 float rimPixel=clamp(fwidth(opening.y),.013,1.8);
 HanOptics optic=hanOptics(irisMM,normalize(eyeViewer),orbitMM.xy,opening,rimPixel,
   eyeSide,uIrisRadius,-1.48,eyePixel);
 diffuseColor.rgb=optic.pigment;
`
const catchLight=`
 float nearEye=(1.-smoothstep(.55,2.7,eyePixel))*(1.-smoothstep(-6.,-4.,orbitMM.z));
 // Keep the low light from the cabin on the white and the iris, but
 // avoid counting the main environment reflection a second time.
 outgoingLight-=.83*totalSpecular;
 outgoingLight+=(optic.pigment*vec3(.137,.155,.185)+vec3(.009,.006,.004)*(1.-optic.white))*nearEye;
 outgoingLight*=optic.rim;
 outgoingLight+=optic.reflection*nearEye*(1.-.21*uCarLight);
`

const finished=new WeakSet<T.MeshStandardMaterial>()
export function finishHanEyes(mat:T.MeshStandardMaterial,mesh:T.SkinnedMesh,cabin={value:0},radius={value:2.39}){
 if(finished.has(mat))return
 const index=mesh.skeleton.bones.findIndex(b=>b.name==='Head')
 const gaze=mesh.skeleton.bones.findIndex(b=>b.name==='FaceGaze')
 const blink=mesh.skeleton.bones.findIndex(b=>b.name==='Blink')
 const lid=mesh.skeleton.bones.findIndex(b=>b.name==='FaceLids')
 if(index<0||gaze<0||blink<0||lid<0)return
 mesh.geometry=eyeGeometry(index)
 mat.vertexColors=false
 finished.add(mat)
 const hook=mat.onBeforeCompile.bind(mat)
 const key=mat.customProgramCacheKey()+'|HanEyes'
 mat.customProgramCacheKey=()=>key
 mat.onBeforeCompile=(shader,renderer)=>{
  hook(shader,renderer)
  shader.uniforms.uCarLight=cabin
  shader.uniforms.uIrisRadius=radius
  shader.uniforms.headIndex={value:index}
  shader.uniforms.gazeIndex={value:gaze}
  shader.uniforms.blinkIndex={value:blink}
  shader.uniforms.lidIndex={value:lid}
  shader.vertexShader='uniform float headIndex,gazeIndex,blinkIndex,lidIndex;\n'+varyingEye+shader.vertexShader
   .replace('#include <skinnormal_vertex>',rotateEye)
   .replace('#include <skinning_vertex>','transformed=(skinMatrix*vec4(eyePoint,1.)).xyz;')
  shader.fragmentShader='uniform float uCarLight,uIrisRadius;\n'+varyingEye+eyeField+shader.fragmentShader
   .replace('#include <color_fragment>',surface)
   .replace('#include <opaque_fragment>',catchLight+'\n#include <opaque_fragment>')
 }
}
