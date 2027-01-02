import {svg,type Icon,decimal,seconds,lengthLabel} from './paint'
import {type Game} from '../game'
import {CARS,colors} from '../drive'
import {CHAPTERS,chapters,chips,parks,run} from '../content'
import {lookouts} from '../lens'
import {names,routeNames,routeIndex} from '../reply'
import {awards} from '../state'
import {drinks} from '../delivery'
import {choices} from '../signal'
import {letters,listen,takes} from '../daybreak'
import {radio,ending,epilogue} from '../radio'
import {dist} from '../math'
import {bound,perSide} from '../ride'

export const tabs=[
 ['story','복구 본부','bolt'],['map','지도','map'],['jobs','자유 주행','flag'],['garage','차고','car'],
 ['badges','배지','badge'],['settings','설정','settings'],['help','도움말','info']
] as const
export type Page=typeof tabs[number][0]|'failed'|'ending'|'inspect'|'line'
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
 '정전 직전의 회수 명령이 반복된다. 선릉역에서 대로 돌파, 골목 잠행, 명령 반송 중 하나를 고르자. 추격 중에도 계획을 바꿀 수 있다.',
 '대로에서 거리를 벌리거나 두 번 꺾어 시야를 끊자. 번호판 판독률이 50%에 닿으면 명령을 복사하고 반송할 수도 있다. 번개 표시는 한 번의 포착을 막아 준다.',
 '센터필드 앞 단말까지 걸어가자. 명령을 반송했다면 07호와 72m 안에서 함께 달려 보자. 07호가 도착한 뒤 단말을 연결하면 차고에 회수반 사양이 열린다.',
 '역삼역 건널목 양편에서 승객과 217번 기사가 신호를 기다린다. 5번 출구 옆 단말의 시계를 바로잡자. 건널목의 민서에게 녹음을 받아 두면 동기화가 쉬워진다.',
 '초록색 구간을 지나는 순간 신호를 세 번 맞춘다. 틀려도 맞춘 횟수는 남는다.',
 '삼성부터 역삼까지 다시 신호가 흐른다. 골목의 기록을 모으거나 다른 경로로 복구 작전에 도전해 보자.'
]
export function summary(g:Game){
 const delivery=g.dawn.delivery
 if(delivery)return `<div class="brief"><section class="episode dawn-photo">
 ${heading('삼성역  /  역삼역','세 번째 잔','아침 첫차를 마친 태성 기사님과 민서에게 커피를 전해 주세요.')}
 ${dataRow([['도장',delivery.marks+' / 3'],['안정도',Math.round(g.dawn.balance*100)+'%'],['개인 최고',(g.state.coffeeBest||0)+'점']])}
 <div class="actions">${action('resume','계속하기','play','primary')}${action('freshcoffee','처음부터','back')}${action('roam','낮으로 복귀','sun')}</div>
 </section><section class="box explainer"><h3>거품을 지키는 법</h3>
 <p>포스코센터, 선릉역, 센터필드에서 권장 속도로 표식을 통과하세요. 급제동, 급회전과 충격은 커피의 거품을 줄입니다. 완충 모드 버튼이나 Q로 가속 보정을 바꿀 수 있어요.</p>
 <p>역삼역 오른쪽 차로에 정차하고 F로 내리세요. 걸을 때 Q로 길을 따라가고 E로 두 잔을 전합니다. 도장을 모두 모으고 충격 없이 안정도 90% 이상이면 추가 배지를 받아요.</p>
 </section></div>`
 const signal=g.dawn.signal
 if(signal)return `<div class="brief"><section class="episode dawn-photo">
 ${heading('역삼역   /   민서의 쪽지','우리만의 신호','세 소리가 들린 순서대로 돌려주세요. 세 구절을 찾으면 민서에게 대답할 수 있어요.')}
 ${dataRow([['구절',signal.found+' / 3'],['다시 듣기',String(signal.extra)],['약속',(g.state.promises?.length||0)+' / 3']])}
 <div class="actions">${action('resume','계속하기','play','primary')}${action('roam','낮으로 복귀','sun')}</div>
 </section><section class="box explainer"><h3>둘만의 암호</h3><p>먼저 E로 신호를 들으세요. 순서대로 날갯짓은 1, 셔터는 2, 자전거 벨은 3을 누르세요. 화면의 색과 그림을 봐도 알 수 있어요.</p>
 <p>내 차례에 Q로 다시 들을 수 있어요. 이미 맞힌 소리는 남습니다. 민서의 질문에 대답한 뒤 C로 기념사진을 저장하세요.</p>
 <p><a href="/">본편</a> · <a href="/updates.html">제작 기록 보기</a></p></section></div>`
 if(g.dawn.active)return `<div class="brief"><section class="episode dawn-photo">
 ${heading('후일담   /   선릉역 → 역삼역','첫차의 두 잔','정전 다음 날 아침. 민서가 기다리는 역삼역으로 가며 서울이 깨어나는 소리를 담으세요.')}
 ${dataRow([['여정',g.dawn.face],['녹음',g.dawn.count+' / 3'],['선명한 소리',g.dawn.sharp+' / 3']])}
 <div class="actions">${action('resume',g.dawn.clock<1?'첫차 타기':'계속하기','play','primary')}${action('morning','처음부터','back')}${action('roam','낮으로 복귀','sun')}</div>
 </section><section class="box explainer"><h3>창밖에서 찾은 12초</h3>
 <p>기록 표시가 금빛 칸에 들어올 때 E 또는 녹음 버튼을 누르세요. 녹음은 4초간 이어집니다. 놓친 소리는 종점에서 태성의 예비 녹음으로 채울 수 있어요.</p>
 <p>하차하면 보도의 안내선을 따라가세요. Q로 자동 보행을 켜고 E로 커피를 받을 수 있습니다. 두 잔을 든 채로 급하게 방향을 바꾸면 커피가 흔들려요.</p>
 <p><a href="/">본편 열기</a> · <a href="/updates.html">제작 기록 보기</a></p></section></div>`

 const s=g.state,k=s.stage
 const route=`<div class="stages">${CHAPTERS.map((v,i)=>`<div class="${g.recovered>i?'done':g.recovered===i?'current':''}"><i>${g.recovered>i?svg('check',17):decimal(i+1)}</i>${v}</div>`).join('')}</div>`
 return `<div class="brief">
 <section class="episode">${heading(g.recovered===5?'복구 완료':'테헤란로 복구 작전  /  '+decimal(g.recovered+1)+' · 05',chapters[k].title,help[k])}
 ${route}
 <div class="actions">
 ${action(g.story?'resume':'story',g.story?'임무 계속하기':k===10?'스토리 다시 시작':'스토리 이어하기','play','primary')}
 ${g.story?action('reset',s.rejoin?'07호 동행 재시작':'체크포인트 복귀','back'):action('resume','자유 주행 계속','car')}
 </div>
 </section>
 <section class="box overview">${caption('현장 보고')}
 ${dataRow([['복구 시간',statTime(s.elapsed)],['동기화 보너스',(k>=4?s.perfect:g.perfectGates)+' / 3'],['차량',g.vehicle.name],['기록 칩',s.collected.length+' / 7']])}
 ${action('tab-map','지도에서 위치 보기','map','row-action')}
 ${action('tab-jobs','자유 주행과 현장 의뢰','flag','row-action')}
 ${action('tab-help','조작 방법','info','row-action')}
 <a class="study-link" href="/fleet.html">차량 시승장 <span>10종 · 운전석 ↗</span></a>
 <a class="study-link" href="/character.html">인물 관찰실 <span>얼굴 · 자세 · 운전석 ↗</span></a>
 <p><a href="/updates.html" target="_blank" rel="noopener">첫차의 두 잔과 제작 기록 ↗</a></p>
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
 <button type="button" class="air-open" data-act="aerial" aria-keyshortcuts="C" title="항공뷰 (C)">${svg('layers',18)}항공뷰</button>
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
 ${list('car','세 번째 잔','삼성역에서 역삼역까지 커피를 배달하세요. 세 곳의 권장 속도로 도장을 받고 마지막에는 걸어서 커피를 건넵니다.<br>최고 기록&nbsp; '+(s.coffeeBest||0)+'점',action('delivery',g.dawn.delivery?'계속하기':'배달 시작','play','primary'))}
 ${s.stage===10||s.badges.includes('clear')?list('sun','첫차의 두 잔','정전 다음 날 아침, 선릉역에서 217번 첫차에 타세요. 세 소리를 녹음하고 커피 두 잔을 들고 민서를 찾아가세요.',action(g.dawn.active&&!g.dawn.delivery?'resume':'morning',g.dawn.active&&!g.dawn.delivery?'계속하기':'첫차 타기','play','primary')):''}
 ${s.badges.includes('morning')||g.dawn.signal?list('radio','우리만의 신호','다시 만난 민서의 세 가지 소리 암호를 풀고 다음 날의 약속을 정하세요.',action('signal',g.dawn.signal?'계속하기':'민서 만나기','play','primary')):''}
 ${list('bus','217번 버스','양쪽 16개 정류장에서 창밖의 테헤란로를 감상하세요. 원하는 정류장에 도착하기 전에 하차벨을 누르세요.<br>하차 기록&nbsp; '+s.stamps.length+' / 14',action('tab-line','정류장 선택','bus'))}
 ${list('camera','세 장의 서울','삼성·선릉·역삼역에서 내려 보도 단말을 찾고 옥상 카메라로 세 건물을 찍으세요.<br>촬영한 사진&nbsp; '+g.photoCount+' / 3',action(g.photoCount===3?'tab-badges':'survey',g.photoCount===3?'사진첩과 자유 촬영':'단말 찾기','camera'))}
 ${list('car','바람의 기록','역삼에서 삼성으로 가는 동안 선율 GT의 스포일러를 점검합니다. 80 km/h 이상으로 3초, 선릉을 지나 46 이하로 감속, 포스코센터를 지나 다시 80 이상으로 2초를 달리세요. 충격을 받으면 다시 측정할 수 있습니다.',action('inspect-1','선율 GT 보기','car','primary'))}
 ${list('flag','동쪽 급송','예비 시계를 삼성역까지 운반하세요. 115초 이내 도착과 무충격 완주에 각각 배지가 있습니다.<br>최고 기록&nbsp; '+(s.challengeBest?s.challengeBest.toFixed(2)+'초':'—'),action('sprint','역삼에서 출발','arrow'))}
 ${list('target','모의 추격 · 대로 돌파','선릉역에서 회수차와 65m를 벌려 3초간 유지하세요. 회수차가 과열될 때가 기회입니다.<br>최고 기록&nbsp; '+(s.practiceBest[0]?s.practiceBest[0].toFixed(2)+'초':'—'),action('drill-0','대로 훈련','arrow'))}
 ${list('route','모의 추격 · 골목 잠행','22초 안에 두 번째 모퉁이까지 숨어 보세요. 충격 한 번에 3초가 추가됩니다.<br>최고 기록&nbsp; '+(s.practiceBest[1]?s.practiceBest[1].toFixed(2)+'초':'—'),action('drill-1','골목 훈련','arrow'))}
 ${list('radio','모의 추격 · 명령 반송','시속 60km로 회수차를 유인하세요. 판독률 50%부터 명령을 복사하고 14초 안에 시속 30~78km로 중계기를 통과하세요.<br>최고 기록&nbsp; '+(s.replyBest?s.replyBest.toFixed(2)+'초':'—'),action('drill-2','반송 훈련','arrow'))}
 ${list('chip','숨은 주파수','민트색 표시까지 가서 내려 보세요. 기록 칩에는 정전 당시의 이야기가 남아 있습니다.<br>수집한 기록&nbsp; '+s.collected.length+' / 7',action(s.collected.length===7?'tab-badges':'chips',s.collected.length===7?'기록 읽기':'가까운 칩 찾기','target'))}
 ${list('car','주차 의뢰','25m 앞에서 미니맵이 주차선과 예상 경로를 보여 줍니다. 평행하게 세우고 1.5초간 기다리세요.',`<div class="actions">${parks.map((p,i)=>action('park-'+i,p.name,s.parked.includes(i)?'check':undefined)).join('')}</div>`)}
 </div>
 ${s.pace?'<section class="box splits">'+caption('개인 최고 기록  /  '+CARS[s.pace.kind].name)+'<h3>동쪽 급송</h3><p>민트색 잔상은 최고 기록을 세운 차의 움직임입니다. 설정에서 숨길 수 있습니다.</p><ol>'+s.pace.splits.slice(1).map((tick,i)=>'<li><small>'+decimal(i+1)+'</small><strong>'+run[i+1].name+'</strong><span>+'+((tick-s.pace!.splits[i])/60).toFixed(2)+'초</span><b>'+(tick/60).toFixed(2)+'초</b></li>').join('')+'</ol></section>':''}`
}
export const specs=[
 ['민첩한 도심형','3.77초','14.52m','1570kg'],['고속 추격형','2.88초','13.65m','1665kg'],['중량 화물형','5.57초','16.45m','2130kg']
]
export function garage(g:Game){
 if(g.demo)return `${heading('차량 시승장','테헤란로 차고','본편 진행도와 별도로 시승 중입니다.')}
 <section class="box overview"><h3>${g.vehicle.name}</h3>
 <a class="study-link" href="/fleet.html">시승 차량 선택 <span>전체 10종 ↗</span></a>
 <a class="study-link" href="/character.html?vehicle=${g.vehicle.id}#grip">인물 관찰실 <span>양손과 조향 ↗</span></a>
 <a class="study-link" href="/">본편으로 돌아가기 ↗</a></section>`

 const lock=g.garageLocked
 return `${heading('차량 보관소','테헤란로 차고',lock?'추격, 동행, 기록 측정, 현장 작업 중에는 차량을 교체할 수 없습니다.':'차량을 선택하면 현재 위치에서 멈춘 상태로 탑승합니다.')}
 <section class="box overview"><a class="study-link" href="/fleet.html">차량 시승장 <span>버스 · 스쿠터 등 10종 ↗</span></a></section>
 <div class="garage-grid">
 ${CARS.map((car,i)=>`<section class="garage-item box ${i===g.state.kind?'active':''}">
 <button data-act="inspect-${i}" class="car-image"><img src="/garage/${i===2&&g.state.settings.crewVan?'crew-front':'ro-'+car.id}.webp" alt="${i===2&&g.state.settings.crewVan?'회수반 12호':car.name} 전면"><span>${svg('camera',17)} 3D로 보기</span></button>
 <div class="garage-body">
 <small>${i===2&&g.state.settings.crewVan?'회수반 12호':car.type} · ${specs[i][0]}</small><h3>${car.name}</h3>
 ${dataRow([['0 → 60 km/h',specs[i][1]],['60 → 0',specs[i][2]]])}
 ${action('drive-'+i,i===g.state.kind?'사용 중':'차량 교체',i===g.state.kind?'check':'arrow',i===g.state.kind?'current':'primary',false,!!lock||i===g.state.kind)}</div>
 </section>`).join('')}
 </div>
 <section class="box profile"><div>${caption('이음 V  /  특수 사양')}<h3>회수반 12호</h3><p>${g.state.badges.includes('pair')?'센터필드 공동 복구 기념 장비입니다. 전용 도장, 광학 판독기와 경광등을 장착합니다.':'명령 반송 뒤 07호와 함께 센터필드의 전원을 켜면 잠금이 풀립니다.'}</p></div>${g.state.badges.includes('pair')?action('crew',g.state.settings.crewVan?'기본 사양으로':'장착하고 보기','car','',g.state.settings.crewVan):action('tab-badges','배지 보기','badge')}</section>
 <section class="box profile"><div>${caption('현장 복구팀')}<h3>한이솔</h3><p>신호를 수리하고 잠든 거리를 다시 잇는 현장 기사.</p><a class="study-link" href="/character.html">인물 관찰실 ↗</a></div>${action('inspect-3','인물과 동작 보기','run')}</section>`
}
export function collection(g:Game){
 const s=g.state,total=Object.keys(awards).length
 return `${heading('현장 기록','배지  '+s.badges.length+' / '+total)}
 ${dataRow([['최고 속도',Math.round(s.best)+' km/h'],['누적 주행',(s.distance/1000).toFixed(2)+' km'],['최단 복구',statTime(s.bestRun)],['최단 급송',statTime(s.challengeBest)]])}
 ${g.photoCount?'<section class="box album"><h3>세 장의 서울</h3><p>촬영한 구도를 이 기기에서 다시 열고 사진을 저장하세요.</p><div class="actions">'+lookouts.map((view,i)=>s.photos[i]?action('photo-'+i,view.shot,'camera'):'').join('')+'</div></section>':''}
 ${g.photoCount===3?'<section class="box album"><h3>옥상 자유 촬영</h3><p>복구팀의 카메라가 열렸습니다. 구도를 골라 셔터를 누르면 PNG 사진을 내려받습니다. 임무 사진은 그대로 남아요.</p><div class="actions">'+lookouts.map((view,i)=>action('vista-'+i,view.station+'역','compass')).join('')+'</div></section>':''}
 <div class="collection">${Object.entries(awards).map(([id,[name,desc]])=>`<div class="achievement box ${s.badges.includes(id)?'won':''}">${svg('badge',28)}<div><h4>${name}</h4><p>${desc}</p></div></div>`).join('')}</div>
 ${s.badges.includes('clear')?'<div class="actions">'+action('replay','엔딩 다시 보기','play')+'</div>':''}
 ${s.outings?.length?'<section class="box album">'+caption('첫차가 끝나면  /  세 번째 잔')+'<h3>함께한 아침　'+s.outings.length+' / 3</h3><p>개인 최고 '+(s.coffeeBest||0)+'점</p>'+s.outings.map(i=>'<div class="note"><b>'+drinks[i]+'</b></div>').join('')+'</section>':''}
 ${s.promises?.length?'<section class="box album">'+caption('역삼역   /   우리만의 신호')+'<h3>내일의 약속　'+s.promises.length+' / 3</h3>'+s.promises.map(i=>'<div class="note"><b>'+choices[i][0]+'</b><p>“'+choices[i][3]+'”</p></div>').join('')+'</section>':''}
 ${s.postcards?.length?'<section class="box album">'+caption('역삼역  /  선명한 소리 최고 '+s.bestTakes+'개')+'<h3>민서의 소리 엽서　'+s.postcards.length+' / 6</h3>'+s.postcards.map(i=>'<div class="note"><b>'+letters[i][0]+'</b>　'+listen(i).map(n=>takes[n].name).join(' → ')+'<p>“'+letters[i][1]+'”</p></div>').join('')+'</section>':''}
 ${heading('무전 기록','기록 칩  '+s.collected.length+' / 7')}
 ${s.collected.length===7&&(s.received.includes('echo')||s.stage===10)?'<section class="box coda">'+caption('복원한 첫 무전  /  14시 16분 48초')+'<h3>두 잔의 커피</h3><p>'+epilogue+'</p></section>':'<p>일곱 개의 칩을 모으고 복구를 완료하면 정전 직전의 첫 무전이 복원됩니다.</p>'}
 <div class="records">${chips.map((c,i)=>`<article><small>${decimal(i+1)}</small><div><h4>${s.collected.includes(i)?c.name:'아직 찾지 못한 기록'}</h4>${s.collected.includes(i)?'<p>'+c.text+'</p>':''}</div></article>`).join('')}</div>`
}
export function settings(g:Game){
 const s=g.state.settings
 const row=(a:string,b:string,ui:string)=>`<div class="set-row"><div><h4>${a}</h4>${b?'<p>'+b+'</p>':''}</div>${ui}</div>`
 const opt=(k:string,name:string[],v:number)=>`<div class="segments">${name.map((s,i)=>action(k+'-'+i,s,undefined,'',i===v)).join('')}</div>`
 const toggle=(k:string,active:boolean)=>`<button class="switch" data-act="${k}" role="switch" aria-label="${{sound:'전체 소리',music:'음악',assist:'조향 보정',signals:'수동 방향지시등',reduced:'움직임 줄이기',ghost:'최고 기록 표시'}[k]}" aria-checked="${active}"><i></i></button>`
 const slider=(id:string,aria:string,min:number,max:number,val:number)=>`<div class="range"><input aria-label="${aria}" id="${id}" type="range" min="${min}" max="${max}" value="${Math.round(val*100)}"><output for="${id}">${Math.round(val*100)}%</output></div>`
 return `<div class="settings-bar">
 ${heading('기기별 저장','설정')}
 <button type="button" data-act="explain" aria-expanded="false">${svg('info',17)}<span>설명 보기</span></button>
 <button type="button" data-act="fullscreen" hidden>${svg('fullscreen',17)}<span>전체 화면</span></button>
 </div><div class="screen-status" role="status"></div>
 <section class="box switches">
 ${row('그래픽 품질','고급은 먼 건물과 가로수까지 선명하게 표시합니다. 절전에서는 화면 후처리를 끕니다.',opt('quality',['절전','균형','고급'],s.quality))}
 ${row('운전 카메라','주행 중 C 키로도 바꿀 수 있습니다.',opt('view',['추적','원거리','보닛','운전석'],s.view))}
 ${row('움직임 줄이기','화면 흔들림과 자동 회전을 줄이고 엔딩 자동 재생을 끕니다.',toggle('reduced',s.reduced))}
 ${row('최고 기록 표시','동쪽 급송에서 이전 최고 주행을 민트색 잔상으로 표시합니다.',toggle('ghost',s.ghost))}
 ${row('터치 조작',s.pedals?'왼쪽 스틱으로 조향하고 오른쪽 페달로 가속과 제동을 합니다.':'왼쪽 원에서 방향과 속도를 조절하고 오른쪽 버튼으로 제동하거나 차량에 탑승합니다.',opt('pad',['원형 스틱','페달'],Number(s.pedals)))}
 ${row('터치 조향 보정','빠르게 달릴 때 직진과 작은 핸들 조작을 돕습니다.',toggle('assist',s.assist))}
 ${row('수동 방향지시등','좌우 깜빡이를 직접 켭니다. 터치 화면에 방향지시등과 비상등 버튼을 표시합니다.',toggle('signals',s.signals))}
 ${row('조향 감도','낮출수록 같은 입력에서 바퀴가 덜 꺾입니다.',slider('steer','조향 감도',60,140,s.steer))}
 ${row('전체 소리','',toggle('sound',s.sound))}
 ${row('음량','',slider('volume','음량',0,100,s.volume))}
 ${row('배경 음악','주행과 추격에 따라 음악이 바뀝니다.',toggle('music',s.music))}
 </section>`
}

