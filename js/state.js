/* state.js: what the app knows right now. Every page reads from here; stickers.js and database.js fill it. */

// P = the colours/categories, in the order of the database. Filled from the table dot_counts (see apply in stickers.js):
// { id, color: 'purple', n: 'Architects & interior architects', c: '#B661C2', ink: text colour on top of c }
export const P=[];

// counts = what the screen shows (goes up when a falling dot lands), db = what the database says
// feed = the Live list: every sticker in the database, newest first
// dotsReady = the stickers have been read from the database at least once
export const S={counts:[],db:[],feed:[],page:'today',shown:0,dotsReady:false};

// DOTS = every row of the database table dots: one per sticker, oldest first { id, color, t: time }
export const DOTS=[];

export const total=()=>S.counts.reduce((a,b)=>a+b,0);
export const share=i=>{const t=total();return t?S.counts[i]/t*100:0};
export const pctText=i=>Math.round(share(i))+'%'; // 0% before the first sticker
// stickers of the last 10 minutes
export const lastTen=()=>{const t=Date.now()-600000;return S.feed.filter(f=>f.t>t).length};
