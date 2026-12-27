import type * as T from 'three'

// Both closed eye surfaces share a draw call and a gaze target. The target
// translates in head space, but each globe turns about its own fixed pivot.
// Dimensions in metres match tools/actors/han_eyes.py after glTF export.
const varyingEye=`
 varying vec3 orbitMM;
 varying vec2 irisMM;
 varying float eyeSide;
 varying vec3 acrossEye;
 varying vec3 aboveEye;
`

const rotateEye=`
 mat4 pivot=getBoneMatrix(headIndex);
 vec3 travel=transpose(mat3(pivot))*(getBoneMatrix(gazeIndex)[3].xyz-pivot[3].xyz);
 vec2 turn=clamp(travel.xy/vec2(.00169,.00068),vec2(-1.),vec2(1.))*vec2(.141,.094);
 vec2 st=sin(turn),ct=cos(turn);
 vec3 axis=vec3(sign(position.x)*.0289,1.5899,-.05595);
 vec3 shape=vec3(.0168,.0125,.0117);
 eyeSide=sign(position.x);
 irisMM=(position.xy-axis.xy)*1000.;
 vec3 q=(position-axis)/shape;
 q.yz=mat2(ct.y,st.y,-st.y,ct.y)*q.yz;
 q.xz=mat2(ct.x,st.x,-st.x,ct.x)*q.xz;
 vec3 eyePoint=axis+q*shape;
 orbitMM=q*shape*1000.;
 mat4 skinMatrix=bindMatrixInverse*pivot*bindMatrix;
 objectNormal=mat3(skinMatrix)*normalize(q/shape);
 acrossEye=normalize(normalMatrix*skinMatrix[0].xyz);
 aboveEye=normalize(normalMatrix*skinMatrix[1].xyz);
`

const catchLight=`
 vec3 eyeView=normalize(vViewPosition);
 vec2 slide=vec2(dot(eyeView,acrossEye),dot(eyeView,aboveEye));
 vec2 spec=orbitMM.xy-vec2(-1.34,1.64)-slide*vec2(5.6,3.8);
 float viewSize=length(fwidth(orbitMM.xy));
 float nearEye=(1.-smoothstep(.55,2.7,viewSize))*(1.-smoothstep(-6.,-4.,orbitMM.z));
 float glint=exp(-dot(spec,spec*vec2(6.4,9.6)));
 float windowReflection=exp(-dot(spec,spec*vec2(.53,3.7)));
 float shadeLid=smoothstep(.3,4.2,orbitMM.y);
 outgoingLight-=.81*totalSpecular;
 // The iris pattern follows the globe. The upper-lid shadow, tear line
 // and reflected window remain in head space as the pupil looks around.
 float irisRadius=length(irisMM);
 float rim=smoothstep(5.55,6.24,irisRadius);
 float lower=1.-smoothstep(-3.3,2.3,orbitMM.y);
 float tearDuct=smoothstep(8.,14.1,abs(orbitMM.x));
 vec3 bounce=mix(vec3(.067,.068,.075),vec3(.046,.022,.022),tearDuct);
 outgoingLight+=bounce*rim*(.37+.63*lower)*nearEye;
 float band=smoothstep(2.22,2.8,irisRadius)*(1.-smoothstep(4.6,5.6,irisRadius));
 if(band>0. && nearEye>.0){
  float theta=atan(irisMM.y,irisMM.x);
  float fibres=sin(theta*46.+irisRadius*.85+1.3*sin(theta*9.))+.44*sin(theta*83.-irisRadius*1.31);
  float ripple=1.+.24*fibres*(1.-smoothstep(.15,.56,viewSize));
  outgoingLight+=nearEye*vec3(.045,.019,.008)*band*ripple*(.24+.76*lower);
 }
 float outer=eyeSide*orbitMM.x/14.2;
 float lidEdge=-1.54+1.33*outer-2.84*pow(max(0.,1.-outer*outer),.76);
 float moisture=exp(-pow(abs(orbitMM.y-lidEdge-.14)*4.,2.));
 outgoingLight+=vec3(.059,.068,.073)*moisture*nearEye*(1.-tearDuct);
 outgoingLight*=1.-.34*shadeLid;
 outgoingLight+=vec3(1.,1.08,1.13)*nearEye*(1.43*glint+.18*windowReflection);
`

const finished=new WeakSet<T.MeshStandardMaterial>()
export function finishHanEyes(mat:T.MeshStandardMaterial,mesh:T.SkinnedMesh){
 if(finished.has(mat))return
 const index=mesh.skeleton.bones.findIndex(b=>b.name==='Head')
 const gaze=mesh.skeleton.bones.findIndex(b=>b.name==='FaceGaze')
 if(index<0||gaze<0)return
 finished.add(mat)
 const hook=mat.onBeforeCompile.bind(mat)
 const key=mat.customProgramCacheKey()+'|HanEyes'
 mat.customProgramCacheKey=()=>key
 mat.onBeforeCompile=(shader,renderer)=>{
  hook(shader,renderer)
  shader.uniforms.headIndex={value:index}
  shader.uniforms.gazeIndex={value:gaze}
  shader.vertexShader='uniform float headIndex,gazeIndex;\n'+varyingEye+shader.vertexShader
   .replace('#include <skinnormal_vertex>',rotateEye)
   .replace('#include <skinning_vertex>','transformed=(skinMatrix*vec4(eyePoint,1.)).xyz;')
  shader.fragmentShader=varyingEye+shader.fragmentShader
   .replace('#include <opaque_fragment>',catchLight+'\n#include <opaque_fragment>')
 }
}
