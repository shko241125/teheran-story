import {smooth} from './math'

// Visual only. Both the actuator and speeds are authored for Seonyul GT.
export const foilLift=(kmh:number)=>smooth(46,80,kmh)
export const foilTravel=.128
export const foilAngle=-8.5*Math.PI/180

/** Forward speed comes from the same 60 Hz suspension snapshot as the
 * wing. A bump invalidates samples without restarting the time trial. */
export class AirTest{
 ticks=0
 closed=false
 final=0
 strikes=0
 get open(){return this.ticks===180}
 get verified(){return this.final===120}
 status(gates:number){
  if(this.verified)return '계측 완료'
  if(!this.open)return this.ticks?'전개 '+(Math.floor(this.ticks/6)/10).toFixed(1)+' / 3초':'80 km/h 이상 3초'
  if(!this.closed)return gates<3?'선릉 진입까지':'46 km/h 이하로'
  if(gates<5)return '포스코센터까지'
  return this.final?'재전개 '+(Math.floor(this.final/6)/10).toFixed(1)+' / 2초':'80 km/h 이상 2초'
 }
 read(kmh:number,impacts:number,gates:number){
  if(this.strikes!==impacts){
   this.strikes=impacts;this.ticks=this.final=0;this.closed=false
   return '충격 감지 · 재측정'
  }
  if(this.verified)return
  if(!this.open){
   this.ticks=foilLift(kmh)===1?this.ticks+1:0
   if(this.open)return '전개 확인 · '+(gates<3?'선릉을 지나 감속':'46 km/h 이하로 감속')
  }else if(!this.closed){
   if(gates>=3&&foilLift(kmh)===0){
    this.closed=true
    return '수납 확인 · '+(gates<5?'포스코센터에서 재측정':'다시 80 이상 2초')
   }
  }else if(gates>=5){
   this.final=foilLift(kmh)===1?this.final+1:0
   if(this.verified)return '측정 완료 · 삼성역까지 안전하게'
  }
 }
}
