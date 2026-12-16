/* cube.js: the shape on the Today page. The cube, the letters A, @ and W made of dots, and which of those dots are coloured.
   The drawing and the movement are in orbs.js. */

import {P,S,total} from './state.js';

// The cube outline as on the approved screen (390 x 844 frame; the number starts at y 470):
// the @ on the top face, the A on the left face, the W on the right face.
const CUBE_SCALE=1.15;   // the cube 15 % bigger than on the first approved screen
export const CUBE=Object.fromEntries(Object.entries({top:[196,71],lt:[68,145],rt:[326,145],c:[196,219.5],lb:[68,293.5],rb:[326,293.5],bot:[196,368]})
  .map(([k,[x,y]])=>[k,[196+(x-196)*CUBE_SCALE,268+(y-219.5)*CUBE_SCALE]]));
export const cubeLines=[['top','rt'],['rt','rb'],['rb','bot'],['bot','lb'],['lb','lt'],['lt','top'],['c','lt'],['c','rt'],['c','bot']];
export const TODAY={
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
export const LD=[];
export function buildLetters(){   // (again) the dots of A, @ and W; the colours they already had stay, spread over the new dots
  const had=LD.map(d=>d.c).filter(c=>c!=null);
  const pts=[['A','A'],['@','at'],['W','W']].flatMap(([ch,key])=>glyphDots(ch,key));
  LD.length=0;pts.forEach(([x,y])=>LD.push({x,y,c:null,ph:Math.random()*6.28,w:.6+Math.random()*.8,pop:0}));   // grey until the stickers come in
  const order=LD.map((_,j)=>j).sort(()=>Math.random()-.5);had.forEach((c,k)=>{if(k<LD.length)LD[order[k]].c=c});
}
buildLetters();

// the cube's outline (a hexagon): loose dots stay outside it, on the sides of the cube
const HEX=['top','rt','rb','bot','lb','lt'].map(k=>CUBE[k]);
export function inHex(x,y,pad){let inside=false;for(let i=0,j=HEX.length-1;i<HEX.length;j=i++){const [xi,yi]=HEX[i],[xj,yj]=HEX[j];if((yi>y)!==(yj>y)&&x<(xj-xi)*(y-yi)/(yj-yi)+xi)inside=!inside}
  if(inside)return true;for(let i=0,j=HEX.length-1;i<HEX.length;j=i++){const [x1,y1]=HEX[j],[x2,y2]=HEX[i],dx=x2-x1,dy=y2-y1,t=Math.max(0,Math.min(1,((x-x1)*dx+(y-y1)*dy)/(dx*dx+dy*dy)));if(Math.hypot(x-(x1+t*dx),y-(y1+t*dy))<pad)return true}return false}

// the coloured letter dots follow the database: one dot per sticker, in the sticker's colour. Dots that are already right
// stay where they are; a removed sticker turns one dot of its colour grey again.
// With more stickers than letter dots, the letters are full and show the same mix of colours as the database.
export function paintLetters(){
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

// share of the letter dots that are coloured (the % on Today)
export const totem=()=>LD.length?Math.round(LD.filter(d=>d.c!=null).length/LD.length*100):0;
