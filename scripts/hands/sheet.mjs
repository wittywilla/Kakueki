// Contact sheets of the hands. Usage: node scripts/hands/sheet.mjs folder [words to match...]. Writes sheet.html, with each picture cut from the same paths the app uses.
import { Worker, isMainThread, parentPort } from 'node:worker_threads';
import { writeFileSync } from 'node:fs';
import { draw } from './draw.js';
import { SHOTS } from './poses.js';
import { clash } from './model.js';
const steps = k => (/^(beckon|no )/.test(k) ? 3 : /^(come|cut side|drink|flatter)/.test(k) ? 2 : 1);
const drawn = {}, Z = +process.env.ZOOM || 360;
if (!isMainThread) parentPort.on('message', ([name, i]) => { const s = (drawn[name] ??= SHOTS[name]())[i]; parentPort.postMessage([name, i, draw(s).art, s.hands.map(h => clash(h))]); });
else {
  const [dir, ...want] = process.argv.slice(2), jobs = Object.keys(SHOTS).filter(k => !want.length || want.some(w => k.includes(w))).flatMap(k => Array.from({ length: steps(k) }, (_, i) => [k, i])), order = jobs.map(j => j.join()), got = {}; let n = jobs.length;
  const done = () => { const TONES = ['#F7D9C0,#DFAA85,#FDEFE6', '#EDBE95,#CC8F62,#F9E2D0', '#CF9465,#A86D42,#EBC6A6', '#9C6541,#754628,#D0A184', '#6B4330,#4B2C1E,#AA806A'];
    writeFileSync(dir + '/sheet.html', `<body style="margin:0;background:#FBF3E6;font:15px sans-serif;display:grid;grid-template-columns:repeat(${1440 / Z | 0},${Z}px)">` + order.map((k, n) => { const [name, i] = k.split(','), [a, c] = got[k], [s, d, nail] = TONES[n % 5].split(','), P = (q, x) => (a[q] ? `<path d="${a[q]}" ${x}/>` : ''), INK = '#4A353B';
      return `<figure style="margin:0;text-align:center"><svg width="${Z - 20}" height="${Z}" viewBox="${a.box.join(' ')}" fill="none" stroke-linecap="round" stroke-linejoin="round">${P('edge', `fill="${s}"`)}${P('skin2', `fill="${TONES[(n + 2) % 5].split(',')[0]}"`)}${P('sleeve1', 'fill="#6FA8C9"')}${P('sleeve2', 'fill="#E39AAE"')}${P('thing1', 'fill="#fff"')}${P('shade', `fill="${d}" opacity=".5"`)}${P('dim', 'fill="#33242A" opacity=".16"')}${P('nail', `fill="${nail}" stroke="${d}" stroke-width="1.3"`)}${P('crease', `stroke="${d}" stroke-width="2"`)}${P('line', `stroke="${INK}" stroke-width="3.6"`)}${P('edge', `stroke="${INK}" stroke-width="4.6"`)}</svg><figcaption>${name} ${+i + 1} (${c.map(x => x[0].toFixed(2) + ' ' + x[1]).join(', ')})</figcaption></figure>`; }).join('')); console.log(order.map(k => k + ' ' + got[k][1].map(x => x[0].toFixed(2) + x[1])).join('\n')); process.exit(); };
  for (let k = 0; k < Math.min(10, jobs.length); k++) { const w = new Worker(new URL(import.meta.url)), go = () => jobs.length && w.postMessage(jobs.shift()); w.on('message', ([name, i, a, c]) => { got[[name, i].join()] = [a, c]; if (!--n) done(); else go(); }); w.on('error', e => { console.error(e); process.exit(1); }); go(); }
}
