/* stickers.js: what happens when stickers are added to or removed from the database.
   database.js calls apply() with the new numbers; from there the dots fall, the counts change and every page follows. */

import {$,reduce} from './helpers.js';
import {P,S,DOTS,lastTen} from './state.js';
import {LD,paintLetters} from './cube.js';
import {T,ARR,dropToday} from './orbs.js';
import {renderToday} from './today.js';
import {renderWho,layoutWho,dropWho} from './who.js';
import {TRACK_MAX,titems,trackTimes,renderTrack} from './live.js';
import {header} from './navigation.js';

// EXTRA = stickers that were only counted in dot_counts (without a row in dots), seen = stickers that are already in the Live list
const EXTRA=[],seen=new Set();

// the Live list = the stickers in the database, without the ones that are still falling on the screen
export function updateFeed(){
  if(!S.dotsReady)return;
  const wait=P.map((_,i)=>S.db[i]-S.counts[i]),left=S.counts.slice(),feed=[];
  for(let k=DOTS.length-1;k>=0;k--){const d=DOTS[k],i=P.findIndex(p=>p.color===d.color);if(i<0)continue;
    if(wait[i]>0&&!seen.has(d.id)){wait[i]--;continue}
    seen.add(d.id);left[i]--;feed.push({id:d.id,p:P[i],t:d.t})}
  left.forEach((n,i)=>{const own=EXTRA.filter(e=>e.id===P[i].id);for(let k=0;k<n;k++)feed.push({id:'x'+i+'-'+(n-k),p:P[i],t:own[k]?own[k].t:0})});
  feed.sort((a,b)=>b.t-a.t);   // same time: the order above stays (newest row first)
  const key=f=>[f.id,f.p.c,f.p.n].join('|'),old=S.feed.map(key),now=feed.map(key);
  S.feed=feed;$('#tLast').textContent=lastTen();
  if(now.join()===old.join())trackTimes();
  else renderTrack(S.page==='live'&&now.length===old.length+1&&now.slice(1).join()===old.join()&&titems.length===Math.min(old.length,TRACK_MAX));
}
// a dot has landed on screen: count it, colour a letter dot (j = the one it flew to on Today) and add it to the Live feed
export function commit(i,j){
  if(!(S.counts[i]<S.db[i]))return; // never show more than the database has (e.g. a dot still falling after a reset)
  S.counts[i]++;
  if(DOTS.filter(d=>d.color===P[i].color).length<S.counts[i])EXTRA.unshift({id:P[i].id,t:Date.now()});
  if(j!=null&&LD[j].c==null){LD[j].c=i;LD[j].pop=1}
  paintLetters();
  updateFeed();
  renderToday(true);
  if(S.page==='who')layoutWho();
  header();
}
// n stickers of colour i were removed from the database: take them off the screen too
function removeDots(i,n){
  for(let k=0;k<n;k++){
    const q=Q.lastIndexOf(i);if(q>=0)Q.splice(q,1);   // still waiting to fall: it never arrives
    if(S.counts[i]<=S.db[i])continue;
    S.counts[i]--;
  }
}
// play the falling-dot animation of the current page for colour i (it calls commit when it lands)
function addDot(i){
  if(S.page==='who')dropWho(i);
  else if(S.page==='today'&&!reduce&&!document.hidden&&T.W)dropToday(i);
  else commit(i);
}
// new dots from the database drop in one by one; if a lot arrive at once, only the last few are animated
const Q=[];let qBusy=false;
function queue(i,n){
  for(let k=0;k<n;k++)Q.push(i);
  while(Q.length>12)commit(Q.shift());
  if(!qBusy)nextDrop();
}
function nextDrop(){
  if(!Q.length){qBusy=false;return}
  qBusy=true;addDot(Q.shift());
  setTimeout(nextDrop,document.hidden?0:700);
}

// the name of one new dot on the Live page, per sticker colour (an unknown colour shows its category)
const ONE={purple:'Architect',yellow:'Designer',blue:'Engineer',green:'Lecturer',red:'Developer'};
const inkFor=hex=>{const h=hex.replace('#','');const [r,g,b]=[0,2,4].map(k=>parseInt(h.substr(k,2),16)/255);return .2126*r+.7152*g+.0722*b>.5?'#0B0B0E':'#FAFAFA'};
const nice=s=>s?s.charAt(0).toUpperCase()+s.slice(1):'';
export const sticker=c=>String(c||'').trim().toLowerCase();   // the colour name that links dots to dot_counts
let lastSig='';
export function apply(rows){
  rows=rows.filter(r=>r&&/^#[0-9a-f]{6}$/i.test(r.hex||''));   // the columns on Who keep the order of the database (id)
  const sig=rows.map(r=>[r.id,r.hex,r.category,r.color].join('|')).join(';');
  if(sig!==lastSig){ // first load, or a colour/category was added or changed: rebuild everything
    lastSig=sig;
    P.length=0;rows.forEach(r=>P.push({id:r.id,color:sticker(r.color),n:r.category||nice(r.color)||'Unknown',one:ONE[sticker(r.color)],c:r.hex,ink:inkFor(r.hex)}));
    S.db=rows.map(r=>r.count||0);S.counts=S.db.slice();
    Q.length=0;ARR.length=0;
    LD.forEach(d=>d.c=null);paintLetters();renderToday(true);if(S.page==='who')renderWho();header();
    return;
  }
  let removed=false;
  rows.forEach((r,i)=>{const n=r.count||0,d=n-S.db[i];S.db[i]=n;
    if(d>0)queue(i,d);else if(d<0){removed=true;removeDots(i,-d)}});
  if(removed){paintLetters();renderToday(true);if(S.page==='who')layoutWho();header()}
}
