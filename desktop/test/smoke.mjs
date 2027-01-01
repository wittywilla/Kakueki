// Tries the packaged app for real: node test/smoke.mjs --app <program> [--portable <its data folder>] [--shots <folder>]
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { launch, until, wait } from './drive.mjs';

const { values: o } = parseArgs({ options: { app: { type: 'string' }, portable: { type: 'string' }, shots: { type: 'string' } } }), exe = resolve(o.app);
const temp = o.portable ? null : mkdtempSync(join(tmpdir(), 'kakueki-app-')), data = o.portable ? resolve(o.portable) : temp, args = o.portable ? [] : ['--user-data-dir=' + data]; if (o.portable) assert.ok(!existsSync(data), 'The portable copy has been used before: ' + data);
if (o.shots) mkdirSync(o.shots, { recursive: true }); const shot = (a, n) => o.shots && a.shot(join(o.shots, n + '.png')), ok = t => console.log('ok  ' + t);
const taken = port => new Promise(done => { const s = createServer(); s.once('error', () => done(true)); s.listen(port, '127.0.0.1', () => s.close(() => done(false))); });
const state = a => a.js(`fetch('/api/state').then(r => r.json())`), PW = 'four quiet trains at dawn'; let a;
try {
  a = await launch(exe, args); await a.see('Create account'); const origin = await a.js('location.origin'); assert.match(origin, /^http:\/\/127\.0\.0\.1:2\d{4}$/); ok('opens on the first screen, at ' + origin); await shot(a, '1-first');
  assert.equal(await a.js('typeof require + typeof process + typeof module'), 'undefinedundefinedundefined'); assert.equal(await a.js('isSecureContext && crossOriginIsolated'), true); ok('the page has no way into the computer, and is a secure context');
  await a.js(`(()=>{for(const [id,v] of [['nm','Smoke'],['pw',${JSON.stringify(PW)}]]){const e=document.getElementById(id);e.value=v;e.dispatchEvent(new Event('input',{bubbles:true}))}})()`); await a.click('Create account');
  await a.see('Your recovery code'); await shot(a, '2-code'); await a.js(`document.getElementById('rc-ok').click()`); await a.click('Continue'); await a.see('Mike'); await shot(a, '3-welcome'); ok('an account can be made');
  const letters = await a.js(`(async()=>{const {lacksJapanese}=await import('/fonts.js'),f=()=>[...document.fonts].find(f=>f.family.includes('Noto Sans JP'));if(!lacksJapanese())return 'the device';for(let i=0;i<50&&f()?.status!=='loaded';i++)await new Promise(r=>setTimeout(r,200));return f()?.status==='loaded'?'the built-in':'none'})()`); assert.notEqual(letters, 'none'); ok('Japanese letters can be drawn, with ' + letters + ' font');
  // Some progress to look for after a restart: one the server keeps, and one the page keeps.
  const made = await a.js(`(async()=>{const c=await (await fetch('/api/content')).json(),item=c.items.find(i=>i.kind==='kana').id;localStorage.setItem('smoke','kept');const r=await fetch('/api/reviews',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({reviews:[{id:'smoke-1',item,skill:'recognise',rating:3,ts:Date.now()}]})});return r.ok&&item})()`); assert.ok(made); ok('an answer is saved');
  const mic = await a.js(`navigator.mediaDevices.getUserMedia({audio:true}).then(s=>{const n=s.getAudioTracks().length;s.getTracks().forEach(t=>t.stop());return n},e=>e.name)`), cam = await a.js(`navigator.mediaDevices.getUserMedia({video:true}).then(()=>'on',e=>e.name)`), both = await a.js(`navigator.mediaDevices.getUserMedia({audio:true,video:true}).then(()=>'on',e=>e.name)`);
  assert.deepEqual([mic, cam, both], [1, 'NotAllowedError', 'NotAllowedError']); assert.equal(await a.js(`Notification.requestPermission()`), 'denied'); ok('the microphone is allowed; the camera and notifications aren\'t');
  await a.js(`location.href='file:///';1`).catch(() => {}); await a.js(`location.href='http://example.com/';1`).catch(() => {}); await a.js(`window.open('http://example.com/');1`).catch(() => {}); await wait(800);
  assert.equal(await a.js('location.origin'), origin); assert.equal((await a.pages()).length, 1); ok('the window stays on Kakueki');
  const inside = await a.js(`(async()=>{const {keyFor}=await import('/account.js'),post=(p,b)=>fetch('/api/admin/'+p,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(b)}).then(r=>r.json());const d=await (await fetch('/api/admin')).json(),u=await post('unlock',{key:await keyFor('Smoke',${JSON.stringify(PW)})}),i=await post('install-update',{}),r=await post('restart',{});return {started:d.started,blocked:d.updateBlocked,node:d.node,system:d.system,u,i,r}})()`);
  assert.match(inside.blocked, /desktop app/); assert.match(inside.i.error, /desktop app/); assert.deepEqual([inside.u, inside.r], [{ ok: true }, { ok: true }]); ok(`it won't replace itself (${inside.system}, Node ${inside.node})`);
  await until('the server to restart', () => a.js(`fetch('/api/admin').then(r=>r.json()).then(d=>d.started>${inside.started})`)); ok('its server can restart');
  const second = spawn(exe, ['--mute-audio', ...args], { stdio: 'ignore' }), left = await Promise.race([new Promise(r => second.on('exit', () => r(true))), wait(90000)]); if (!left) second.kill(); assert.ok(left, 'A second copy stayed open.'); assert.equal((await a.pages()).length, 1); ok('opening it twice shows the same window');
  await a.close(); const port = +new URL(origin).port; await until('the server to stop', async () => !await taken(port), 15000); ok('closing the window stops everything');

  a = await launch(exe, args); await until('the page', () => a.js(`location.protocol==='http:'&&document.readyState==='complete'`)); assert.equal(await a.js('location.origin'), origin); const s = await state(a);
  assert.equal(s.user?.name, 'Smoke'); assert.ok(s.user.desktop); assert.ok(s.cards.some(c => c.item === made && c.reps === 1)); assert.equal(await a.js(`localStorage.getItem('smoke')`), 'kept'); ok('after a restart: same address, still signed in, progress kept'); await a.js(`location.hash='#/settings'`); await a.see('Manage Kakueki'); await shot(a, '4-settings');
  await a.close(); assert.ok(existsSync(join(data, 'data', 'kakueki.db'))); assert.equal(JSON.parse(readFileSync(join(data, 'desktop.json'), 'utf8')).port, port); ok(`everything is kept in ${o.portable ? 'the folder beside the portable app' : 'the data folder'}`);
  console.log('\nThe packaged app works.');
} catch (e) { console.error('\nFAILED: ' + e.stack + '\n' + (a?.said() || '')); await shot(a, 'failed')?.catch?.(() => {}); process.exitCode = 1; }
finally { a?.kill(); await wait(500); if (temp) try { rmSync(temp, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 }); } catch {} process.exit(); }
