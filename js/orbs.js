/* orbs.js: draws and moves everything in the canvas on the Today page: the cube, the letter dots, the loose grey dots
   around it, and new stickers that fly into a letter. The shape itself is in cube.js. */

import {$,app,reduce} from './helpers.js';
import {P,S} from './state.js';
import {CUBE,cubeLines,TODAY,LD,buildLetters,inHex} from './cube.js';
import {commit} from './stickers.js';

const orbBox=$('#orbs'),cv=$('#tcv'),cx2=cv.getContext('2d');
// T = the size of the canvas and how the Figma frame is scaled onto it (filled in by layoutOrbs)
export const T={W:0,H:0,dpr:1,u:1,ox:0};

// the part of the Figma frame that is really visible in the canvas (wider than 390 on a wide screen)
function visBounds(){if(!T.W)return{x0:8,x1:382,y0:20,y1:445};const k=T.k||1,u=T.u||1,fx=px=>195+((px-T.ox)/u-195)/k,fy=py=>470-(T.H-py)/(u*k);
  return{x0:fx(10),x1:fx(T.W-10),y0:Math.max(fy(10),-200),y1:445}}
// evenly spread: each new place is the candidate farthest from the places already taken (so no clumps near the cube)
const SPOTS=[];let SPOT_KEY='';function makeSpots(){SPOTS.length=0;const B=visBounds();SPOT_KEY=[B.x0,B.x1,B.y0].map(Math.round).join();
  const area=(B.x1-B.x0)*(B.y1-B.y0),n=Math.round(TODAY.FLYERS*Math.max(1,Math.min(1.4,area/(374*425))));
  for(let k=0;k<n;k++){let best=null,bd=-1;for(let t=0;t<40;t++){const x=B.x0+Math.random()*(B.x1-B.x0),y=B.y0+Math.random()*(B.y1-B.y0);if(inHex(x,y,14))continue;
      const d=SPOTS.reduce((m,q)=>Math.min(m,Math.hypot(q[0]-x,q[1]-y)),1e9);if(d>bd){bd=d;best=[x,y]}}if(best)SPOTS.push(best)}}
makeSpots();
const rnd=(a,b)=>a+Math.random()*(b-a);
function bez(a,c,b,s){const u=1-s;return [u*u*a[0]+2*u*s*c[0]+s*s*b[0],u*u*a[1]+2*u*s*c[1]+s*s*b[1]]}
function ctrl(a,b){const mx=(a[0]+b[0])/2,my=(a[1]+b[1])/2,dx=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dx,dy)||1,k=rnd(-.45,.45)*l;return [mx-dy/l*k,my+dx/l*k]}
// a loose dot (always grey: only a sticker in the database gives a coloured dot): hangs in a free spot -> flies into a grey letter dot (merges with it) -> rests -> peels off again to another spot
const CLK={t:0,last:0}; // own clock: never jumps (tab switch, slow frame)
const drift=(d,now)=>{const dr=reduce?0:TODAY.DRIFT;return [Math.cos(now*d.w+d.ph)*dr,Math.sin(now*d.w*1.1+d.ph)*dr]};
const greyDots=()=>{const o=[];LD.forEach((d,j)=>{if(d.c==null)o.push(j)});return o.length?o:LD.map((d,j)=>j)};
function wanderTarget(h){for(let k=0;k<30;k++){const a=Math.random()*6.283,d=rnd(...TODAY.WANDER),b=[h[0]+Math.cos(a)*d,h[1]+Math.sin(a)*d];
    const B=visBounds();if(b[0]<B.x0||b[0]>B.x1||b[1]<B.y0||b[1]>B.y1||inHex(b[0],b[1],12))continue;
    let ok=true;for(let t=.1;t<1&&ok;t+=.1){const q=[h[0]+(b[0]-h[0])*t,h[1]+(b[1]-h[1])*t];if(inHex(q[0],q[1],10))ok=false}
    if(ok)return b}return null}
const ROUTE={SHARE:.35,W:.9,GREY:.3,COL:.65,LIFE:2.6};   // share of dots with a line, width (px), strength grey / colour, seconds a point of the line lives
let spotN=0;function newFlyer(){const s=SPOTS[spotN++%Math.max(1,SPOTS.length)];
  return {st:'free',p:[s[0],s[1]],v:[0,0],tgt:s,home:s,arr:-rnd(0,3),rest:rnd(...TODAY.REST),tr:[],ph:Math.random()*6.28,line:Math.random()<ROUTE.SHARE}}
const FL=[];for(let k=0;k<SPOTS.length;k++)FL.push(newFlyer());
try{document.fonts.load('700 100px "helvetica-lt-pro"').then(f=>{if(!f.length)return;   // the kit's Helvetica arrived: rebuild the A and W in it
  buildLetters();makeSpots();spotN=0;FL.forEach((f,k)=>FL[k]=newFlyer());ARR.splice(0).forEach(a=>{if(!a.done)commit(a.i)});layoutOrbs()})}catch(e){}
