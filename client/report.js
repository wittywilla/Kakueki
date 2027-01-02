// "Report a problem", on every screen. One small button goes into the top of whatever is open, so new lessons, games and pages have it without doing anything.
// People see everything that's sent, who will read it, and whether it will be public, before they send it. client/where.js says where they are, client/reporting.js has the rules, and client/outbox.js keeps reports until they arrive.
import { hold } from './hold.js';
import { h, add, fill, api, S, $app, toast, copyText, muted, setting, uid, go } from './core.js';
import { whereAmI, clockRuns, unanswered } from './where.js';
import { KINDS, kindOf, PLACE, TECHS, MOST, WHY, areaName, spotName, clean, check, hide, issueLink, isPrivate, needsWords, V } from './reporting.js';
import { createOutbox } from './outbox.js';
import { RELAY } from './relay.js';
import { linked, ask as askServer } from './sync.js';
import { controls, askFirst } from './parental.js';
import { mike } from './mascot.js';
import { snap, shrink } from './snap.js';
import { T, plain, raw, onlyJa } from './report-ja.js';

// ---- what happened lately. It stays in memory, and only goes anywhere inside a report ----
const lines = [], stamp = () => new Date().toISOString().slice(11, 19);
const names = () => { const l = linked(), host = u => { try { return new URL(u).host; } catch { return ''; } }; return [S.user?.name, l?.name, l && host(l.url), l?.user, /^(localhost|127\.|\[)/.test(location.host) ? '' : location.hostname].filter(Boolean); };
export const note = t => { lines.push(`${stamp()} ${hide(t, names()).slice(0, MOST.error)}`); lines.splice(0, lines.length - MOST.errors); };
const place = u => { try { return new URL(u).pathname; } catch { return ''; } };
addEventListener('error', e => { if (e.message) note(`${e.message} (${place(e.filename)}:${e.lineno})`); });
addEventListener('unhandledrejection', e => note(e.reason?.message || e.reason));
addEventListener('kk-api', e => note(`The server turned down ${e.detail}`));

// ---- this device, in words ----
const UA = navigator.userAgent, match = list => { for (const [re, n] of list) { const m = re.exec(UA); if (m) return n + (m[1] ? ' ' + m[1].replace(/_/g, '.') : ''); } return 'Unknown'; };
const touchMac = /Mac OS X/.test(UA) && navigator.maxTouchPoints > 1, system = () => (touchMac ? 'iPadOS' : match([[/Android (\d+)/, 'Android'], [/iPhone OS ([\d_]+)/, 'iOS'], [/iPad; CPU OS ([\d_]+)/, 'iPadOS'], [/Windows NT/, 'Windows'], [/CrOS/, 'ChromeOS'], [/Mac OS X/, 'macOS'], [/Linux/, 'Linux']]));
const browser = () => match([[/Edg\w*\/(\d+)/, 'Edge'], [/OPR\/(\d+)/, 'Opera'], [/SamsungBrowser\/([\d.]+)/, 'Samsung Internet'], [/Firefox\/(\d+)/, 'Firefox'], [/FxiOS\/(\d+)/, 'Firefox'], [/Chrom\w*\/(\d+)/, 'Chrome'], [/Version\/([\d.]+).*Safari/, 'Safari'], [/AppleWebKit/, 'WebKit']]);
const is = q => matchMedia(q).matches; let version = ''; const learn = async () => { if (!version) try { version = (await api('status')).version || ''; } catch {} };
const device = () => ({
  version, edition: S.user?.inside ? 'Kakueki, everything on the device' : S.user?.desktop ? 'Kakueki for computers' : / KakuekiClient\//.test(UA) ? 'Kakueki Lite' : 'Browser', system: system(), browser: browser(), screen: `${innerWidth} x ${innerHeight}, ${devicePixelRatio}x${is('(display-mode: standalone)') ? ', installed' : ''}`,
  theme: `${is('(prefers-color-scheme: dark)') ? 'Dark' : 'Light'} device, ${setting('theme')} in Kakueki`, language: navigator.language, motion: is('(prefers-reduced-motion: reduce)') ? 'Reduced' : 'Normal', text: getComputedStyle(document.documentElement).fontSize, sound: muted() ? 'Off' : 'On', help: `Furigana ${setting('furigana')}, romaji ${setting('romaji') ? 'on' : 'off'}, typing ${setting('typing')}`, online: navigator.onLine ? 'Connected' : 'Offline', server: linked() ? 'Connected to one' : S.user && !S.user.inside && !S.user.desktop ? 'On one' : 'None', errors: [...lines],
});

// ---- who it goes to ----
// Someone with a server writes to its owner, and can choose Kakueki's developer. Without one, or as the owner, it's the developer. An account with parental controls never chooses.
function who() {
  const l = linked(), u = S.user, apart = !u || u.inside || (u.desktop && u.owner), server = !!l || !apart, child = !!controls();
  return { owner: l ? l.url : server ? 'here' : null, called: l?.name || '', child, dev: !!RELAY, to: server && (child || l || !u.owner) ? (child ? ['owner'] : ['owner', 'dev']) : ['dev'] };
}
let passOn = false; // this server sends reports about things that don't work on to GitHub by itself. It says so itself (GET /api/reports/mine).
const ask = (path, body) => (linked() ? askServer(path, body) : api(path, body));
async function post(e) {
  // Parental controls may only be on this device, so the server is told that this one stays with its owner. They may also have been turned on while it waited.
  if (e.to === 'owner') return ask('report', { ...e.r, ...(controls() && { ownerOnly: true }) });
  const r = await fetch(RELAY, { method: 'POST', credentials: 'omit', referrerPolicy: 'no-referrer', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...e.r, picture: undefined }) }), d = await r.json().catch(() => ({})); if (!r.ok) throw Object.assign(new Error(d.error || ''), { status: r.status, data: d }); return d;
}
const key = () => 'kk-reports-' + (S.user?.name || '').toLowerCase();
const box = createOutbox({ post, where: who, changed: () => { mark(); dispatchEvent(new Event('kk-reports')); }, store: { get: () => { try { return JSON.parse(localStorage.getItem(key())); } catch { return null; } }, set: l => { try { localStorage.setItem(key(), JSON.stringify(l)); return true; } catch { return false; } } } });
let timer = 0; const later = () => { clearTimeout(timer); const ms = box.due(); if (ms !== null) timer = setTimeout(go1, Math.max(1000, ms)); }, go1 = async force => { if (navigator.onLine !== false || force) await box.flush(force === true); later(); };
async function news() { if (!S.user || who().owner === null || !box.list().some(e => e.to === 'owner' && e.state === 'sent')) return; try { const d = await ask('reports/mine'); passOn = !!d.passOn; if (box.heard(d.reports)) toast('There\'s an answer to one of your reports.'); } catch {} }
async function rules() { try { const d = await ask('reports/mine'); passOn = !!d.passOn; } catch {} }
addEventListener('online', () => { box.list().forEach(e => e.why === 'offline' && box.put(e.id, { next: 0 })); setTimeout(go1, 800); }); document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && go1());
let begun = null; addEventListener('kk-state', () => { if (begun === key()) return; begun = key(); setTimeout(() => { go1(); news(); learn(); }, 1500); });

