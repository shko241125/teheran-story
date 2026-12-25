import type {WorldData} from './city'

export const stairLength=7.4
type Stair=WorldData['stairs'][number]

// These adjustments are tied to the current projected coordinates. Keep
// the survey immutable and don't shift a revised map (or a second City).
// Positive offset follows the outward road normal. See docs/METRO.md.
function position(row:Stair):Stair{
 const [x,z,nx,nz,n,station,w,style]=row
 if(station==='역삼'&&n==='8'&&x===-1035.7&&z===-19.04){
  // OSM 435321862 ascends east to node 3404837655. The node is at
  // the mouth of the steps. Shift the centre half a flight west and
  // leave a sidewalk between the south parapet and signal 007.
  return [x+nz*stairLength/2+nx*2.75,z-nx*stairLength/2+nz*2.75,-nx,-nz,n,station,w,style]
 }
 if(station==='선릉'){
  // Move away from the facade, preserving frontage and canopy width.
  // No. 4 also needs 1.35 m west to clear the neighbouring wall at
  // the far end of its 7.02 m tactile approach.
  if(n==='4'&&x===-45.91&&z===30.34)
   return [x-nx*2.65-nz*1.35,z-nz*2.65+nx*1.35,nx,nz,n,station,w,style]
  if(n==='1'&&x===154.71&&z===32.98)
   return [x-nx*3.65,z-nz*3.65,nx,nz,n,station,w,style]
 }
 return row
}

export function metroLayout(data:WorldData):WorldData{
 return {...data,stairs:data.stairs.map(position)}
}
