import type {Director} from '../view/director'
import {drinks,replies} from '../delivery'
import {choices} from '../signal'
import {round,label,disk,path} from './paint'

/** Render a fresh group portrait into the existing drawing buffer during the
 * user's key press. No persistent WebGL frame buffer or remote upload. */
export function saveInvitation(director:Director){
 const {district:d,game:g}=director,signal=g.dawn.signal
 const job=g.dawn.phase==='toast'&&g.dawn.delivery?.complete&&g.dawn.elapsed>8.63?g.dawn.delivery:undefined
 if(!job&&signal?.stage!=='done')return
 const screen=d.canvas,camera=d.camera,frame=document.createElement('canvas')
 const width=screen.width,height=screen.height,ratio=width/height
 const v=ratio<1,margin=Math.round(width*.034)
 frame.width=width+2*margin;frame.height=height+2*margin+Math.round(frame.width*(v?.34:.194))
 const c=frame.getContext('2d')
 if(!c)return
 const {x,z}=g.passenger,y=g.city.surface(x,z)
 try{
  camera.position.set(x+(v?1.85/ratio:1.646),y+1.544,z+.518)
  camera.lookAt(x,y+(v?1.02:1.236),z+.474)
  camera.near=.043
  camera.fov=v?48:Math.max(37,Math.min(53,58/ratio))
  camera.updateProjectionMatrix()
  d.draw(x,z)
  c.fillStyle='#f6f0df';c.fillRect(0,0,frame.width,frame.height)
  c.drawImage(screen,margin,margin)
  const scale=width/1000
  c.setTransform(scale,0,0,scale,margin,margin+height)
  const night='#122b33',rust='#ab4226'
  const idx=(job??signal!).choice,h=v?340:193
  round(c,22,-(v?118:84),v?364:245,v?84:57,8,'#10242ee8')
  disk(c,v?62:49,v?-76:-55,v?18:12,'#6de4c8')
  const time=g.clockMinutes
  const stamp=[Math.floor(time/60),time%60].map(n=>String(n).padStart(2,'0')).join(':')
  label(c,stamp+'   /   역삼역',v?96:74,v?-76:-55,v?34:23,'#fffaf1',815)
  label(c,job?'테헤란로 블랙아웃    /    세 번째 잔    ·    '+job.score(g.dawn.balance)+'점':'테헤란로 블랙아웃     /     우리만의 신호',0,v?61:39,v?35:22,rust,786)
  label(c,job?'“'+replies[idx]+'”':['“내일도 같은 자리요.”','“소금빵은 제가 살게요.”','“내일은 세 잔 어때요?”'][idx],0,v?150:93,v?65:48,night,875,'left',793)
  c.save()
  c.translate(908,v?123:79);c.rotate(.16)
  for(const r of [72,65])disk(c,0,0,r,undefined,rust,2.8)
  for(const a of [-29,29])path(c,[-51,a,51,a],undefined,rust,2.2)
  label(c,'217',0,-45,20,rust,850,'center')
  label(c,'첫차',0,0,35,rust,850,'center')
  label(c,'서울',0,44,19,rust,770,'center')
  c.restore()
  if(v)label(c,job?'이솔  ·  태성  ·  민서       '+drinks[idx]:'이솔   ×   민서       약속 0'+(idx+1)+'    '+choices[idx][0],0,238,30,night,640)
  path(c,[0,h-43,1000,h-43],undefined,'#a6ac9d',1.3)
  label(c,'© OpenStreetMap contributors · 서울특별시 · Mapzen · USGS',0,h-13,v?23:17,'#486369',570,'left',998)
  const link=document.createElement('a')
  link.download=(job?'테헤란로-세번째잔-0':'테헤란로-역삼역-약속-0')+(idx+1)+'.png'
  link.href=frame.toDataURL('image/png')
  document.body.appendChild(link);link.click();link.remove()
  g.dawn.caption='기기에 사진 저장을 요청했습니다.'
 }catch{g.dawn.caption='브라우저에서 파일을 저장할 수 없습니다.'}
 finally{
  g.dawn.captionTime=2.42
  director.frame(0,true)
 }
}
