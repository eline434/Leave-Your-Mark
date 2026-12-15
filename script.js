(function(){
/* P = the colours/categories, filled from the Supabase table dot_counts (see "data" at the bottom) */
const P=[];
const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
const $=s=>document.querySelector(s);
const app=$('#app');
const fmt=n=>n.toLocaleString('en-US');
const hhmm=d=>String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0');

// counts = what the screen shows (goes up when a falling dot lands), db = what the database says
// feed = the Live list: every sticker in the database, newest first
const S={counts:[],db:[],feed:[],page:'today',style:'capsules',shown:0};

const total=()=>S.counts.reduce((a,b)=>a+b,0);
const share=i=>{const t=total();return t?S.counts[i]/t*100:0};
const totem=()=>LD.length?Math.round(LD.filter(d=>d.c!=null).length/LD.length*100):0; // share of the letter dots that are coloured
const pctText=i=>Math.round(share(i))+'%'; // 0% before the first sticker
const lastTen=()=>{const t=Date.now()-600000;return S.feed.filter(f=>f.t>t).length};

/* ---------- header ---------- */
function header(){
  const r=$('#right');if(!r)return;
  if(S.page==='who')r.textContent=fmt(total())+' dots';
  else if(S.page==='live')r.innerHTML='<span class="live-dot"></span>Live';
  else r.textContent='Today · '+hhmm(new Date());
}
setInterval(header,15000);

/* ---------- navigation ---------- */
const order=['today','who','live'];
function go(p,push){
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

/* ---------- falling dot physics ---------- */
function fall(parent,{x,y0=-40,y1,color,size=40,bounces=2,rest=.34,minV=260,through=false,onLand,onDone}){
  if(reduce||document.hidden){onLand&&onLand();onDone&&onDone(null);return}
  const el=document.createElement('div');el.className='fdot';
  el.style.cssText=`width:${size}px;height:${size}px;--c:${color}`;
  el.innerHTML='<i class="tail"></i><i class="core"></i>';
  parent.appendChild(el);
  const tail=el.firstChild,core=el.lastChild;
  let y=y0,v=0,b=0,last=performance.now(),landed=false;const g=2400;
  const place=()=>{el.style.transform=`translate(${x-size/2}px,${y-size/2}px)`};
  place();
  function step(t){
    const dt=Math.min(.032,(t-last)/1000);last=t;v+=g*dt;y+=v*dt;
    if(through&&b>=bounces&&y>=y1){ // last contact: keep falling straight down behind the shape, no stop
      place();tail.style.height=Math.max(0,Math.min(150,v*.075))+'px';
      if(y>y1+size*1.6){el.remove();onDone&&onDone(null);return}
      requestAnimationFrame(step);return}
    if(y>=y1){y=y1;
      if(!landed){landed=true;onLand&&onLand()}
      core.animate([{transform:'scale(1.32,.66)'},{transform:'scale(1,1)'}],{duration:420,easing:'cubic-bezier(.3,1.6,.5,1)'});
      if(b<bounces&&v>minV){v=-v*rest;b++}
      else{place();tail.style.height='0px';onDone&&onDone(el);return}
    }
    place();tail.style.height=Math.max(0,Math.min(150,v*.075))+'px';
    requestAnimationFrame(step);
  }
  requestAnimationFrame(step);
}
function absorb(el,ms=260){if(!el)return;el.animate([{opacity:1,scale:'1'},{opacity:0,scale:'.2'}],{duration:ms,easing:'ease-in',fill:'forwards'}).onfinish=()=>el.remove()}

/* ---------- TODAY: A@W on a cube, the letters in Helvetica Bold made of dots (like the cube animation) ---------- */
// The cube outline as on the approved screen (390 x 844 frame; the number starts at y 470):
// the @ on the top face, the A on the left face, the W on the right face.
const CUBE_SCALE=1.15;   // the cube 15 % bigger than on the first approved screen
const CUBE=Object.fromEntries(Object.entries({top:[196,71],lt:[68,145],rt:[326,145],c:[196,219.5],lb:[68,293.5],rb:[326,293.5],bot:[196,368]})
  .map(([k,[x,y]])=>[k,[196+(x-196)*CUBE_SCALE,268+(y-219.5)*CUBE_SCALE]]));
const cubeLines=[['top','rt'],['rt','rb'],['rb','bot'],['bot','lb'],['lb','lt'],['lt','top'],['c','lt'],['c','rt'],['c','bot']];
const TODAY={
  DRIFT:1.2,          // how much every letter dot floats around its place (px)
  FLYERS:38,          // loose dots on the sides of the cube: they wander slowly around it, they never fly into the cube
  FLOAT:4,          // how far a resting loose dot floats around its place (frame px)
  WANDER:[40,130],    // how far a loose dot moves in one trip (frame px)
  REST:[.5,2.5],         // how long it rests before the next trip (s)
  SPEED:30,           // top speed (frame px per second)
  SPRING:1.6, DAMP:2.2,   // how the loose dots glide: soft spring, a little damping (smooth start and stop)
  JOIN:.2,            // chance that a trip goes INTO a letter (to a grey dot), rests there and comes back out
  DOT:4.6,            // dot size: a bit bigger than the Figma 3.6 px so they read on a phone
  GAP:5.6             // distance between the dots of a letter (frame px): smaller = more dots
};
// one face of the cube: (u, v) in 0..1 -> a point on that face (u = reading direction, v = down)
const FACE={
  A:(u,v)=>{const {lt,c,lb}=CUBE;return [lt[0]+u*(c[0]-lt[0])+v*(lb[0]-lt[0]),lt[1]+u*(c[1]-lt[1])+v*(lb[1]-lt[1])]},
  W:(u,v)=>{const {c,rt,bot}=CUBE;return [c[0]+u*(rt[0]-c[0])+v*(bot[0]-c[0]),c[1]+u*(rt[1]-c[1])+v*(bot[1]-c[1])]},
  // top face: the @ lies flat on top of the cube, in the same view as the A and W (u along the back-right edge, v towards the left corner)
  at:(u,v)=>{const {top,rt,lt}=CUBE;return [top[0]+u*(rt[0]-top[0])+v*(lt[0]-top[0]),top[1]+u*(rt[1]-top[1])+v*(lt[1]-top[1])]}
};
// where each letter sits on its face (u0, v0, u1, v1); the glyph keeps its own proportions inside this box
const BOX={A:[.13,.1,.87,.9],W:[.05,.1,.95,.9],at:[.08,.08,.92,.92]};   // the W fills its face, so it is (almost) as tall as the A, like on the LED cube
// the dots of one Helvetica Bold letter: random points inside the glyph, never closer than TODAY.GAP on screen
function glyphDots(ch,key){
  const S=360,cv=document.createElement('canvas');cv.width=cv.height=S;const g=cv.getContext('2d',{willReadFrequently:true});
  if(ch==='@'){   // the same clean, bold geometric @ as on the LED cube (the font's own @ is too thin and busy to read in dots)
    const cx=S/2,cy=S/2,R=S*.46,w=R*.25,Ro=R-w/2,ri=R*.34,bx=cx-R*.07,xs=bx+ri,a0=.12*Math.PI;
    g.lineWidth=w;g.strokeStyle='#fff';g.lineJoin='round';g.lineCap='butt';
    g.beginPath();g.arc(bx,cy,ri,0,Math.PI*2);g.stroke();
    g.beginPath();g.arc(cx,cy,Ro,a0,a0+.24*Math.PI-2*Math.PI,true);g.stroke();
    g.beginPath();g.moveTo(xs,cy-ri-w/2);g.lineTo(xs,cy+ri*.35);g.stroke();
    g.lineCap='round';g.beginPath();g.moveTo(xs,cy+ri*.35);g.bezierCurveTo(xs,cy+ri*1.05,cx+Ro*.9,cy+Ro*.62,cx+Ro*Math.cos(a0),cy+Ro*Math.sin(a0));g.stroke();
  }else{g.fillStyle='#fff';g.font='bold 280px "helvetica-lt-pro","Helvetica Neue",Helvetica,Arial,sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText(ch,S/2,S/2)}
  const d=g.getImageData(0,0,S,S).data,ink=(x,y)=>d[((y|0)*S+(x|0))*4+3]>140;
  let x0=S,y0=S,x1=0,y1=0;for(let y=0;y<S;y++)for(let x=0;x<S;x++)if(ink(x,y)){x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y)}
  const [bu0,bv0,bu1,bv1]=BOX[key],map=FACE[key];
  // fit the glyph in its box without stretching it (measured in screen px of that face)
  const fw=Math.hypot(...[0,1].map(k=>map(1,0)[k]-map(0,0)[k])),fh=Math.hypot(...[0,1].map(k=>map(0,1)[k]-map(0,0)[k]));
  const bw=(bu1-bu0)*fw,bh=(bv1-bv0)*fh,gw=x1-x0,gh=y1-y0,k=Math.min(bw/gw,bh/gh);
  const cu=(bu0+bu1)/2,cvv=(bv0+bv1)/2;
  const toFace=(x,y)=>map(cu+(x-(x0+x1)/2)*k/fw,cvv+(y-(y0+y1)/2)*k/fh);
  const out=[],cell=TODAY.GAP,grid=new Map(),key2=(x,y)=>Math.floor(x/cell)+','+Math.floor(y/cell);
  for(let t=0;t<60000;t++){
    const x=x0+Math.random()*gw,y=y0+Math.random()*gh;if(!ink(x,y))continue;
    const q=toFace(x,y),gx=Math.floor(q[0]/cell),gy=Math.floor(q[1]/cell);let ok=true;
    for(let a=-1;a<=1&&ok;a++)for(let b=-1;b<=1&&ok;b++)for(const o of grid.get((gx+a)+','+(gy+b))||[])if(Math.hypot(o[0]-q[0],o[1]-q[1])<TODAY.GAP){ok=false;break}
    if(!ok)continue;out.push(q);const kk=key2(q[0],q[1]);(grid.get(kk)||grid.set(kk,[]).get(kk)).push(q);
  }
  return out;
}
const LD=[];
function buildLetters(){   // (again) the dots of A, @ and W; the colours they already had stay, spread over the new dots
  const had=LD.map(d=>d.c).filter(c=>c!=null);
  const pts=[['A','A'],['@','at'],['W','W']].flatMap(([ch,key])=>glyphDots(ch,key));
  LD.length=0;pts.forEach(([x,y])=>LD.push({x,y,c:null,ph:Math.random()*6.28,w:.6+Math.random()*.8,pop:0}));   // grey until the stickers come in
  const order=LD.map((_,j)=>j).sort(()=>Math.random()-.5);had.forEach((c,k)=>{if(k<LD.length)LD[order[k]].c=c});
}
buildLetters();
const orbBox=$('#orbs'),cv=$('#tcv'),cx2=cv.getContext('2d');
const T={W:0,H:0,dpr:1,u:1,ox:0};
// the cube's outline (a hexagon): loose dots stay outside it, on the sides of the cube
const HEX=['top','rt','rb','bot','lb','lt'].map(k=>CUBE[k]);
function inHex(x,y,pad){let inside=false;for(let i=0,j=HEX.length-1;i<HEX.length;j=i++){const [xi,yi]=HEX[i],[xj,yj]=HEX[j];if((yi>y)!==(yj>y)&&x<(xj-xi)*(y-yi)/(yj-yi)+xi)inside=!inside}
  if(inside)return true;for(let i=0,j=HEX.length-1;i<HEX.length;j=i++){const [x1,y1]=HEX[j],[x2,y2]=HEX[i],dx=x2-x1,dy=y2-y1,t=Math.max(0,Math.min(1,((x-x1)*dx+(y-y1)*dy)/(dx*dx+dy*dy)));if(Math.hypot(x-(x1+t*dx),y-(y1+t*dy))<pad)return true}return false}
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
const ARR=[]; // stickers arriving right now (a coloured dot that flies in and colours a grey letter dot)
function layoutOrbs(){ // canvas size + mapping from the Figma frame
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
function dropToday(i){ // a new sticker flies in from above the screen and colours a grey letter dot
  const grey=LD.map((d,j)=>d.c==null&&!ARR.some(a=>a.j===j)&&!FL.some(f=>f.st!=='free'&&f.j===j)?j:-1).filter(j=>j>=0);if(!grey.length){commit(i);return}
  const j=grey[Math.floor(Math.random()*grey.length)],b=[LD[j].x,LD[j].y],top=470-(T.H/(T.u*(T.k||1)))-20,a=[rnd(60,330),top];
  ARR.push({i,j,a,b,cp:ctrl(a,b),t0:CLK.t,dur:2.2,tr:[]});
}
// the coloured letter dots follow the database: one dot per sticker, in the sticker's colour. Dots that are already right
// stay where they are; a removed sticker turns one dot of its colour grey again.
// With more stickers than letter dots, the letters are full and show the same mix of colours as the database.
function paintLetters(){
  const tot=total(),n=Math.min(LD.length,tot);
  const want=S.counts.map(c=>tot?c/tot*n:0),take=want.map(Math.floor);
  let left=n-take.reduce((a,b)=>a+b,0);
  want.map((w,i)=>[w-take[i],i]).sort((a,b)=>b[0]-a[0]).forEach(([,i])=>{if(left>0){take[i]++;left--}});
  const mix=a=>a.sort(()=>Math.random()-.5);
  const have=P.map((_,i)=>mix(LD.filter(d=>d.c===i)));
  have.forEach((dots,i)=>dots.slice(take[i]).forEach(d=>{d.c=null;d.pop=0}));   // too many of this colour
  const grey=mix(LD.filter(d=>d.c==null));
  have.forEach((dots,i)=>{for(let q=dots.length;q<take[i];q++){const d=grey.pop();d.c=i;d.pop=1}});   // too few
}
function tick(t){if(S.page==='today'&&!document.hidden&&T.W)drawToday(t);requestAnimationFrame(tick)}
requestAnimationFrame(tick);
function countTo(el,from,to){
  if(reduce){el.textContent=fmt(to);return}
  const t0=performance.now(),d=700;
  (function f(t){const k=Math.min(1,(t-t0)/d),e=1-Math.pow(1-k,3);el.textContent=fmt(Math.round(from+(to-from)*e));if(k<1)requestAnimationFrame(f)})(t0);
}
function renderToday(instant){
  const tot=total();
  if(instant){$('#tNum').textContent=fmt(tot)}else countTo($('#tNum'),S.shown,tot);
  S.shown=tot;
  $('#tTotem').textContent=totem();
  $('#tLast').textContent=lastTen();
}

/* ---------- WHO ---------- */
const stage=$('#stage');let W=null;
const SUB={capsules:'Connection takes shape. From dot to data.',beams:'Light rises from the floor. Dots fall in.'};
// columns: spread over the page width, from the left edge of the title (16) to the same edge on the right (374)
const COL=()=>{const n=Math.max(1,P.length),sp=(358+CAP.gap)/n;return {sp,cx:P.map((p,i)=>16+sp*(i+.5)-CAP.gap/2),f:Math.min(1.15,(sp-6)/82)}};
const CAP={gap:6,floor:722,perPct:10.62,max:450,top:200,min:112,ball:46};   // space between capsules, bottom, height per %, tallest, top of the tracks, shortest (room for the % and a name of 3 lines), falling dot
function el(cls,css){const e=document.createElement('div');e.className=cls;if(css)e.style.cssText=css;stage.appendChild(e);return e}
// map Figma frame coordinates (y 190..740) onto the stage
function M(){const u=parseFloat(app.style.getPropertyValue('--u'))||1,r=stage.getBoundingClientRect(),ar=app.getBoundingClientRect();
  const sy=r.height/550,edge=$('#whoSub').getBoundingClientRect().left-ar.left,w=(ar.width-2*edge)/358;   // w = scale of the width: x 16..374 always runs from the title's edge to the same edge on the right
  return {u,w,sy,X:x=>edge+(x-16)*w-(r.left-ar.left),Y:y=>(y-190)*sy}}
function renderWho(){
  $('#whoSub').textContent=SUB[S.style];$('#p-who').classList.toggle('beams',S.style==='beams');
  document.querySelectorAll('.seg button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.style===S.style));
  stage.innerHTML='';W={style:S.style,cols:[]};
  if(S.style==='beams'){W.fg=el('w-floorglow');W.fl=el('w-floor')}
  P.forEach((p,i)=>{const c={};const v=`--c:${p.c};--ink:${p.ink}`;
    if(S.style==='capsules'){
      c.trk=el('w-trk');c.dots=[0,1,2,3,4].map(()=>el('w-dot',v));
      c.cap=el('w-cap',v);c.cap.innerHTML='<span class="pct"></span><span class="nm"></span>';c.cap.lastChild.textContent=p.n;
    }else{
      c.glow=el('w-bglow',v);c.core=el('w-bcore',v);c.line=el('w-bline');c.refl=el('w-refl',v);c.pct=el('w-bpct');c.nm=el('w-bnm');c.nm.textContent=p.n;
    }
    W.cols.push(c)});
  layoutWho();
}
// approved screen: 34% = 361 px; the tallest capsule is never higher than CAP.max.
// A small group still gets a capsule tall enough for its percentage and its name; the number shows the real share.
const maxRef=()=>Math.max(38,...P.map((p,i)=>share(i)));   // beams
function capH(i){const m=M(),mx=Math.max(1,...P.map((_,k)=>share(k)));return Math.max(CAP.min*m.w/m.sy,share(i)*Math.min(CAP.perPct,CAP.max/mx))}
// '&' goes to the next line together with the word after it, if the two fit on one line
function keepAnd(name,t,room){fitCv.font=`${t.weight} ${t.size}px ${getComputedStyle(app).getPropertyValue('--sans')}`;
  return name.replace(/&\s+(\S+)/g,(m,w)=>(fitCv.measureText('& '+w).width<=room?'&\u00a0':'& ')+w)}
function beamH(i){return share(i)/maxRef()*330}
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
function layoutWho(){
  if(!W||W.style!==S.style)return;const m=M(),u=m.u,w=m.w,sy=m.sy,{sp,cx,f}=COL(),cw=sp-CAP.gap;
  const tp={...CAPTXT.pct,size:fitSize(P.map((_,k)=>pctText(k)),CAPTXT.pct.size,700,cw-2*CAPTXT.pct.left)},
    tn={...CAPTXT.nm,size:fitSize(P.flatMap(p=>p.n.split(/\s+/)),CAPTXT.nm.size,400,cw-2*CAPTXT.nm.left)};
  W.cols.forEach((c,i)=>{const pct=pctText(i),CXi=cx[i];
    if(S.style==='capsules'){
      const top=CAP.floor-capH(i);
      px(c.cap,m.X(CXi-cw/2),m.Y(top),cw*w,(CAP.floor-top)*sy);
      c.cap.style.borderRadius=`${cw*w/2}px ${cw*w/2}px ${15*w}px ${15*w}px`;   // round top, softly rounded bottom
      const p=c.cap.firstChild,n=c.cap.lastChild;p.textContent=pct;n.textContent=keepAnd(P[i].n,tn,cw-2*CAPTXT.nm.left);placeText(p,tp,w);placeText(n,tn,w);n.style.width=(cw-2*CAPTXT.nm.left)*w+'px';
      px(c.trk,m.X(CXi)-1,m.Y(CAP.top),null,Math.max(0,(top-6-CAP.top)*sy));
      c.dots.forEach((d,k)=>{const y=top-28-k*34;px(d,m.X(CXi)-3*w,m.Y(y),6*w,6*w);d.style.opacity=y<205?0:(.55-k*.1).toFixed(2)});
    }else{
      const F=610,h=beamH(i),top=F-h,gw=sp,bw=sp*56/88;
      px(c.glow,m.X(CXi-gw/2),m.Y(top),gw*u,h*sy);px(c.core,m.X(CXi-bw/2),m.Y(top),bw*u,h*sy);
      px(c.line,m.X(CXi-1),m.Y(top-70),null,(h+70)*sy);px(c.refl,m.X(CXi-bw/2),m.Y(F+1),bw*u,64*sy);
      c.pct.textContent=pct;c.pct.style.fontSize=30*f*u+'px';px(c.pct,m.X(CXi),m.Y(top-52));
      c.nm.style.fontSize=10*u+'px';c.nm.style.width=(sp-4)*u+'px';px(c.nm,m.X(CXi),m.Y(F+74));
    }});
  if(S.style==='beams'){px(W.fg,m.X(-60),m.Y(570),510*u,80*sy);px(W.fl,m.X(0),m.Y(610),390*u,1)}
}
function dropWho(i){
  if(!W||!W.cols[i]){commit(i);return}const m=M(),u=m.u,c=W.cols[i],{sp,cx,f}=COL(),x=m.X(cx[i]);
  if(S.style==='capsules'){
    // falls and bounces on top of its capsule
    const size=CAP.ball*m.w,y1=m.Y(CAP.floor-capH(i))-size/2;
    // bounces twice; on the 3rd touch it doesn't stop but drops straight down behind the capsule
    fall(stage,{x,y0:-60,y1,color:P[i].c,size,bounces:2,rest:.5,minV:0,through:true,
      onLand:()=>{c.cap.classList.remove('bulge');void c.cap.offsetWidth;c.cap.classList.add('bulge');commit(i)}});
  }else{
    // falls into the beam, then pinballs left and right between the beam walls while sinking, and vanishes under the floor
    const size=44*Math.min(1,f)*u,top=m.Y(610-beamH(i)),floor=m.Y(610),half=sp*28/88*u;
    fall(stage,{x,y0:-60,y1:top,color:P[i].c,size,bounces:0,
      onDone:e=>{[c.glow,c.core].forEach(z=>{z.classList.add('flash');setTimeout(()=>z.classList.remove('flash'),500)});commit(i);
        if(!e)return;beamRide(e,{x,y:top,size,small:20*u,left:x-half,right:x+half,floor})}});
  }
}
function beamRide(e,{x,y,size,small,left,right,floor}){
  const core=e.lastChild,tail=e.firstChild;tail.style.height='0px';
  let s=size,vx=(Math.random()<.5?-1:1)*(150+Math.random()*60),vy=60,last=performance.now(),op=1;
  function step(t){const dt=Math.min(.032,(t-last)/1000);last=t;
    s+=(small-s)*Math.min(1,dt*6);                 // shrink to fit inside the beam
    vy+=(240-vy)*Math.min(1,dt*1.6);               // sinks like through thick light
    x+=vx*dt;y+=vy*dt;
    const r=s/2;
    if(x<left+r){x=left+r;vx=Math.abs(vx)*.92;core.animate([{transform:'scale(.7,1.2)'},{transform:'scale(1,1)'}],{duration:260,easing:'cubic-bezier(.3,1.6,.5,1)'})}
    if(x>right-r){x=right-r;vx=-Math.abs(vx)*.92;core.animate([{transform:'scale(.7,1.2)'},{transform:'scale(1,1)'}],{duration:260,easing:'cubic-bezier(.3,1.6,.5,1)'})}
    if(y>floor-r){op=Math.max(0,1-(y-(floor-r))/(r*2.4))}
    e.style.width=e.style.height=s+'px';e.style.opacity=op;e.style.transform=`translate(${x-s/2}px,${y-s/2}px)`;
    if(op>0)requestAnimationFrame(step);else e.remove();}
  requestAnimationFrame(step);
}
document.querySelectorAll('.seg button').forEach(b=>b.onclick=()=>{S.style=b.dataset.style;try{localStorage.setItem('lym-style',S.style)}catch(e){}
  document.querySelectorAll('.seg button').forEach(x=>x.setAttribute('aria-pressed',x.dataset.style===S.style));if(S.page==='who')renderWho()});

/* ---------- LIVE: the track ---------- */
const tbox=$('#trackbox'),tlist=$('#tlist'),tdots=$('#tdots');
const empty=document.createElement('p');empty.className='tempty';empty.textContent='Waiting for the first dot…';tbox.appendChild(empty);
let titems=[];
function trackY(k){const u=T.u||parseFloat(app.style.getPropertyValue('--u'))||1;return k===0?85*u:(169+(k-1)*60)*u} // Figma: newest at y 260, the others every 60 px from y 344
function titem(f,cls){const el=document.createElement('div');el.className=cls;el.style.setProperty('--c',f.p.c);
  el.innerHTML='<i class="td"></i><div class="tt"><div class="tn"></div><div class="tm"></div></div>';el.querySelector('.tn').textContent=f.p.one||f.p.n;tlist.appendChild(el);return el}
const TRACK_MAX=200;   // the newest stickers in the list (scroll down for the older ones)
function timeText(f,k){if(!f.t)return 'earlier';   // counted in dot_counts, but without a row (and a time) in dots
  const d=new Date(f.t),day=d.toDateString()===new Date().toDateString()?'':d.toLocaleDateString('en-GB',{day:'numeric',month:'short'})+' · ';
  return (k===0&&Date.now()-f.t<120000?'just now · ':'')+day+hhmm(d)}
function trackTimes(){titems.forEach((el,k)=>{if(S.feed[k])el.querySelector('.tm').textContent=timeText(S.feed[k],k)})}
function renderTrack(isNew){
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
function renderFeed(){renderTrack(false)}

/* ---------- data ---------- */
// DOTS = every row of the database table dots (one per sticker, oldest first), EXTRA = stickers that were only counted in dot_counts
const DOTS=[],EXTRA=[],seen=new Set();let dotsReady=false;
// the Live list = the stickers in the database, without the ones that are still falling on the screen
function updateFeed(){
  if(!dotsReady)return;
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
function commit(i,j){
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
const sticker=c=>String(c||'').trim().toLowerCase();   // the colour name that links dots to dot_counts
let lastSig='';
function apply(rows){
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

let sb=null,reqSeq=0,doneSeq=0,dotsBusy=null;
// all stickers with their time: everything when the app opens, after that only the new ones.
// If the number of rows doesn't match any more (stickers were removed), read everything again.
async function dotsAfter(id){
  const out=[];
  for(;;){const {data,error}=await sb.from('dots').select('id,color,created_at').gt('id',id).order('id').limit(1000);if(error)throw error;
    if(!data.length)return out;
    data.forEach(d=>out.push({id:d.id,color:sticker(d.color),t:Date.parse(d.created_at)}));id=data[data.length-1].id}
}
function loadDots(){
  return dotsBusy||(dotsBusy=(async()=>{
    try{
      DOTS.push(...await dotsAfter(DOTS.length?DOTS[DOTS.length-1].id:0));
      const {count,error}=await sb.from('dots').select('id',{count:'exact',head:true});if(error)throw error;
      if(count!==DOTS.length){const all=await dotsAfter(0);DOTS.length=0;all.forEach(d=>DOTS.push(d))}
    }catch(e){console.warn('[dots] could not load',e)}
    dotsReady=true;dotsBusy=null})());
}
async function load(){
  const seq=++reqSeq;
  try{
    const [{data,error}]=await Promise.all([sb.from('dot_counts').select('id,color,hex,category,count').order('id'),loadDots()]);
    if(error)throw error;
    if(seq<doneSeq)return; // an older answer that arrived late
    doneSeq=seq;apply(data||[]);updateFeed();
  }catch(e){console.warn('[dot_counts] could not load',e);if(!P.length)empty.textContent='Can’t reach the database right now.'}
}
function connect(){
  const cfg=typeof SUPABASE!=='undefined'?SUPABASE:null;
  if(!cfg||!window.supabase){console.error('Supabase is not set up: add supabase.local.js (copy supabase.example.js)');empty.textContent='Database not connected.';return}
  sb=window.supabase.createClient(cfg.url,cfg.anonKey);
  load();
  // live: reload as soon as the table changes (needs Realtime switched on for dot_counts in Supabase)
  sb.channel('dot_counts').on('postgres_changes',{event:'*',schema:'public',table:'dot_counts'},load).subscribe();
  setInterval(load,5000); // safety net in case Realtime is off or the connection drops
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)load()});
}

function setU(){app.style.setProperty('--u',Math.min(app.clientWidth/390,app.clientHeight/844*1.08).toFixed(4))}
setU();
addEventListener('resize',()=>{setU();layoutOrbs();if(S.page==='who')layoutWho();renderTrack(false)});
renderFeed();renderToday(true);
go(location.hash.slice(1)||'today');
layoutOrbs();
paintLetters(); // all letters grey until the database answers
connect();
})();
