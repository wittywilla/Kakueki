// Draws every hand and writes client/hand-shapes.js. Run it after changing a pose: node scripts/hands/build.mjs
import { Worker, isMainThread, parentPort } from 'node:worker_threads';
import { writeFileSync } from 'node:fs';
import { draw } from './draw.js';
import { SHOTS } from './poses.js';
const drawn = {};
if (!isMainThread) parentPort.on('message', k => parentPort.postMessage([k, (drawn[k] ??= SHOTS[k]()).map(s => draw(s).art)]));
else {
  const keys = Object.keys(SHOTS), jobs = [...keys], got = {}; let n = jobs.length;
  const done = () => {
    const rows = keys.map(k => { const s = got[k], b = [Math.min(...s.map(a => a.box[0])), Math.min(...s.map(a => a.box[1])), Math.max(...s.map(a => a.box[0] + a.box[2])), Math.max(...s.map(a => a.box[1] + a.box[3]))]; return `  ${JSON.stringify(k)}: ${JSON.stringify({ box: [b[0], b[1], b[2] - b[0], b[3] - b[1]], steps: s.map(({ box, ...a }) => a) })},`; });
    const code = `// Made by scripts/hands/build.mjs from the jointed hand in scripts/hands/model.js. Don't edit it by hand: change a pose there and build again.\nexport const SHAPES = {\n${rows.join('\n')}\n};\n`;
    writeFileSync(new URL('../../client/hand-shapes.js', import.meta.url), code); console.log(keys.length, 'drawings,', Math.round(code.length / 1024), 'KB'); process.exit();
  };
  for (let i = 0; i < Math.min(8, keys.length); i++) { const w = new Worker(new URL(import.meta.url)), go = () => jobs.length && w.postMessage(jobs.shift()); w.on('message', ([k, a]) => { got[k] = a; if (!--n) done(); else go(); }); w.on('error', e => { console.error(e); process.exit(1); }); go(); }
}
