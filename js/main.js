/* main.js: starts the app. index.html loads only this file; the other files are imported from here. */

import {app} from './helpers.js';
import {S} from './state.js';
import {paintLetters} from './cube.js';
import {layoutOrbs} from './orbs.js';
import {renderToday} from './today.js';
import {layoutWho} from './who.js';
import {renderTrack} from './live.js';
import {go} from './navigation.js';
import {connect} from './database.js';

// --u = the scale of the Figma frame (390 x 844) on this screen; style.css uses it for every size
function setU(){app.style.setProperty('--u',Math.min(app.clientWidth/390,app.clientHeight/844*1.08).toFixed(4))}
setU();
addEventListener('resize',()=>{setU();layoutOrbs();if(S.page==='who')layoutWho();renderTrack(false)});
renderTrack(false);renderToday(true);
go(location.hash.slice(1)||'today');
layoutOrbs();
paintLetters(); // all letters grey until the database answers
connect();
