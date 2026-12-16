/* who.js: the Who page. One capsule per colour/category; its height is the share of that colour. */

import {$,app} from './helpers.js';
import {P,S,share,pctText} from './state.js';
import {fall} from './falling-dot.js';
import {commit} from './stickers.js';

const stage=$('#stage');let W=null;
const SUB='Connection takes shape. From dot to data.';
// columns: spread over the page width, from the left edge of the title (16) to the same edge on the right (374)
const COL=()=>{const n=Math.max(1,P.length),sp=(358+CAP.gap)/n;return {sp,cx:P.map((p,i)=>16+sp*(i+.5)-CAP.gap/2)}};
const CAP={gap:6,floor:722,perPct:10.62,max:450,top:200,min:112,ball:46};   // space between capsules, bottom, height per %, tallest, top of the tracks, shortest (room for the % and a name of 3 lines), falling dot
function el(cls,css){const e=document.createElement('div');e.className=cls;if(css)e.style.cssText=css;stage.appendChild(e);return e}
// map Figma frame coordinates (y 190..740) onto the stage
function M(){const r=stage.getBoundingClientRect(),ar=app.getBoundingClientRect();
  const sy=r.height/550,edge=$('#whoSub').getBoundingClientRect().left-ar.left,w=(ar.width-2*edge)/358;   // w = scale of the width: x 16..374 always runs from the title's edge to the same edge on the right
  return {w,sy,X:x=>edge+(x-16)*w-(r.left-ar.left),Y:y=>(y-190)*sy}}
export function renderWho(){
  $('#whoSub').textContent=SUB;
  stage.innerHTML='';W={cols:[]};
  P.forEach((p,i)=>{const c={};const v=`--c:${p.c};--ink:${p.ink}`;
    c.trk=el('w-trk');c.dots=[0,1,2,3,4].map(()=>el('w-dot',v));
    c.cap=el('w-cap',v);c.cap.innerHTML='<span class="pct"></span><span class="nm"></span>';c.cap.lastChild.textContent=p.n;
    W.cols.push(c)});
  layoutWho();
}
// approved screen: 34% = 361 px; the tallest capsule is never higher than CAP.max.
// A small group still gets a capsule tall enough for its percentage and its name; the number shows the real share.
function capH(i){const m=M(),mx=Math.max(1,...P.map((_,k)=>share(k)));return Math.max(CAP.min*m.w/m.sy,share(i)*Math.min(CAP.perPct,CAP.max/mx))}
// '&' goes to the next line together with the word after it, if the two fit on one line
function keepAnd(name,t,room){fitCv.font=`${t.weight} ${t.size}px ${getComputedStyle(app).getPropertyValue('--sans')}`;
  return name.replace(/&\s+(\S+)/g,(m,w)=>(fitCv.measureText('& '+w).width<=room?'&\u00a0':'& ')+w)}
/* text inside a capsule (390 frame px, from the capsule's top-left corner): cap = top of the capitals of the first line.
   The shortest capsule (CAP.min) leaves about the same space under a name of 3 lines as above the name */
const CAPTXT={pct:{size:26,weight:700,lh:30,cap:26,left:6},nm:{size:10,weight:400,lh:12,cap:60,left:6}};   // 6 px on both sides
// where the top of the capital letters sits inside a text line, for the font that is really loaded
// (so the text lands on the measured spot whether the Typekit Helvetica, Helvetica Neue or Arial is used)
const capCv=document.createElement('canvas').getContext('2d');
function capOffset({size,weight,lh}){
  capCv.font=`${weight} ${size}px ${getComputedStyle(app).getPropertyValue('--sans')}`;
  const m=capCv.measureText('H'),A=m.fontBoundingBoxAscent,D=m.fontBoundingBoxDescent;
  return (lh-(A+D))/2+A-m.actualBoundingBoxAscent;   // half-leading + ascent - cap height
}
function placeText(el,t,u){el.style.fontSize=t.size*u+'px';el.style.lineHeight=t.lh*u+'px';el.style.left=t.left*u+'px';el.style.top=(t.cap-capOffset(t))*u+'px'}
try{document.fonts.ready.then(()=>{if(S.page==='who')layoutWho()});document.fonts.addEventListener('loadingdone',()=>{if(S.page==='who')layoutWho()})}catch(e){}
// if the longest word doesn't fit the capsule at the Figma size, that text gets smaller, the same size in every capsule
const fitCv=document.createElement('canvas').getContext('2d');
function fitSize(words,base,weight,room){const fam=getComputedStyle(app).getPropertyValue('--sans');fitCv.font=`${weight} 100px ${fam}`;
  const w=Math.max(...words.map(t=>fitCv.measureText(t).width))/100;return Math.min(base,Math.floor(room/w*2)/2)}
function px(e,x,y,w,h){e.style.left=x+'px';e.style.top=y+'px';if(w!=null)e.style.width=w+'px';if(h!=null)e.style.height=h+'px'}
export function layoutWho(){
  if(!W)return;const m=M(),w=m.w,sy=m.sy,{sp,cx}=COL(),cw=sp-CAP.gap;
  const tp={...CAPTXT.pct,size:fitSize(P.map((_,k)=>pctText(k)),CAPTXT.pct.size,700,cw-2*CAPTXT.pct.left)},
    tn={...CAPTXT.nm,size:fitSize(P.flatMap(p=>p.n.split(/\s+/)),CAPTXT.nm.size,400,cw-2*CAPTXT.nm.left)};
  W.cols.forEach((c,i)=>{const pct=pctText(i),CXi=cx[i];
    const top=CAP.floor-capH(i);
    px(c.cap,m.X(CXi-cw/2),m.Y(top),cw*w,(CAP.floor-top)*sy);
    c.cap.style.borderRadius=`${cw*w/2}px ${cw*w/2}px ${15*w}px ${15*w}px`;   // round top, softly rounded bottom
    const p=c.cap.firstChild,n=c.cap.lastChild;p.textContent=pct;n.textContent=keepAnd(P[i].n,tn,cw-2*CAPTXT.nm.left);placeText(p,tp,w);placeText(n,tn,w);n.style.width=(cw-2*CAPTXT.nm.left)*w+'px';
    px(c.trk,m.X(CXi)-1,m.Y(CAP.top),null,Math.max(0,(top-6-CAP.top)*sy));
    c.dots.forEach((d,k)=>{const y=top-28-k*34;px(d,m.X(CXi)-3*w,m.Y(y),6*w,6*w);d.style.opacity=y<205?0:(.55-k*.1).toFixed(2)});
  });
}
export function dropWho(i){
  if(!W||!W.cols[i]){commit(i);return}const m=M(),c=W.cols[i],{cx}=COL(),x=m.X(cx[i]);
  // falls and bounces on top of its capsule
  const size=CAP.ball*m.w,y1=m.Y(CAP.floor-capH(i))-size/2;
  // bounces twice; on the 3rd touch it doesn't stop but drops straight down behind the capsule
  fall(stage,{x,y0:-60,y1,color:P[i].c,size,bounces:2,rest:.5,minV:0,through:true,
    onLand:()=>{c.cap.classList.remove('bulge');void c.cap.offsetWidth;c.cap.classList.add('bulge');commit(i)}});
}
