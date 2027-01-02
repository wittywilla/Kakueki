// The desktop app: starts Kakueki's server on this computer, and shows it in a window of its own.
import { app, BrowserWindow, Menu, dialog, nativeTheme, net, screen, session, shell, systemPreferences, utilityProcess } from 'electron';
import { mkdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterStop, canKeep, choosePort, isHome, looksLikeKakueki, mayAsk, opensOutside, portableHome, readNotes, saveNotes, serverAddress, serverEnv, windowPlace } from './rules.mjs';
import { answerOf, connectPage } from './connect.mjs';

const here = dirname(fileURLToPath(import.meta.url)), mac = process.platform === 'darwin', REPO = 'https://github.com/wittywilla/Kakueki';
const ROOT = app.isPackaged ? join(process.resourcesPath, 'kakueki') : join(here, '../..');
// Nothing this app keeps needs a secret from the system's password store, so it never asks for one.
if (mac) app.commandLine.appendSwitch('use-mock-keychain'); if (process.platform === 'linux') app.commandLine.appendSwitch('password-store', 'basic');
app.setAppUserModelId('app.kakueki.desktop');
// An AppImage turns Chromium's own sandbox off on systems that block it, such as new versions of Ubuntu. Insisting would stop the app from opening there.
if (!app.commandLine.hasSwitch('no-sandbox')) app.enableSandbox();

const marked = JSON.parse(readFileSync(join(here, '../package.json'), 'utf8')).portable === true, portable = app.commandLine.hasSwitch('user-data-dir') ? null : portableHome({ platform: process.platform, env: process.env, exe: process.execPath, marked });
const misplaced = portable && (portable.moved || !canKeep(portable.dir)); if (portable && !misplaced) app.setPath('userData', portable.dir);
const HOME = app.getPath('userData'), DATA = join(HOME, 'data'), NOTES = join(HOME, 'desktop.json'); mkdirSync(HOME, { recursive: true });
let notes = readNotes(NOTES), win = null, asking = null, server = null, quitting = false, home = null, spot = null;
const remember = more => { notes = { ...notes, ...more }; for (const k in notes) if (notes[k] === undefined) delete notes[k]; saveNotes(NOTES, notes); };
const show = () => { const w = asking || win; if (!w) return; if (w.isMinimized()) w.restore(); w.show(); w.focus(); };
const ask = o => dialog.showMessageBoxSync({ title: 'Kakueki', noLink: true, ...o });

if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', show); app.on('activate', show); app.on('window-all-closed', () => app.quit());
  // The server gets a moment to close properly before the app goes.
  app.on('before-quit', e => { quitting = true; if (!server) return; e.preventDefault(); stopServer().then(() => app.quit()); });
  app.on('web-contents-created', (_, c) => guard(c));
  app.whenReady().then(start).catch(e => { dialog.showErrorBox('Kakueki couldn\'t start', e.message); app.exit(1); });
}

async function start() {
  if (misplaced && ask({ type: 'info', message: portable.moved ? 'Move Kakueki first' : 'Kakueki can\'t save its data here', buttons: ['Quit', 'Use this computer\'s own folder'], cancelId: 0,
    detail: (portable.moved ? 'Your Mac opens a new download from a temporary place, so this portable copy can\'t keep your progress beside it yet. In Finder, drag Kakueki on its own into the folder or onto the USB stick where you\'d like to keep it, then open it there.' : 'This portable copy keeps your progress in a folder beside it, and it can\'t write to this one. Move it somewhere you can save files, then open it again.') + '\n\nOr keep your progress in this computer\'s own folder for apps.' }) === 0) return app.quit();
  permissions(); Menu.setApplicationMenu(menu());
  if (notes.server && serverAddress(notes.server) === notes.server) home = notes.server; else await useOwn();
  if (!quitting) openWindow();
}

