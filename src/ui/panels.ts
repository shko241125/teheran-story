import {svg,type Icon,decimal,seconds,lengthLabel} from './paint'
import {type Game} from '../game'
import {CARS,colors} from '../drive'
import {CHAPTERS,chapters,chips,parks,run} from '../content'
import {lookouts} from '../lens'
import {awards} from '../state'
import {radio,ending,epilogue} from '../radio'
import {dist} from '../math'

export const tabs=[
 ['story','복구 본부','bolt'],['map','지도','map'],['jobs','자유 주행','flag'],['garage','차고','car'],
 ['badges','배지','badge'],['settings','설정','settings'],['help','도움말','info']
] as const
export type Page=typeof tabs[number][0]|'failed'|'ending'|'inspect'
export const action=(act:string,name:string,icon?:Icon,cls='',active=false,disabled=false)=>
 `<button type="button" data-act="${act}" class="${cls}${active?' chosen':''}"${disabled?' disabled':''}>${icon?svg(icon):''}<span>${name}</span></button>`
export const iconBtn=(act:string,name:string,icon:Icon)=>
 `<button type="button" data-act="${act}" aria-label="${name}" title="${name}" class="square">${svg(icon,22)}</button>`
const caption=(s:string)=>`<div class="caption">${s}</div>`
export const heading=(over:string,title:string,text='')=>
 `<div class="section-heading">${caption(over)}<h2>${title}</h2>${text?' <p>'+text+'</p>':''}</div>`