window.AW_TODAY={FL,get drop(){return dropToday}};
export const ARR=[]; // stickers arriving right now (a coloured dot that flies in and colours a grey letter dot)
export function layoutOrbs(){ // canvas size + mapping from the Figma frame
  const r=orbBox.getBoundingClientRect(),ar=app.getBoundingClientRect();T.dpr=Math.min(2,devicePixelRatio||1);
  T.W=r.width;T.H=r.height;T.u=parseFloat(app.style.getPropertyValue('--u'))||1;T.ox=(ar.width-390*T.u)/2-(r.left-ar.left);
  T.EX=40*T.u;cv.style.height=(T.H+T.EX)+'px';cv.width=Math.round(T.W*T.dpr);cv.height=Math.round((T.H+T.EX)*T.dpr);
  const top=Math.min(CUBE.top[1],...LD.map(d=>d.y))-24;T.k=Math.min(1,(T.H/T.u)/(470-top));
  {const B=visBounds();if([B.x0,B.x1,B.y0].map(Math.round).join()!==SPOT_KEY){makeSpots();spotN=0;FL.length=0;for(let k=0;k<SPOTS.length;k++)FL.push(newFlyer())}}   // new screen size: spread the loose dots again
}
const X=x=>(195+(x-195)*(T.k||1))*T.u+T.ox, Y=y=>T.H-(470-y)*T.u*(T.k||1);
const smooth=v=>v*v*v*(v*(v*6-15)+10); // smoother start and landing than ease
function stepFlyer(f,now){
  const el=now-f.t0;
  /* 'free': a loose dot glides around the cube with a soft spring (position AND speed stay continuous: no jumps, no sudden stops).
     It follows its target plus a slow wobble; once it has rested near the target, it picks a new one close by, or sometimes flies into a letter. */
  if(f.st==='free'){const dt=Math.min(.05,Math.max(0,now-(f.lt??now)));f.lt=now;
    const A=TODAY.FLOAT,wx=f.tgt[0]+Math.sin(now*.5+f.ph)*A,wy=f.tgt[1]+Math.cos(now*.43+f.ph*1.7)*A;
    f.v[0]+=((wx-f.p[0])*TODAY.SPRING-f.v[0]*TODAY.DAMP)*dt;f.v[1]+=((wy-f.p[1])*TODAY.SPRING-f.v[1]*TODAY.DAMP)*dt;
    const sp=Math.hypot(f.v[0],f.v[1]);if(sp>TODAY.SPEED){f.v[0]*=TODAY.SPEED/sp;f.v[1]*=TODAY.SPEED/sp}
    f.p=[f.p[0]+f.v[0]*dt,f.p[1]+f.v[1]*dt];
    if(f.arr==null&&Math.hypot(f.tgt[0]-f.p[0],f.tgt[1]-f.p[1])<A+3){f.arr=now;f.rest=rnd(...TODAY.REST)}
    if(f.arr!=null&&now-f.arr>f.rest){
      if(Math.random()<TODAY.JOIN&&sp<6){const pool=greyDots(),j=pool[Math.floor(Math.random()*pool.length)];   // some dots fly into the letters
        f.a=f.p;f.b=[LD[j].x,LD[j].y];f.j=j;f.cp=ctrl(f.a,f.b);f.st='in';f.t0=now;f.dur=Math.max(3,Math.min(6.5,Math.hypot(f.b[0]-f.a[0],f.b[1]-f.a[1])/50))}   // calm flight into the letter
      else{const nb=wanderTarget(f.tgt);if(nb){f.tgt=nb;f.home=nb}f.arr=null}}}
  else if(f.st==='in'){const s=Math.min(1,el/f.dur),e=smooth(s),dd=drift(LD[f.j],now);const q=bez(f.a,f.cp,f.b,e);f.p=[q[0]+dd[0]*e,q[1]+dd[1]*e];
    if(s>=1){f.st='rest';f.t0=now;f.dur=rnd(1.5,5)}}
  else if(f.st==='rest'){const d=LD[f.j],dd=drift(d,now);f.p=[d.x+dd[0],d.y+dd[1]];   // sits exactly on (and hidden by) its letter dot
    if(el>f.dur){const s=SPOTS[Math.floor(Math.random()*SPOTS.length)];f.home=s;f.a=[d.x,d.y];f.b=s;f.cp=ctrl(f.a,f.b);f.st='out';f.t0=now;f.dur=Math.max(3,Math.min(6.5,Math.hypot(f.b[0]-f.a[0],f.b[1]-f.a[1])/50))}}
  else if(f.st==='out'){const s=Math.min(1,el/f.dur),e=smooth(s),dd=drift(LD[f.j],now);const q=bez(f.a,f.cp,f.b,e);f.p=[q[0]+dd[0]*(1-e),q[1]+dd[1]*(1-e)];
    if(s>=1){f.st='free';f.tgt=f.b;f.home=f.b;f.v=[0,0];f.lt=now;f.arr=now;f.rest=rnd(...TODAY.REST)}}
  const moving=f.st==='in'||f.st==='out'||(f.st==='free'&&Math.hypot(f.v[0],f.v[1])>4);
  if(f.line){if(moving&&f.st!=='rest')f.tr.push([f.p[0],f.p[1],now]);while(f.tr.length&&now-f.tr[0][2]>ROUTE.LIFE)f.tr.shift()}   // only some dots draw a line
}
/* LINES (as on the LED cube): only some of the loose dots draw a line. The line is thin and dissolves smoothly from its end:
   every point of it fades out by its own age, so nothing ever switches off at once. */