export function guide(g:Game){
 const pedals=g.state.settings.pedals
 const keys=[
 ['WASD · 방향키','운전 및 도보 이동',pedals?'왼쪽 조이스틱과 오른쪽 가속·제동':'왼쪽 원 안에서 이동 · 끝으로 갈수록 빠르게'],
 ['1 · 2 · 3','소리 암호의 날갯짓, 셔터, 자전거 벨과 답장 선택','소리와 답장 버튼'],
 ['S · ↓','제동 · 정차 지점에서 다시 누르면 후진',pedals?'제동 페달 누르기':'아래로 밀기 · 정차 지점에서는 다시 아래로'],
 ['B','후진 없는 제동',pedals?'가속과 제동 동시에 누르기':'오른쪽 제동 버튼'],
 ['Space','핸드브레이크','미끄러지는 차 아이콘'],
 [',   .   /','좌 · 우 방향지시등과 비상등','설정에서 수동 방향지시등 켜기'],
 ['F','승차 또는 하차','문 또는 차량 아이콘'],
 ['E','단말 사용 · 기록 칩 회수','화면 안내 또는 손 아이콘'],
 ['Shift','달리기','조이스틱을 끝까지 밀기'],
 ['드래그 · J L','시야 회전','빈 공간을 드래그'],
 ['C · X','시점 변경 · 뒤 보기','카메라 · 거울 아이콘'],
 ['Q','추격 경로 변경','선릉 접근 중 화면 왼쪽 위 경로 선택'],
 ['E','판독률 50%부터 명령 복사','추격 중 판독률 표시 또는 무전 버튼'],
 ['지도에서 C','항공뷰 열기 · 지도 복귀','지도 위 항공뷰 버튼 · 드래그로 이동 · 두 손가락으로 확대'],
 ['M · G','지도 · 주행 모드 전환','미니맵 · 본부 메뉴'],
 ['R','체크포인트 복귀','본부의 복귀 버튼'],
 ['H · V','경적 · 소리 켜기와 끄기','속도계 · 소리 아이콘'],
 ['Space · E','엔딩 일시 정지와 재생 · 건너뛰기','화면 위 일시 정지 · 건너뛰기'],
 ['방향키 · + −','옥상 카메라 조준 · 확대와 축소','드래그 · 두 손가락으로 벌리거나 모으기'],
 ['E · C','셔터 누르기 · 처음 구도','셔터 · 되돌리기 버튼'],
 ['Esc · P','일시 정지','오른쪽 위 일시 정지']
 ]
 return `${heading('플레이 안내','조작 방법','차량은 정차 직전 시속 7km 이하에서 내릴 수 있습니다. 도보에서는 C로 목표 쪽을 바라봅니다.')}
 <section class="box explainer"><h3>터치 조작 · ${pedals?'페달':'원형 스틱'}</h3><p>${pedals?'왼쪽 스틱으로 방향을 바꾸고 오른쪽 페달로 가속하거나 제동합니다. 두 페달을 동시에 누르면 후진 없이 정차합니다.':'왼쪽 원에서 위로 밀면 가속하고 아래로 밀면 제동 후 후진합니다. 대각선으로 밀면 속도와 방향을 함께 바꿉니다. 손을 떼면 차가 관성으로 움직이며 오른쪽 제동 버튼으로 멈출 수 있습니다.'} 걸을 때는 가려는 방향으로 밀고 바깥쪽에서 달립니다.</p>${action('tab-settings','조작 설정','settings')}</section>
 <div class="keys box"><div><b>키보드</b><b>동작</b><b>터치</b></div>${keys.map(([a,b,c])=>`<div><strong>${a}</strong><span>${b}</span><small>${c}</small></div>`).join('')}</div>
 <section class="box explainer"><h3>217번 버스</h3><p>자유 주행에서 정류장에 걸어가 E를 누르거나, 노선표에서 출발할 정류장을 고르세요. 정차하면 앞문으로 탑니다. E로 하차벨을 누르면 다음 정류장에서 뒷문으로 내립니다. 종점에서는 자동으로 내려요. Q로 빠르게 이동하고 C로 시점을 바꿉니다. 화면을 밀거나 방향키로 둘러보세요. R로 중단하면 마지막 정류장에서 계속 걸을 수 있습니다.</p>${action('tab-line','217번 노선표','bus')}</section>
 <section class="box explainer"><h3>차고에서 둘러보기</h3><p>3D로 보기에서 이솔을 태운 뒤 좌우 화살표로 조향하세요. 위쪽 방향키를 누르면 바퀴가 정렬됩니다. F로 승하차하고 C로 실내와 외관을 오갑니다. 조수석에서는 핸들을 잡는 동작을 가까이 볼 수 있습니다.</p></section>
 <section class="box explainer"><h3>주행 보조</h3><p>옆 차가 가까워지면 속도계와 사이드미러에 주황색 경고가 켜집니다. 기본 설정에서는 큰 조향이나 골목 안내에 맞춰 깜빡이가 작동합니다. 쉼표와 마침표 키로 좌우를 직접 선택할 수 있습니다. 빗금 키는 비상등입니다. 같은 버튼을 다시 누르면 꺼집니다. 앞 버스가 정류장에 접근하면 차간 거리와 왼쪽 차로를 확인하세요. 정차 중에는 출발까지 걸리는 시간을 표시합니다.</p></section>
 <section class="box explainer"><h3>진행과 저장</h3><p>이 브라우저에 도전 기록, 배지, 차량과 복구 진행을 자동 저장합니다. 평소에는 마지막 주행 또는 도보 위치에서 이어집니다. 추격과 최종 수리는 직전 체크포인트로 돌아갑니다. 07호와 주행할 때는 두 차량의 위치가 저장됩니다. 동행 재시작을 누르면 반송 중계기부터 다시 달립니다. 동쪽 급송의 시간 측정은 출발점에서 다시 시작합니다. 사진은 촬영한 구도와 배율만 저장해 다시 그립니다. 배지에서 열고 사진 저장을 누르면 PNG 파일을 받을 수 있습니다. 사이트 데이터를 지우면 저장 정보도 사라집니다.</p></section>
 <section class="box explainer"><h3>경로와 자료</h3><p>지도에서 점선 안을 이동할 수 있습니다. 실제 지형과 건물 외곽에 가상의 상점과 임무를 더한 게임용 도시입니다. 화면 속 도로 정보는 실제 주행에 사용할 수 없습니다.</p><p>지도 © OpenStreetMap contributors · 서울특별시 · 소상공인시장진흥공단 · Mapzen · USGS</p><a class="external" href="/credits.html" target="_blank" rel="noopener">제작 정보 · 데이터 내려받기 · 이용 조건 ↗</a></section>`
}
export function finale(g:Game){
 const win=g.page==='ending',s=g.state
 if(g.training){
  const route=g.drillOutcome==='reply'?2:g.drillOutcome==='corner'?1:g.drillOutcome==='speed'?0:routeIndex(s.practice)
  const name=names[route],best=route===2?s.replyBest:s.practiceBest[route]
  const replyTip='판독률 50%부터 명령을 복사하세요. 14초 안에 시속 30~78km로 민트색 중계기를 통과하면 됩니다.'
  const title=win?g.drillBest?'새로운 최고 기록':'훈련 성공':g.drillOutcome==='time'?'훈련 시간 종료':'번호판이 판독됐습니다'
  const description=win?(route===2?'오래된 회수 명령을 중계기로 돌려보냈습니다.':route?'두 번이나 시야를 끊고 회수차를 따돌렸습니다.':'65m 이상 거리를 3초 동안 지켰습니다.')+
   ' 충격 '+g.drillHits+'회로 '+g.drillHits*3+'초가 추가됐습니다.':(route===2?replyTip:route?'선릉역을 지나 오른쪽으로 꺾고 다음 골목에서 왼쪽으로 도세요. 두 모퉁이에서 각 2초씩 시야를 끊어야 합니다.':'붉은 막대가 차기 전에 속도를 높이세요. 회수차가 과열되면 거리를 벌리기 쉬워집니다.')
  return `<div class="result ${win?'success':'failed'}">
   ${svg(win?'flag':'target',52)}
   ${heading('회수반 07  /  '+name,title,description)}
   ${dataRow([['탈출 시간',g.chase.time.toFixed(2)+'초'],['최대 판독률',Math.round(g.chase.peak*100)+'%'],['최종 기록',win?g.drillTotal.toFixed(2)+'초':'—'],['개인 최고',best?best.toFixed(2)+'초':'—']])}
   <div class="actions">${action('drill-'+route,'다시 도전','back','primary')}${[0,1,2].filter(i=>i!==route).map(i=>action('drill-'+i,routeNames[i]+' 훈련','route')).join('')}${action('roam','자유 주행','car')}</div>
  </div>`
 }
 const title=win?'다시 흐르는 도시':'모듈을 빼앗겼습니다'
 const text=win?ending(s.routeWin==='corner',!g.errors,s.routeWin==='reply'):'회수차 가까이에서 너무 오래 포착됐습니다. 선릉역부터 다시 시도할 수 있습니다.'
 return `<div class="result ${win?'success':'failed'}">
 ${svg(win?'bolt':'target',52)}
 ${heading(win?'전력망 복구  /  5 · 5':'추격 중단  /  선릉역',title,text)}
 ${win&&s.collected.length===7?'<div class="caption">배지 메뉴에 첫 무전 〈두 잔의 커피〉가 복원됐습니다.</div>':''}
 ${win?dataRow([['복구 시간',seconds(s.elapsed)],['추격 경로',s.routeWin==='reply'?'명령 반송':s.routeWin==='corner'?'골목':'대로'],['동기화 보너스',s.perfect+' / 3'],['획득한 배지',s.badges.length+'개']]):
 `<div class="route-select">${action('avenue','대로 돌파','arrow','',s.choice==='avenue')}${action('side','골목 잠행','route','',s.choice==='side')}${action('reply','명령 반송','radio','',s.choice==='reply')}</div>
 <p>${s.choice==='reply'?'시속 60km로 유인하세요. 판독률 50%부터 명령을 복사하고 14초 안에 시속 30~78km로 중계기를 통과하세요.':s.choice==='side'?'선릉역을 지난 뒤 오른쪽 골목으로 진입하세요. 서로 다른 두 모퉁이에서 시야를 2초씩 끊으세요.':'대로에서 회수차와 '+(65-6*Math.min(3,s.attempts))+'m 이상 거리를 3초간 유지하세요.'}</p>`}
 <div class="actions">${win?action('morning','다음 날 첫차','sun','primary')+action('after','자유 주행 계속','car')+action('replay','엔딩 다시 보기','play')+action('story','다시 도전','back'):action('retry','다시 시도','back','primary')+action('roam','자유 주행','car')}</div>
 </div>`
}

