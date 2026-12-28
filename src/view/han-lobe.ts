// The original atlas projects a thin strip of the lobe onto the neck.
// The soft contact shadow follows the bone in bind-space millimetres.
export const hanLobe=`
 vec3 hollow=(vec3(ax,restMM.yz)-vec3(57.,1552.,23.))/vec3(16.,15.,20.);
 hollow.z-=.32*hollow.y;
 float contact=1.-smoothstep(.26,1.,dot(hollow,hollow));
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.216,.109,.073),.92*contact);
 roughnessFactor=mix(roughnessFactor,.86,contact);
`
