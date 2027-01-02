// Parental controls: asking for the PIN, the small locks, and the page where a parent sets it all up. The rules are in locks.js.
// What's allowed is always decided by the server, or by the code standing in for it inside the app, never by this page alone.
import { h, fill, add, go, S, api, toast, copyText, loadAll, whenLocked } from './core.js';
import { passwordKey, codeKey, newCode, random } from './secret.js';
import { mike } from './mascot.js';
import { isLocked, showsTopic, CHOICES, LEVELS, PIN, SAY, TOPICS, USUAL } from './locks.js';

let openTill = 0, timer = null, given = null; // given: the key someone typed a moment ago, for handing the controls to a server they're joining
export const controls = () => (S.data?.controls?.on ? S.data.controls : null), isOpen = () => openTill > Date.now();
export const shut = lock => isLocked(controls(), lock) && !isOpen();
// Whether pages may show something about one of the topics in locks.js. It works offline. changed() tells the page when the answer may be different.
export const topicShown = topic => showsTopic(S.data?.controls, topic);

function update(view) {
  const was = JSON.stringify([!!controls(), controls()?.locks, controls()?.most, controls()?.topics]); if (S.data) S.data.controls = view; openTill = view.on ? Date.now() + view.open * 1000 : 0; if (!openTill || !view.open) given = null;
  clearTimeout(timer); if (view.open > 0) timer = setTimeout(() => { given = null; changed(); }, view.open * 1000 + 200);
  // What this device remembers for when it's offline has to know too, or a lock would vanish along with the connection.
  if (was !== JSON.stringify([view.on, view.locks, view.most, view.topics]) && !S.user?.inside) try { const d = JSON.parse(localStorage.getItem('kk-state')); if (d) localStorage.setItem('kk-state', JSON.stringify({ ...d, controls: { ...view, open: 0 } })); } catch {}
  changed(); return view;
}
const changed = () => { dress(); dispatchEvent(new Event('kk-controls')); };
addEventListener('kk-state', () => S.data?.controls && update(S.data.controls));
// The server's pages have no progress loaded, so they only ask for this.
export async function ready() { S.data ??= {}; try { update(await api('controls')); } catch {} }
function lockNow() { if (!isOpen()) return; openTill = 0; given = null; clearTimeout(timer); fetch('/api/controls/close', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}', keepalive: true }).catch(() => {}); changed(); }
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') lockNow(); }); addEventListener('pagehide', lockNow);

// ---- asking ----
// 'free': nothing is locked. 'pin': a grown-up said yes, now or in the last few minutes. false: stop, and say nothing more.
export async function askFirst(lock) {
  try { const { on } = await api('controls/need', { lock }); return on && isLocked(controls(), lock) ? 'pin' : 'free'; }
  catch (e) {
    if (e.status === 423) return false; if (e.status === 401 || e.status === 404) return 'free'; // nobody is signed in, or the server is older than this
    if (!isLocked(controls(), lock)) return 'free'; toast(e.status ? e.message : 'This needs a grown-up\'s PIN, and that can\'t be checked while you\'re offline.'); return false;
  }
}
globalThis.kakuekiAskFirst = async lock => !!await askFirst(String(lock)); // for the desktop app's own menu

const WHAT = { controls: 'change parental controls', reset: 'reset progress', delete: 'delete this', server: 'change which server is used', restore: 'bring back a saved copy', account: 'change or sign out of this account', import: 'add lessons from outside', links: 'open something outside Kakueki', level: 'change the level or course', study: 'change how studying works', sound: 'change the sound', speaking: 'change speaking practice', reminders: 'change reminders', reports: 'share something on the server' };
// A dialog of its own, so it can sit on top of whatever asked for it.
export function box(title, build, done) {
  const back = document.activeElement, d = h('dialog.sheet.pinbox', { 'aria-label': title, onclick: e => e.target === d && close() }); let over = false;
  // Browsers hold back a dialog's own close event while the page is hidden, so this doesn't wait for it.
  const end = () => { if (over) return; over = true; d.remove(); if (back?.isConnected) back.focus?.({ preventScroll: true }); done?.(); }, close = () => { d.close(); end(); }; add(d, h('div.sheet-in', build(close)));
  d.addEventListener('close', end); document.body.append(d); d.showModal(); d.querySelector('input:not([type=checkbox])')?.focus(); return close;
}
const digits = s => s.normalize('NFKC').replace(/\D/g, '').slice(0, 8);
let fields = 0;
export function pinField(label, help) {
  const id = 'pin-' + ++fields, input = h('input.type.pincode', { id, type: 'password', inputmode: 'numeric', autocomplete: 'off', maxlength: 8, required: true, 'data-1p-ignore': '', 'data-lpignore': 'true', 'aria-describedby': help ? id + '-h' : null, oninput: () => { const v = digits(input.value); if (v !== input.value && !/[^\x00-\x7f]/.test(input.value)) input.value = v; } });
  return { input, el: h('div.pinrow', h('label', { for: id }, label), input, help && h('small', { id: id + '-h' }, help)), get value() { return digits(input.value); } };
}
const see = (...fs) => h('label.seepin', h('input', { type: 'checkbox', onchange: e => fs.forEach(f => { f.input.type = e.target.checked ? 'text' : 'password'; }) }), h('span', fs.length > 1 ? 'Show the PINs' : 'Show the PIN'));
export const pinForm = (label, run, ...kids) => {
  const err = h('p.err', { role: 'alert' }), btn = h('button.btn.main.wide', label);
  return h('form.pinform', { novalidate: true, onsubmit: async e => { e.preventDefault(); if (btn.disabled) return; err.textContent = ''; btn.disabled = true; btn.textContent = 'Just a moment…'; await new Promise(r => setTimeout(r, 30)); try { await run(); } catch (x) { err.textContent = x.status || x.ours ? x.message : 'Kakueki couldn\'t check that. Make sure you\'re connected, then try again.'; } finally { btn.disabled = false; btn.textContent = label; } } }, ...kids, err, btn);
};
const ours = text => Object.assign(new Error(text), { ours: true });
const weak = p => /^(\d)\1+$/.test(p) || '01234567890'.includes(p) || '09876543210'.includes(p);
export function twoPins() {
  const a = pinField('Choose a PIN', '4 to 8 digits. Pick one your child won\'t guess, so not a birthday or 1234.'), b = pinField('Enter it again');
  return { el: [a.el, b.el, see(a, b)], get value() { if (!PIN.test(a.value)) { a.input.focus(); throw ours('A PIN has 4 to 8 digits.'); } if (weak(a.value)) { a.input.focus(); throw ours('That one\'s easy to guess. Try another.'); } if (a.value !== b.value) { b.input.focus(); throw ours('Those two aren\'t the same. Enter it again.'); } return a.value; } };
}

// The server this device syncs with, if there's one: { link, ask, sync }. client/sync.js says, so this page never has to load it.
let beside = () => null; export const besides = fn => { beside = fn; };
const LATE = ['level', 'study', 'sound', 'speaking', 'reports'];
// The PIN opens things on the server too, or what's changed here would be turned away there. If the PIN there is a different one, that's only found out once.
async function openBoth(pin, lock, mine) {
  const b = beside(); if (!b) return;
  try { const v = await theirs(b.ask); if (!v.on || b.link.otherPin === v.salt) return; try { await b.ask('controls/open', { key: v.salt === mine.salt ? mine.key : await passwordKey(pin, v.salt) }); } catch (e) { if (e.status === 403) { b.link.otherPin = v.salt; await api('sync/link', { link: { otherPin: v.salt } }); } } }
  catch (e) { if (e.lost && LATE.includes(lock)) toast('We can\'t reach your server right now, so it may put this setting back later. If it does, change it again while you\'re connected.'); }
}
// Controls that were turned on at the server have no PIN on this device yet. The server checks it once, and from then on it works here too, without a connection.
async function takeOn(pin) {
  const b = beside(); if (!b) throw ours(SAY.ask); let v; try { v = await theirs(b.ask); } catch (e) { if (e.lost) throw ours(SAY.ask); throw e; } if (!v.on) { await b.sync(); return { view: await api('controls') }; }
  const now = await openTheirs(b.ask, v, pin), key = now.key; return { salt: v.salt, key, view: await api('controls/on', { salt: v.salt, key, locks: v.locks, most: v.most, topics: v.topics, ...(now.codeHash && { codeHash: now.codeHash }) }) };
}

// A parent's choices go to the server as well. Otherwise the next sync would bring back what was just allowed. Gives back false if they're still to be changed there.
async function tellServer(choice) {
  const b = beside(); if (!b) return true; try { if ((await theirs(b.ask)).on) await asksPin(b.ask)('controls/change', choice); return true; } catch { return false; }
}

let asking = null;
export const askPin = (lock = 'controls') => asking ??= new Promise(done => {
  let ok = false, view = null; const f = pinField('PIN'), wait = h('p.pinwait', { role: 'status' });
  const form = pinForm('Continue', async () => {
    if (!PIN.test(f.value)) { f.input.focus(); throw ours('A PIN has 4 to 8 digits.'); }
    try { view = await api('controls'); if (!view.on) { update(view); ok = true; return close(); } const pin = f.value; let keep, now; if (view.borrowed) { const t = await takeOn(pin); now = t.view; keep = t.key ? { salt: t.salt, key: t.key } : null; } else { const key = await passwordKey(pin, view.salt); now = await api('controls/open', { key }); keep = { salt: view.salt, key }; openBoth(pin, lock, keep); } update(now); given = keep; ok = true; close(); }
    catch (e) { f.input.value = ''; f.input.focus(); throw e; }
  }, f.el, see(f));
  const close = box('A grown-up\'s turn', shutIt => [mike('conductor', 96), h('h2', 'A grown-up\'s turn'), h('p', `To ${WHAT[lock] || 'do this'}, enter the parental controls PIN.`), wait, form, h('button.btn.wide', { type: 'button', onclick: shutIt }, 'Not now'), h('button.btn.quiet.wide', { type: 'button', onclick: () => { shutIt(); go('#/parents/forgot'); } }, 'I forgot the PIN')], () => { asking = null; done(ok); });
  api('controls').then(v => { view = v; if (v.wait) wait.textContent = SAY.wait(v.wait); }).catch(() => {});
});
whenLocked(askPin);

// ---- the small locks ----
// data-lock on a button or link: a press waits for the PIN. On anything bigger: the inputs in it rest, and an Unlock button appears. data-lock-hint: only the look.
// A phone number is never locked. Someone may need the police or a helpline, and a child shouldn't have to ask first.
const outside = a => { let u; try { u = new URL(a.getAttribute('href'), location.href); } catch { return false; } return !['data:', 'blob:', 'javascript:', 'tel:'].includes(u.protocol) && (u.protocol !== location.protocol || u.host !== location.host); };
const PRESS = 'a,button,summary', lockOf = el => { const own = el.closest('[data-lock]'); if (own) return own.dataset.lock; const a = el.closest('a[href]'); return a && outside(a) ? (/^kakueki-app:/.test(a.getAttribute('href')) ? 'server' : 'links') : null; };
function gate(e) {
  const el = e.target.closest?.(PRESS); if (!el || el.classList.contains('kk-unlock') || !controls()) return; const lock = lockOf(el); if (!lock || !shut(lock)) return;
  e.preventDefault(); e.stopImmediatePropagation();
  askFirst(lock).then(how => {
    if (!how || !el.isConnected) return; if (!el.matches('a[target=_blank]')) return el.click();
    // Browsers only open a new window straight after a press, and typing the PIN came in between.
    box('Ready to open', close => [h('h2', 'Ready to open'), h('p', 'This opens outside Kakueki.'), h('a.btn.main.wide', { href: el.href, target: '_blank', rel: 'noopener', onclick: () => setTimeout(close) }, 'Open ' + (new URL(el.href).host || 'it')), h('button.btn.quiet.wide', { type: 'button', onclick: close }, 'Close')]);
  });
}
for (const t of ['click', 'auxclick']) document.addEventListener(t, gate, true);
const lockPic = () => { const s = h('span.kk-pic', { 'aria-hidden': 'true' }); s.innerHTML = '<svg viewBox="0 0 24 24"><path d="M7 11V8a5 5 0 0 1 10 0v3" fill="none" stroke="currentColor" stroke-width="2.500" stroke-linecap="round"/><rect x="4" y="10.500" width="16" height="11" rx="3.500" fill="currentColor"/></svg>'; return s; };
function dress() {
  const c = controls(), any = c && !isOpen();
  for (const el of document.querySelectorAll('[data-lock],[data-lock-hint],a[target=_blank],a[href^="kakueki-app:"]')) {
    const lock = el.dataset.lock || el.dataset.lockHint || lockOf(el), on = !!any && !!lock && isLocked(c, lock);
    if (el.matches(PRESS)) { const has = el.querySelector(':scope>.kk-lock'); if (on && !has) el.append(h('span.kk-lock', lockPic(), h('span.vh', ' (needs a grown-up)'))); else if (!on && has) has.remove(); continue; }
    const note = el.querySelector('.kk-note');
    if (on) { for (const x of el.querySelectorAll('input,select,textarea')) if (!x.disabled) { x.disabled = true; x.dataset.kkOff = '1'; } if (!note) { const n = h('div.kk-note', lockPic(), h('span', 'A grown-up looks after this one.'), h('button.btn.kk-unlock', { type: 'button', 'aria-label': `Unlock: ${WHAT[lock]}`, onclick: () => askFirst(lock) }, 'Unlock')), t = el.querySelector('h2'); if (t) t.after(n); else el.prepend(n); } }
    else { for (const x of el.querySelectorAll('[data-kk-off]')) { x.disabled = false; delete x.dataset.kkOff; } note?.remove(); }
  }
}
let soon = false; new MutationObserver(() => { if (soon || !S.data) return; soon = true; queueMicrotask(() => { soon = false; dress(); }); }).observe(document.body, { childList: true, subtree: true });

// ---- choosing what's locked ----
const ABOUT = {
  level: ['Level and course', 'Choosing a level, using the placement quiz\'s result, and marking a whole stop as known.'], study: ['How studying works', 'Furigana, romaji, typing, and how much to review.'],
  sound: ['Sound', 'Turning the voice and sound effects on or off. The reading speed stays open.'], speaking: ['Speaking practice', 'Whether lessons ask for speaking, and the listening download.'],
  reminders: ['Reminders', 'In the apps that have them.'], reports: ['Sharing on the server', 'Joining the Express leaderboard, which shows your child\'s name and best times. Your child can always report a problem to the server\'s owner, and only to them.'],
};
const TOPIC = { 'smoking-alcohol': ['Smoking and alcohol', 'Laws, health and how to say no. Nothing here is needed for progress.'] };
export function choices(c, { inside = S.user?.inside, save } = {}) {
  const ticks = CHOICES.filter(k => !(inside && k === 'reports')).map(k => [k, h('input', { type: 'checkbox', checked: c.locks.includes(k), onchange: () => save?.() })]), level = h('select', { onchange: () => save?.() }, h('option', { value: '', selected: !c.most }, 'Every level'), LEVELS.map(l => h('option', { value: l, selected: c.most === l }, l === 'N5' ? 'N5 only, the easiest' : `Up to ${l}`)));
  const shown = TOPICS.map(k => [k, h('input', { type: 'checkbox', checked: !!c.topics?.includes(k), onchange: () => save?.() })]);
  const el = [h('fieldset.pc-list', h('legend', 'Also lock'), ticks.map(([k, t]) => h('label.switch', t, h('span', h('strong', ABOUT[k][0]), h('small', ABOUT[k][1]))))), h('label.field', h('strong', 'Show stories, manga, conversations, radio and news at'), level, h('small', 'Harder ones are hidden, and nothing is lost. This goes by how hard the Japanese is. It isn\'t an age rating.')),
    h('fieldset.pc-list', h('legend', 'Show these topics'), shown.map(([k, t]) => h('label.switch', t, h('span', h('strong', TOPIC[k][0]), h('small', TOPIC[k][1])))), h('small', 'They\'re hidden until you turn them on. Short safety messages always stay.'))];
  return { el, get value() { return { locks: [...ticks.filter(([, t]) => t.checked).map(([k]) => k), ...(inside && c.locks.includes('reports') ? ['reports'] : [])], most: level.value || null, topics: shown.filter(([, t]) => t.checked).map(([k]) => k) }; } };
}
const ALWAYS_SAID = inside => ['Resetting progress, or replacing it with a saved copy', inside ? 'Deleting the app\'s data' : 'Deleting the account', 'Signing out, switching accounts and changing the password', 'Connecting to a server, or leaving one', 'Adding lessons from outside', 'Links that leave Kakueki, such as donations and reporting an issue', 'These controls'].filter((_, i) => !(inside && i === 2));
const GUIDE = 'https://github.com/wittywilla/Kakueki/blob/alpha/docs/PARENTS.md';

// What Settings says, and a line for setup.
export function parentsPanel() {
  const c = controls(); return h('div.panel.form', h('h2', 'Parental controls'), h('p', c ? 'On. Some things need a grown-up\'s PIN.' : 'For when a child uses Kakueki. A PIN keeps progress and settings safe, and learning stays open.'), h('a.btn', { href: '#/parents' }, c ? 'Open parental controls' : 'Set up parental controls'));
}
export const parentsLink = () => h('a.btn.quiet.wide', { href: '#/parents' }, 'Setting this up for a child?');

function codeScreen(page, code, then) {
  const text = `Kakueki parental controls recovery code: ${code}`, ok = h('input', { type: 'checkbox', onchange: () => { err.textContent = ''; } }), err = h('p.err', { role: 'alert' }), title = h('h1', { tabindex: -1 }, 'Save your recovery code');
  const next = h('button.btn.main.wide', { type: 'button', onclick: () => { if (!ok.checked) { err.textContent = 'Save the code first, then tick "I\'ve saved it".'; return ok.focus(); } then(); } }, 'Finish');
  fill(page, h('div.pc-mid', mike('conductor', 110), title, h('p', h('strong', 'You\'ll only see this once.'), ' If you forget the PIN, this code lets you choose a new one. Keep it somewhere your child won\'t look.')), h('div.panel.form', h('p.svpass', { translate: 'no' }, code), h('div.svacts', h('button.btn', { type: 'button', onclick: async () => toast(await copyText(text) ? 'Copied.' : 'Couldn\'t copy it. Write it down, or save it as a file.') }, 'Copy'), h('a.btn', { download: 'kakueki-parents-code.txt', href: 'data:text/plain;charset=utf-8,' + encodeURIComponent(text + '\n') }, 'Save as a file')), h('label.switch', ok, h('span', h('strong', 'I\'ve saved it'), h('small', S.user.inside ? 'Nobody can look it up for you.' : 'Nobody can look it up, but the owner of this server can set a new PIN.'))), err, next));
  title.focus({ preventScroll: true }); scrollTo(0, 0);
}
// Everything a new PIN needs: the key made from it, and a code that's shown once.
export async function freshPin(pin) { const salt = random(16), code = newCode(); return { code, send: { salt, key: await passwordKey(pin, salt), recovery: await codeKey(code) } }; }
const reshelve = async () => { S.content = S.content?.whole || S.content; try { await loadAll(); } catch {} };

export async function parentsPage(page, what) {
  const inside = S.user.inside; let view; const here = () => page.isConnected, title = t => h('h1', t), again = () => here() && (location.hash === '#/parents' ? parentsPage(page) : go('#/parents'));
  page.classList.add('pc'); const seen = isOpen(), relock = () => { if (!here()) removeEventListener('kk-controls', relock); else if (view?.open > 0 && !isOpen()) { removeEventListener('kk-controls', relock); again(); } }; if (seen) addEventListener('kk-controls', relock);
  try { view = await api('controls'); } catch (e) { return void fill(page, title('Parental controls'), h('div.panel', h('p', e.status === 404 ? 'This server is an older version, without parental controls. Its owner can update it.' : 'This page needs a connection to your server.'))); } if (!here()) return; update(view);
  if (!view.on) {
    const pins = twoPins(), pick = choices({ locks: USUAL, most: null });
    const turnOn = async () => { const f = await freshPin(pins.value); update(await api('controls/on', { ...f.send, ...pick.value })); await reshelve(); codeScreen(page, f.code, () => { lockNow(); toast('Parental controls are on.'); go('#/'); }); };
    return void fill(page, title('Parental controls'), h('div.pc-intro', mike('wave', 104), h('p.lead', 'Hand over the device without worrying. Learning stays open, and the rest needs your PIN.')),
      pinForm('Turn on', turnOn, h('div.panel.form', h('h2', 'Your PIN'), pins.el), h('div.panel.form', h('h2', 'What\'s locked'), h('p', 'These always need the PIN:'), h('ul.pc-always', ALWAYS_SAID(inside).map(t => h('li', t))), pick.el), limits(inside)));
  }
  if (what === 'forgot') return forgot(page, view);
  if (!(view.open > 0)) return void fill(page, title('Parental controls'), h('div.panel.form.pc-mid', mike('conductor', 120), h('h2', 'Parental controls are on'), h('p', 'You can learn, play and read as much as you like. A grown-up looks after the rest.'), h('button.btn.main.wide', { type: 'button', onclick: async () => { if (await askPin('controls')) again(); } }, 'Enter the PIN'), h('a.btn.quiet.wide', { href: '#/parents/forgot' }, 'I forgot the PIN')));
  const said = h('p.muted', { role: 'status' }), pick = choices(view, { save: async () => { try { const there = await tellServer(pick.value); update(await api('controls/change', pick.value)); await reshelve(); said.textContent = there ? 'Saved.' : 'Saved on this device, but not on your server. Whatever it locks or hides will be locked or hidden here again. Try again when you\'re connected.'; } catch (e) { if (e.status !== 423) toast(e.status ? e.message : 'That wasn\'t saved. Check your connection.'); again(); } } });
  fill(page, title('Parental controls'), h('div.panel.form', h('h2', 'Open for now'), h('p', 'Everything is unlocked for a few minutes, or until you leave the app.'), h('button.btn.main', { type: 'button', onclick: lockNow }, 'Lock now')), awayRow(), h('div.panel.form', h('h2', 'What\'s locked'), h('p', 'These always need the PIN:'), h('ul.pc-always', ALWAYS_SAID(inside).map(t => h('li', t))), pick.el, said),
    h('div.panel.form', h('h2', 'PIN'), h('button.btn', { type: 'button', onclick: () => changePin(again) }, 'Change the PIN'), h('button.btn', { type: 'button', onclick: () => newCodeFor(page, again) }, view.code ? 'New recovery code' : 'Make a recovery code'), h('small', view.code ? 'The old code stops working.' : 'There isn\'t one yet. It lets you back in if you forget the PIN.'), h('button.btn', { type: 'button', onclick: () => turnOff(again) }, 'Turn off parental controls')), limits(inside));
}
// Using the server away from home is a parent's choice. It shows only where that can be chosen.
function awayRow() { const el = h('div.panel.form', { hidden: true }, h('h2', 'Your server')); if (beside()?.link) import('./away-link.js').then(({ awaySwitch }) => { const sw = awaySwitch(), look = () => { el.hidden = sw.hidden; }; el.append(sw); new MutationObserver(look).observe(sw, { attributes: true }); look(); }).catch(() => {}); return el; }
const limits = inside => h('div.panel.form', h('h2', 'Good to know'), h('p', inside ? 'A PIN can\'t stop someone deleting the whole app, which deletes its progress too. Your device\'s own family settings can: Screen Time on iPhone and iPad, or Family Link on Android.' : 'A PIN can\'t stop someone using another browser or clearing this one. Your device\'s own family settings can help with that.'), h('p', h('a', { href: GUIDE, target: '_blank', rel: 'noopener' }, 'The guide for parents')));
const old = async f => { if (!PIN.test(f.value)) { f.input.focus(); throw ours('A PIN has 4 to 8 digits.'); } const { salt } = await api('controls'); return { salt, key: await passwordKey(f.value, salt) }; };
const changePin = again => box('Change the PIN', close => { const now = pinField('The PIN you use now'), pins = twoPins(); return [h('h2', 'Change the PIN'), pinForm('Change the PIN', async () => { const pin = pins.value, was = await old(now), salt = random(16); update(await api('controls/change', { key: was.key, salt, next: await passwordKey(pin, salt) })); close(); toast('Your PIN has changed.'); again(); }, now.el, pins.el), h('button.btn.quiet.wide', { type: 'button', onclick: close }, 'Cancel')]; });
const newCodeFor = (page, again) => box('New recovery code', close => { const now = pinField('PIN'); return [h('h2', 'New recovery code'), pinForm('Make a code', async () => { const was = await old(now), code = newCode(); update(await api('controls/change', { ...was, next: was.key, recovery: await codeKey(code) })); close(); codeScreen(page, code, again); }, now.el, see(now)), h('button.btn.quiet.wide', { type: 'button', onclick: close }, 'Cancel')]; });
const turnOff = again => box('Turn off parental controls', close => { const now = pinField('PIN'); return [h('h2', 'Turn off parental controls?'), h('p', 'Everything in Kakueki will be open to whoever uses it. Progress stays as it is.'), pinForm('Turn them off', async () => { const { key } = await old(now); update(await api('controls/off', { key })); await reshelve(); close(); toast('Parental controls are off.'); again(); }, now.el, see(now)), h('button.btn.quiet.wide', { type: 'button', onclick: close }, 'Keep them on')]; });
function forgot(page, view) {
  const code = h('input.type', { id: 'pc-code', autocomplete: 'off', autocapitalize: 'characters', spellcheck: 'false', maxlength: 40, required: true }), pins = twoPins(), inside = S.user.inside;
  fill(page, h('h1', 'Forgot the PIN?'), view.borrowed && h('div.panel.form', h('h2', 'This PIN comes from your server'), h('p', 'Parental controls were turned on for this account there. The server\'s owner can set a new PIN from the People page. Then enter it here while this device can reach the server.')), view.code && h('div.panel.form', h('h2', 'Use your recovery code'), h('p', 'You saved it when you turned parental controls on. Progress and settings stay as they are.'), pinForm('Set a new PIN', async () => { if (code.value.replace(/[^a-z0-9]/gi, '').length !== 20) { code.focus(); throw ours('A recovery code has 20 letters and numbers.'); } const pin = pins.value, f = await freshPin(pin); update(await api('controls/forgot', { code: await codeKey(code.value), ...f.send })); codeScreen(page, f.code, () => go('#/parents')); }, h('div.pinrow', h('label', { for: 'pc-code' }, 'Recovery code'), code), pins.el)),
    !inside && h('div.panel.form', h('h2', view.code ? 'Or ask the server\'s owner' : 'Ask the server\'s owner'), h('p', S.user.owner ? 'That\'s you. With your account\'s password, you can set a new PIN for anyone here.' : 'They can set a new PIN from their own account, on the People page.'), S.user.owner && h('a.btn', { href: '#/server/people' }, 'Go to People')),
    inside && h('div.panel.form', h('h2', 'If you\'ve lost the code too'), h('p', h('strong', 'Nobody can open it for you, including us.'), ' The last way back is to delete the app and install it again. That deletes the progress on this device.'), h('p', 'To keep the progress, first save a copy with "Export my data" in Settings, which never needs the PIN. After you install the app again, restore that copy.')), h('a.btn.quiet.wide', { href: '#/parents' }, 'Go back'));
}

// ---- when a device and a server meet ----
// Both end up with everything that's locked on either side. Each keeps a PIN of its own if it already had one.
// ask: how the server is spoken to. Gives back 'pin' if the account there needs its PIN first.
export const theirs = async ask => { try { return await ask('controls'); } catch (e) { if (e.status === 404) return { on: false }; throw e; } };
export async function openTheirs(ask, view, pin) { const key = await passwordKey(pin, view.salt), now = await ask('controls/open', { key }); return { ...now, key }; }
// The same question as askFirst, for the account on the connected server. Usually it's the same PIN, so it isn't asked for twice.
export async function askTheirs(ask, lock, where) {
  const view = await theirs(ask); if (!view.on || !isLocked(view, lock)) return 'free'; if (view.open > 0) return 'pin';
  if (given?.salt === view.salt) try { await ask('controls/open', { key: given.key }); return 'pin'; } catch (e) { if (e.status !== 403) throw e; }
  return new Promise(done => { let ok = false; const f = pinField('PIN'), close = box('A grown-up\'s turn', shutIt => [mike('conductor', 96), h('h2', 'A grown-up\'s turn'), h('p', `The account on ${where} has parental controls. Enter its PIN to ${WHAT[lock] || 'do this'}.`), pinForm('Continue', async () => { await openTheirs(ask, view, f.value); ok = true; close(); }, f.el, see(f)), h('button.btn.wide', { type: 'button', onclick: shutIt }, 'Not now')], () => done(ok && 'pin')); });
}
export async function meet(ask, there) {
  const held = await api('controls'), mine = held.borrowed ? { on: false } : held,  now = await theirs(ask); let code = null; there = now.on ? { ...there, ...now, key: there.key } : now; // asked again, because an earlier try may have got this far
  if (!mine.on && !there.on) return { code }; if (!mine.on && !there.key) throw ours('Parental controls were just turned on for this account. Go back, then connect again.');
  if (mine.on && there.on) { await ask('controls/stricter', { locks: mine.locks, most: mine.most, topics: mine.topics }); update(await api('controls/stricter', { locks: there.locks, most: there.most, topics: there.topics })); return { code }; }
  if (mine.on) {
    if (!given && !await askPin('server')) throw ours('The PIN for parental controls is needed to connect.'); if (!given) { openTill = 0; await api('controls/close', {}); if (!await askPin('server') || !given) throw ours('The PIN for parental controls is needed to connect.'); }
    const { codeHash } = await api('controls'); await ask('controls/on', { ...given, codeHash, locks: mine.locks, most: mine.most, topics: mine.topics }); return { code };
  }
  const send = { salt: there.salt, key: there.key, locks: there.locks, most: there.most, topics: there.topics }; if (there.codeHash) send.codeHash = there.codeHash; else { code = newCode(); send.recovery = await codeKey(code); }
  update(await api('controls/on', send)); return { code };
}
// A server that needs its PIN is asked for it here, and then the same thing is tried once more.
export const asksPin = run => async (path, body, quietly) => { try { return await run(path, body); } catch (e) { if (quietly || e.status !== 423 || e.data?.need !== 'pin' || !await theirPin(run)) throw e; return run(path, body); } };
const theirPin = run => new Promise(done => {
  let ok = false; const f = pinField('PIN for your account on the server'), close = box('A grown-up\'s turn', shutIt => [mike('conductor', 96), h('h2', 'A grown-up\'s turn'), h('p', 'Your account on the server has parental controls too. Enter the PIN you use there.'), pinForm('Continue', async () => {
    if (!PIN.test(f.value)) { f.input.focus(); throw ours('A PIN has 4 to 8 digits.'); } try { const v = await theirs(run); if (v.on) await openTheirs(run, v, f.value); ok = true; close(); } catch (e) { f.input.value = ''; f.input.focus(); throw e; } }, f.el, see(f)), h('button.btn.wide', { type: 'button', onclick: shutIt }, 'Not now')], () => done(ok));
});
export { codeScreen };