// ---- The server on this computer
async function useOwn() {
  if (!spot) { spot = await choosePort(notes.port); if (!spot.guest) remember({ port: spot.port }); else ask({ type: 'info', message: 'Another program is using Kakueki\'s usual address', detail: 'Kakueki will use a different one for now, so you may need to sign in again. Your progress is safe.', buttons: ['OK'] }); }
  await startServer(); home = `http://127.0.0.1:${spot.port}`;
}
function startServer() {
  return new Promise((ready, failed) => {
    let said = '', up = false; const since = Date.now(), at = `is running at http://127.0.0.1:${spot.port}`;
    const kid = server = utilityProcess.fork(join(here, 'child.mjs'), [], { serviceName: 'Kakueki server', stdio: 'pipe', env: { ...serverEnv(process.env, { port: spot.port, dataDir: DATA }), KAKUEKI_ROOT: ROOT } });
    for (const s of [kid.stdout, kid.stderr]) s.on('data', d => { said = (said + d).slice(-4000); if (!app.isPackaged) process.stdout.write(d); if (!up && said.includes(at)) { up = true; ready(); } });
    kid.on('exit', code => {
      if (server === kid) server = null; const next = afterStop({ code, quitting: quitting || kid.leaving, ranFor: up ? Date.now() - since : 0 }); if (next === 'done') return ready();
      const again = () => startServer().then(ready, failed); if (next === 'restart') return again();
      const pick = ask({ type: 'error', message: 'Kakueki stopped unexpectedly', detail: `Your progress is saved on this computer.\n\n${said.trim().split('\n').slice(-6).join('\n').slice(-700)}`, buttons: ['Try again', 'Open the data folder', 'Quit'], cancelId: 2 });
      if (pick === 0) return again(); if (pick === 1) shell.openPath(HOME); app.quit(); ready();
    });
  });
}
function stopServer() {
  const kid = server; if (!kid) return Promise.resolve(); kid.leaving = true;
  return new Promise(done => { const late = setTimeout(() => { kid.kill(); setTimeout(finish, 1000); }, 3000), finish = () => { clearTimeout(late); if (server === kid) server = null; done(); }; kid.once('exit', finish); kid.postMessage('stop'); });
}

// ---- What the page may do
// macOS asks the person too. Tests use a pretend microphone, which needs no permission.
const askMic = () => (mac && !app.commandLine.hasSwitch('use-fake-device-for-media-stream') ? systemPreferences.askForMediaAccess('microphone') : Promise.resolve(true));
function permissions() {
  const s = session.defaultSession;
  s.setPermissionRequestHandler((c, what, done, d) => { if (!mayAsk(what, { url: d.requestingUrl, types: d.mediaTypes }, home)) return done(false); askMic().then(done, () => done(false)); });
  s.setPermissionCheckHandler((c, what, origin, d) => mayAsk(what, { url: d.securityOrigin || origin, types: [d.mediaType] }, home));
  s.setDevicePermissionHandler(() => false);
}
const outside = url => { if (opensOutside(url, home)) shell.openExternal(url).catch(() => {}); };
// Every page is kept on Kakueki's own address. Links elsewhere open in the normal browser.
function guard(c) {
  c.setWindowOpenHandler(({ url }) => { outside(url); return { action: 'deny' }; });
  c.on('will-attach-webview', e => e.preventDefault());
  const stay = e => { if (isHome(e.url, home) && c === win?.webContents) return; e.preventDefault(); const a = answerOf(e.url); if (a !== null && asking && c === asking.webContents) return void connect(a); if (e.isMainFrame !== false) outside(e.url); };
  c.on('will-navigate', stay); c.on('will-redirect', stay); c.on('will-frame-navigate', e => { if (!e.isMainFrame) stay(e); });
  c.on('context-menu', (_, p) => { const t = [...(p.isEditable ? [{ role: 'cut', enabled: p.editFlags.canCut }] : []), ...(p.isEditable || p.selectionText.trim() ? [{ role: 'copy', enabled: p.editFlags.canCopy }] : []), ...(p.isEditable ? [{ role: 'paste', enabled: p.editFlags.canPaste }] : [])]; if (t.length) Menu.buildFromTemplate(t).popup(); });
}

// ---- Windows
const SAFE = { contextIsolation: true, sandbox: true, nodeIntegration: false, webSecurity: true, spellcheck: false }; // the spell checker would fetch word lists from elsewhere
function openWindow() {
  const areas = [screen.getPrimaryDisplay(), ...screen.getAllDisplays()].map(d => d.workArea);
  win = new BrowserWindow({ title: 'Kakueki', show: false, backgroundColor: nativeTheme.shouldUseDarkColors ? '#14212B' : '#FFFFFF', ...windowPlace(notes.window, areas), ...(process.platform === 'linux' && { icon: join(here, '../build/icon.png') }), webPreferences: SAFE });
  if (notes.window?.full) win.maximize(); let t; const keep = () => { clearTimeout(t); t = setTimeout(note, 400); }, note = () => { clearTimeout(t); if (win && !win.isDestroyed() && !win.isMinimized() && !win.isFullScreen()) remember({ window: { ...win.getNormalBounds(), full: win.isMaximized() } }); };
  for (const e of ['resize', 'move']) win.on(e, keep); win.on('close', note); win.on('closed', () => { win = null; }); win.once('ready-to-show', () => win?.show());
  win.webContents.on('did-fail-load', (_, code, why, url, main) => { if (main && code !== -3 && !quitting) lost(); });
  load();
}
const load = () => win?.loadURL(home + '/').catch(() => {}); // did-fail-load has the answer
async function lost() {
  if (!notes.server) { await new Promise(r => setTimeout(r, 1000)); return load(); } // our own server is restarting
  const pick = ask({ type: 'warning', message: 'Kakueki can\'t reach that server', detail: `${notes.server} isn't answering. Check that it's on and that you're connected. You can study on this computer without it, but progress here is separate.`, buttons: ['Try again', 'Study on this computer', 'Quit'], cancelId: 2 });
  if (pick === 0) load(); else if (pick === 1) await useThisComputer(); else app.quit();
}

