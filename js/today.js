/* today.js: the numbers on the Today page. The cube above them is in cube.js and orbs.js. */

import {$,fmt,reduce} from './helpers.js';
import {S,total,lastTen} from './state.js';
import {totem} from './cube.js';

// count up or down to a new number
function countTo(el,from,to){
  if(reduce){el.textContent=fmt(to);return}
  const t0=performance.now(),d=700;
  (function f(t){const k=Math.min(1,(t-t0)/d),e=1-Math.pow(1-k,3);el.textContent=fmt(Math.round(from+(to-from)*e));if(k<1)requestAnimationFrame(f)})(t0);
}
export function renderToday(instant){
  const tot=total();
  if(instant){$('#tNum').textContent=fmt(tot)}else countTo($('#tNum'),S.shown,tot);
  S.shown=tot;
  $('#tTotem').textContent=totem();
  $('#tLast').textContent=lastTen();
}