export function inspect(g:Game,i:number){
 const actor=i===3,s=g.state.settings
 const special=i===2&&s.crewVan
 const colorName=actor?'':special?'회수반 12호':colors[s.paints[i]].name
 return `<div id="turntable" role="img" aria-label="${actor?'한이솔':CARS[i].name} 3D 모형. 방향키나 드래그로 회전하고 휠이나 두 손가락으로 확대하세요.${actor?' T로 복장을 바꾸세요. 표정 보기에서 K로 눈가와 턱선, 머리카락을 살펴보세요. 화면을 누르거나 Shift와 방향키로 시선을 옮기고 가운데를 누르거나 Home으로 돌아옵니다.':''}"></div>
 <header class="studio-hd">${action('tab-garage','차고','left')}<div><h3>${actor?'한이솔':CARS[i].name}</h3><small>${actor?'낮게 묶은 머리':CARS[i].type+' · '+specs[i][3]}</small></div>${actor?action('outfit','기존 모델'):''}</header>
 ${actor?`<section class="transmission" hidden><div aria-live="polite"><small></small><p></p></div>${action('tab-story','복구 본부','bolt','primary')}</section><div class="seat-controls face-controls"><section class="closeups">${action('face','표정 보기','camera')}<button type="button" data-act="detail" aria-keyshortcuts="K" hidden><span>눈가 확대</span></button></section><div hidden role="group" aria-label="인물 표정과 교신 기록">${['미소','집중','대화'].map((s,i)=>action('mood-'+i,s,undefined,'',!i)).join('')}${action('shade','그늘')}</div></div>`:`<div class="seat-controls">${action('seat','이솔 탑승','run')}${action('wheel','휠 보기','compass')}${i===1?`<section class="gt-tools">${action('aero','스포일러')}${!g.garageLocked?action('launchgt','시험 주행','play','primary'):''}</section>`:''}<div hidden role="group" aria-label="앞바퀴 조향">${iconBtn('turn-0','왼쪽으로 조향','left')}${action('turn-1','정렬')}${iconBtn('turn-2','오른쪽으로 조향','arrow')}</div></div>`}
 <div class="studio-zoom">${iconBtn('in','확대','add')}${iconBtn('out','축소','minus')}${iconBtn('spin','자동 회전','compass')}</div>
 <div class="studio-tools">${actor?`<div class="actions">${['대기','걷기','달리기','수리'].map((s,i)=>action('pose-'+i,s,undefined,'',!i)).join('')}</div>`:`<div class="colors">${special?action('standard','기본 도장 보기','left'):colors.map(({name,hex},j)=>`<button aria-label="${name}" data-act="paint-${j}" title="${name}" style="--paint:${hex||CARS[i].color}" class="swatch ${j===s.paints[i]?'chosen':''}"></button>`).join('')}<small>${colorName}</small></div><div class="actions">${action('doors','문 열기','door')}${action('cabin','실내 보기','car')}${action('gallery','사진','camera')}</div>`}</div>`
}
export function gallery(i:number,k:number,crew=false){
 const special=crew&&i===2,car=CARS[i]
 const title=special?'회수반 12호':car.name
 const view=(special?['front','side','back','roof','door','cab']:['front','side','door','rim','cab','hands'])[k]
 const names=special?['정면','측면','후면','판독기','문','실내']:['정면','측면','문','휠','실내','운전대']
 return `<div class="gallery">
 <div class="actions">${action('return-studio','3D로 돌아가기','left')}<h3>${title}</h3></div>
 <img src="/garage/${special?'crew':car.id}-${view}.webp" alt="${title} ${names[k]}">
 <div class="actions">${names.map((v,n)=>action('angle-'+n,v,undefined,'',n===k)).join('')}</div></div>`
}

