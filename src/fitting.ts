import {stationAccess} from './content'
import {defaults,type Progress} from './state'

// Preview links always return to the same spot for comparison. The preview
// keeps its own controls and quality settings, separate from story progress.
export function fittingView(param:string|null){
 switch(param){
  case 'fit-walk':return 'walk'
  case 'fit-face':return 'isol'
  case 'fit-driver':return 'driver'
  default:return null
 }
}
export function fittingState(settings:Progress['settings']):Progress{
 const {x,z}=stationAccess[0]
 const yaw=Math.PI/2
 return {...defaults(),mode:'roam',stage:10,kind:1,settings,
   car:{x,z,yaw},walk:{x,z:z-3.25,yaw}}
}
