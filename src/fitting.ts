import {kit,stationAccess} from './content'
import {defaults,type Progress} from './state'

// Preview links always return to the same spot for comparison. The preview
// keeps its own controls and quality settings, separate from story progress.
export function fittingView(param:string|null){
 switch(param){
  case 'ss05':return 'ss05'
  case 'han-hair':return 'groom'
  case 'han-walk':
  case 'fit-walk':return 'walk'
  case 'han-face':
  case 'fit-face':return 'isol'
  case 'han-driver':
  case 'fit-driver':return 'driver'
  case 'han-drive':return 'drive'
  case 'han-grip':return 'hands'
  default:return null
 }
}
export function fittingState(settings:Progress['settings'],driving=false):Progress{
 const {x,z}=stationAccess[0]
 const yaw=Math.PI/2
 return {...defaults(),mode:'roam',stage:10,kind:1,settings:driving?{...settings,view:3}:settings,
   car:{x,z,yaw},walk:driving?undefined:{x,z:z-3.25,yaw}}
}

export function guideState(settings:Progress['settings']):Progress{
 const {x,z}=stationAccess[0]
 return {...defaults(),settings,stage:1,car:{x,z,yaw:Math.PI/2},
  walk:{x:kit.x-.43,z:kit.z+2.73,yaw:-.23}}
}