export function line(g:Game){
 const ride=g.ride,stamps=g.state.stamps
 const nearest=ride.closest(g.player)
 const list=(k:number)=>{
  const platform=ride.line.slice(k*perSide,(k+1)*perSide)
  const visited=platform.filter(p=>stamps.includes(p.id)).length
  return `<section class="box bus-line"><header>${svg('bus',24)}<h3>${bound(platform[0])}</h3><span>하차 ${visited} / ${perSide-1}</span></header>
   <ol>${platform.map(p=>{
    const last=p.terminal,near=nearest.id===p.id
    const at=ride.active&&ride.here===p.id
    const label=at?'현재':last?'종점':near?'가까운 곳':'탑승'
    const icon=stamps.includes(p.id)?svg('check',15):''
    return `<li class="${icon?'stamped':''}"><button type="button" data-act="${at?'resume':'ride-'+p.id}" ${last&&!at?'disabled':''} class="${at?'now':near?'nearest':''}"><span>${icon}</span><b>${p.name.replace('.',' · ')}</b><small>${label}</small></button></li>`
   }).join('')}</ol></section>`
 }
 return `${heading('하루 217  /  삼성 · 선릉 · 역삼','정류장 선택',ride.active?'다른 출발지를 누르면 지금 타고 있는 버스에서 내립니다.':'정류장 이름을 누르면 승강장에서 시작합니다. 양방향에서 각 두 곳에 내리면 배지를 받습니다.')}
 <div class="actions">${action('tab-jobs','자유 주행','left')}${ride.active?action('resume','계속 타기','play','primary')+(g.dawn.active?action('roam','낮으로 복귀','sun'):action('reset','버스에서 내리기','door')):action('ride-'+nearest.id,'가까운 곳에서 탑승','bus','primary')}</div>
 <div class="bus-grid">${list(0)}${list(1)}</div>
 <p>공개 정류장 자료를 활용해 만든 게임 속 노선입니다. 반대 방향으로 돌아가려면 다른 쪽 정류장을 선택하세요.</p>`
}