const dataRow=(entries:[string,string][])=>`<div class="data-row">${entries.map(([s,v])=>`<div><small>${s}</small><b>${v}</b></div>`).join('')}</div>`
const statTime=(value:number)=>value?seconds(value):'—'
const help=[
 '오후 2시 17분, 테헤란로 전 구간 정전. 복구 기사 한이솔에게 동료 혜진의 무전이 도착했다. 삼성역 5번 출구의 노란 단말에서 비상 모듈을 찾자.',
 '시속 7km 이하에서 내려 단말 앞으로 걸어가자. 가까이 다가가면 모듈을 꺼낼 수 있다.',
 '모듈을 차에 연결하면 세 곳의 송신점이 깨어난다. 가까이 있는 차에 타자.',
 '포스코사거리 전까지 세 송신점을 지난다. 모두 시속 25~85km로 표시 한가운데를 통과하면 추격 중 포착을 한 번 막아 줄 예비 인증과 그린 웨이브 배지를 받는다.',
 '회선을 오래 열려면 차량 전원이 필요하다. 차 안에서 교차로에 정차하고 무선 신호를 보내자.',
 '무인 회수차가 정전 직전의 회수 명령을 반복하고 있다. 선릉역을 지나기 전에 빠른 대로와 두 번 꺾는 골목 중 한 곳을 고르자.',
 '회수차는 뒷번호판을 읽는다. 대로에서 거리를 벌리거나 골목 모퉁이를 두 번 꺾자. 번개가 있으면 포착을 한 번 막아 준다.',
 '회수차가 멈춘 틈에 예비 전원을 연결해야 한다. 센터필드 앞 단말로 걸어가자.',
 '역삼역 건널목 양편에서 승객과 217번 기사가 신호를 기다린다. 5번 출구 옆 단말의 시계를 바로잡자. 건널목의 민서에게 녹음을 받아 두면 동기화가 쉬워진다.',
 '초록색 구간을 지나는 순간 신호를 세 번 맞춘다. 틀려도 맞춘 횟수는 남는다.',
 '삼성부터 역삼까지 다시 신호가 흐른다. 골목의 기록을 모으거나 다른 경로로 복구 작전에 도전해 보자.'
]
export function summary(g:Game){
 const s=g.state,k=s.stage
 const route=`<div class="stages">${CHAPTERS.map((v,i)=>`<div class="${g.recovered>i?'done':g.recovered===i?'current':''}"><i>${g.recovered>i?svg('check',17):decimal(i+1)}</i>${v}</div>`).join('')}</div>`
 return `<div class="brief">
 <section class="episode">${heading(g.recovered===5?'복구 완료':'테헤란로 복구 작전  /  '+decimal(g.recovered+1)+' · 05',chapters[k].title,help[k])}
 ${route}
 <div class="actions">
 ${action(g.story?'resume':'story',g.story?'임무 계속하기':k===10?'스토리 다시 시작':'스토리 이어하기','play','primary')}
 ${g.story?action('reset','체크포인트 복귀','back'):action('resume','자유 주행 계속','car')}
 </div>
 </section>
 <section class="box overview">${caption('현장 보고')}
 ${dataRow([['복구 시간',statTime(s.elapsed)],['동기화 보너스',(k>=4?s.perfect:g.perfectGates)+' / 3'],['차량',g.vehicle.name],['기록 칩',s.collected.length+' / 7']])}
 ${action('tab-map','지도에서 위치 보기','map','row-action')}
 ${action('tab-jobs','자유 주행과 현장 의뢰','flag','row-action')}
 ${action('tab-help','조작 방법','info','row-action')}
 </section></div>
 ${s.received.length?'<section class="logbook"><h3>'+svg('radio',22)+'수신한 무전</h3><ol>'+s.received.slice().reverse().map(key=>{
  const [who,line]=radio[key]
  return '<li><strong>'+who+'</strong><p>'+line+'</p></li>'
 }).join('')+'</ol></section>':''}`
}
export function mapPanel(g:Game){
 const t=g.target
 return `<div class="map-wrap">
 <div class="map-surface">
 <canvas id="chart" aria-label="삼성역부터 역삼역까지의 지도. 드래그로 이동하고 휠이나 두 손가락으로 확대하세요."></canvas>
 <div class="map-actions">${iconBtn('plus','확대','add')}${iconBtn('minus','축소','minus')}${iconBtn('me','내 위치','target')}${iconBtn('fit','전체 구역','map')}</div>
 <a class="attrib" href="/credits.html#geo" target="_blank" rel="noopener">© OpenStreetMap contributors · 서울특별시</a>
 </div>
 <div class="map-bar">
 <div id="pin"><b>${t?t.name+' · '+lengthLabel(dist(t,g.player)):g.area}</b><small>지도를 눌러 자유 주행 목적지를 선택하세요.</small></div>
 <div class="actions">${action('station-0','삼성역')}${action('station-1','선릉역')}${action('station-2','역삼역')}
 ${g.marker?action('clear','안내 종료','close'):''}
 </div></div>
 <div class="legend"><span class="lime">◆ 목적지</span><span class="mint">● 기록 칩</span><span class="blue">P 주차</span><span>2 지하철역</span><span>점선은 이동 가능 구역</span></div>
 </div>`
}
export function jobs(g:Game){
 const s=g.state
 const list=(k:Icon,name:string,description:string,button:string)=>`<section class="box job">${svg(k,28)}<h3>${name}</h3><p>${description}</p>${button}</section>`
 return `${heading('테헤란로 전 구간','자유 주행',g.story?'스토리 진행은 저장됩니다. 본부에서 이어갈 수 있어요.':g.challenge?'진행 중인 의뢰 · '+g.taskName:'지도에서 목적지를 찍거나 의뢰를 고르세요.')}
 <div class="job-grid">
 ${list('compass','도시 탐색','차에서 내려 골목까지 걸어 보세요. 파란 점으로 표시된 지원 차량에 올라탈 수도 있습니다.',action('roam',g.story?'주행 시작':g.challenge?'의뢰 종료':'계속 주행','play','primary'))}
 ${list('camera','세 장의 서울','삼성·선릉·역삼역에서 내려 보도 단말을 찾고 옥상 카메라로 세 건물을 찍으세요.<br>촬영한 사진&nbsp; '+g.photoCount+' / 3',action(g.photoCount===3?'tab-badges':'survey',g.photoCount===3?'사진첩과 자유 촬영':'단말 찾기','camera'))}
 ${list('flag','동쪽 급송','예비 시계를 삼성역까지 운반하세요. 115초 이내 도착과 무충격 완주에 각각 배지가 있습니다.<br>최고 기록&nbsp; '+(s.challengeBest?s.challengeBest.toFixed(2)+'초':'—'),action('sprint','역삼에서 출발','arrow'))}
 ${list('target','모의 추격 · 대로 돌파','선릉역에서 회수차와 65m를 벌려 3초간 유지하세요. 회수차가 과열될 때가 기회입니다.<br>최고 기록&nbsp; '+(s.practiceBest[0]?s.practiceBest[0].toFixed(2)+'초':'—'),action('drill-0','대로 훈련','arrow'))}
 ${list('route','모의 추격 · 골목 잠행','22초 안에 두 번째 모퉁이까지 숨어 보세요. 충격 한 번에 3초가 추가됩니다.<br>최고 기록&nbsp; '+(s.practiceBest[1]?s.practiceBest[1].toFixed(2)+'초':'—'),action('drill-1','골목 훈련','arrow'))}
 ${list('chip','숨은 주파수','민트색 표시까지 가서 내려 보세요. 기록 칩에는 정전 당시의 이야기가 남아 있습니다.<br>수집한 기록&nbsp; '+s.collected.length+' / 7',action(s.collected.length===7?'tab-badges':'chips',s.collected.length===7?'기록 읽기':'가까운 칩 찾기','target'))}
 ${list('car','주차 의뢰','25m 앞에서 미니맵이 주차선과 예상 경로를 보여 줍니다. 평행하게 세우고 1.5초간 기다리세요.',`<div class="actions">${parks.map((p,i)=>action('park-'+i,p.name,s.parked.includes(i)?'check':undefined)).join('')}</div>`)}
 </div>
 ${s.pace?'<section class="box splits">'+caption('개인 최고 기록  /  '+CARS[s.pace.kind].name)+'<h3>동쪽 급송</h3><p>민트색 잔상은 최고 기록을 세운 차의 움직임입니다. 설정에서 숨길 수 있습니다.</p><ol>'+s.pace.splits.slice(1).map((tick,i)=>'<li><small>'+decimal(i+1)+'</small><strong>'+run[i+1].name+'</strong><span>+'+((tick-s.pace!.splits[i])/60).toFixed(2)+'초</span><b>'+(tick/60).toFixed(2)+'초</b></li>').join('')+'</ol></section>':''}`
}
export const specs=[
 ['민첩한 도심형','3.77초','14.52m','1570kg'],['고속 추격형','2.88초','13.65m','1665kg'],['중량 화물형','5.57초','16.45m','2130kg']
]
export function garage(g:Game){
 const lock=g.challenge==='sprint'&&g.goal>0||g.chase.active||g.move||g.fixing||g.story&&g.state.stage===9
 return `${heading('차량 보관소','테헤란로 차고',lock?'추격, 기록 측정, 현장 작업 중에는 차량을 교체할 수 없습니다.':'차량을 선택하면 현재 위치에서 멈춘 상태로 탑승합니다.')}
 <div class="garage-grid">
 ${CARS.map((car,i)=>`<section class="garage-item box ${i===g.state.kind?'active':''}">
 <button data-act="inspect-${i}" class="car-image"><img src="/garage/${car.id}-front.webp" alt="${car.name} 전면"><span>${svg('camera',17)} 3D로 보기</span></button>
 <div class="garage-body">
 <small>${car.type} · ${specs[i][0]}</small><h3>${car.name}</h3>
 ${dataRow([['0 → 60 km/h',specs[i][1]],['60 → 0',specs[i][2]]])}
 ${action('drive-'+i,i===g.state.kind?'사용 중':'차량 교체',i===g.state.kind?'check':'arrow',i===g.state.kind?'current':'primary',false,!!lock||i===g.state.kind)}</div>
 </section>`).join('')}
 </div>
 <section class="box profile"><div>${caption('현장 복구팀')}<h3>한이솔</h3><p>신호를 수리하고 잠든 거리를 다시 잇는 현장 기사.</p></div>${action('inspect-3','인물과 동작 보기','run')}</section>`
}
export function collection(g:Game){
 const s=g.state,total=Object.keys(awards).length
 return `${heading('현장 기록','배지  '+s.badges.length+' / '+total)}
 ${dataRow([['최고 속도',Math.round(s.best)+' km/h'],['누적 주행',(s.distance/1000).toFixed(2)+' km'],['최단 복구',statTime(s.bestRun)],['최단 급송',statTime(s.challengeBest)]])}
 ${g.photoCount?'<section class="box album"><h3>세 장의 서울</h3><p>촬영한 구도를 이 기기에서 다시 열고 사진을 저장하세요.</p><div class="actions">'+lookouts.map((view,i)=>s.photos[i]?action('photo-'+i,view.shot,'camera'):'').join('')+'</div></section>':''}
 ${g.photoCount===3?'<section class="box album"><h3>옥상 자유 촬영</h3><p>복구팀의 카메라가 열렸습니다. 구도를 골라 셔터를 누르면 PNG 사진을 내려받습니다. 임무 사진은 그대로 남아요.</p><div class="actions">'+lookouts.map((view,i)=>action('vista-'+i,view.station+'역','compass')).join('')+'</div></section>':''}
 <div class="collection">${Object.entries(awards).map(([id,[name,desc]])=>`<div class="achievement box ${s.badges.includes(id)?'won':''}">${svg('badge',28)}<div><h4>${name}</h4><p>${desc}</p></div></div>`).join('')}</div>
 ${s.badges.includes('clear')?'<div class="actions">'+action('replay','엔딩 다시 보기','play')+'</div>':''}
 ${heading('무전 기록','기록 칩  '+s.collected.length+' / 7')}
 ${s.collected.length===7&&(s.received.includes('echo')||s.stage===10)?'<section class="box coda">'+caption('복원한 첫 무전  /  14시 16분 48초')+'<h3>두 잔의 커피</h3><p>'+epilogue+'</p></section>':'<p>일곱 개의 칩을 모으고 복구를 완료하면 정전 직전의 첫 무전이 복원됩니다.</p>'}
 <div class="records">${chips.map((c,i)=>`<article><small>${decimal(i+1)}</small><div><h4>${s.collected.includes(i)?c.name:'아직 찾지 못한 기록'}</h4>${s.collected.includes(i)?'<p>'+c.text+'</p>':''}</div></article>`).join('')}</div>`
}
export function settings(g:Game){
 const s=g.state.settings
 const row=(a:string,b:string,ui:string)=>`<div class="set-row"><div><h4>${a}</h4>${b?'<p>'+b+'</p>':''}</div>${ui}</div>`
 const opt=(k:string,name:string[],v:number)=>`<div class="segments">${name.map((s,i)=>action(k+'-'+i,s,undefined,'',i===v)).join('')}</div>`
 const toggle=(k:string,active:boolean)=>`<button class="switch" data-act="${k}" role="switch" aria-label="${{sound:'전체 소리',music:'음악',assist:'조향 보정',reduced:'움직임 줄이기',ghost:'최고 기록 표시'}[k]}" aria-checked="${active}"><i></i></button>`
 const slider=(id:string,aria:string,min:number,max:number,val:number)=>`<div class="range"><input aria-label="${aria}" id="${id}" type="range" min="${min}" max="${max}" value="${Math.round(val*100)}"><output for="${id}">${Math.round(val*100)}%</output></div>`
 return `${heading('기기별 저장','설정')}
 <section class="box switches">
 ${row('그래픽 품질','고급에서 외벽, 가로수와 그림자를 가장 멀리 표시합니다.',opt('quality',['절전','균형','고급'],s.quality))}
 ${row('운전 카메라','주행 중 C 키로도 바꿀 수 있습니다.',opt('view',['추적','원거리','보닛','운전석'],s.view))}
 ${row('움직임 줄이기','화면 흔들림과 자동 회전을 줄이고 엔딩 자동 재생을 끕니다.',toggle('reduced',s.reduced))}
 ${row('최고 기록 표시','동쪽 급송에서 이전 최고 주행을 민트색 잔상으로 표시합니다.',toggle('ghost',s.ghost))}
 ${row('터치 조향 보정','빠르게 달릴 때 직진과 작은 핸들 조작을 돕습니다.',toggle('assist',s.assist))}
 ${row('조향 감도','낮출수록 같은 입력에서 바퀴가 덜 꺾입니다.',slider('steer','조향 감도',60,140,s.steer))}
 ${row('전체 소리','',toggle('sound',s.sound))}
 ${row('음량','',slider('volume','음량',0,100,s.volume))}
 ${row('배경 음악','주행과 추격에 따라 음악이 바뀝니다.',toggle('music',s.music))}
 </section>`
}