let words = null; const needWords = async () => { try { words ??= await (await fetch('/kind-words.json')).json(); } catch {} return words; };

// ---- the button ----
const ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 4h14a2.500 2.500 0 0 1 2.500 2.500v8A2.500 2.500 0 0 1 19 17h-6l-5 4v-4H5a2.500 2.500 0 0 1-2.500-2.500v-8A2.500 2.500 0 0 1 5 4z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M12 7.500v3.500" stroke="currentColor" stroke-width="2.400" stroke-linecap="round"/><circle cx="12" cy="13.800" r="1.350" fill="currentColor"/></svg>';
const pic = () => { const s = h('span.rp-ic', { 'aria-hidden': 'true' }); s.innerHTML = ICON; return s; };
const button = (kind, sheet) => h('button.kk-report.' + kind, { type: 'button', title: kind === 'foot' ? null : 'Report a problem', 'aria-label': kind === 'foot' ? null : 'Report a problem', 'aria-haspopup': 'dialog', onclick: e => { e.stopPropagation(); reportIssue({ sheet, back: e.currentTarget }); } }, pic(), kind.startsWith('atop') ? h('span', { 'aria-hidden': 'true' }, 'Report') : kind === 'foot' && 'Report a problem');
const HEADS = 'header.phead,header.top', CARD = 'dialog.sheet:not(.pinbox):not(.rp)';
export function place1() {
  const app = $app(); if (!app) return;
  for (const head of app.querySelectorAll(HEADS)) if (!head.querySelector('.kk-report')) { const top = head.classList.contains('top'), b = button(top ? 'atop' + (location.pathname.endsWith('server.html') ? '.lean' : '') : 'play'), last = head.lastElementChild; top && last ? last.before(b) : head.append(b); }
  // A screen without a bar at the top, such as signing in or a test's results, has it at the end of the page.
  const main = app.querySelector('main'), has = app.querySelector('.kk-report:not(.foot)'), foot = app.querySelector('.kk-report.foot'); if (main && !has && !foot && !app.querySelector('.boot')) main.append(button('foot')); else if (has && foot) foot.remove();
  // A card about one word or stroke can be wrong too. Forms aren't cards.
  const d = document.querySelector('#sheet-root ' + CARD); if (d && !d.querySelector('.kk-report,form') && d.querySelector('[lang=ja]')) { d.dataset.kkWord = '1'; const close = d.querySelector('.sheet-in>.btn:last-child'), b = button('foot', d); close ? close.before(b) : d.append(b); }
  mark();
}
function mark() { const n = box.news() + box.list().filter(e => ['draft', 'failed'].includes(e.state)).length; for (const b of document.querySelectorAll('.kk-report:not(.foot)')) { b.classList.toggle('rp-new', n > 0); b.setAttribute('aria-label', n ? `Report a problem. ${n} of your reports ${n === 1 ? 'needs' : 'need'} a look` : 'Report a problem'); } }
let soon = false; const look = () => { if (soon) return; soon = true; queueMicrotask(() => { soon = false; place1(); }); };
if (document.body) { const o = new MutationObserver(look); for (const e of [$app(), document.getElementById('sheet-root')]) if (e) o.observe(e, { childList: true, subtree: true }); look(); }

