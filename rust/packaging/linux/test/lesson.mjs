// Goes through a short lesson in a test build, pressing what a person would press, and looks for its answers afterwards. It's silent.
// node rust/packaging/linux/test/lesson.mjs --app <installed test build>
// --home <folder> keeps the test's data somewhere a sandboxed app can reach.
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { launch, signUp, until, wait } from '../../../test/drive.mjs';

const { values: o } = parseArgs({ options: { app: { type: 'string' }, home: { type: 'string', default: tmpdir() } } }), home = mkdtempSync(join(o.home, 'kakueki-lesson-')); let a;
// Runs in the page. Presses one thing and says what it was. Wrong answers are fine: the lesson goes on, as it would for anyone.
const PRESS = `(()=>{const live=b=>b&&!b.disabled&&b.offsetParent,all=s=>[...document.querySelectorAll(s)].filter(live),box=document.querySelector('input.type');
  const say=(b,t)=>{b.click();return t||b.innerText.trim().slice(0,40)};if(document.querySelector('.finish'))return 'finished';
  if(!document.querySelector('.player'))return 'waiting';
  const yard=all('.yard .car')[0];if(yard&&!document.querySelector('.verdict:not(.nearly)'))return say(yard,'a tile');
  if(box&&!box.disabled){const no=all('.foot .quiet').find(b=>/know/.test(b.innerText));if(no)return say(no)}
  const main=all('.foot .btn.main')[0];if(main&&!/^Say it/.test(main.innerText))return say(main);
  const sides=document.querySelector('.pairs');if(sides){const as=all('.pairs .opt').filter(b=>b.side==='a'),x=as[0];if(x){x.click();all('.pairs .opt').find(b=>b.side==='b'&&b.p===x.p).click();return 'a pair'}}
  const opt=all('.opt')[0];if(opt)return say(opt,'a choice');
  const other=all('.foot button').find(b=>!/^Say it/.test(b.innerText));if(other)return say(other);return 'nothing'})()`;
try {
  a = await launch(o.app, home); await signUp(a);
  const stop = await a.js(`(async()=>{const {S}=await import('/core.js'),{startLesson}=await import('/learn.js'),s=S.content.stations.find(s=>s.line==='N5');startLesson(s.id,0,{limit:4});return s.id})()`); const did = []; let still = 0;
  await until('the lesson to start', () => a.js(`!!document.querySelector('.player')`)).catch(async e => { throw new Error(`${e.message}. The page has been open for ${await a.js('Math.round(performance.now()/1000)')} seconds, at ${await a.js('location.hash')}, and says: ${await a.js('document.body.innerText.slice(0,400)')}`); });
  for (let i = 0; i < 400 && did.at(-1) !== 'finished'; i++) { const x = await a.js(PRESS); still = x === 'nothing' || x === 'waiting' ? still + 1 : 0; if (still > 40) throw new Error(`The lesson is stuck after: ${did.slice(-8).join(', ')}\n${await a.js('document.body.innerText.slice(0,600)')}`); if (!still) did.push(x); await wait(120); }
  assert.equal(did.at(-1), 'finished', 'The lesson never ended.');
  const cards = (await a.js(`fetch('/api/state').then(r=>r.json())`)).cards.length; assert.ok(cards >= 4, `only ${cards} answers were kept`);
  const title = await a.js(`document.querySelector('.finish h1').textContent`); await a.close(); a = await launch(o.app, home); assert.equal((await a.js(`fetch('/api/state').then(r=>r.json())`)).cards.length, cards); await a.close();
  console.log(`ok  a lesson at ${stop} works to the end (${did.length} presses, "${title}"), and its ${cards} answers are there after a restart`);
} catch (e) { console.error('FAILED: ' + e.stack + '\n' + (a?.said() || '')); process.exitCode = 1; }
finally { a?.kill(); await wait(300); rmSync(home, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 }); process.exit(); }