export function guide(){
 const keys=[
 ['WASD · 방향키','운전 및 도보 이동','왼쪽 조이스틱과 오른쪽 가속·제동'],
 ['S · ↓','제동 · 정차 지점에서 다시 누르면 후진','제동 버튼 길게 누르기'],
 ['B','후진 없는 제동','가속과 제동 동시에 누르기'],
 ['Space','핸드브레이크','미끄러지는 차 아이콘'],
 ['F','승차 또는 하차','문 또는 차량 아이콘'],
 ['E','단말 사용 · 기록 칩 회수','화면 안내 또는 손 아이콘'],
 ['Shift','달리기','조이스틱을 끝까지 밀기'],
 ['드래그 · J L','시야 회전','빈 공간을 드래그'],
 ['C · X','시점 변경 · 뒤 보기','카메라 · 거울 아이콘'],
 ['Q','추격 경로 변경','선릉 접근 중 화면 왼쪽 위 경로 선택'],
 ['M · G','지도 · 주행 모드 전환','미니맵 · 본부 메뉴'],
 ['R','체크포인트 복귀','본부의 복귀 버튼'],
 ['H · V','경적 · 소리 켜기와 끄기','속도계 · 소리 아이콘'],
 ['Space · E','엔딩 일시 정지와 재생 · 건너뛰기','화면 위 일시 정지 · 건너뛰기'],
 ['방향키 · + −','옥상 카메라 조준 · 확대와 축소','드래그 · 두 손가락으로 벌리거나 모으기'],
 ['E · C','셔터 누르기 · 처음 구도','셔터 · 되돌리기 버튼'],
 ['Esc · P','일시 정지','오른쪽 위 일시 정지']
 ]
 return `${heading('플레이 안내','조작 방법','차량은 정차 직전 시속 7km 이하에서 내릴 수 있습니다. 도보에서는 C로 목표 쪽을 바라봅니다.')}
 <div class="keys box"><div><b>키보드</b><b>동작</b><b>터치</b></div>${keys.map(([a,b,c])=>`<div><strong>${a}</strong><span>${b}</span><small>${c}</small></div>`).join('')}</div>
 <section class="box explainer"><h3>진행과 저장</h3><p>이 브라우저에 도전 기록, 배지, 차량과 복구 진행을 자동 저장합니다. 평소에는 마지막 주행 또는 도보 위치에서 이어집니다. 추격과 최종 수리는 직전 체크포인트로 돌아갑니다. 동쪽 급송의 시간 측정은 출발점에서 다시 시작합니다. 사진은 촬영한 구도와 배율만 저장해 다시 그립니다. 배지에서 열고 사진 저장을 누르면 PNG 파일을 받을 수 있습니다. 사이트 데이터를 지우면 저장 정보도 사라집니다.</p></section>
 <section class="box explainer"><h3>경로와 자료</h3><p>지도에서 점선 안을 이동할 수 있습니다. 실제 지형과 건물 외곽에 가상의 상점과 임무를 더한 게임용 도시입니다. 화면 속 도로 정보는 실제 주행에 사용할 수 없습니다.</p><p>지도 © OpenStreetMap contributors · 서울특별시 · 소상공인시장진흥공단 · Mapzen · USGS</p><a class="external" href="/credits.html" target="_blank" rel="noopener">제작 정보 · 데이터 내려받기 · 이용 조건 ↗</a></section>`
}
export function finale(g:Game){
 const win=g.page==='ending',s=g.state
 if(g.training){
  const route=g.drillOutcome==='corner'?1:g.drillOutcome==='speed'?0:s.practice==='side'?1:0
  const name=route?'골목 잠행':'대로 돌파'
  const title=win?g.drillBest?'새로운 최고 기록':'훈련 성공':g.drillOutcome==='time'?'훈련 시간 종료':'번호판이 판독됐습니다'
  const description=win?(route?'두 번이나 시야를 끊고 회수차를 따돌렸습니다.':'65m 이상 거리를 3초 동안 지켰습니다.')+
   ' 충격 '+g.drillHits+'회로 '+g.drillHits*3+'초가 추가됐습니다.':(route?'선릉역을 지나 오른쪽으로 꺾고 다음 골목에서 왼쪽으로 도세요. 두 모퉁이에서 각 2초씩 시야를 끊어야 합니다.':'붉은 막대가 차기 전에 속도를 높이세요. 회수차가 과열되면 거리를 벌리기 쉬워집니다.')
  return `<div class="result ${win?'success':'failed'}">
   ${svg(win?'flag':'target',52)}
   ${heading('회수반 07  /  '+name,title,description)}
   ${dataRow([['탈출 시간',g.chase.time.toFixed(2)+'초'],['최대 판독률',Math.round(g.chase.peak*100)+'%'],['최종 기록',win?g.drillTotal.toFixed(2)+'초':'—'],['개인 최고',s.practiceBest[route]?s.practiceBest[route].toFixed(2)+'초':'—']])}
   <div class="actions">${action('drill-'+route,'다시 도전','back','primary')}${action('drill-'+(1-route),route?'대로 훈련':'골목 훈련','route')}${action('roam','자유 주행','car')}</div>
  </div>`
 }
 const title=win?'다시 흐르는 도시':'모듈을 빼앗겼습니다'
 const text=win?ending(s.routeWin==='corner',!g.errors):'회수차 가까이에서 너무 오래 포착됐습니다. 선릉역부터 다시 시도할 수 있습니다.'
 return `<div class="result ${win?'success':'failed'}">
 ${svg(win?'bolt':'target',52)}
 ${heading(win?'전력망 복구  /  5 · 5':'추격 중단  /  선릉역',title,text)}
 ${win&&s.collected.length===7?'<div class="caption">배지 메뉴에 첫 무전 〈두 잔의 커피〉가 복원됐습니다.</div>':''}
 ${win?dataRow([['복구 시간',seconds(s.elapsed)],['추격 경로',s.routeWin==='corner'?'골목':'대로'],['동기화 보너스',s.perfect+' / 3'],['획득한 배지',s.badges.length+'개']]):
 `<div class="route-select">${action('avenue','대로 돌파','arrow','',s.choice==='avenue')}${action('side','골목 잠행','route','',s.choice==='side')}</div>
 <p>${s.choice==='side'?'선릉역을 지난 뒤 오른쪽 골목으로 진입하세요. 서로 다른 두 모퉁이에서 시야를 2초씩 끊으세요.':'대로에서 회수차와 '+(65-6*Math.min(3,s.attempts))+'m 이상 거리를 3초간 유지하세요.'}</p>`}
 <div class="actions">${win?action('after','자유 주행 계속','car','primary')+action('replay','엔딩 다시 보기','play')+action('story','다시 도전','back'):action('retry','다시 시도','back','primary')+action('roam','자유 주행','car')}</div>
 </div>`
}

