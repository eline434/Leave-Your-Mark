/* live.js: the Live page. The list of stickers, newest on top. */

import {$,app,hhmm} from './helpers.js';
import {S} from './state.js';
import {T} from './orbs.js';

const tbox=$('#trackbox'),tlist=$('#tlist'),tdots=$('#tdots');
export const empty=document.createElement('p');empty.className='tempty';empty.textContent='Waiting for the first dot…';tbox.appendChild(empty);
export let titems=[];
function trackY(k){const u=T.u||parseFloat(app.style.getPropertyValue('--u'))||1;return k===0?85*u:(169+(k-1)*60)*u} // Figma: newest at y 260, the others every 60 px from y 344
function titem(f,cls){const el=document.createElement('div');el.className=cls;el.style.setProperty('--c',f.p.c);
  el.innerHTML='<i class="td"></i><div class="tt"><div class="tn"></div><div class="tm"></div></div>';el.querySelector('.tn').textContent=f.p.one||f.p.n;tlist.appendChild(el);return el}
export const TRACK_MAX=200;   // the newest stickers in the list (scroll down for the older ones)
function timeText(f,k){if(!f.t)return 'earlier';   // counted in dot_counts, but without a row (and a time) in dots
  const d=new Date(f.t),day=d.toDateString()===new Date().toDateString()?'':d.toLocaleDateString('en-GB',{day:'numeric',month:'short'})+' · ';
  return (k===0&&Date.now()-f.t<120000?'just now · ':'')+day+hhmm(d)}
export function trackTimes(){titems.forEach((el,k)=>{if(S.feed[k])el.querySelector('.tm').textContent=timeText(S.feed[k],k)})}
export function renderTrack(isNew){
  const list=S.feed.slice(0,TRACK_MAX);
  empty.hidden=list.length>0;
  if(!list.length){titems.forEach(e=>e.remove());titems=[];tdots.innerHTML='';tlist.style.height='';return}
  if(isNew){const el=titem(list[0],'titem drop');titems.unshift(el);setTimeout(()=>el.classList.remove('drop'),1000)}
  else{titems.forEach(e=>e.remove());titems=list.map(f=>titem(f,'titem'))}
  while(titems.length>list.length)titems.pop().remove();
  titems.forEach((el,k)=>{el.classList.toggle('first',k===0);el.style.transform=`translateY(${trackY(k)}px)`;el.style.opacity=k===0?1:Math.max(.5,.95-k*.06)});
  trackTimes();
  const c=list[0].p.c,u=T.u||1;tdots.innerHTML=[0,1,2].map(k=>`<i style="--c:${c};top:${(15+k*22)*u}px;opacity:${(.25+k*.15).toFixed(2)}"></i>`).join('');
  tlist.style.height=trackY(list.length-1)+(list.length>7?tbox.clientHeight*.25:40*u)+'px';   // room to scroll the last one above the fade
}
