import {kit,stationAccess,center,yeoksam} from './content'
import {defaults,type Progress} from './state'

// Preview links always return to the same spot for comparison. The preview
// keeps its own controls and quality settings, separate from story progress.
export function fittingView(param:string|null){
 switch(param){
  case 'crosswalk':case 'street':case 'center-team':case 'yeoksam-team':return param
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

export function avenueState(settings:Progress['settings'],view:'crosswalk'|'street'|'center-team'|'yeoksam-team',portrait=false):Progress{
 if(view==='crosswalk')return {...defaults(),settings,mode:'roam',stage:10,
  car:{x:-1010,z:-13,yaw:Math.PI/2},walk:{x:-1044.3,z:21.4,yaw:-.34}}
 if(view==='street')return {...defaults(),settings,mode:'roam',stage:10,
  car:{x:1353.5,z:-19.3,yaw:Math.PI/2},walk:{x:1350.9,z:-29.6,yaw:portrait?2.48:1.86}}
 const {x,z}=view==='center-team'?center:yeoksam
 return {...defaults(),settings,stage:view==='center-team'?7:8,routeWin:'avenue',
  car:{x:x+11,z:-14,yaw:Math.PI/2},walk:{x:x-.43,z:z+2.73,yaw:-.23}}
}