export function inspect(g:Game,i:number){
 const actor=i===3,s=g.state.settings
 const colorName=actor?'':colors[s.paints[i]].name
 return `<div id="turntable" role="img" aria-label="${actor?'한이솔':CARS[i].name} 3D 모형. 드래그로 회전하고 휠이나 두 손가락으로 확대하세요."></div>
 <header class="studio-hd">${action('tab-garage','차고','left')}<div><h3>${actor?'한이솔':CARS[i].name}</h3><small>${actor?'현장 복구팀':CARS[i].type+' · '+specs[i][3]}</small></div></header>
 <div class="studio-zoom">${iconBtn('in','확대','add')}${iconBtn('out','축소','minus')}${iconBtn('spin','자동 회전','compass')}</div>
 <div class="studio-tools">${actor?`<div class="actions">${['대기','걷기','달리기','수리'].map((s,i)=>action('pose-'+i,s,undefined,'',!i)).join('')}</div>`:`<div class="colors">${colors.map(({name,hex},j)=>`<button aria-label="${name}" data-act="paint-${j}" title="${name}" style="--paint:${hex||CARS[i].color}" class="swatch ${j===s.paints[i]?'chosen':''}"></button>`).join('')}<small>${colorName}</small></div><div class="actions">${action('doors','문 열기','door')}${action('cabin','실내 보기','car')}${action('gallery','사진','camera')}</div>`}</div>`
}
export function gallery(i:number,k:number){
 const car=CARS[i],view=['front','side','door','rim','cab'][k]
 return `<div class="gallery">
 <div class="actions">${action('return-studio','3D로 돌아가기','left')}<h3>${car.name}</h3></div>
 <img src="/garage/${car.id}-${view}.webp" alt="${car.name} 상세">
 <div class="actions">${['정면','측면','문','휠','실내'].map((v,n)=>action('angle-'+n,v,undefined,'',n===k)).join('')}</div></div>`
}
