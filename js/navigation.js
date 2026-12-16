/* navigation.js: the three tabs (Today, Who, Live), the text at the top right and the help sheet. */

import {$,app,fmt,hhmm} from './helpers.js';
import {S,total} from './state.js';
import {layoutOrbs} from './orbs.js';
import {renderToday} from './today.js';
import {renderWho} from './who.js';
import {renderTrack} from './live.js';

/* ---------- header ---------- */
export function header(){
  const r=$('#right');if(!r)return;
  if(S.page==='who')r.textContent=fmt(total())+' dots';
  else if(S.page==='live')r.innerHTML='<span class="live-dot"></span>Live';
  else r.textContent='Today · '+hhmm(new Date());
}
setInterval(header,15000);

/* ---------- navigation ---------- */
const order=['today','who','live'];
export function go(p,push){
  if(!order.includes(p))p='today';
  S.page=p;app.dataset.page=p;
  document.querySelectorAll('.page').forEach(s=>s.classList.toggle('active',s.id==='p-'+p));
  document.querySelectorAll('[data-go]').forEach(b=>b.setAttribute('aria-current',b.dataset.go===p?'page':'false'));
  $('#ind').style.transform='translateX('+order.indexOf(p)*100+'%)';
  header();
  if(p==='who')requestAnimationFrame(renderWho);
  if(p==='today'){renderToday(true);requestAnimationFrame(layoutOrbs)}
  if(p==='live')requestAnimationFrame(()=>renderTrack(false));
  if(push&&location.hash!=='#'+p)history.replaceState(null,'','#'+p);
}
document.querySelectorAll('[data-go]').forEach(b=>b.onclick=()=>go(b.dataset.go,true));
addEventListener('hashchange',()=>go(location.hash.slice(1)));

/* help sheet */
$('#helpBtn').onclick=()=>$('#sheet').classList.add('open');
$('#closeSheet').onclick=()=>$('#sheet').classList.remove('open');
$('#sheet').onclick=e=>{if(e.target.id==='sheet')e.currentTarget.classList.remove('open')};
