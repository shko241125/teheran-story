import * as T from 'three'
import type {Game} from '../game'
import {clamp,dist,smooth} from '../math'
import {center,kit,yeoksam} from '../content'
import {Draw,lambert} from './mesh'
import type {District} from './environment'
import type {Signs} from './signs'

const grey=0x687886,steel=0x9cadb4,black=0x142332,blue=0x294554,bone=0xdce3e6,gold=0xffb219
const cabinets=[kit,center,yeoksam]
const ids=['SS 05','CF 02','YS 05']
const names=['삼성역','센터필드','역삼역']
const tasks=['비상 모듈','예비 전원','위상 조정']

function socket(d:Draw,x:number,y:number,z:number,r:number,c:number){
 for(let i=0;i<12;i++){
  const a=i*Math.PI/6,b=a+Math.PI/6
  d.tri([x,y,z],[x+r*Math.cos(a),y+r*Math.sin(a),z],[x+r*Math.cos(b),y+r*Math.sin(b),z],c)
 }
}
/** Compact technician's terminal. Geometry is expressed in metres relative
 * to the pavement. The working plane is 0.52 m in front of the shoulders. */
export class Relay {
 readonly group=new T.Group()
 private coverage={value:1}
 private lamp=new T.MeshBasicMaterial({toneMapped:false})
 private canvas=document.createElement('canvas')
 private texture:T.CanvasTexture
 private cover:T.Mesh
 private tag=''
 constructor(readonly district:District,readonly game:Game,readonly signs:Signs,readonly index:number){
  const p=cabinets[index],group=this.group
  group.position.set(p.x,game.city.height(p.x,p.z)+.116,p.z)
  district.scene.add(group)
  const d=new Draw(),symbols=new Draw(),live=new Draw(),cover=new Draw()
  // Anchored kerb, panel seams and side ventilation.
  d.box(0,.067,0,1.76,.187,1.05,0x96968f)
  d.box(0,.157,0,1.50,.118,.87,0x344550)
  d.box(0,1.08,-.045,1.43,1.747,.74,blue)
  for(const x of [-.677,.677]){
   d.box(x,1.045,.359,.068,1.746,.13,grey)
   d.box(x,1.073,-.398,.07,1.74,.067,steel)
   for(let i=0;i<10;i++)d.box(Math.sign(x)*.722,.51+i*.053,0,.024,.449,.031,black)
  }
  for(const x of [-.621,.621])for(const h of [.28,1.78])socket(d,x,h,.438,.018,steel)
  d.box(-.396,1.056,.4,.494,1.65,.066,grey)
  d.box(.25,1.056,.389,.765,1.65,.072,0x465866)
  d.box(0,1.944,0,1.49,.048,.88,black)
  d.box(0,2.036,-.036,1.604,.126,.986,gold)
  d.box(0,1.995,.459,1.607,.041,.044,0xcf741b)
  live.box(.228,1.794,.439,.575,.021,.015,0xffffff)
  for(let i=0;i<3;i++){
   socket(d,-.461+i*.068,1.731,.438,.028,black)
   socket(live,-.461+i*.068,1.731,.441,.0164,0xffffff)
  }
  symbols.wall([-.57,.436],[-.23,.436],1.195,1.593,0xffffff,signs.uv(143))
  for(const x of [-.377,.266]){
   for(let j=0;j<4;j++){
    d.box(x,.325+.052*j,.447,.319,.023,.036,black)
    d.box(x,.335+.052*j,.467,.336,.017,.022,steel)
   }
   d.box(x,.603,.446,.316,.097,.019,0x19354c)
   for(let j=0;j<8;j++)d.box(x-.126+j*.036,.604,.457,.011,.073,.008,j%2?bone:gold)
  }
  // Recessed cartridge, key switch, armoured cable and rolling shutter.
  d.box(-.39,.921,.443,.39,.402,.051,black)
  d.box(-.39,.929,.479,.273,.241,.057,0x363c3e)
  d.box(-.39,.926,.51,.256,.192,.03,0xe66521)
  d.box(-.386,.93,.527,.167,.098,.022,black)
  socket(live,-.387,.924,.541,.029,0xffffff)
  for(const x of [-.566,-.214])d.box(x,.92,.49,.038,.428,.092,steel)
  for(let i=0;i<10;i++)cover.box(-.39,.76+i*.037,.548,.303,.032,.029,i%2?steel:grey)
  cover.box(-.39,.736,.556,.303,.048,.037,gold)
  this.cover=cover.mesh(lambert(),true);this.cover.matrixAutoUpdate=true
  for(let i=0;i<10;i++){
   d.box(.24,.819+i*.024,.446,.483,.011,.031,black)
   d.box(.24,.831+i*.024,.463,.49,.008,.02,steel)
  }
  // A glove-sized membrane keypad below the readout.
  d.box(.235,1.394,.45,.652,.594,.061,black)
  for(let i=0;i<6;i++){
   d.box(.009+i*.09,1.183,.501,.074,.079,.045,i===5?gold:steel)
   d.box(.008+i*.09,1.183,.524,.039,.019,.004,black)
  }
  for(const x of [-.065,.546])for(const y of [1.131,1.664])socket(d,x,y,.482,.009,grey)
  for(const side of [-1,1]){
   const x=1.08*side
   d.pole(x,0,.52,.067,.133,.103,black,10)
   d.pole(x,.04,.52,.769,.069,.069,gold,12)
   for(const y of [.31,.51])d.pole(x,y,.52,.118,.073,.073,black,12)
   d.pole(x,.8,.52,.046,.073,.043,steel,12)
  }
  group.add(d.mesh(lambert(),true),symbols.mesh(signs.material.clone()),live.mesh(this.lamp,false,false),this.cover)
  this.canvas.width=512;this.canvas.height=288
  this.texture=new T.CanvasTexture(this.canvas);this.texture.colorSpace=T.SRGBColorSpace
  this.texture.anisotropy=4
  const display=new T.Mesh(new T.PlaneGeometry(.574,.352),new T.MeshBasicMaterial({map:this.texture,toneMapped:false}))
  display.position.set(.233,1.45,.496)
  group.add(display)
  // A screen-door cutaway keeps depth and shadows stable when the camera
  // crosses the cabinet on the way back to the car. Avoid transparent
  // meshes fighting each other through the overlapping ventilation slots.
  group.traverse(o=>{
   if(!(o instanceof T.Mesh))return
   const mat=o.material as T.Material
   mat.onBeforeCompile=program=>{
    program.uniforms.subjectCoverage=this.coverage
    program.fragmentShader='uniform float subjectCoverage;\n'+program.fragmentShader.replace('#include <clipping_planes_fragment>',`
     #include <clipping_planes_fragment>
     if(subjectCoverage<1.0){
      float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(0.06711,0.005838))));
      if(grain>subjectCoverage)discard;
     }`)
   }
   mat.customProgramCacheKey=()=> 'clear-relay-1'
  })
 }
 update(film?:number){
  const g=this.game,i=this.index,p=cabinets[i]
  const d=film!==undefined?i===2?0:Infinity:dist(g.player,p)
  this.group.visible=d<170
  if(!this.group.visible)return
  this.coverage.value=1
  if(film===undefined&&g.walking&&d<6){
   const camera=this.district.camera.position,player=g.player
   const dx=camera.x-player.x,dz=camera.z-player.z,r=Math.hypot(dx,dz)||1
   const u=((p.x-player.x)*dx+(p.z-player.z)*dz)/r
   const lateral=Math.abs((p.x-player.x)*dz-(p.z-player.z)*dx)/r
   const radius=(Math.abs(dz)*.84+Math.abs(dx)*.57)/r
   const fade=smooth(-.15,.4,u)*smooth(-.86,.21,r-u)*smooth(radius+.47,Math.max(0,radius-.13),lateral)
   this.coverage.value=clamp(1-fade,0,1)
  }
  const done=film!==undefined||g.state.stage>=[2,8,10][i]
  const use=g.fixing?.target===p?g.fixing.elapsed/g.fixing.total:0
  const sync=i===2&&g.story&&g.state.stage===9
  const on=done||use>.8||sync
  this.lamp.color.setHex(on?0x47ffcb:g.state.settings.reduced||g.time%1.25<.77?0xffae35:0xbd4717)
  const phase=sync?1:use
  const raised=smooth(.1,.36,phase)*smooth(1,.79,phase)
  this.cover.scale.y=1-.98*raised
  this.cover.position.y=1.121*(1-this.cover.scale.y)
  if(d>25&&this.tag)return
  const stamp=film!==undefined?(film<1.03?'14:17':'14:18'):''
  const tag=[done,stamp,Math.floor(use*18),sync&&g.count,sync&&Math.floor(g.pulse*32)].join(':')
  if(tag===this.tag)return
  this.tag=tag
  const c=this.canvas.getContext('2d')!,color=done||sync?'#58f3da':'#ffbd53'
  c.fillStyle='#071c27';c.fillRect(0,0,512,288)
  c.fillStyle='#15404d';c.fillRect(0,0,512,69)
  c.fillStyle='#effff8';c.font='800 33px THRKR, sans-serif'
  c.fillText(names[i],26,48)
  c.fillStyle='#9bcae0';c.fillText(ids[i],352,48)
  c.fillStyle=color;c.font='800 54px THRKR, sans-serif'
  const main=stamp?stamp+'  '+(stamp==='14:18'?'정상':'동기화'):done?'정상 운전':sync?'동기화 '+g.count+' / 3':tasks[i]+(use?' 연결':'')
  c.fillText(main,25,151,456)
  c.fillStyle='#2b5362';c.fillRect(24,182,464,32)
  c.fillStyle=color
  if(sync){
   c.fillRect(256-464*g.tolerance,182,928*g.tolerance,32)
   c.fillStyle='#fff';c.fillRect(21+464*g.pulse,174,7,48)
  }else c.fillRect(24,182,done?464:clamp(use*464,13,464),32)
  c.fillStyle='#cae3eb';c.font='700 23px THRKR, sans-serif'
  c.fillText(done?'배전 연결 완료':sync?'조정 중':use?'현장 작업 중':'비상 전원 대기',24,260)
  c.fillText(done?'100 %':Math.floor((sync?g.count/3:use)*100)+' %',392,260)
  this.texture.needsUpdate=true
 }
}
