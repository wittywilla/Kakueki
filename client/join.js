// Joining a server from the app that carries everything, leaving it again, and what Settings says about both. server/JOINING.md describes the whole of it.
// Everything is asked of the server before the app moves to it. Joining changes nothing on this device, so what's here is its own backup.
import './address.js';
import { h, fill, $app, api, S, flush, loadAll, go, toast, uid, saveSettings, setting } from './core.js';
import { field, val, form, strong, fresher, showCode } from './account.js';
import { passwordKey, codeKey } from './secret.js';
import { sync } from './write.js';
import { askFirst, codeScreen, controls, meet as share, openTheirs, pinField, theirs } from './parental.js';
import { mike } from './mascot.js';
const { plan, read, worst, say } = globalThis.KakuekiAddress, PLACE = 'kk-server', ABLE = / KakuekiJoin\/1/;

// The phone apps and the desktop app each have their own way to carry a request. Without one, joining isn't offered.
export const canJoin = () => !!(S.user?.inside || S.user?.desktop) && ABLE.test(navigator.userAgent);
const waiting = new Map(); let calls = 0; globalThis.kakuekiJoinReply = (id, out) => { waiting.get(id)?.(out); waiting.delete(id); };
const app = (what, more = {}) => {
  const ios = globalThis.webkit?.messageHandlers?.kakuekiJoin; if (ios) return ios.postMessage({ what, ...more });
  if (globalThis.KakuekiJoin) return new Promise(done => { const id = ++calls; waiting.set(id, done); globalThis.KakuekiJoin.post(JSON.stringify({ id, what, ...more })); });
  return what === 'call' ? api('carry', more) : Promise.resolve({});
};
const leaveFor = (to, q = {}) => { location.href = `kakueki-app:${to}` + (Object.keys(q).length ? '?' + new URLSearchParams(q) : ''); };
export const place = () => { try { return JSON.parse(localStorage.getItem(PLACE)); } catch { return null; } };
const remember = p => { try { if (p) localStorage.setItem(PLACE, JSON.stringify(p)); else localStorage.removeItem(PLACE); } catch {} };

// One server, spoken to from here. The sign-in is held only while this page is open.
function talk(url) {
  let cookie = null;
  return async (path, body) => {
    let r; try { r = await app('call', { url, method: body ? 'POST' : 'GET', path: '/api/' + path, body: body ? JSON.stringify(body) : null, cookie }); } catch { r = { failed: 'timeout' }; }
    if (r.failed) throw Object.assign(new Error(say[r.failed] || say.timeout), { lost: true }); if (r.cookie) cookie = r.cookie; let d = null; try { d = JSON.parse(r.body); } catch {}
    if (r.status >= 502 && r.status <= 504) throw Object.assign(new Error(say.asleep), { lost: true }); if (!d) throw Object.assign(new Error(say.other), { lost: true }); if (r.status >= 400) throw Object.assign(new Error(d.error || 'Something went wrong on the server. Please try again.'), { status: r.status }); return d;
  };
}
const short = url => url.replace(/^https?:\/\/|\/$/g, ''), n = (x, one, many) => `${x.toLocaleString()} ${x === 1 ? one : many}`, day = ts => new Date(ts).toLocaleDateString('en', { day: 'numeric', month: 'long', year: 'numeric' });
const any = m => !!(m.words || m.answers || m.points || m.last), list = l => (l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' and ' + l.at(-1));
const row = (label, fn, cls = '.quiet') => h('button.btn.wide' + cls, { type: 'button', onclick: fn }, label);
const screen = (mood, title, lead, ...kids) => { const at = h('h1', { tabindex: -1 }, title); fill($app(), h('main.auth.join', mike(mood, 110), at, lead && h('p.lead', lead), ...kids)); scrollTo(0, 0); at.focus({ preventScroll: true }); };
// A choice, with the reason for each. The first is the one we'd suggest.
function picker(title, name, options, chosen = options[0][0]) {
  const box = h('fieldset.jn-pick', h('legend', title), options.map(([v, label, why]) => h('label', { class: v === chosen ? 'on' : '' }, h('input', { type: 'radio', name, value: v, checked: v === chosen, onchange: () => box.querySelectorAll('label').forEach(l => l.classList.toggle('on', l.firstChild.checked)) }), h('span', h('strong', label), h('small', why)))));
  return { box, get value() { return box.querySelector('input:checked').value; } };
}
// Answers that are still on their way go in first, or they'd be left behind.
async function settled() { await flush(); await sync(); let q = []; try { q = JSON.parse(localStorage.getItem('kk-queue-' + (S.user?.name || '').toLowerCase())) || []; } catch {} if (q.length) throw new Error('Your last few answers aren\'t saved yet. Close Kakueki, open it again, and then try this.'); }

