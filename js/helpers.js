/* helpers.js: small tools that every file uses. */

export const $=s=>document.querySelector(s);
export const app=$('#app');

// true when the phone asks for less movement (accessibility setting)
export const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;

export const fmt=n=>n.toLocaleString('en-US');
export const hhmm=d=>String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0');