function fadeLine(tr,c,now,k){const n=tr.length;if(n<2)return;cx2.strokeStyle=P[c]?P[c].c:'#FAFAFA';cx2.lineWidth=ROUTE.W*T.u;cx2.lineCap='butt';cx2.lineJoin='round';
  const base=(P[c]?ROUTE.COL:ROUTE.GREY)*k;
  for(let i=1;i<n;i++){const age=now-tr[i][2],a=base*Math.pow(Math.max(0,1-age/ROUTE.LIFE),1.6)*Math.min(1,(n-i)/3+.35);if(a<.01)continue;
    cx2.globalAlpha=a;cx2.beginPath();cx2.moveTo(X(tr[i-1][0]),Y(tr[i-1][1]));cx2.lineTo(X(tr[i][0]),Y(tr[i][1]));cx2.stroke()}
  cx2.globalAlpha=1}
const GREY='#535356';   // solid grey (= white 30 % on the black): see-through grey dots looked smaller than the coloured ones
const col=i=>i!=null&&P[i]?P[i].c:GREY;
function dot(x,y,r,col){cx2.fillStyle=col;cx2.beginPath();cx2.arc(x,y,r,0,6.283);cx2.fill()}
function drawToday(t){
  const real=t/1000;if(!CLK.last)CLK.last=real;CLK.t+=Math.min(.05,Math.max(0,real-CLK.last));CLK.last=real;
  const now=CLK.t,u=T.u;cx2.setTransform(T.dpr,0,0,T.dpr,0,0);cx2.clearRect(0,0,T.W,T.H+T.EX);
  const r=TODAY.DOT*u/2;
  // the cube outline
  cx2.strokeStyle='#FAFAFA';cx2.lineWidth=2*u;cx2.lineJoin='round';cx2.beginPath();
  for(const [a,b] of cubeLines){cx2.moveTo(X(CUBE[a][0]),Y(CUBE[a][1]));cx2.lineTo(X(CUBE[b][0]),Y(CUBE[b][1]))}
  cx2.stroke();
  // trails first, dots on top
  for(const f of FL){stepFlyer(f,now);if(f.line)fadeLine(f.tr,null,now,1)}
  for(const a of ARR){if(!a.done){const s=Math.min(1,(now-a.t0)/a.dur),e=smooth(s),dd=drift(LD[a.j],now);const q=bez(a.a,a.cp,a.b,e);a.p=[q[0]+dd[0]*e,q[1]+dd[1]*e];a.tr.push([a.p[0],a.p[1],now]);
      if(s>=1){a.done=true;a.end=now;commit(a.i,a.j)}}
    while(a.tr.length&&now-a.tr[0][2]>ROUTE.LIFE)a.tr.shift();
    fadeLine(a.tr,a.i,now,1.4)}   // a real new sticker always draws its line
  for(let k=ARR.length-1;k>=0;k--)if(ARR[k].done&&!ARR[k].tr.length)ARR.splice(k,1);
  // the letters
  for(const d of LD){d.pop*=.93;const dd=drift(d,now);dot(X(d.x+dd[0]),Y(d.y+dd[1]),r,col(d.c))}
  // flying dots and arriving stickers (same size as the letter dots)
  for(const f of FL){if(f.st==='rest')continue;dot(X(f.p[0]),Y(f.p[1]),r,GREY)}
  for(const a of ARR)if(!a.done)dot(X(a.p[0]),Y(a.p[1]),r,col(a.i))
}
export function dropToday(i){ // a new sticker flies in from above the screen and colours a grey letter dot
  const grey=LD.map((d,j)=>d.c==null&&!ARR.some(a=>a.j===j)&&!FL.some(f=>f.st!=='free'&&f.j===j)?j:-1).filter(j=>j>=0);if(!grey.length){commit(i);return}
  const j=grey[Math.floor(Math.random()*grey.length)],b=[LD[j].x,LD[j].y],top=470-(T.H/(T.u*(T.k||1)))-20,a=[rnd(60,330),top];
  ARR.push({i,j,a,b,cp:ctrl(a,b),t0:CLK.t,dur:2.2,tr:[]});
}
// draw every frame, only while Today is open
function tick(t){if(S.page==='today'&&!document.hidden&&T.W)drawToday(t);requestAnimationFrame(tick)}
requestAnimationFrame(tick);
