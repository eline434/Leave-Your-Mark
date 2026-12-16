/* database.js: the connection with Supabase. It only reads:
   - dot_counts: one row per colour (hex, category and how many stickers)
   - dots: one row per sticker, with its time (for the Live page and "last 10 min")
   The address and key come from supabase.local.js (not in git; copy supabase.example.js). */

import {P,S,DOTS} from './state.js';
import {apply,updateFeed,sticker} from './stickers.js';
import {empty} from './live.js';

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
    S.dotsReady=true;dotsBusy=null})());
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
export function connect(){
  const cfg=typeof SUPABASE!=='undefined'?SUPABASE:null;
  if(!cfg||!window.supabase){console.error('Supabase is not set up: add js/supabase.local.js (copy js/supabase.example.js)');empty.textContent='Database not connected.';return}
  sb=window.supabase.createClient(cfg.url,cfg.anonKey);
  load();
  // live: reload as soon as the table changes (needs Realtime switched on for dot_counts in Supabase)
  sb.channel('dot_counts').on('postgres_changes',{event:'*',schema:'public',table:'dot_counts'},load).subscribe();
  setInterval(load,5000); // safety net in case Realtime is off or the connection drops
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)load()});
}