// What the owner changed, in plain words. Nothing at all if it's the course everyone has.
export function changes(c) {
  const all = k => c[k].length + (c.more?.[k] || 0), part = (k, one, many) => all(k) > 0 && h('details', h('summary', n(all(k), one, many)), h('ul.jn-list', c[k].map(s => h('li', `${s.name} `, h('span.muted', { lang: 'ja' }, s.jp))), c.more?.[k] > 0 && h('li', `and ${c.more[k]} more`)));
  const parts = [part('added', 'lesson added', 'lessons added'), part('changed', 'lesson changed', 'lessons changed'), part('off', 'lesson switched off', 'lessons switched off'), c.stories > 0 && h('p', n(c.stories, 'story or conversation added, changed or switched off', 'stories and conversations added, changed or switched off'))].filter(Boolean); return parts.length ? parts : null;
}
const LESSONS = [['server', 'The server\'s version (recommended)', 'The lessons as the owner set them up.'], ['original', 'The original version', 'The owner\'s changes are left out, and lessons they switched off are back on. You still get the lessons they added.']];

// from: 'setup' or 'settings'. Resolves to null if they change their mind. If it works, the app leaves for the server and this never resolves.
export function join({ from = 'settings' } = {}) {
  return new Promise(resolve => {
    let live = true, back = null, sending = false, ask, server, local, found, family, retry = null;
    const end = () => { if (!live) return; live = false; removeEventListener('hashchange', end); removeEventListener('keydown', key); resolve(null); };
    const key = e => { if (e.key === 'Escape' && !sending && !document.querySelector('dialog[open]')) { e.preventDefault(); (back || end)(); } };
    addEventListener('hashchange', end); addEventListener('keydown', key);
    const show = (to, ...a) => { back = to; if (live) screen(...a); };

    async function start() {
      const { camera } = await Promise.resolve(app('can')).catch(() => ({})); if (!live) return; const was = server ? server.url : '', err = h('p.err', { id: 'jn-err', role: 'alert' });
      const input = h('input.type', { id: 'jn-at', type: 'url', inputmode: 'url', value: was, autocomplete: 'off', autocapitalize: 'none', autocorrect: 'off', spellcheck: 'false', enterkeyhint: 'go', 'aria-describedby': 'jn-hint jn-err' }), goBtn = h('button.btn.main.wide', 'Connect');
      let busy = false; const look = async text => {
        if (busy) return; err.textContent = ''; const p = plan(text); if (p.problem) { err.textContent = say[p.problem]; return input.focus(); } busy = true; goBtn.disabled = true; goBtn.textContent = 'Looking…'; const why = []; let yes = null;
        for (const url of p.tries) { let r, f; try { f = await app('call', { url, method: 'GET', path: '/api/status', body: null, cookie: null }); r = read(f.failed ? f : { ...f, url: f.url || url }); } catch { r = { no: 'timeout' }; } if (!live) return; if (r.yes) { yes = { url, ...JSON.parse(f.body) }; break; } why.push(r.no); if (['cert', 'gate'].includes(r.no)) break; } // never fall back to an address that's less safe than the one that answered
        busy = false; goBtn.disabled = false; goBtn.textContent = 'Connect'; if (!yes) { err.textContent = say[worst(why)] || say.timeout; return; } server = yes; ask = talk(yes.url); meet();
      };
      show(null, 'wave', 'Connect to a server', 'Save your progress on a Kakueki server, and use it on all your devices.', h('form.panel.form', { novalidate: true, onsubmit: e => { e.preventDefault(); look(input.value); } }, h('label', { for: 'jn-at' }, 'Server address'), input, h('small', { id: 'jn-hint' }, 'Such as 192.168.1.20:4649 or https://kakueki.example.com. If it isn\'t your server, ask its owner.'), err, goBtn,
        camera && row('Scan a code', async () => { const r = await Promise.resolve(app('scan')).catch(() => ({})); if (live && r?.text) { input.value = r.text; look(r.text); } }, '')), h('p.muted', 'You don\'t need a server to use Kakueki. Without one, your progress is saved on this device.'), row('Go back', end)); if (from === 'settings') input.focus({ preventScroll: true });
    }
    const who = extra => h('div.jn-who', h('img', { src: '/favicon.svg', width: 44, height: 44, alt: '' }), h('div', h('strong', server.name || short(server.url)), server.name && h('small.jn-at', short(server.url)), extra && h('small', extra)));
    function meet() {
      const plainHttp = server.url.startsWith('http:') && h('p', 'This address starts with http, so what you send isn\'t encrypted. That\'s fine at home, on Wi-Fi you trust.');
      if (server.join !== 1) return show(start, 'think', server.join > 1 ? 'This app is out of date' : 'This is an older server', null, h('div.panel.form', who(), h('p', server.join > 1 ? 'The server is newer than this app. Update Kakueki, then connect again.' : 'You can use this server, but we can\'t copy your progress to it until its owner updates it.'), h('p', 'Your progress will stay saved on this device.'), !(server.join > 1) && plainHttp, !(server.join > 1) && row('Connect without my progress', () => open(null), '')), row('Try another address', start));
      show(start, 'happy', 'Found it!', null, h('div.panel.form', who(), plainHttp, server.needsSetup && h('p', 'Nobody has an account here yet. The first account will look after the server.'), !server.needsSetup && row('Sign in', signIn, '.main'), (server.signup || server.needsSetup) && row('Create an account', create, server.needsSetup ? '.main' : ''), !server.signup && !server.needsSetup && h('small', 'This server isn\'t taking new accounts. If you don\'t have one, ask its owner.')), row('Try another address', start));
    }
    const nameField = () => field('nm', 'Name', { autocomplete: 'username', maxlength: 40, autocapitalize: 'none' });
    const signIn = () => show(meet, 'wave', 'Sign in', server.name || short(server.url), form('Sign in', async () => { const name = val('nm').trim(), { salt } = await ask('salt', { name }); await ask('login', { name, key: await passwordKey(val('pw'), salt) }); await compare(); }, nameField(), field('pw', 'Password', { type: 'password', autocomplete: 'current-password', maxlength: 200 })), row('I forgot my password', forgot), row('Go back', meet));
    const newPw = label => field('pw', label, { type: 'password', autocomplete: 'new-password', maxlength: 200 }, '10 characters or more. Three or four unrelated words work well.');
    const create = () => show(meet, 'wave', 'Create an account', server.name || short(server.url), form('Create account', async () => { const name = val('nm').trim(), pw = val('pw'); strong(pw, name); const f = await fresher(pw); await ask('signup', { name, ...f.send }); server.needsSetup = false; if (live) { back = null; showCode(f.code, () => compare().catch(oops)); } }, nameField(), newPw('Password')), row('Go back', meet));
    const forgot = () => show(signIn, 'think', 'Back on track', 'Use your recovery code, or a reset code from the owner of this server.', form('Set new password', async () => { const name = val('nm').trim(), pw = val('pw'); strong(pw, name); const code = await codeKey(val('cd')), f = await fresher(pw); await ask('recover', { name, code, ...f.send }); if (live) { back = null; showCode(f.code, () => compare().catch(oops)); } }, nameField(), field('cd', 'Recovery or reset code', { autocomplete: 'off', autocapitalize: 'characters', spellcheck: 'false', maxlength: 40 }), newPw('New password')), row('Go back', signIn));
    // Something failed between two screens. The sign-in is still good, so the same step can be tried again.
    const oops = e => show(meet, 'think', 'That didn\'t work', e.message, h('div.panel.form', h('p', 'Nothing has changed on this device.'), row('Try again', () => compare().catch(oops), '.main')), row('Go back', meet));
    async function compare() {
      await settled(); [found, local, family] = await Promise.all([ask('join'), api('join'), theirs(ask)]); if (!live) return; if (!family.on || family.key) return decide();
      // The account has parental controls. Whoever connects a device to it needs its PIN, and the device then keeps the same controls.
      const f = pinField('PIN'); show(meet, 'conductor', 'A grown-up\'s turn', `This account on ${there()} has parental controls. Enter its PIN to connect.`, form('Continue', async () => { family = await openTheirs(ask, family, f.value); if (live) decide(); }, f.el), row('Go back', meet)); f.input.focus({ preventScroll: true });
    }
    const there = () => server.name || 'the server', There = () => server.name || 'The server';
    const tell = m => (any(m) ? [h('dd', n(m.words, 'word or character studied', 'words and characters studied')), h('dd', n(m.answers, 'question answered', 'questions answered')), m.last && h('dd.muted', 'Last studied ' + day(m.last))] : h('dd', 'No progress yet'));
    function decide() {
      const c = found.course, diff = changes(c), a = any(local.mine), b = any(found.mine), lessons = diff && c.original && picker('Which version of the lessons do you want?', 'lessons', LESSONS);
      const how = a && b && picker('Which progress do you want to use?', 'how', [['combine', 'Merge both (recommended)', `Adds this device's progress to your progress on ${there()}. If you studied a word on both, we keep the one you know better.`], ['replace', 'Only this device\'s progress', `Replaces your progress on ${there()}. We back that up first, so you can restore it later.`], ['server', `Only the progress on ${there()}`, 'Nothing is copied from this device.']]);
      const next = h('ul.jn-list', a && !b && h('li', `Your progress is copied from this device to ${there()}.`), h('li', `From then on, new progress is saved on ${there()}.`), a && h('li', 'This device also keeps its progress as it is today. It isn\'t updated while you\'re connected.'), h('li', server.url.startsWith('https:') ? 'You can still study offline. Your answers are saved to the server when you\'re back online.' : `You need to be able to reach ${there()} whenever you open Kakueki.`), h('li', 'You can disconnect at any time in Settings, and copy your progress back to this device.'), (family.on || controls()) && h('li', `Parental controls are on here and on ${there()}. Anything that's locked on one is locked on both.`));
      show(() => { ask('logout', {}).catch(() => {}); meet(); }, 'happy', a && b ? 'You have progress in two places' : 'Ready to connect', null, h('div.panel.form', who(`Kakueki ${found.version}`), h('dl.jn-two', h('div', h('dt', 'On this device'), tell(local.mine)), h('div', h('dt', `On ${there()}`), tell(found.mine))), how?.box),
        diff && h('div.panel.form', h('h2', `${There()} has customized lessons`), h('p', 'Its owner changed the course. Here\'s what\'s different:'), diff, lessons ? lessons.box : h('p', 'You\'ll get the owner\'s version.'), h('small', 'Your progress is kept even for lessons this server doesn\'t have.')),
        h('div.panel.form', h('h2', 'When you connect'), next), row('Connect', () => send(how ? how.value : a ? 'combine' : 'server', lessons ? lessons.value : 'server'), '.main'), row('Go back', () => back()));
    }
    async function send(how, lessons) {
      sending = true; show(null, 'conductor', 'Connecting…', how === 'server' ? 'This usually takes a few seconds.' : `Copying your progress to ${there()}. Keep Kakueki open.`);
      try {
        // The same number is used for every try, so a server that heard us the first time doesn't do it again.
        retry ??= { id: uid() + uid(), how, lessons, era: found.era }; if (how !== 'server') { await settled(); retry.file ??= JSON.stringify(await api('export')); await ask('join', { id: retry.id, how, lessons, era: retry.era, file: retry.file }); }
        else if (found.course.original) await ask('join', { id: retry.id, how: 'combine', lessons, era: retry.era, file: EMPTY });
        const { code } = await share(ask, family); if (code) { await new Promise(next => { const page = h('main.auth.join'); fill($app(), page); codeScreen(page, code, next); }); screen('conductor', 'Connecting…', 'This usually takes a few seconds.'); }
        const { ticket } = await ask('join/ticket', {}); ask('logout', {}).catch(() => {}); sending = false; open(ticket);
      } catch (e) {
        sending = false; const again = () => send(how, lessons);
        show(() => { retry = null; decide(); }, 'think', 'We couldn\'t connect', e.message, h('div.panel.form', h('p', e.lost ? `Your progress is still saved on this device. We lost the connection to ${there()}, so we can't tell if it was copied there. It's safe to try again. Nothing is counted twice.` : `Your progress is still saved on this device, and your progress on ${there()} hasn't changed.`), row('Try again', again, '.main')), row('Go back', () => { retry = null; decide(); }), row(from === 'setup' ? 'Use everything on this device' : 'Cancel', end));
      }
    }
    function open(ticket) {
      if (!live) return; live = false; removeEventListener('hashchange', end); removeEventListener('keydown', key); remember({ url: server.url, name: server.name || '', on: Date.now() });
      screen('cheer', 'Connected!', `Opening ${server.name || short(server.url)}…`); leaveFor('open', ticket ? { url: server.url, ticket } : { url: server.url });
    }
    start();
  });
}
const EMPTY = JSON.stringify({ app: 'Kakueki', format: 1, settings: {}, cards: [], reviews: [], journeys: [], exams: [], scenes: {}, writing: [], wallet: [] });