// ---- Another Kakueki server
function askServer(more = {}) {
  if (!asking) { asking = new BrowserWindow({ parent: win || undefined, width: 520, height: 490, resizable: false, minimizable: false, maximizable: false, fullscreenable: false, title: 'Connect to a Kakueki server', webPreferences: SAFE }); asking.setMenuBarVisibility(false); asking.on('closed', () => { asking = null; }); }
  asking.loadURL(connectPage({ value: notes.server || '', ...more })).catch(() => {});
}
async function connect(text) {
  const to = serverAddress(text), no = error => asking && askServer({ value: text, error }); if (!to) return no('That doesn\'t look like a web address. It usually starts with https://.');
  const s = await net.fetch(to + '/api/status', { credentials: 'omit', redirect: 'error', signal: AbortSignal.timeout(10000) }).then(r => (r.ok ? r.json() : null)).catch(() => null);
  if (!looksLikeKakueki(s)) return no('There\'s no Kakueki server answering there. Check the address, and that you can reach it from this computer.'); if (!asking) return;
  remember({ server: to }); home = to; Menu.setApplicationMenu(menu()); asking.close(); load(); await stopServer();
}
// Parental controls: the page asks for the PIN, if there is one. A page that isn't there can't ask, so this can't help when the server doesn't answer.
const mayChange = () => win?.webContents.executeJavaScript("globalThis.kakuekiAskFirst ? kakuekiAskFirst('server') : true").catch(() => true) ?? true;
async function useThisComputer() { if (!notes.server) return; remember({ server: undefined }); try { await useOwn(); } catch (e) { dialog.showErrorBox('Kakueki couldn\'t start', e.message); return app.quit(); } Menu.setApplicationMenu(menu()); load(); }

// ---- The menu
function menu() {
  const go = hash => () => { show(); win?.webContents.executeJavaScript(`location.hash = ${JSON.stringify(hash)}`).catch(() => {}); }, web = (label, url) => ({ label, click: () => shell.openExternal(url) }), line = { type: 'separator' };
  const settings = { label: 'Settings…', accelerator: 'CmdOrCtrl+,', click: go('#/settings') }, others = [{ label: 'Connect to a Kakueki server…', click: async () => { show(); if (await mayChange()) askServer(); } }, ...(notes.server ? [{ label: 'Study on this computer', click: async () => { show(); if (await mayChange()) await useThisComputer(); } }] : [])];
  return Menu.buildFromTemplate([
    ...(mac ? [{ label: 'Kakueki', submenu: [{ role: 'about' }, line, settings, ...others, line, { role: 'services' }, line, { role: 'hide' }, { role: 'hideOthers' }, { role: 'unhide' }, line, { role: 'quit' }] }] : [{ label: '&File', submenu: [settings, ...others, line, { role: 'quit' }] }]),
    { label: '&Edit', submenu: [{ role: 'undo' }, { role: 'redo' }, line, { role: 'cut' }, { role: 'copy' }, { role: 'paste' }, { role: 'selectAll' }] },
    { label: '&View', submenu: [{ label: 'Home', accelerator: 'CmdOrCtrl+Shift+H', click: go('#/') }, { role: 'reload' }, line, { role: 'resetZoom' }, { role: 'zoomIn' }, { role: 'zoomOut' }, line, { role: 'togglefullscreen' }] },
    { role: 'windowMenu' },
    { role: 'help', label: '&Help', submenu: [web('App guide', REPO + '/blob/alpha/docs/GUIDE.md'), web('About the desktop app', REPO + '/blob/alpha/docs/DESKTOP.md'), web('Look for a new version', REPO + '/releases'), web('Known problems', REPO + '/issues'), line, { label: 'Open the folder with my progress', click: () => shell.openPath(HOME) }, ...(mac ? [] : [line, { role: 'about' }])] },
  ]);
}
