// The parts of the app a first look doesn't reach: node rust/test/inside.mjs --app <test build> [--only move,servers,window,owner,boxes]
// Questions are answered by the test, nothing opens a browser, and the "older version" is a folder made by the real Node server.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { connect, createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { PW, freePort, launch, presser, signUp, until, wait } from './drive.mjs';

const { values: o } = parseArgs({ options: { app: { type: 'string' }, only: { type: 'string' } } }), exe = resolve(o.app), root = join(dirname(fileURLToPath(import.meta.url)), '../..'), dir = mkdtempSync(join(tmpdir(), 'kakueki-in-')), ok = t => console.log('ok  ' + t), kids = new Set();
const notes = home => JSON.parse(readFileSync(join(home, 'desktop.json'), 'utf8')), isFree = port => new Promise(done => { const s = createServer(); s.once('error', () => done(false)); s.listen(port, '127.0.0.1', () => s.close(() => done(true))); });
const sums = d => Object.fromEntries(readdirSync(d, { recursive: true, withFileTypes: true }).filter(e => e.isFile()).map(e => { const f = join(e.parentPath, e.name); return [f, createHash('sha256').update(readFileSync(f)).digest('hex')]; }));
async function node(data, port) { const k = spawn(process.execPath, [join(root, 'server/index.js')], { stdio: 'ignore', env: { ...process.env, HOST: '127.0.0.1', PORT: port, DATA_DIR: data } }); kids.add(k); k.gone = new Promise(r => k.once('exit', () => { kids.delete(k); r(); })); await until('the Node server', () => fetch(`http://127.0.0.1:${port}/api/status`).then(r => r.ok)); return k; }
const signIn = a => a.js(`(async()=>{const {keyFor}=await import('/account.js');return (await fetch('/api/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:'Smoke',key:await keyFor('Smoke',${JSON.stringify(PW)})})})).status})()`);

