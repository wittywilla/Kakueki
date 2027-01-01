// Runs the app's own main process with its questions answered by the test: npm run test:inside. Nothing here opens a browser, a dialog or the real microphone.
import { app, BrowserWindow, Menu, dialog, session, shell, systemPreferences, utilityProcess } from 'electron';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { choosePort, isFree, serverEnv } from '../src/rules.mjs';

const here = dirname(fileURLToPath(import.meta.url)), dir = mkdtempSync(join(tmpdir(), 'kakueki-in-')), wait = ms => new Promise(r => setTimeout(r, ms)), ok = t => console.log('ok  ' + t), mac = process.platform === 'darwin';
async function until(what, fn, ms = 40000) { const end = Date.now() + ms; for (;;) { try { const v = await fn(); if (v) return v; } catch {} if (Date.now() > end) throw new Error('Gave up waiting for ' + what); await wait(100); } }
app.commandLine.appendSwitch('mute-audio'); app.commandLine.appendSwitch('user-data-dir', dir); app.setPath('userData', dir);
const opened = [], asked = [], answers = [], mics = []; shell.openExternal = async u => { opened.push(u); }; shell.openPath = async () => '';
dialog.showMessageBoxSync = o => { asked.push(o.message); return answers.length ? answers.shift() : 0; }; dialog.showErrorBox = (t, m) => asked.push(t + ': ' + m); if (mac) systemPreferences.askForMediaAccess = async k => { mics.push(k); return false; };
const end = code => { try { rmSync(dir, { recursive: true, force: true }); } catch {} app.exit(code); }; setTimeout(() => { console.error('FAILED: too slow. Questions asked: ' + asked.join(' | ')); end(1); }, 150000);
const notes = () => JSON.parse(readFileSync(join(dir, 'desktop.json'), 'utf8')), main = () => BrowserWindow.getAllWindows().find(w => !w.getParentWindow()), js = (code, w = main()) => w.webContents.executeJavaScript(code, true), at = (re, w) => until('the page ' + re, () => js(`document.body.innerText.length > 20 && ${re}.test(document.body.innerText)`, w));
const item = label => { const look = m => m.items.flatMap(i => [i, ...(i.submenu ? look(i.submenu) : [])]), i = look(Menu.getApplicationMenu()).find(i => i.label === label); assert.ok(i, 'No menu item: ' + label); return i; };
let other;
// Electron isn't ready until this file has finished loading, so the test runs after it.
async function run() { try {
  await import('../src/main.mjs'); await app.whenReady(); await until('the window', () => main()); await at(/Create account/); const home = await js('location.origin'), port = +new URL(home).port; ok('starts at ' + home);
  const prefs = main().webContents.getLastWebPreferences(); assert.deepEqual([prefs.contextIsolation, prefs.sandbox, prefs.nodeIntegration, prefs.webviewTag], [true, true, false, false]); ok('the page is isolated and sandboxed');

  await js(`window.open('https://github.com/wittywilla/Kakueki');1`); await js(`location.href='https://example.org/a';1`); await js(`window.open('file:///etc/hosts');location.href='smb://example.org/x';1`); await wait(500); assert.deepEqual(opened, ['https://github.com/wittywilla/Kakueki', 'https://example.org/a']); assert.equal(await js('location.origin'), home); ok('web links go to the browser, and other kinds go nowhere');
  await js(`(()=>{const f=document.createElement('iframe');f.src='https://example.org/framed';document.body.append(f)})()`); await wait(500); assert.equal(main().webContents.mainFrame.frames.filter(f => f.origin.startsWith('https:')).length, 0); assert.equal(opened.length, 2); ok('no other page can be shown inside it');
  if (mac) { assert.equal(await js(`navigator.mediaDevices.getUserMedia({audio:true}).then(()=>'on',e=>e.name)`), 'NotAllowedError'); assert.deepEqual(mics, ['microphone']); await js(`navigator.mediaDevices.getUserMedia({video:true}).catch(()=>1).then(()=>1)`); assert.equal(mics.length, 1); ok('macOS is asked about the microphone, and a no is a no'); }
  const saved = []; session.defaultSession.on('will-download', (_, d) => { const f = join(dir, 'dl-' + d.getFilename()); d.setSavePath(f); d.once('done', (_, s) => saved.push([d.getFilename(), s, readFileSync(f, 'utf8')])); });
  await js(`(()=>{const a=document.createElement('a');a.download='code.txt';a.href='data:text/plain,hello';a.click()})()`); await until('the download', () => saved.length); assert.deepEqual(saved[0], ['code.txt', 'completed', 'hello']); assert.equal(await js('location.origin'), home); ok('files can be saved');

  // Another Kakueki server, run from the same files.
  const spare = (await choosePort()).port; other = utilityProcess.fork(join(here, '../src/child.mjs'), [], { stdio: 'ignore', env: { ...serverEnv(process.env, { port: spare, dataDir: join(dir, 'other') }), KAKUEKI_DESKTOP: '', KAKUEKI_ROOT: join(here, '../..') } }); await until('the other server', () => fetch(`http://127.0.0.1:${spare}/api/status`).then(r => r.ok));
  item('Connect to a Kakueki server…').click(); const box = await until('the small window', () => BrowserWindow.getAllWindows().find(w => w.getParentWindow())), type = t => js(`document.getElementById('a').value=${JSON.stringify(t)};document.querySelector('button').click();1`, box); await at(/Server address/, box);
  await type('two words'); await at(/doesn't look like a web address/, box); await type(`http://127.0.0.1:${port + 1 === spare ? port + 2 : port + 1}`); await at(/no Kakueki server answering/, box); assert.equal(opened.length, 2); ok('a wrong address is explained');
  await type(`http://127.0.0.1:${spare}/#/settings`); await until('the other server\'s page', async () => await js('location.origin') === `http://127.0.0.1:${spare}`); await until('our own server to stop', () => isFree(port)); assert.equal(notes().server, `http://127.0.0.1:${spare}`); ok('it can open another server, and stops its own');
  const gone = new Promise(r => other.once('exit', r)); other.kill(); await gone; other = null; await js(`navigator.serviceWorker.getRegistrations().then(l=>Promise.all(l.map(r=>r.unregister())))`); answers.push(1); main().webContents.reload(); await until('the question', () => asked.some(q => /can't reach that server/.test(q)));
  await until('our own page', async () => await js('location.origin') === home); await at(/Create account/); assert.equal(notes().server, undefined); assert.equal(notes().port, port); ok('if that server is gone, it can come back to this computer');

  // The server stops in a way it shouldn't, right after starting. The app says so and can try again.
  const kids = () => app.getAppMetrics().filter(m => m.name === 'Kakueki server' || m.serviceName === 'Kakueki server'); assert.equal(kids().length, 1); const before = asked.length; answers.push(0); process.kill(kids()[0].pid, 'SIGKILL'); await until('the question', () => asked.length > before); assert.match(asked.at(-1), /stopped unexpectedly/); await until('the server again', () => fetch(home + '/api/status').then(r => r.ok)); ok('if the server stops, it offers to start it again');
  main().setBounds({ width: 900, height: 700 }); await until('the size to be kept', () => notes().window?.width === 900); ok('the window size is remembered');
  app.once('will-quit', e => { e.preventDefault(); (async () => { await until('the address to be free again', () => isFree(port), 5000); assert.ok(existsSync(join(dir, 'data/kakueki.db'))); ok('quitting stops the server first'); console.log('\nThe app works from the inside.'); end(0); })().catch(x => { console.error('FAILED: ' + x.stack); end(1); }); }); app.quit();
} catch (e) { console.error('FAILED: ' + e.stack + '\nQuestions asked: ' + asked.join(' | ')); other?.kill(); end(1); } }
run();
