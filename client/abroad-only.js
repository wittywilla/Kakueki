// Japanese only: everything in these scenes said in Japanese, at every level. The choice is kept on this device, and other activities use the same one.
// Each English line has its own line in abroad-ja-*.js. Facts about safety and rules stay in the learner's own language whatever they choose.
import { jp } from './core.js';
import { sp } from './abroad-kit.js';
import { plain } from './text.js';
const KEY = 'kk-only-ja'; let table = null;
export const onlyJa = () => { try { return localStorage.getItem(KEY) === '1'; } catch { return false; } };
export const setOnly = on => { try { localStorage.setItem(KEY, on ? '1' : '0'); } catch {} };
// Lines are written as "English|Japanese".
export const readTable = text => text.trim().split('\n').filter(Boolean).map(l => { const i = l.indexOf('|'); return [l.slice(0, i), sp(l.slice(i + 1))]; });
export const PARTS = ['ui', 'help', 'visit', 'life', 'settle', 'trip'];
export async function loadJa() { if (!table) table = new Map((await Promise.all(PARTS.map(p => import(`./abroad-ja-${p}.js`)))).flatMap(m => readTable(m.default))); return table; }
// Gives back something to show: the Japanese with its readings, or the English when Japanese only is off.
export const inJa = (on, tap) => en => { const ja = on && typeof en === 'string' && table?.get(en); return ja ? jp(ja, tap ? { tap } : {}) : en; };
export const plainJa = (on, en) => { const ja = on && table?.get(en); return ja ? plain(ja) : en; };
// Which topics are ready: a topic is only offered in Japanese when every line of it is.
export const READY = ['v-emergency', 'v-disaster', 'v-understand', 'v-hotel', 'v-food', 'v-shopping', 'v-clinic', 'v-work', 'v-contract', 'v-atwork', 'v-rights', 'v-fairness', 'v-lgbtq', 'v-talk', 'v-school', 'v-babies', 'v-licence', 'v-pets', 'v-leaving', 'v-home', 'v-cityhall', 'v-bank', 'v-phone', 'v-movein', 'v-neighbours', 'v-status', 'v-mynumber', 'v-insurance', 'v-tax', 'v-seals', 'v-arrival', 'v-inn', 'v-money', 'v-online', 'v-luggage', 'v-lost', 'v-sights', 'v-manners', 'v-weather', 'v-access', 'v-kids'];