const parts = {
  // Someone who used the Electron version opens this one.
  async move() {
    const old = join(dir, 'Kakueki'), home = join(dir, 'moved'), port = await freePort(); mkdirSync(join(old, 'Cache'), { recursive: true }); writeFileSync(join(old, 'Cookies'), 'chromium'); writeFileSync(join(old, 'desktop.json'), JSON.stringify({ port, window: { width: 900, height: 700, x: 40, y: 60 } }));
    // The account is made by the app's own screens on a throwaway copy, so that the old folder has a real password in it.
    const first = join(dir, 'first'); let a = await launch(exe, first); await signUp(a); const item = await a.js(`(async()=>{const i=(await (await fetch('/api/content')).json()).items.find(i=>i.kind==='kana').id;await fetch('/api/reviews',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({reviews:[{id:'old-1',item:i,skill:'recognise',rating:3,ts:Date.now()}]})});return i})()`); await a.close(); cpSync(join(first, 'data'), join(old, 'data'), { recursive: true });
    let n = await node(join(old, 'data'), port); // the older version is still open
    await assert.rejects(launch(exe, home, { env: { KAKUEKI_TEST_OLD: old } }), /the app stopped \(0\)/); assert.ok(!existsSync(join(home, 'data'))); ok('it waits until the older version is closed');
    n.kill('SIGKILL'); await n.gone; const before = sums(old);
    a = await launch(exe, home, { env: { KAKUEKI_TEST_OLD: old } }); assert.deepEqual(await a.asked(), ['Your progress is here']); assert.equal(await signIn(a), 200); const s = await a.js(`fetch('/api/state').then(r=>r.json())`); assert.ok(s.cards.some(c => c.item === item && c.reps === 1)); ok('an older version\'s progress comes over, and the same password works');
    assert.deepEqual(sums(old), before); ok('the older version\'s folder didn\'t change, in any file'); const k = notes(home); assert.notEqual(k.port, port); assert.equal(k.carried, true); await a.close();
    a = await launch(exe, home, { env: { KAKUEKI_TEST_OLD: old } }); assert.deepEqual(await a.asked(), []); await a.close(); ok('it happens once');
    // A portable folder is used where it is.
    a = await launch(exe, old); assert.equal(await a.js('location.port'), String(port)); assert.equal(await signIn(a), 200); await a.close(); assert.ok(existsSync(join(old, 'data/backups/before-the-new-app.db'))); ok('a portable folder carries on where it is, with a copy made first');
  },
  async servers() {
    const home = join(dir, 'servers'), a = await launch(exe, home), origin = await a.js('location.origin'), own = +new URL(origin).port, spare = await freePort(), there = `http://127.0.0.1:${spare}`; let n = await node(join(dir, 'other'), spare);
    const box = x => a.inside('connect', x), type = t => box(`(document.getElementById('a').value=${JSON.stringify(t)},document.querySelector('button').click(),1)`), says = t => until(t, () => box(`document.body.innerText.includes(${JSON.stringify(t)})`), 20000);
    await a.choose('other'); await says('Server address'); assert.equal(await box(`document.activeElement.id`), 'a'); assert.ok(await box(`document.documentElement.scrollWidth<=innerWidth`)); await type('two words'); await says('look like a web address'); await type(`http://127.0.0.1:${await freePort()}`); await says('no Kakueki server answering'); assert.equal(await box(`document.getElementById('a').getAttribute('aria-describedby')`), 'e'); assert.ok(!(await a.notes()).some(n => n.startsWith('opened'))); ok('a wrong address is explained');
    assert.ok(!(await a.menu()).some(m => m.startsWith('back '))); await type(there + '/#/settings'); await until('the other server\'s page', async () => await a.js('location.origin') === there); await until('our own server to stop', () => isFree(own)); assert.equal(notes(home).server, there); assert.ok((await a.menu()).some(m => m.startsWith('back '))); ok('it can open another server, and stops its own');
    assert.equal(await a.js(`navigator.mediaDevices.getUserMedia({audio:true}).then(s=>{s.getTracks().forEach(t=>t.stop());return 1},e=>e.name)`), 1); await a.js(`location.href='${origin}/'`).catch(() => {}); await wait(500); assert.equal(await a.js('location.origin'), there); ok('that server has the microphone too, and the window stays on it');
    n.kill(); await n.gone; await a.js(`navigator.serviceWorker.getRegistrations().then(l=>Promise.all(l.map(r=>r.unregister())))`); await a.answer(0); await a.answer(1); await a.choose('reload'); await until('our own page', async () => await a.js('location.origin') === origin, 40000); await a.see('Create account');
    assert.equal((await a.asked()).filter(q => /can't reach that server/.test(q)).length, 2); assert.equal(notes(home).server, undefined); assert.equal(notes(home).port, own); ok('if that server is gone, it can try again, and come back to this computer'); await a.close();
    // Another program has the usual port.
    const s = createServer(); await new Promise(r => s.listen(own, '127.0.0.1', r)); const b = await launch(exe, home); assert.deepEqual(await b.asked(), ['Another program is using Kakueki\'s usual address']); assert.notEqual(await b.js('location.port'), String(own)); await b.close(); assert.equal(notes(home).port, own); await new Promise(r => s.close(r)); ok('a busy port is worked around, and not remembered');
    // A file that isn't a database.
    const bad = join(dir, 'bad'); mkdirSync(join(bad, 'data'), { recursive: true }); writeFileSync(join(bad, 'data/kakueki.db'), 'not a database, '.repeat(400)); writeFileSync(join(bad, 'desktop.json'), '{"carried":true}'); await assert.rejects(launch(exe, bad), /the app stopped \(0\)/); assert.equal(readFileSync(join(bad, 'data/kakueki.db'), 'utf8'), 'not a database, '.repeat(400)); ok('a damaged progress file is reported, and left as it is');
  },
  async window() {
    const home = join(dir, 'window'); let a = await launch(exe, home); await a.see('Create account'); const menu = await a.menu(); for (const t of ['settings Settings…', 'other Use another Kakueki server…', 'home Home', 'reload Reload', 'size-up Zoom In', 'guide App guide', 'new Look for a new version', 'folder Open the folder with my progress']) assert.ok(menu.includes(t), t + '\n' + menu); ok('the menu is complete');
    await a.choose('guide'); await a.choose('folder'); await until('both', async () => (await a.notes()).filter(n => /^(opened|folder) /.test(n)).length === 2); assert.deepEqual((await a.notes()).filter(n => /^(opened|folder) /.test(n)), ['opened https://github.com/wittywilla/Kakueki/blob/alpha/docs/GUIDE.md', 'folder ' + home]); ok('the guide and the progress folder open outside');
    const wide = await a.js('innerWidth'); await a.choose('size-up'); await until('bigger text', async () => await a.js('innerWidth') < wide - 50); await a.choose('size-0'); await until('the usual size', async () => Math.abs(await a.js('innerWidth') - wide) < 3); ok('the page can be made bigger and smaller');
    await signUp(a); await a.choose('settings'); await until('Settings', async () => await a.js('location.hash') === '#/settings'); await a.js('(window.__here=1)'); await a.choose('reload'); await until('a new page', async () => await a.js(`window.__here===undefined&&document.readyState==='complete'`)); ok('Settings and Reload work from the menu');
    // A restart from inside: the same address, and the person is still signed in. Other programs can't take the port in between.
    const port = +new URL(await a.js('location.origin')).port; for (let i = 0; i < 3; i++) { await a.restart(); assert.ok(!await isFree(port)); await until('the server again', () => a.js(`fetch('/api/state').then(r=>r.json()).then(s=>s.user?.name==='Smoke')`).catch(() => false)); } ok('its server can restart');
    await a.size(900, 640); await until('the size to be kept', () => notes(home).window?.width === 900); await a.close(); a = await launch(exe, home); await until('the size', async () => Math.abs(await a.js('innerWidth') - 900) < 3); await a.close(); ok('the window size is remembered');
  },
  // The owner's page, worked with its own buttons: a restart, then a restored backup.
  async owner() {
    const home = join(dir, 'owner'), a = await launch(exe, home); await signUp(a); const port = +new URL(await a.js('location.origin')).port;
    const go = async tab => { await a.js(`(location.hash='#/server/${tab}',1)`); }, state = p => a.js(`fetch('/api/${p}').then(r=>r.json())`), opened = async () => (await a.notes()).filter(n => n.startsWith('opening ')), fresh = async () => { await until('the page to come back', async () => await a.js(`window.__was===undefined&&document.readyState==='complete'`).catch(() => false), 40000); };
    const learn = id => a.js(`(async()=>{const item=(await (await fetch('/api/content')).json()).items.find(i=>i.kind==='kana').id;return (await fetch('/api/reviews',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({reviews:[{id:'${id}',item,skill:'recognise',rating:3,ts:Date.now()}]})})).status})()`);
    await go('backups'); await a.click('Back up now'); await a.see('Confirm it'); await a.js(`(()=>{const e=document.getElementById('sv-pw');e.value=${JSON.stringify(PW)};e.dispatchEvent(new Event('input',{bubbles:true}))})()`); await a.click('Continue'); await until('the backup', async () => (await state('admin')).backups.length === 1); assert.equal(await learn('own-1'), 200); assert.equal((await state('state')).cards.length, 1);
    const was = (await state('admin')).started, half = connect(port, '127.0.0.1'); half.on('error', () => {}); half.write('POST /api/reviews HTTP/1.1\r\nHost: x\r\nContent-Length: 500\r\n\r\n{"rev');
    await go('overview'); await a.js('(window.__was=1)'); await a.click('Restart Kakueki'); await a.see('Anyone studying will lose'); await a.click('Restart'); await fresh(); half.destroy(); const now = await state('admin'); assert.ok(now.started > was); assert.equal((await state('state')).cards.length, 1); assert.deepEqual(await opened(), ['opening alone', 'opening alone']); ok('Restart on the owner\'s page: the old server is gone before the new one opens, and progress is kept');
    await go('backups'); await a.see('Saved backups'); await a.js('(window.__was=1)'); await a.js(`[...document.querySelectorAll('.svacts button')].filter(b=>b.innerText.trim()==='Restore').at(-1).click()`); await a.see('goes back to how it was'); await a.js(`document.querySelector('#sheet-root dialog button.main').click()`); await a.see('Confirm it'); await a.js(`(()=>{const e=document.getElementById('sv-pw');e.value=${JSON.stringify(PW)};e.dispatchEvent(new Event('input',{bubbles:true}))})()`); await a.click('Continue'); await fresh(); assert.equal((await state('state')).cards.length, 0); assert.equal((await state('state')).user.name, 'Smoke');
    await a.restart(); await until('the server again', async () => (await state('admin').catch(() => ({}))).started > now.started); assert.equal((await state('state')).cards.length, 0); assert.ok((await state('admin')).backups.some(b => b.name.startsWith('before-restore-'))); assert.ok(!(await opened()).some(o => o !== 'opening alone')); assert.equal(await learn('own-2'), 200); await a.close(); ok('Restore brings the old progress back, and it\'s still there after another restart');
  },
};
// A real box, answered with a real key press. It comes to the front, so it's only for computers nobody is using: --only boxes
parts.boxes = async () => {
  const home = join(dir, 'boxes'), port = await freePort(), s = createServer(); mkdirSync(home); writeFileSync(join(home, 'desktop.json'), JSON.stringify({ port })); await new Promise(r => s.listen(port, '127.0.0.1', r)); let hand;
  const a = await launch(exe, home, { env: { KAKUEKI_TEST_REAL_BOXES: '1' }, started: k => { hand = presser(k.pid); } }).catch(e => { throw new Error(e.message + '\n' + hand.said()); }).finally(() => hand.stop()); assert.ok(hand.pressed(), 'no box was answered'); assert.deepEqual(await a.asked(), ['Another program is using Kakueki\'s usual address']); await a.close(); s.close(); ok('a real box appears, and a key press answers it');
};
let bad = false; for (const k of o.only ? o.only.split(',') : ['move', 'servers', 'window', 'owner']) try { await parts[k](); } catch (e) { bad = true; console.error(`\nFAILED (${k}): ${e.stack}`); } for (const k of kids) k.kill('SIGKILL'); await wait(300);
try { rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 }); } catch {} if (!bad) console.log('\nThe app works from the inside.'); process.exit(bad ? 1 : 0);
