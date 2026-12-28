import {smooth} from '../math'

// Rest coordinates are in metres. The high back of the sleeve lies up to
// 112 mm behind the arm pivot. Full humerus influence there lifts a wedge
// above the collar during the backward half of the running stride.
export function fitShoulders(xyz:number[],bones:number[],weights:number[]){
 for(let i=0;i<xyz.length/3;i++){
  const u=Math.abs(xyz[3*i])*1000,h=xyz[3*i+1]*1000,z=xyz[3*i+2]*1000
  if(h<=1210||h>=1450||u<=104)continue
  const clavicle=xyz[3*i]<0?16:23,arm=clavicle+1
  const first=i*4
  let a=0,c=0
  for(let j=first;j<first+4;j++){
   if(!weights[j]||bones[j]===2)continue
   if(bones[j]===arm)a+=weights[j]
   else if(bones[j]===clavicle)c+=weights[j]
   else {a=-1;break}
  }
  if(a<0)continue
  // Blend through the armpit instead of inheriting the hard atlas cut.
  const influence=smooth(1210,1298,h)*smooth(1450,1400,h)*smooth(104,132,u)
  const reach=smooth(111,190,u)
  const envelope=smooth(1440,1238,h+smooth(38,108,z)*21)
  const total=a+c+influence*(reach-a-c)
  const upper=a+influence*(reach*envelope-a)
  bones[first]=2;weights[first]=1-total
  bones[first+1]=clavicle;weights[first+1]=total-upper
  bones[first+2]=arm;weights[first+2]=upper
  weights[first+3]=0
 }
}