// ---- the form ----
const PICS = { wrong: 'M5 6l6 6M11 6l-6 6M13 18l3 3 6-7', confusing: 'M8 8a4 4 0 1 1 5.500 3.700C12.300 12.300 12 13 12 14.500M12 18.500v.1', broken: 'M13 3L5 13h6l-1 8 9-11h-6z', sound: 'M4 9v6h4l5 4V5L8 9zM17 9a4.500 4.500 0 0 1 0 6', picture: 'M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4M15.500 9v.1', access: 'M2 12s4-6.500 10-6.500S22 12 22 12s-4 6.500-10 6.500S2 12 2 12zM12 9.500a2.500 2.500 0 1 0 .1 0', english: 'M5 19L10.500 5h1L17 19M7 14.500h8M19 9v10', offensive: 'M12 3l9 16H3zM12 9v5M12 16.600v.1', idea: 'M9 17c0-3-3-4-3-7.500a6 6 0 0 1 12 0c0 3.500-3 4.500-3 7.500zM9.500 20.500h5', other: 'M6 12v.1M12 12v.1M18 12v.1' };
const small = k => { const s = h('span.rp-kic', { 'aria-hidden': 'true' }); s.innerHTML = `<svg viewBox="0 0 24 24"><path d="${PICS[k]}" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round"/></svg>`; return s; };
const said = (o, N) => Object.entries(N).filter(([k]) => o[k] !== undefined && o[k] !== '' && (!Array.isArray(o[k]) || o[k].length)).map(([k, n]) => `${n}: ${Array.isArray(o[k]) ? '\n  ' + o[k].join('\n  ') : k === 'area' ? areaName(o[k]) : k === 'screen' && N === PLACE ? '\n  ' + o[k].replace(/\n/g, '\n  ') : o[k]}`).join('\n');
const ownerOf = w => (w.called ? raw('the owner of {who}', { who: w.called }) : raw('the owner of this server')), DEV = 'Kakueki\'s developer';
// A message at the bottom can have readings too.
const tell = (...t) => { toast(''); fill(document.getElementById('toast'), t); };
const left = { text: '', at: '' }; // what someone wrote and then closed, for when they open it again in the same place
let opened = null;
// A test's clock can stop for this long in all, however often the form is opened, so it can't be used to get time to think.
const STOPS = 180000, stopped = new WeakMap();

