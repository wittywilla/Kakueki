// Starts a test build of Kakueki Lite (the "drive" feature) and works its window. It needs nothing but Node.
import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { freePort, until, wait } from '../../test/drive.mjs';
export { freePort, until, wait };
export async function launch(exe, home) {
  const port = await freePort(), kid = spawn(exe, [], { stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, KAKUEKI_TEST_HOME: home, KAKUEKI_TEST_DRIVE: port } }); let said = '', code = null;
  for (const s of [kid.stdout, kid.stderr]) s.on('data', d => { said = (said + d).slice(-6000); }); kid.on('exit', (c, sig) => { code = c ?? sig; }); kid.on('error', e => { said += e.message; code = 'error'; });
  const call = async (path, body) => fetch(`http://127.0.0.1:${port}${path}`, { ...(body !== undefined && { method: 'POST', body }), signal: AbortSignal.timeout(60000) });
  const js = async expr => { const r = await call('/js', expr), t = await r.text(); if (!r.ok) throw new Error(t); const a = JSON.parse(t); if ('e' in a) throw new Error(a.e); return a.v; };
  await until('the window', async () => { if (code !== null) throw Object.assign(new Error(`the app stopped (${code})`), { final: true }); return await js('document.readyState==="complete"'); }, 60000).catch(e => { kid.kill(); throw new Error(e.message + '\n' + said); });
  const a = {
    js, said: () => said, code: () => code, notes: async () => (await (await call('/notes')).text()).split('\n').filter(Boolean), answer: n => call('/answer', String(n)), choose: id => call('/menu', id), menu: async () => (await (await call('/menu')).text()).split('\n'),
    see: (text, ms) => until(`"${text}"`, () => js(`document.body.innerText.toLowerCase().includes(${JSON.stringify(text.toLowerCase())})`), ms),
    click: text => until(`the button "${text}"`, () => js(`(()=>{const b=[...document.querySelectorAll('button,a,summary')].find(b=>b.innerText.trim().startsWith(${JSON.stringify(text)})&&!b.disabled&&b.offsetParent);if(!b)return false;setTimeout(()=>b.click(),200);return true})()`)).then(() => wait(250)), // later, because the next page may come before the answer does
    type: (id, text) => js(`(()=>{const e=document.getElementById(${JSON.stringify(id)});e.value=${JSON.stringify(text)};e.dispatchEvent(new Event('input',{bubbles:true}));return true})()`),
    connect: async to => { await a.type('address', to); await a.click('Connect'); }, size: async (w, h) => (await call('/size', `${w}x${h}`)).text(), theme: t => call('/theme', t), device: async s => s ? call('/device', s) : (await (await call('/device')).text()).split('\n').filter(Boolean), shot: async file => { const b = Buffer.from(await (await call('/shot')).arrayBuffer()); if (b.length) writeFileSync(file, b); return b.length; },
    close: async () => { await call('/close', '').catch(() => {}); await until('the app to stop', () => code !== null, 20000); return code; }, kill: () => kid.kill('SIGKILL'),
  };
  return a;
}
/** A real Kakueki server with an empty folder of its own, on this computer only unless it's given another address. */
export async function kakueki(data, port, host = '127.0.0.1') {
  const env = { ...process.env, PORT: port, HOST: host, DATA_DIR: data, VOICE_ENGINES: '0' }, kid = spawn(process.execPath, [fileURLToPath(new URL('../../../server/index.js', import.meta.url))], { stdio: 'ignore', env });
  await until('the Kakueki server', () => fetch(`http://${host === '0.0.0.0' ? '127.0.0.1' : host}:${port}/api/status`).then(r => r.ok), 30000); return { stop: () => new Promise(r => { kid.once('exit', r); kid.kill(); }) };
}
