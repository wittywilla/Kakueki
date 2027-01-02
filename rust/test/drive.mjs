// Starts a test build of the app (the "drive" feature) and works its window. It needs nothing but Node.
import { spawn } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { join } from 'node:path';
export const wait = ms => new Promise(r => setTimeout(r, ms));
// Below the range that systems lend to other programs, so nobody takes it before it's used, and outside the app's own.
export const freePort = () => new Promise(done => { const port = 10000 + Math.floor(Math.random() * 10000), s = createServer(); s.once('error', () => done(freePort())); s.listen(port, '127.0.0.1', () => s.close(() => done(port))); });
export async function until(what, fn, ms = 30000) { const end = Date.now() + ms; let last; for (;;) { try { const v = await fn(); if (v) return v; } catch (e) { if (e.final) throw e; last = e; } if (Date.now() > end) throw new Error(`Gave up waiting for ${what}${last ? ': ' + last.message : ''}`); await wait(100); } }
// However a test ends, what it opened closes too. A test build also notices by itself, for when a test is killed outright.
const open = new Set(), shutAll = () => { for (const k of open) k.kill('SIGKILL'); }; process.on('exit', shutAll); for (const [s, n] of [['SIGINT', 130], ['SIGTERM', 143], ['SIGHUP', 129]]) process.on(s, () => process.exit(n));
export const mind = k => { open.add(k); k.once('exit', () => open.delete(k)); return k; };
export async function launch(exe, home, { voice, env = {}, started } = {}) {
  const port = await freePort(), kid = mind(spawn(exe, [], { stdio: ['pipe', 'pipe', 'pipe'], env: { ...process.env, KAKUEKI_TEST_LEASH: '1', KAKUEKI_TEST_HOME: home, KAKUEKI_TEST_DRIVE: port, ...(voice && { KAKUEKI_TEST_VOICE: voice }), ...env } })); let said = '', code = null; started?.(kid);
  for (const s of [kid.stdout, kid.stderr]) s.on('data', d => { said = (said + d).slice(-6000); }); kid.on('exit', (c, sig) => { code = c ?? sig; }); kid.on('error', e => { said += e.message; code = 'error'; });
  const at = `http://127.0.0.1:${port}`, call = async (path, body) => fetch(at + path, { ...(body !== undefined && { method: 'POST', body }), signal: AbortSignal.timeout(130000) });
  const js = async expr => { const r = await call('/js', expr), t = await r.text(); if (!r.ok) throw new Error(t); const a = JSON.parse(t); if ('e' in a) throw new Error(a.e); return a.v; };
  await until('the window', async () => { if (code !== null) throw Object.assign(new Error(`the app stopped (${code})`), { final: true }); return await js(`location.protocol==='http:'&&document.readyState==='complete'`); }, 60000).catch(async e => {
    const health = code === null ? await call('/health').then(r => r.text(), x => String(x)) : '', file = join(home, 'desktop.json'), at = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')).port : 0, server = at ? await fetch(`http://127.0.0.1:${at}/api/status`, { signal: AbortSignal.timeout(4000) }).then(r => 'answers ' + r.status, x => 'doesn\'t answer: ' + x.message) : 'has no port';
    kid.kill(); throw new Error(`${e.message}\n${health}\nIts server ${server}.\n${said}`);
  });
  return {
    kid, js, asked: async () => (await (await call('/notes')).text()).split('\n').filter(n => n.startsWith('asked ')).map(n => n.slice(6)), answer: n => call('/answer', String(n)), menu: async () => (await (await call('/menu')).text()).split('\n'), choose: id => call('/menu', id), restart: () => call('/restart', ''), inside: async (w, expr) => { const r = await call('/js?w=' + w, expr), t = await r.text(); if (!r.ok) throw new Error(t); const a = JSON.parse(t); if ('e' in a) throw new Error(a.e); return a.v; }, said: () => said, code: () => code, device: async s => (await (await call('/device', s)).text()).split('\n').filter(Boolean), notes: async () => (await (await call('/notes')).text()).split('\n').filter(Boolean),
    see: (text, ms) => until(`"${text}"`, () => js(`document.body.innerText.toLowerCase().includes(${JSON.stringify(text.toLowerCase())})`), ms),
    click: text => until(`the button "${text}"`, () => js(`(()=>{const b=[...document.querySelectorAll('button,a,summary')].find(b=>b.innerText.trim().startsWith(${JSON.stringify(text)})&&!b.disabled&&b.offsetParent);if(!b)return false;b.click();return true})()`)),
    size: async (w, h) => (await call('/size', `${w}x${h}`)).text(), shot: async file => { const b = Buffer.from(await (await call('/shot')).arrayBuffer()); if (b.length) writeFileSync(file, b); return b.length; },
    shut: w => call('/close?w=' + w, ''), close: async () => { await call('/close', '').catch(() => {}); await until('the app to stop', () => code !== null, 20000); return code; }, kill: () => kid.kill('SIGKILL'),
  };
}
// Makes an account through the screens, as a person would.
export const PW = 'four quiet trains at dawn';
export async function signUp(a, name = 'Smoke') {
  await a.see('Create account'); await a.js(`(()=>{for(const [id,v] of [['nm',${JSON.stringify(name)}],['pw',${JSON.stringify(PW)}]]){const e=document.getElementById(id);e.value=v;e.dispatchEvent(new Event('input',{bubbles:true}))}})()`); await a.click('Create account');
  await a.see('Your recovery code'); await a.js(`document.getElementById('rc-ok').click()`); await a.click('Continue'); await a.see('Mike');
}
// Presses the first button of the app's own box, for as long as it takes one to appear. It works like a person at the keyboard, so it's only for computers nobody is using.
export function presser(pid) {
  const [cmd, ...args] = { linux: ['sh', '-c', `w=$(xdotool search --name '^Kakueki$' | tail -1) && test -n "$w" && { xdotool windowfocus $w; xdotool key Return; }`], win32: ['powershell', '-NoProfile', '-Command', `$s=New-Object -ComObject WScript.Shell; if($s.AppActivate('Kakueki')){$s.SendKeys('{ENTER}')}else{exit 1}`], darwin: ['osascript', '-e', `tell application "System Events" to tell (first process whose unix id is ${pid}) to click button 1 of window 1`] }[process.platform];
  let on = true, n = 0, said = ''; (async () => { await wait(4000); while (on) { const c = spawn(cmd, args, { stdio: ['ignore', 'pipe', 'pipe'] }); for (const o of [c.stdout, c.stderr]) o.on('data', d => { said = (said + d).slice(-1500); }); if (await new Promise(r => { c.on('exit', r); c.on('error', e => { said += e.message; r(1); }); }) === 0) n++; await wait(1500); } })();
  return { stop: () => { on = false; }, pressed: () => n, said: () => said };
}
