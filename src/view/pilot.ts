import * as T from 'three'
import {vehicleById} from '../fleet'
import {clamp} from '../math'
import type {Game} from '../game'

const eye=new T.Vector3()
const body=new T.Quaternion()
const turn=new T.Quaternion(),angles=new T.Euler()
export function cockpitActive(g:Game){
 return g.state.settings.view===3&&!g.walking&&!g.move&&!g.behind
}
export function inCabin(g:Game,cam:T.PerspectiveCamera,origin?:T.Vector3){
 const seat=g.vehicle.seat,s=g.car.snap
 const lift=g.city.onRoad(s[0],s[2])?0:.108
 body.fromArray(s,3)
 const vertical=cam.aspect<.82
 // A fixed lens keeps the lower wrist in frame at both steering stops.
 // Leave room for the driving prompts and avoid moving the horizon as
 // the user steers. Eye height is relative to each wheel's hub.
 const profile=g.car.spec??vehicleById(g.vehicle.id)
 if(origin)eye.set(origin.x,origin.y+(profile?.id==='scooter'?1.45:.86+(profile?.eye??.285)),origin.z+.018)
 else eye.set(seat[0],seat[1]+.656,seat[2]+.033)
 eye.applyQuaternion(body)
 cam.position.set(s[0],s[1]+lift,s[2]).add(eye)
 const roll=g.state.settings.reduced?0:clamp(g.car.slip*.0035,-.021,.021)
 angles.set((origin?(vertical?-.28:-.332):(vertical?-.227:-.267))-clamp(g.camPitch,-.17,.46),clamp(g.camLook,-1.47,1.47),roll,'YXZ')
 cam.quaternion.copy(body).multiply(turn.setFromEuler(angles))
 cam.near=.158
 cam.fov=origin?(vertical?99:80):(vertical?92:78)
 cam.updateProjectionMatrix()
}