// from: one that's waiting in the list, to finish or to change.
export async function reportIssue({ sheet = null, from = null, back = document.activeElement } = {}) {
  if (opened) return; const player = $app()?.querySelector('.player'), timed = !from && !!player && ['test', 'express'].includes(whereAmI().area), spare = timed ? STOPS - (stopped.get(player) || 0) : Infinity, runs = clockRuns() || spare < 1000, release = runs || from ? () => {} : hold(), since = Date.now(); // Safari doesn't focus a button that's pressed, so the button says it's the one to go back to.
  const at = clean({ place: from ? from.r.place : whereAmI({ sheet }), tech: from ? from.r.tech : device() }), nm = names(); for (const k of Object.keys(at.place)) at.place[k] = k === 'area' ? at.place[k] : hide(at.place[k], nm);
  const secret = !from && unanswered() && !!at.place.item, w = who(), spot = spotName({ place: at.place }), id = from?.id || uid(), made = from?.made || Date.now(), on = { screen: true, answer: true, tech: true, errors: true }, test = ['test', 'script-test', 'express', 'placement'].includes(at.place.area);
  let kind = from?.r.draft ? '' : from?.r.kind || '', detail = from?.r.detail || null, to = from && w.to.includes(from.to) ? from.to : w.to[0], quotes = from?.r.quotes || [], picture = from?.r.picture || null, sent = false;
  const owner = () => T(w.called ? 'the owner of {who}' : 'the owner of this server', { who: w.called });
  const build = () => { const p = { ...at.place }, t = { ...at.tech }; if (!on.screen) delete p.screen; if (!on.answer) { delete p.given; delete p.want; } if (!on.errors) delete t.errors; return clean({ v: V, id, made, kind: kind || 'other', detail, text: text.value, quotes, place: p, tech: on.tech ? t : on.errors && t.errors ? { errors: t.errors } : {}, picture: to === 'owner' ? picture : null, ownerOnly: w.child && to === 'owner' }, { picture: to === 'owner' }); };

  const title = h('h2', { id: 'rp-h', tabindex: -1 }, T('Report a problem')), err = h('div.rp-err', { role: 'alert' }), rest = h('div.rp-rest', { hidden: !kind }), more = h('div.rp-more'), target = h('div.rp-to'), all = h('pre.logbox', { tabindex: 0, 'aria-label': plain('Everything that\'s sent') }), sendBox = h('div.rp-send'), shot = h('div.rp-shot');
  const text = h('textarea.type', { id: 'rp-text', rows: 3, maxlength: MOST.text, 'aria-describedby': 'rp-rules', oninput: () => { left.text = text.value; left.at = spot; if (err.childNodes.length) fill(err); text.removeAttribute('aria-invalid'); paint(); } }); text.value = from ? from.r.text : left.at === spot ? left.text : '';
  const kinds = h('div.rp-kinds', { role: 'radiogroup', 'aria-labelledby': 'rp-what' }, KINDS.map(([k, t]) => h('label.rp-kind', h('input', { type: 'radio', name: 'rp-kind', value: k, checked: kind === k, onchange: () => { kind = k; detail = null; lit(); rest.hidden = false; fill(err); follow(); paint(); }, onclick: e => e.detail > 0 && few(true) }), small(k), h('span', T(t)))), h('button.btn.quiet.rp-change', { type: 'button', onclick: () => { few(false); kinds.querySelector('input:checked')?.focus(); } }, T('Change')));
  // Once one is chosen with a press, the others make room for what comes next. With a keyboard they stay, because the arrow keys choose as they move.
  const few = on => { kinds.classList.toggle('one', on); if (on) d.scrollTop = 0; };
  const lit = () => kinds.querySelectorAll('.rp-kind').forEach(l => l.classList.toggle('on', l.querySelector('input').checked));
  function follow() {
    const list = kindOf(kind)[3].filter(([d]) => d !== 'mine' || at.place.given); fill(more, list.length > 0 && h('div.rp-chips', { role: 'group', 'aria-label': plain('Which fits best? You can skip this.') }, list.map(([d, t]) => h('button.rp-chip', { type: 'button', 'aria-pressed': String(detail === d), onclick: e => { detail = detail === d ? null : d; more.querySelectorAll('.rp-chip').forEach(b => b.setAttribute('aria-pressed', String(b === e.currentTarget && !!detail))); paint(); } }, T(t)))), list.length > 0 && at.place.given && kind === 'wrong' && h('p.rp-given', T('Your answer: '), h('b', at.place.given)));
    fill(document.getElementById('rp-label'), T(['idea', 'other'].includes(kind) ? 'Tell us about it' : 'Anything to add? (optional)'));
  }
  const link = () => issueLink(build(), words), github = () => to === 'dev' && !RELAY && !w.child;
  function paint() {
    const r = build(); all.textContent = [said(secret ? { ...r.place, item: 'the one this question is about. It would give the answer away, so you\'ll see it once you\'ve answered' } : r.place, PLACE), said(r.tech, TECHS), r.picture ? 'Picture: the one shown above' : '', r.ownerOnly ? 'Never passed on by itself: yes' : ''].filter(Boolean).join('\n\n') || 'Only what you chose and wrote.';
    const public1 = to === 'dev', passes = to === 'owner' && passOn && !w.child && ['broken', 'sound', 'picture', 'access'].includes(r.kind);
    fill(target, h('fieldset.rp-who', h('legend', T('Who reads it')), w.to.length > 1 ? w.to.map(t => h('label', h('input', { type: 'radio', name: 'rp-to', value: t, checked: to === t, onchange: () => { to = t; paint(); document.querySelector(`.rp [name=rp-to][value=${t}]`)?.focus(); } }), h('span', h('strong', t === 'owner' ? cap(owner()) : T(DEV)), h('small', T(t === 'owner' ? 'Best for most things. They\'ll see your name.' : 'For a problem in Kakueki itself. Your name isn\'t sent.'))))) : h('p', h('strong', to === 'owner' ? cap(owner()) : T(DEV)), h('small', T(to === 'owner' ? 'They\'ll see your name.' : 'Your name isn\'t sent.')))),
      h('p.rp-pub', { 'data-public': public1 || passes ? '' : null }, h('strong', T(public1 || passes ? 'This will be public. ' : 'This is private. ')), public1 ? T(w.child ? 'A grown-up has to send it. If they do, anyone can read it on GitHub.' : 'Anyone can read it on GitHub.') : passes ? T('Only {who} sees your name, but this server also posts reports like this on GitHub, where anyone can read them.', { who: ownerOf(w) }) : [T('The owner can pass it on to Kakueki\'s developer, without your name. It would then be public.'), w.child && [' ', T('The owner can\'t see anything you don\'t send.')]]));
    fill(shot, to === 'owner' ? picture ? [h('img', { src: picture, alt: plain('The picture that will be sent') }), h('button.btn.quiet', { type: 'button', onclick: () => { picture = null; paint(); } }, T('Remove the picture'))] : [!from && h('button.btn', { type: 'button', onclick: take }, T('Add a picture of this screen')), h('button.btn.quiet', { type: 'button', onclick: () => file.click() }, T('Choose a picture')), file] : h('small', T(github() ? 'GitHub doesn\'t let apps send pictures. You can add one on its page.' : 'Pictures can\'t go with a public report.')));
    const label = T(w.child && public1 ? 'Save for a grown-up' : github() ? 'Open GitHub to post it' : 'Send'); fill(sendBox, h('p.rp-sum', h('b', T(public1 || passes ? 'Public' : 'Private')), ' · ', w.child && public1 ? T('waits for a grown-up') : T('to {who}', { who: to === 'owner' ? ownerOf(w) : raw(DEV) })), github() && kind ? h('a.btn.main.wide', { href: '#', target: '_blank', rel: 'noopener', 'data-lock': null, onclick: openGitHub }, label) : h('button.btn.main.wide', { type: 'submit', disabled: !kind }, label), github() && h('small', T('GitHub opens with everything filled in, and you press its button. It needs a free GitHub account.')), test && !from && h('button.btn.quiet.wide', { type: 'button', onclick: keep }, T('Save it and finish after the test')));
  }
  const file = h('input', { type: 'file', accept: 'image/*', hidden: true, onchange: async () => { const [f] = file.files; file.value = ''; if (!f) return; const u = await new Promise(ok => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = () => ok(''); r.readAsDataURL(f); }); try { picture = await shrink(u); paint(); } catch (e) { say(e.message); } } });
  async function take(e) { const b = e.currentTarget; b.disabled = true; fill(b, T('Just a moment…')); try { picture = await snap(); } catch { say(T('This browser can\'t make the picture. Take a screenshot, then press Choose a picture.')); } paint(); }
  const say = t => fill(err, h('p', t));
  // Every rule that isn't met is named, with what to do. What they wrote is never changed for them.
  function fits(list) {
    const r = build(); if (needsWords(r)) { say(T('Write a few words first, so there\'s something to go on.')); text.focus(); return false; }
    const found = list || (words ? check(r.text, words, { quotes, screen: r.place.screen }) : []); if (!found.length) return true;
    text.setAttribute('aria-invalid', 'true'); const seen = [...new Map(found.map(f => [f.text, f])).values()];
    fill(err, h('p', h('strong', T('One small change, and it can go.')), ' ', T('Everything you wrote is still here.')), h('ul', seen.map(f => h('li', h('span', onlyJa() ? `「${f.text}」` : `"${f.text}" `, T(WHY[f.why]), onlyJa() ? '' : '. ', T(isPrivate(f.why) ? 'Please take it out, to keep people safe.' : 'Please say it another way.')), !isPrivate(f.why) && h('button.btn.quiet', { type: 'button', onclick: () => { quotes = [...quotes, f.text]; fits(); paint(); } }, T('It\'s a quote from Kakueki'))))));
    err.scrollIntoView({ block: 'nearest' }); return false;
  }
  const stored = a => { if (a.ok) return true; say(a.why === 'full' ? T('There are already {n} reports waiting here. Send or delete some first, in Settings > Your reports.', { n: MOST.waiting }) : T('There isn\'t enough room on this device to keep this.')); return false; };
  function done(msg, more) { sent = true; left.text = ''; close(); tell(msg, more && [' ', more]); later(); }
  function keep() { const r = { ...build(), draft: !kind }; if (stored(box.add(r, { to, state: 'draft' }))) done(T('Saved. You can finish it in Settings > Your reports.')); }
  function openGitHub(e) {
    if (!words) { e.preventDefault(); say(T('Just a moment…')); needWords().then(w => d.open && (w ? fill(err) : say(T('This needs a connection. Try again later.')))); return; } // nothing opens in public unchecked
    if (!fits()) return e.preventDefault(); const { url, full, paste } = link(); e.currentTarget.href = url; const a = box.add({ ...build() }, { to, state: 'open' }); if (!stored(a)) return e.preventDefault(); if (paste) copyText(full);
    setTimeout(() => posted(id, paste, () => { sent = true; left.text = ''; close(); }, inner), 60);
  }
  let checking = false; // the word list may still be on its way
  async function submit(e) {
    e.preventDefault(); if (!kind || sent || checking) return; checking = true; await needWords(); checking = false; if (sent || !d.open || !fits()) return; const r = build(), b = sendBox.querySelector('.main'); b.disabled = true; fill(b, T('Sending…')); const a = box.add(r, { to }); if (!stored(a)) return paint();
    if (a.e.state === 'parent') return done(T('Saved for a grown-up. They\'ll find it in Settings > Your reports.'));
    await box.flush(); const now = box.find(id), lost = (a.lost || now?.lost) && T('There wasn\'t room for the picture.'); if (sent) return;
    if (!now || now.state === 'sent') return done(to === 'owner' ? T('Sent to {who}. Thank you!', { who: ownerOf(w) }) : T('Sent. Thank you for helping Kakueki!'), lost);
    if (now.why === 'rules') { box.drop(id); paint(); return say(T('The server found something against the rules. Take out any rude words, addresses and phone numbers, then try again.')); }
    if (now.state === 'parent') return done(T('Saved for a grown-up. They\'ll find it in Settings > Your reports.'));
    now.state === 'failed' ? done(T('It couldn\'t be sent. It\'s kept in Settings > Your reports.')) : done(T('Saved. It goes by itself once you\'re connected.'), lost);
  }
  const part = (k, t, help, show = true) => show && h('label.switch', h('input', { type: 'checkbox', checked: on[k], onchange: e => { on[k] = e.target.checked; paint(); } }), h('span', h('strong', T(t)), h('small', T(help))));
  add(rest, more, h('div.rp-field', h('label', { for: 'rp-text', id: 'rp-label' }, T('Anything to add? (optional)')), text, h('ul.rp-rules', { id: 'rp-rules' }, ['Be kind. No slurs, threats or sexual content.', 'Nothing personal, like names, addresses or phone numbers.', 'One problem at a time.'].map(t => h('li', T(t))))), shot,
    h('details.rp-all', h('summary', T('What\'s sent with it')), part('screen', 'Words on screen', 'What this screen said.', !!at.place.screen), part('answer', 'Your answer', 'To the question on screen.', !!at.place.given), part('tech', 'About this device', 'Helps find problems that only happen on some devices.'), part('errors', 'Recent errors', 'Messages from Kakueki itself.', !!at.tech.errors?.length), h('p.rp-cap', T('Exactly what\'s sent:')), all, h('small', T('Names, passwords, recordings, your server\'s address and what you typed elsewhere are never included.'))), target);
  const clockNote = (timed || runs) && !from && h('p.note', { role: 'status' }, T(runs ? 'This test\'s clock keeps running. You can save this now and finish it later.' : 'The clock is stopped, and the test is hidden until you close this.')), limit = timed && !runs ? setTimeout(() => { let_go(); fill(clockNote, T('The clock is running again. A test\'s clock can stop for 3 minutes in all.')); }, spare) : 0;
  const let_go = () => { if (timed && !runs && !let_go.did) stopped.set(player, (stopped.get(player) || 0) + Date.now() - since); let_go.did = true; release(); };
  const form = h('form.rp-form', { novalidate: true, onsubmit: submit }, h('p.rp-at', h('span', T(from ? 'About' : 'You\'re at')), ' ', h('b', spot)), clockNote, h('h3', { id: 'rp-what' }, T('What\'s wrong?')), kinds, rest, err, sendBox);
  const inner = h('div.sheet-in', h('header.rp-head', mike('think', 48), title, h('button.x', { type: 'button', 'aria-label': plain('Close'), onclick: () => close() }, '×')), form, h('a.rp-mine', { href: '#/reports', hidden: !box.list().length, onclick: e => { e.preventDefault(); if (document.body.classList.contains('playing') && !confirm(plain('Leave this and open your reports?'))) return; close(); location.pathname.endsWith('server.html') ? location.assign('/#/reports') : go('#/reports'); } }, T('Your reports')));
  const d = h('dialog.sheet.rp', { 'aria-labelledby': 'rp-h', 'data-test': test ? '' : null, onclick: e => e.target === d && close() }, inner); let over = false;
  const end = () => { if (over) return; over = true; opened = null; d.remove(); if (back?.isConnected) back.focus?.({ preventScroll: true }); clearTimeout(limit); let_go(); }, close = () => { d.close(); end(); };
  // Keys pressed here are for the form. Games listen for them on the whole page.
  for (const t of ['keydown', 'keyup', 'keypress']) d.addEventListener(t, e => e.stopPropagation()); d.addEventListener('close', end); addEventListener('hashchange', () => d.open && close(), { once: true });
  opened = d; document.body.append(d); lit(); if (kind) follow(); paint(); d.showModal(); title.focus({ preventScroll: true }); learn().then(() => { if (!from && version) { at.tech.version = version; paint(); } }); needWords().then(() => d.open && paint()); if (to === 'owner') rules().then(() => d.open && paint());
}
const cap = t => (typeof t === 'string' ? t[0].toUpperCase() + t.slice(1) : t);
// GitHub never tells us whether something was posted, so they do.
function posted(id, paste, close, inner) {
  fill(inner, mike('happy', 96), h('h2', T('Did you post it?')), h('p', T(paste ? 'It was too long to fit, so Kakueki copied all of it. Paste it into the big box on GitHub, then press the green button there.' : 'On GitHub\'s page, press the green button. Then it\'s done.')), h('div.stack', h('button.btn.main.wide', { type: 'button', onclick: () => { box.put(id, { state: 'sent', at: Date.now() }); close(); tell(T('Thank you for helping Kakueki!')); } }, T('Yes, I posted it')), h('button.btn.wide', { type: 'button', onclick: () => { close(); tell(T('It\'s kept in Settings > Your reports.')); } }, T('Not yet')))); inner.querySelector('.btn').focus();
}

