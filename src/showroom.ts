import {fleet,type FleetModel} from './fleet'

const group=(v:FleetModel)=>v.id==='scooter'?3:['hatch','sport','sedan','suv'].includes(v.id)?1:2
const grid=document.querySelector<HTMLElement>('#cars')!
const filters=document.querySelectorAll<HTMLButtonElement>('.filter button')
function show(g:number){
 filters.forEach((el,i)=>el.setAttribute('aria-pressed',String(i===g)))
 grid.innerHTML=fleet.filter(v=>!g||group(v)===g).map(v=>`
  <article>
   <a class="cover" href="/?vehicle=${v.id}" aria-label="${v.name} 시승"><img src="/garage/ro-${v.id}.webp" alt="" width="640" height="346"></a>
   <div class="model"><h2>${v.name}</h2><span>전장 ${v.l.toFixed(2)} m</span></div>
   <div class="actions"><a href="/character.html?vehicle=${v.id}#grip" aria-label="${v.name} 양손 보기">양손 보기</a>
   <a href="/?vehicle=${v.id}" aria-label="${v.name} 시승하기">시승하기 ↗</a></div>
  </article>`).join('')
}
filters.forEach((button,i)=>button.onclick=()=>show(i))
show(0)
