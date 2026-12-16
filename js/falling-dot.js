/* falling-dot.js: one dot that falls and bounces. Used on the Who page. */

import {reduce} from './helpers.js';

export function fall(parent,{x,y0=-40,y1,color,size=40,bounces=2,rest=.34,minV=260,through=false,onLand}){
  if(reduce||document.hidden){onLand&&onLand();return}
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
      if(y>y1+size*1.6){el.remove();return}
      requestAnimationFrame(step);return}
    if(y>=y1){y=y1;
      if(!landed){landed=true;onLand&&onLand()}
      core.animate([{transform:'scale(1.32,.66)'},{transform:'scale(1,1)'}],{duration:420,easing:'cubic-bezier(.3,1.6,.5,1)'});
      if(b<bounces&&v>minV){v=-v*rest;b++}
      else{place();tail.style.height='0px';return}
    }
    place();tail.style.height=Math.max(0,Math.min(150,v*.075))+'px';
    requestAnimationFrame(step);
  }
  requestAnimationFrame(step);
}