// #/connect, and the way back from a server: #/connect/leave/<ticket> and #/connect/change/<ticket>.
export async function connectPage(what, ticket) {
  if (!canJoin()) return go('#/settings'); if (what !== 'leave' && what !== 'change') { if (!await askFirst('server')) return /^#\/connect/.test(location.hash) && go('#/settings'); if (await join({ from: 'settings' }) === null && /^#\/connect/.test(location.hash)) go('#/settings'); return; }
  const at = place(), change = what === 'change', name = at?.name || (at ? short(at.url) : 'the server'), hash = '#/connect/' + what, here = () => location.hash === hash, ask = at && talk(at.url); history.replaceState(null, '', hash); // the ticket doesn't stay in the address
  const stay = row('Stay connected', () => (at ? leaveFor('open', { url: at.url }) : go('#/'))), id = uid() + uid(); let back = null, why = '', fam = { on: false };
  const gone = async () => { ask?.('logout', {}).catch(() => {}); remember(null); leaveFor('left'); S.content = null; await loadAll(); dispatchEvent(new Event('kk-line')); if (change) go('#/connect'); else if (fam.on && !controls()) go('#/parents/left'); else { go('#/'); toast('Disconnected. Your progress is now saved on this device.'); } };
  const bring = async () => { await settled(); back ??= JSON.stringify(await ask('export')); await api('join', { id, how: 'combine', file: back }); };
  screen('think', 'Just a moment…', 'Checking your progress.'); let mine = null;
  try { if (!ask || !/^[0-9a-f]{64}$/.test(ticket || '')) throw new Error('Choose "Stay connected", then try again from Settings.'); await ask('join/arrive', { ticket }); mine = (await ask('join')).mine; fam = await theirs(ask); } catch (e) { why = e.message; } if (!here()) return;
  // The PIN was given on the server's own page, and the ticket says so. Otherwise this device asks for its own.
  if (!(fam.on && fam.open > 0) && !await askFirst('server')) return screen('wave', 'Ask a grown-up', 'Disconnecting from the server needs the parental controls PIN.', stay); if (!here()) return;
  const title = change ? 'Change server' : `Disconnect from ${name}?`, keep = h('p', `Your account and your progress on ${name} aren't deleted. You can connect again later.`), old = at?.on ? `the progress it had on ${day(at.on)}, when you connected` : 'the progress it had before you connected';
  if (!mine) return screen('think', title, null, h('div.panel.form', h('p', h('strong', `We can't copy your progress from ${name} right now.`)), h('p', why), h('p', `If you disconnect anyway, this device goes back to ${old}. Anything newer stays on ${name}.`), keep, form('Disconnect without copying', gone)), stay);
  const choice = picker(`Copy your progress from ${name} to this device?`, 'bring', [['yes', 'Yes, copy it (recommended)', `Adds ${n(mine.words, 'word or character', 'words and characters')} and ${n(mine.answers, 'answer', 'answers')} to what's saved on this device. Nothing is counted twice.`], ['no', 'No, don\'t copy it', `This device goes back to ${old}.`]]);
  const act = form(change ? 'Disconnect and choose another' : 'Disconnect', async () => { if (choice.value === 'yes') try { await bring(); } catch (e) { throw new Error(`${e.message} You're still connected to ${name}, and nothing has changed.`); } await gone(); }, h('p', 'After this, new progress is saved on this device.'), choice.box, keep);
  screen('wave', title, null, act, stay);
}

// On a server, when the app has just brought someone here. Only the app's own links are trusted: anyone could make one for a browser.
export async function arrive() {
  const ticket = /^#\/arrive\/([0-9a-f]{64})$/.exec(location.hash)?.[1]; history.replaceState(null, '', '#/'); if (!ticket || !ABLE.test(navigator.userAgent)) return;
  try { const { name } = await api('join/arrive', { ticket }); setTimeout(() => toast(`Connected. You're signed in as ${name}.`), 600); } catch (e) { setTimeout(() => toast(e.status ? e.message : 'We couldn\'t reach the server to sign you in.'), 600); }
}

// ---- Settings ----
// Backups are made before progress is merged, replaced or restored. They're kept on whichever side this page belongs to.
const WHEN = { combine: 'Before merging', replace: 'Before replacing' };
function backups(list, where) {
  const put = (k, at) => async e => { const b = e.currentTarget; if (!confirm(`Restore the backup from ${at}? It replaces your current progress on ${where}. We'll back that up first, so you can undo this.`)) return; if (!await askFirst('restore')) return; b.disabled = true; try { await settled(); await api('join', { id: uid() + uid(), how: 'replace', file: JSON.stringify(await api('join/kept?id=' + encodeURIComponent(k.id))) }); S.content = null; await loadAll(); dispatchEvent(new Event('kk-line')); go('#/'); toast('Backup restored.'); } catch (x) { b.disabled = false; toast(x.message); } };
  return list.length > 0 && h('details', h('summary', 'Progress backups'), h('p.muted', `Made automatically before your progress on ${where} was merged or replaced. We keep the last three.`), h('ul.jn-copies', list.map(k => { const at = new Date(k.ts).toLocaleString('en', { dateStyle: 'medium', timeStyle: 'short' }); return h('li', h('span', h('strong', at), h('br'), h('small', WHEN[k.how])), h('button.btn', { type: 'button', 'data-lock-hint': 'restore', 'aria-label': `Restore the backup from ${at}`, onclick: put(k, at) }, 'Restore')); })));
}
// The part of Settings about servers: on this device before connecting, and on the server afterwards.
export function connectPanel() {
  const inside = S.user.inside || S.user.desktop, more = h('div.form'), name = h('strong', location.host), version = h('small'), inApp = ABLE.test(navigator.userAgent), phone = / KakuekiClient\//.test(navigator.userAgent); if (!(inside ? canJoin() : inApp || phone)) return null;
  const body = inside ? [h('p', 'Your progress is saved on this device. If you connect to a Kakueki server, it\'s saved there instead, and you can use it on all your devices.'), h('a.btn', { href: '#/connect', 'data-lock': 'server' }, 'Connect to a server'), h('small', 'We\'ll offer to copy your progress to the server. You can disconnect at any time.')]
    : [h('p.jn-at', 'Connected to ', name, h('br'), version), h('p', 'Your progress is saved on this server.'), h('p.muted', isSecureContext ? 'You can still study offline. Your answers are saved to the server when you\'re back online. Tests, and lines you haven\'t heard yet, need a connection.' : 'You need to be able to reach the server when you open Kakueki. If you lose the connection while you\'re studying, your answers wait on this device until it\'s back.'),
      h('p.muted', 'If the owner changes the lessons, you\'ll see the new version the next time you open Kakueki. You keep your progress, even for lessons they remove.'), more,
      inApp ? [h('button.btn', { type: 'button', 'data-lock': 'server', onclick: e => away(e.currentTarget, 'change') }, 'Change server'), h('button.btn', { type: 'button', 'data-lock': 'server', onclick: e => away(e.currentTarget, 'leave') }, 'Disconnect'), h('small', 'Before you disconnect, you can copy your progress to this device.')] : h('a.btn', { href: 'kakueki-app:server' }, 'Change server')];
  if (inside || inApp) api('join').then(j => { if (!inside) { if (j.name) name.textContent = j.name; version.textContent = (j.name ? location.host + ', ' : '') + 'Kakueki ' + j.version; } fill(more, j.course && !inside && lessons(j.course), backups(j.kept, inside ? 'this device' : j.name || 'this server')); }).catch(() => {});
  return h('div.panel.form', h('h2', inside ? 'Connect to a server' : 'Server'), body, inside && more);
}
const locky = p => { p.box.dataset.lock = 'level'; return p; };
function lessons(c) {
  const diff = changes(c); if (!diff) return null;
  const pick = c.original && locky(picker('Which version of the lessons do you want?', 'lessons', LESSONS, setting('lessons') === 'original' ? 'original' : 'server')); pick?.box.addEventListener('change', async () => { await saveSettings({ lessons: pick.value }); S.content = null; try { await loadAll(); dispatchEvent(new Event('kk-line')); toast(pick.value === 'original' ? 'You now have the original lessons.' : 'You now have the server\'s lessons.'); } catch (e) { toast(e.message); } });
  return [h('h3', 'This server\'s customized lessons'), diff, pick?.box];
}
async function away(b, to) {
  b.disabled = true; let ticket = ''; try { await settled(); ticket = (await api('join/ticket', { to })).ticket; } catch (e) { if (e.status || !/fetch|load|network/i.test(e.message)) { b.disabled = false; return toast(e.message); } } // without a connection, the next screen explains
  leaveFor('inside', { to, ...(ticket && { ticket }) }); b.disabled = false;
}