// ---- Your reports: what's waiting, sent and stuck ----
const STUCK = { moved: 'It was for a server you\'re no longer connected to.', norelay: 'It can\'t go by itself any more. You can post it on GitHub.', rules: 'Something in it is against the rules. Change it, then send it again.', big: 'It\'s too big to send.', old: 'That server needs a newer version of Kakueki first.', refused: 'The server didn\'t accept it.' };
const WAITS = { offline: 'Waiting for a connection. It goes by itself.', server: 'Waiting for the server to answer. It goes by itself.', signin: 'Waiting until you\'ve signed in again.', many: 'That\'s a lot of reports for now. It goes by itself later.' };
const state = e => (e.state === 'draft' ? 'Not finished yet' : e.state === 'parent' ? 'Waiting for a grown-up to send it' : e.state === 'open' ? 'You opened GitHub, but haven\'t said that you posted it' : e.state === 'failed' ? STUCK[e.why] || 'It couldn\'t be sent.' : e.state === 'waiting' ? WAITS[e.why] || 'On its way' : e.status === 'done' ? 'Fixed or answered' : e.read ? 'Read by the owner' : 'Sent');
export function reportsPage(page) {
  const draw = () => {
    const l = box.list().slice().reverse(), part = (t, es) => es.length > 0 && h('section', h('h2', t), h('ul.rp-list', es.map(one)));
    fill(page, h('h1', 'Your reports'), h('p.muted', 'What you\'ve told us about, kept on this device. You can report a problem from any screen with the button at the top.'), !l.length && h('div.nothing', mike('happy', 120), h('p', 'No reports yet. If something looks wrong, tell us!')), part('Needs you', l.filter(e => ['draft', 'parent', 'open', 'failed'].includes(e.state))), part('Waiting to go', l.filter(e => e.state === 'waiting')), part('Sent', l.filter(e => e.state === 'sent')));
  };
  const act = (t, f, cls = '') => h('button.btn' + cls, { type: 'button', onclick: f }, t);
  function one(e) {
    const gitHub = e.to === 'dev' && !RELAY && ['open', 'parent', 'failed'].includes(e.state), w = who();
    return h('li', { 'data-state': e.state }, h('h3', e.title), h('p.rp-state', state(e), e.says && ` ${e.says}`, e.lost && ' Without the picture, which was too big.'), e.r.text && h('p.rp-words', e.r.text), e.reply && h('div.rp-reply', h('strong', 'The owner wrote:'), h('p', e.reply)), h('small', `${new Date(e.at || e.made).toLocaleDateString('en', { day: 'numeric', month: 'long' })}, to ${e.to === 'owner' ? 'the server\'s owner' : 'Kakueki\'s developer'}`), h('div.acts',
      e.state === 'draft' && act('Finish it', () => reportIssue({ from: e }), '.main'), e.state === 'failed' && e.why === 'rules' && act('Change it', () => reportIssue({ from: e }), '.main'), e.state === 'failed' && e.why === 'moved' && act('Choose who gets it', () => reportIssue({ from: e }), '.main'),
      gitHub && act('Open GitHub to post it', () => parent(e, async () => { if (!await needWords()) return toast('This needs a connection. Try again later.'); const { url, full, paste } = issueLink(e.r, words); if (paste) await copyText(full); box.put(e.id, { state: 'open' }); ready1(url, e.id, paste); }), '.main'),
      e.state === 'parent' && !gitHub && act('Send it', () => parent(e, async () => { const x = await box.sendNow(e.id); toast(x.state === 'sent' ? 'Sent. Thank you!' : state(x)); }), '.main'),
      e.state === 'open' && act('I posted it', () => box.put(e.id, { state: 'sent', at: Date.now() })), (e.state === 'waiting' || (e.state === 'failed' && !gitHub && !['rules', 'moved', 'norelay'].includes(e.why))) && act('Try now', async () => { const x = await box.sendNow(e.id); toast(x.state === 'sent' ? 'Sent. Thank you!' : state(x)); }),
      e.issue && h('a.btn', { href: e.issue, target: '_blank', rel: 'noopener' }, 'See it on GitHub'), act('Delete', () => { if (confirm(e.state === 'sent' ? 'Take this off your list? It stays with whoever received it.' : 'Delete this report? It hasn\'t been sent.')) box.drop(e.id); }, '.quiet')));
  }
  // With parental controls, anything for the developer leaves the family, so it always takes the PIN.
  const parent = async (e, run) => { if (controls() && e.to === 'dev' && !await askFirst('links')) return; run(); };
  const ready1 = (url, id, paste) => { const inner = h('div.sheet-in', h('h2', 'Ready to open'), h('p', 'Anyone can read it there. It needs a GitHub account.'), h('a.btn.main.wide', { href: url, target: '_blank', rel: 'noopener', onclick: () => setTimeout(() => posted(id, paste, () => { d.close(); d.remove(); }, inner), 60) }, 'Open GitHub')), d = h('dialog.sheet.rp', { 'aria-label': 'Post it on GitHub', onclick: e => { if (e.target === d) { d.close(); d.remove(); } } }, inner); document.body.append(d); d.showModal(); };
  const again = () => (page.isConnected ? draw() : removeEventListener('kk-reports', again)); addEventListener('kk-reports', again); draw(); box.seen(); news(); go1();
}
// The part of Settings about reports.
export const reportsPanel = () => { const n = box.list().filter(e => e.state !== 'sent').length; return h('div.panel.form', h('h2', 'Report a problem'), h('p.muted', 'The speech bubble at the top of every lesson, game and page does this too, and knows where you are.'), h('button.btn', { type: 'button', onclick: e => reportIssue({ back: e.currentTarget }) }, 'Report a problem'), h('a.btn', { href: '#/reports' }, 'Your reports', n > 0 && h('span.due', `${n} waiting`))); };
