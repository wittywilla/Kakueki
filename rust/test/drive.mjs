// Starts a test build of the app (the "drive" feature) and works its window. It needs nothing but Node.
import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { createServer } from 'node:net';
export const wait = ms => new Promise(r => setTimeout(r, ms));
export const freePort = () => new Promise(done => { const s = createServer(); s.listen(0, '127.0.0.1', () => { const { port } = s.address(); s.close(() => done(port)); }); });
export async function until(what, fn, ms = 30000) { const end = Date.now() + ms; let last; for (;;) { try { const v = await fn(); if (v) return v; } catch (e) { if (e.final) throw e; last = e; } if (Date.now() > end) throw new Error(`Gave up waiting for ${what}${last ? ': ' + last.message : ''}`); await wait(100); } }
export async function launch(exe, home, { voice, env = {} } = {}) {
  const port = await freePort(), kid = spawn(exe, [], { stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, KAKUEKI_TRIAL_HOME: home, KAKUEKI_TRIAL_DRIVE: port, ...(voice && { KAKUEKI_TRIAL_VOICE: voice }), ...env } }); let said = '', code = null;
  for (const s of [kid.stdout, kid.stderr]) s.on('data', d => { said = (said + d).slice(-6000); }); kid.on('exit', (c, sig) => { code = c ?? sig; }); kid.on('error', e => { said += e.message; code = 'error'; });
  const at = `http://127.0.0.1:${port}`, call = async (path, body) => fetch(at + path, { ...(body !== undefined && { method: 'POST', body }), signal: AbortSignal.timeout(130000) });
  const js = async expr => { const r = await call('/js', expr), t = await r.text(); if (!r.ok) throw new Error(t); const a = JSON.parse(t); if ('e' in a) throw new Error(a.e); return a.v; };
  await until('the window', async () => { if (code !== null) throw Object.assign(new Error(`the app stopped (${code})`), { final: true }); return await js(`location.protocol==='http:'&&document.readyState==='complete'`); }, 60000).catch(e => { kid.kill(); throw new Error(e.message + '\n' + said); });
  return {
    kid, js, said: () => said, code: () => code, notes: async () => (await (await call('/notes')).text()).split('\n').filter(Boolean),
    see: (text, ms) => until(`"${text}"`, () => js(`document.body.innerText.toLowerCase().includes(${JSON.stringify(text.toLowerCase())})`), ms),
    click: text => until(`the button "${text}"`, () => js(`(()=>{const b=[...document.querySelectorAll('button,a,summary')].find(b=>b.innerText.trim().startsWith(${JSON.stringify(text)})&&!b.disabled&&b.offsetParent);if(!b)return false;b.click();return true})()`)),
    size: async (w, h) => (await call('/size', `${w}x${h}`)).text(), shot: async file => { const b = Buffer.from(await (await call('/shot')).arrayBuffer()); if (b.length) writeFileSync(file, b); return b.length; },
    close: async () => { await call('/close', '').catch(() => {}); await until('the app to stop', () => code !== null, 20000); return code; }, kill: () => kid.kill('SIGKILL'),
  };
}
// Makes an account through the screens, as a person would.
export const PW = 'four quiet trains at dawn';
export async function signUp(a, name = 'Smoke') {
  await a.see('Create account'); await a.js(`(()=>{for(const [id,v] of [['nm',${JSON.stringify(name)}],['pw',${JSON.stringify(PW)}]]){const e=document.getElementById(id);e.value=v;e.dispatchEvent(new Event('input',{bubbles:true}))}})()`); await a.click('Create account');
  await a.see('Your recovery code'); await a.js(`document.getElementById('rc-ok').click()`); await a.click('Continue'); await a.see('Mike');
}
