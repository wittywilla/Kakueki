// Starts a packaged app and works it through Chromium's own debugging port. It needs nothing but Node.
import { spawn } from 'node:child_process';
import { createServer } from 'node:net';
export const wait = ms => new Promise(r => setTimeout(r, ms));
export const freePort = () => new Promise(done => { const s = createServer(); s.listen(0, '127.0.0.1', () => { const { port } = s.address(); s.close(() => done(port)); }); });
export async function until(what, fn, ms = 60000) { const end = Date.now() + ms; let last; for (;;) { try { const v = await fn(); if (v) return v; } catch (e) { last = e; } if (Date.now() > end) throw new Error(`Gave up waiting for ${what}${last ? ': ' + last.message : ''}`); await wait(200); } }
// Always silent, and with a pretend microphone, so a test never makes a sound or listens to anyone.
const QUIET = ['--mute-audio', '--use-fake-device-for-media-stream'];
export async function launch(exe, args = [], env = {}) {
  const port = await freePort(), kid = spawn(exe, [...QUIET, `--remote-debugging-port=${port}`, ...args], { stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, ...env } }); let said = '', code = null; for (const s of [kid.stdout, kid.stderr]) s.on('data', d => { said = (said + d).slice(-6000); }); kid.on('exit', (c, sig) => { code = c ?? sig; }); kid.on('error', e => { said += e.message; code = 'error'; });
  const pages = async () => (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).filter(t => t.type === 'page');
  const page = await until('the window', async () => { if (code !== null) throw Object.assign(new Error(`the app stopped (${code}): ${said}`)); return (await pages()).find(t => /^https?:/.test(t.url)); }, 120000).catch(e => { kid.kill(); throw new Error(e.message + '\n' + said); });
  const ws = new WebSocket(page.webSocketDebuggerUrl), jobs = new Map(); let n = 0; await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = () => no(new Error('The debugging port closed.')); });
  ws.onmessage = m => { const d = JSON.parse(m.data), j = jobs.get(d.id); if (!j) return; jobs.delete(d.id); d.error ? j.no(new Error(d.error.message)) : j.ok(d.result); }; ws.onclose = () => { for (const j of jobs.values()) j.no(new Error('The window closed.')); jobs.clear(); };
  const send = (method, params = {}) => new Promise((ok, no) => { const id = ++n; jobs.set(id, { ok, no }); ws.send(JSON.stringify({ id, method, params })); });
  const js = async code => { const r = await send('Runtime.evaluate', { expression: code, awaitPromise: true, returnByValue: true, userGesture: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result.value; };
  return {
    kid, js, send, pages, said: () => said, code: () => code,
    see: (text, ms) => until(`"${text}"`, () => js(`document.body.innerText.toLowerCase().includes(${JSON.stringify(text.toLowerCase())})`), ms),
    click: text => until(`the button "${text}"`, () => js(`(()=>{const b=[...document.querySelectorAll('button,a,summary')].find(b=>b.innerText.trim().startsWith(${JSON.stringify(text)})&&!b.disabled&&b.offsetParent);if(!b)return false;b.click();return true})()`)),
    shot: async file => (await import('node:fs')).writeFileSync(file, Buffer.from((await send('Page.captureScreenshot', { format: 'png' })).data, 'base64')),
    // Closes the window the way a person would. The app should then stop by itself, server and all.
    close: async () => { js('setTimeout(() => window.close(), 50); 1').catch(() => {}); await until('the app to stop', () => code !== null, 90000); ws.close(); return code; },
    kill: () => { try { ws.close(); } catch {} kid.kill('SIGKILL'); },
  };
}
