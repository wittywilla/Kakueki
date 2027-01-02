// Connecting the full app to a server, choosing which progress to keep, disconnecting, and what Settings says about all of it. server/JOINING.md and server/SYNCING.md describe the whole of it.
// The app always runs from the progress on this device. Connecting adds a server that it syncs with.
import './address.js';
import { h, fill, $app, api, S, loadAll, go, toast, uid, saveSettings, setting, sheet } from './core.js';
import { field, val, form, strong, fresher, showCode } from './account.js';
import { passwordKey, codeKey } from './secret.js';
import { choose, undo } from './rounds.js';
import { alone, app, ask as askServer, call, canSync, linked, look, refresh, setAuto, settled, status, syncNow } from './sync.js';
import { mike } from './mascot.js';
import { awayChoice, awaySays, canAway } from './away.js';
import { awaySwitch, chosen, leaveAway } from './away-link.js';
import { askFirst, asksPin, codeScreen, controls, meet as share, openTheirs, pinField, theirs } from './parental.js';
const { plan, read, worst, say, isHome } = globalThis.KakuekiAddress;
export const canJoin = canSync;
const perms = () => import('./permissions.js').catch(() => null); // what the device allows, and how to turn it on

const short = url => url.replace(/^https?:\/\/|\/$/g, ''), n = (x, one, many) => `${x.toLocaleString()} ${x === 1 ? one : many}`, day = ts => new Date(ts).toLocaleDateString('en', { day: 'numeric', month: 'long', year: 'numeric' }), nameOf = l => l.name || short(l.url);
const any = m => !!(m.words || m.answers || m.points || m.last);
const row = (label, fn, cls = '.quiet') => h('button.btn.wide' + cls, { type: 'button', onclick: fn }, label);
const screen = (mood, title, lead, ...kids) => { const at = h('h1', { tabindex: -1 }, title); fill($app(), h('main.auth.join', mike(mood, 110), at, lead && h('p.lead', lead), ...kids)); scrollTo(0, 0); at.focus({ preventScroll: true }); };
// A choice, with the reason for each. The first is the one we'd suggest.
function picker(title, name, options, chosen = options[0][0]) {
  const box = h('fieldset.jn-pick', h('legend', title), options.map(([v, label, why]) => h('label', { class: v === chosen ? 'on' : '' }, h('input', { type: 'radio', name, value: v, checked: v === chosen, onchange: () => box.querySelectorAll('label').forEach(l => l.classList.toggle('on', l.firstChild.checked)) }), h('span', h('strong', label), h('small', why)))));
  return { box, get value() { return box.querySelector('input:checked').value; } };
}
// The same four facts about each side, so they're easy to compare.
const facts = m => (any(m) ? [h('dd', m.last ? 'Last studied ' + day(m.last) : 'Not studied yet'), h('dd', n(m.lessons || 0, 'lesson finished', 'lessons finished')), h('dd', n(m.words, 'word or character learned', 'words and characters learned')), h('dd', n(m.points || 0, 'point', 'points'))] : h('dd', 'No progress yet'));
const sides = (here, there) => h('dl.jn-two', h('div', h('dt', 'On this device'), facts(here)), h('div', h('dt', 'On the server'), facts(there)));
const password = user => [h('input', { type: 'text', autocomplete: 'username', value: user, hidden: true }), field('pw', 'Your password for the server', { type: 'password', autocomplete: 'current-password', maxlength: 200 })];
const proofOf = async (ask, user) => passwordKey(val('pw'), (await ask('salt', { name: user })).salt);

// What the owner changed, in plain words. Nothing at all if it's the course everyone has.
export function changes(c) {
  const all = k => c[k].length + (c.more?.[k] || 0), part = (k, one, many) => all(k) > 0 && h('details', h('summary', n(all(k), one, many)), h('ul.jn-list', c[k].map(s => h('li', `${s.name} `, h('span.muted', { lang: 'ja' }, s.jp))), c.more?.[k] > 0 && h('li', `and ${c.more[k]} more`)));
  const parts = [part('added', 'lesson added', 'lessons added'), part('changed', 'lesson changed', 'lessons changed'), part('off', 'lesson switched off', 'lessons switched off'), c.stories > 0 && h('p', n(c.stories, 'story or conversation added, changed or switched off', 'stories and conversations added, changed or switched off'))].filter(Boolean); return parts.length ? parts : null;
}
const LESSONS = [['server', 'The server\'s version (recommended)', 'The lessons as the owner set them up.'], ['original', 'The original version', 'The owner\'s changes are left out, and lessons they switched off are back on. You still get the lessons they added.']];


// from: 'setup' or 'settings'. Resolves to true once they're connected, or null if they change their mind.
export function join({ from = 'settings' } = {}) {
  return new Promise(resolve => {
    let live = true, back = null, sending = false, ask, server, local, found, family, me = null, away = null, picked = {}, retry = null, user = '', proof = null; const at = {};
    const end = (v = null) => { if (!live) return; live = false; removeEventListener('hashchange', left); removeEventListener('keydown', key); resolve(v === true || null); }, left = () => end();
    const key = e => { if (e.key === 'Escape' && !sending && !document.querySelector('dialog[open]')) { e.preventDefault(); (back || left)(); } };
    addEventListener('hashchange', left); addEventListener('keydown', key);
    const show = (to, ...a) => { back = to; if (live) screen(...a); };

    async function start() {
      const { camera } = await Promise.resolve(app('can')).catch(() => ({})) || {}; if (!live) return; const was = server ? server.url : '', err = h('p.err', { id: 'jn-err', role: 'alert' }), help = h('div.jn-slot');
      const input = h('input.type', { id: 'jn-at', type: 'url', inputmode: 'url', value: was, autocomplete: 'off', autocapitalize: 'none', autocorrect: 'off', spellcheck: 'false', enterkeyhint: 'go', 'aria-describedby': 'jn-hint jn-err' }), goBtn = h('button.btn.main.wide', 'Connect');
      let busy = false; const look = async text => {
        if (busy) return; err.textContent = ''; fill(help); const p = plan(text); if (p.problem) { err.textContent = say[p.problem]; return input.focus(); } busy = true; goBtn.disabled = true; goBtn.textContent = 'Looking…'; const why = []; let yes = null;
        // The home network is only asked for when someone connects to a server at home.
        const home = p.tries.some(u => isHome(new URL(u).hostname)), dev = home && await perms(); if (dev && await dev.stateOf('localNetwork') === 'ask') await dev.request('localNetwork');
        for (const url of p.tries) { let r, f; try { f = await app('call', { url, method: 'GET', path: '/api/status', body: null, cookie: null }); r = read(f.failed ? f : { ...f, url: f.url || url }); } catch { r = { no: 'timeout' }; } if (!live) return; if (r.yes) { yes = { url, ...JSON.parse(f.body) }; break; } why.push(r.no); if (['cert', 'gate'].includes(r.no)) break; } // never fall back to an address that's less safe than the one that answered
        const shut = !yes && dev && await dev.stateOf('localNetwork') === 'denied'; if (!live) return; // it's only put down to the permission when that's known: the server may simply be off
        busy = false; goBtn.disabled = false; goBtn.textContent = 'Connect'; if (shut) return fill(help, dev.refused('localNetwork')); if (!yes) { err.textContent = say[worst(why)] || say.timeout; return; } server = yes; Object.assign(at, { url: yes.url, cookie: null }); ask = asksPin((path, body) => call(at, path, body)); meet();
      };
      // The camera is only asked for when they press this. Typing the address always works too.
      const scan = async () => {
        err.textContent = ''; fill(help); const dev = await perms(); let s = dev ? await dev.stateOf('camera') : 'unknown'; if (s === 'ask') s = await dev.request('camera'); if (!live) return;
        const r = s === 'denied' ? null : await Promise.resolve(app('scan')).catch(() => null); if (!live) return; if (r?.text) { input.value = r.text; return look(r.text); } if (dev && (s === 'denied' || await dev.stateOf('camera') === 'denied')) fill(help, dev.refused('camera'), h('p', 'You can also type the address instead.'));
      };
      show(null, 'wave', 'Connect to a server', 'Keep studying on this device, and sync your progress with a Kakueki server and your other devices.', h('form.panel.form', { novalidate: true, onsubmit: e => { e.preventDefault(); look(input.value); } }, h('label', { for: 'jn-at' }, 'Server address'), input, h('small', { id: 'jn-hint' }, 'Such as 192.168.1.20:4649 or https://kakueki.example.com. If it isn\'t your server, ask its owner.'), err, help, goBtn,
        camera && row('Scan a code', scan, '')), h('p.muted', 'You don\'t need a server to use Kakueki. Your progress is always saved on this device.'), row('Go back', left)); if (from === 'settings') input.focus({ preventScroll: true });
    }
    const who = extra => h('div.jn-who', h('img', { src: '/favicon.svg', width: 44, height: 44, alt: '' }), h('div', h('strong', nameOf(server)), server.name && h('small.jn-at', short(server.url)), extra && h('small', extra)));
    function meet() {
      const plainHttp = server.url.startsWith('http:') && h('p', 'This address starts with http, so what you send isn\'t encrypted. That\'s fine at home, on Wi-Fi you trust.'), newer = server.join > 1;
      if (server.join !== 1) return show(start, 'think', newer ? 'This app is out of date' : 'This server needs an update', null, h('div.panel.form', who(), newer ? h('p', 'The server is newer than this app. Update Kakueki, then connect again.') : [h('p', 'Auto-sync needs a newer version of Kakueki on the server. Its owner can update it.'), h('p', 'You can still open this server and study there. Your progress on the server and on this device will be separate.'), plainHttp, S.user.desktop ? h('a.btn.wide', { href: server.url, target: '_blank', rel: 'noopener' }, 'Open the server in a browser') : h('a.btn.wide', { href: 'kakueki-app:server' }, 'Open the server instead')], h('p', 'Your progress is still saved on this device.')), row('Try another address', start));
      show(start, 'happy', 'Found it!', null, h('div.panel.form', who(), plainHttp, server.needsSetup && h('p', 'Nobody has an account here yet. The first account will look after the server.'), !server.needsSetup && row('Sign in', signIn, '.main'), (server.signup || server.needsSetup) && row('Create an account', create, server.needsSetup ? '.main' : ''), !server.signup && !server.needsSetup && h('small', 'This server isn\'t taking new accounts. If you don\'t have one, ask its owner.')), row('Try another address', start));
    }
    const nameField = () => field('nm', 'Name', { autocomplete: 'username', maxlength: 40, autocapitalize: 'none' });
    const signIn = () => show(meet, 'wave', 'Sign in', nameOf(server), form('Sign in', async () => { const name = val('nm').trim(), { salt } = await ask('salt', { name }), k = await passwordKey(val('pw'), salt); await ask('login', { name, key: k }); user = name; proof = k; await compare(); }, nameField(), field('pw', 'Password', { type: 'password', autocomplete: 'current-password', maxlength: 200 })), row('I forgot my password', forgot), row('Go back', meet));
    const newPw = label => field('pw', label, { type: 'password', autocomplete: 'new-password', maxlength: 200 }, '10 characters or more. Three or four unrelated words work well.');
    const made = f => { proof = f.send.key; if (live) { back = null; showCode(f.code, () => compare().catch(oops)); } };
    const create = () => show(meet, 'wave', 'Create an account', nameOf(server), form('Create account', async () => { const name = val('nm').trim(), pw = val('pw'); strong(pw, name); const f = await fresher(pw); await ask('signup', { name, ...f.send }); server.needsSetup = false; user = name; made(f); }, nameField(), newPw('Password')), row('Go back', meet));
    const forgot = () => show(signIn, 'think', 'Back on track', 'Use your recovery code, or a reset code from the owner of this server.', form('Set new password', async () => { const name = val('nm').trim(), pw = val('pw'); strong(pw, name); const code = await codeKey(val('cd')), f = await fresher(pw); await ask('recover', { name, code, ...f.send }); user = name; made(f); }, nameField(), field('cd', 'Recovery or reset code', { autocomplete: 'off', autocapitalize: 'characters', spellcheck: 'false', maxlength: 40 }), newPw('New password')), row('Go back', signIn));
    // Something failed between two screens. The sign-in is still good, so the same step can be tried again.
    const oops = e => show(meet, 'think', 'That didn\'t work', e.message, h('div.panel.form', h('p', 'Nothing has changed on this device.'), row('Try again', () => compare().catch(oops), '.main')), row('Go back', meet));
    async function compare() {
      await settled(); [found, local, family] = await Promise.all([ask('join'), api('sync'), theirs(ask)]); me = await canAway(found, app); if (!live) return; if (!family.on || family.key) return decide();
      // The account has parental controls. Whoever connects a device to it needs its PIN, and the device then keeps the same controls.
      const f = pinField('PIN'); show(meet, 'conductor', 'A grown-up\'s turn', `Your account on ${nameOf(server)} has parental controls. Enter its PIN to connect.`, form('Continue', async () => { family = await openTheirs(ask, family, f.value); if (live) decide(); }, f.el), row('Go back', meet)); f.input.focus({ preventScroll: true });
    }
    function decide() {
      const c = found.course, diff = changes(c), a = any(local.mine), b = any(found.mine), lessons = diff && c.original && picker('Which version of the lessons do you want?', 'lessons', LESSONS, picked.which);
      const how = a && b && picker('Which progress do you want to keep?', 'how', CHOICES(), picked.how);
      const next = h('ul.jn-list', a && !b && h('li', 'Your progress is copied from this device to the server.'), !a && b && h('li', 'Your progress is copied from the server to this device.'), h('li', 'You can keep studying offline. New progress is always saved on this device first.'), h('li', 'It syncs with the server by itself while Kakueki is open. You can turn that off in Settings.'), h('li', 'You can disconnect at any time. Your progress stays on this device and on the server.'), (family.on || controls()) && h('li', 'Parental controls will be on for this device and for your account on the server. Anything that\'s locked on one is locked on both.'));
      show(() => { ask('logout', {}, true).catch(() => {}); meet(); }, 'happy', a && b ? 'You have progress on this device and on the server' : 'Ready to connect', null, h('div.panel.form', who(`Kakueki ${found.version}`), sides(local.mine, found.mine), how?.box),
        diff && h('div.panel.form', h('h2', 'This server has customized lessons'), h('p', 'Its owner changed the course. Here\'s what\'s different:'), diff, lessons ? lessons.box : h('p', 'You\'ll get the owner\'s version.'), h('small', 'Your progress is kept even for lessons this server doesn\'t have.')),
        h('div.panel.form', h('h2', 'After you connect'), next), row(me ? 'Continue' : 'Connect', () => { picked = { how: how?.value, which: lessons?.value }; const go = [how ? how.value : a ? 'combine' : 'server', lessons ? lessons.value : 'server']; if (me) where(...go); else send(...go); }, '.main'), row('Go back', () => back()));
    }
    // Only where both the server and this app can do it. Nothing is chosen in advance, and going back means it isn't chosen.
    function where(...go) { away = null; show(decide, ...awayChoice({ server: nameOf(server), parent: !!(family.on || controls()), pick: yes => { away = yes; send(...go); } }), row('Go back', decide)); }
    async function send(how, which) {
      sending = true; show(null, 'conductor', 'Connecting…', 'Syncing your progress. Keep Kakueki open.'); const again = () => { retry = null; decide(); };
      try {
        // The same number is used for every try, so a server that heard us the first time doesn't do it again.
        retry ??= { id: uid() + uid() }; await settled(); if (controls() && !controls().borrowed) { await share(ask, family); show(null, 'conductor', 'Connecting…', 'Syncing your progress. Keep Kakueki open.'); } // locked there before anything arrives
        await choose(api, ask, how, { id: retry.id, seen: found.copy, key: proof, which, link: { url: server.url, name: found.name || server.name || '', user, cookie: at.cookie, auto: true, told: null } }); const { code } = await share(ask, family); if (code) await new Promise(next => { const page = h('main.auth.join'); fill($app(), page); codeScreen(page, code, next); }); await look(); S.content = null; await loadAll(); dispatchEvent(new Event('kk-line')); const far = away ? await chosen(me, ask, server.url).catch(() => 'failed') : null; if (away === false) await api('sync/link', { link: { away: false } }).then(look); sending = false;
        show(() => end(true), 'cheer', 'Connected!', `Your progress is saved on this device, and it syncs with ${nameOf(server)}.`, h('div.panel.form', h('p', h('strong', 'Auto-sync is on.'), ' What you study offline syncs the next time Kakueki is open and can reach the server.'), far && h('p', awaySays[far]), row('Continue', () => end(true), '.main')));
      } catch (e) {
        sending = false; if (moved(e)) { retry = null; return show(meet, 'think', 'Your progress on the server just changed', 'Another device reset or replaced it. Nothing has changed on this device.', h('div.panel.form', row('Look at both again', () => compare().catch(oops), '.main')), row('Go back', meet)); }
        show(again, 'think', 'We couldn\'t connect', e.message, h('div.panel.form', h('p', e.lost ? 'Your progress is still saved on this device. We lost the connection to the server, so we can\'t tell if it was copied there. It\'s safe to try again. Nothing is counted twice.' : 'Your progress is still saved on this device.'), row('Try again', () => send(how, which), '.main')), row('Go back', again), row(from === 'setup' ? 'Continue without a server' : 'Cancel', left));
      }
    }
    start();
  });
}
const CHOICES = () => [['combine', 'Merge both (recommended)', 'Keeps everything you studied on this device and on the server. Nothing is counted twice.'], ['server', 'Keep the server\'s progress', 'Replaces the progress on this device. We back it up first.'], ['device', 'Keep this device\'s progress', 'Replaces the progress on the server, and on every other device that uses your account. We back it up first.']];
// This device kept some progress from before the server's copy was replaced or reset.
const OLDER = k => [['server', 'Use the server\'s progress (recommended)', `Replaces the progress on this device, including ${n(k, 'change', 'changes')} it hasn't synced. We back it up first.`], ['add', 'Add what this device hasn\'t synced', `Uses the server's progress, and adds ${n(k, 'change', 'changes')} from this device to it.`]];

// ---- pages: #/connect, and copies, restore, signin, disconnect and change under it ----
export async function connectPage(what, id) {
  if (!canSync()) return go('#/settings'); await look().catch(() => {}); const l = linked(), here = location.hash, still = () => location.hash === here;
  if (!l) { if (what) return go('#/connect'); if (!await askFirst('server')) return still() && go('#/settings'); const ok = await join({ from: 'settings' }); if (still() || (ok && /^#\/connect/.test(location.hash))) go(ok ? '#/' : '#/settings'); return; }
  if (what === 'copies') return copies(l, still); if (what === 'restore') return restore(l, id, still); if (what === 'signin') return signInAgain(l); if (what === 'disconnect' || what === 'change') return disconnect(l, what === 'change', still); go('#/settings');
}
const home = () => row('Go back', () => go('#/settings')), PAUSED = { undone: 'A backup was restored on this device, so it no longer matches the server.', restored: 'The server went back to an earlier backup, so it may be missing some of your progress.', replaced: 'Your progress on the server was replaced from another device, and this device has progress it hasn\'t synced.', reset: 'Your progress on the server was reset, and this device has progress it hasn\'t synced.' };
// Putting one copy in place of another needs a grown-up's PIN where there are parental controls, on each side that changes. Merging doesn't.
// The server's copy isn't the one they were looking at when they chose.
const moved = e => e.status === 409 && !!(e.data?.changed || e.data?.reset);
// Here. Where the server needs its PIN too, askServer asks for it.
const grownUp = async how => how === 'combine' || how === 'add' || !!await askFirst('restore');
const fresh = async () => { await look(); await refresh(true); };
async function copies(l, still) {
  const wait = () => screen('think', 'Just a moment…', 'Comparing your progress on this device and on the server.'); wait(); let here, there; try { await settled(); [here, there] = await Promise.all([api('sync'), askServer('join')]); } catch (e) { if (still()) screen('think', 'We can\'t compare them right now', e.message, h('div.panel.form', h('p', 'Nothing has changed.'), row('Try again', () => copies(l, still), '.main')), home()); return; } if (!still()) return;
  const older = l.state === 'apart' && ['replaced', 'reset'].includes(l.why) && here.waiting > 0, pick = picker('Which progress do you want to keep?', 'how', older ? OLDER(here.waiting) : CHOICES()), tries = {};
  const ask = () => screen('think', 'Choose which progress to keep', l.state === 'apart' ? 'Syncing is paused. ' + (PAUSED[l.why] || PAUSED.undone) : null, form('Continue', async () => { const how = pick.value; if (how === 'combine' || how === 'add') await run(how); else if (await askFirst('restore')) sure(how); }, sides(here.mine, there.mine), pick.box), home());
  const sure = how => (how === 'device' ? screen('think', 'Replace your progress on the server?', null, form('Replace the server\'s progress', async () => run(how, await proofOf(askServer, l.user)), h('p', h('strong', 'This affects every device that uses your account.'), ' Your progress on the server is replaced with the progress on this device. Your other devices follow the next time they sync.'), sides(here.mine, there.mine), h('p', 'We back up the server\'s progress first, so you can undo this.'), password(l.user)), row('Go back', ask))
    : screen('think', 'Replace the progress on this device?', null, form('Replace this device\'s progress', () => run(how), h('p', 'The progress on this device is replaced with your progress on the server. The server and your other devices don\'t change.'), sides(here.mine, there.mine), h('p', 'We back up this device\'s progress first, so you can undo this.')), row('Go back', ask)));
  // The same number for each try of the same choice, so nothing is done twice if an answer gets lost.
  const run = async (how, key) => { if (!await grownUp(how)) return; const id = tries[how] ??= uid() + uid(); try { await alone(() => choose(api, askServer, how, { id, key, seen: there.copy })); } catch (e) { if (!moved(e)) throw e; if (still()) { toast('Another device just reset or replaced your progress on the server. Look at both again, then choose.'); await copies(linked() || l, still); } return; } S.content = null; await loadAll(); dispatchEvent(new Event('kk-line')); if (still()) done(how, id); };
  const done = (how, id) => screen('cheer', 'All done', { combine: 'This device and the server now have all your progress.', add: 'This device and the server now have the same progress.', server: 'This device now has your progress from the server.', device: 'The server now has the progress from this device.' }[how], h('div.panel.form', row('Continue', () => go('#/'), '.main'), how !== 'add' && row('Undo', () => back(how, id), '')));
  const back = async (how, id) => await askFirst('restore') && screen('think', 'Undo this?', null, form('Undo', async () => { const key = how === 'server' ? null : await proofOf(askServer, l.user); await alone(() => undo(api, askServer, { id, how, key })); await fresh(); S.content = null; await loadAll(); screen('happy', 'Undone', 'Your progress is back as it was. Syncing is paused until you choose which progress to keep.', h('div.panel.form', row('Choose now', () => { l = linked(); copies(l, still); }, '.main'), row('Later', () => go('#/settings'), ''))); },
    h('p', { combine: 'Your progress on this device and on the server goes back to what it was before you merged them.', server: 'The progress on this device goes back to what it was before.', device: 'Your progress on the server goes back to what it was before. Your other devices follow the next time they sync.' }[how]), how !== 'server' && password(l.user)), row('Go back', () => done(how, id)));
  ask();
}
async function restore(l, id, still) {
  if (!await askFirst('restore')) return still() && go('#/settings'); screen('think', 'Just a moment…'); let there; try { there = await askServer('join'); } catch (e) { return still() && screen('think', 'We can\'t reach the server right now', e.message, home()); } const k = there.kept.find(x => x.id === id); if (!still()) return; if (!k) return go('#/settings');
  screen('think', 'Restore this backup?', null, form('Restore the backup', async () => { const key = await proofOf(askServer, l.user); await alone(() => askServer('join', { id: uid() + uid(), how: 'undo', of: id, key })); await syncNow(); toast('Backup restored on the server.'); go('#/settings'); }, h('p', h('strong', 'This affects every device that uses your account.'), ` Your progress on the server goes back to ${when(k.ts)}. This device and your other devices follow when they sync.`), h('p', 'We back up the server\'s current progress first, so you can undo this.'), password(l.user)), home());
}
const signInAgain = l => screen('wave', 'Sign in again', `You were signed out of ${nameOf(l)}. Your progress is still saved on this device.`, form('Sign in', async () => { const at = { url: l.url }, send = (p, b) => call(at, p, b); await send('login', { name: l.user, key: await proofOf(send, l.user) }); await api('sync/link', { link: { cookie: at.cookie } }); await look(); syncNow(); go('#/settings'); }, h('p', 'Name: ', h('strong', l.user)), password(l.user)), home());
async function disconnect(l, change, still) {
  if (!await askFirst('server')) return still() && go('#/settings');
  screen('think', 'Just a moment…', 'Syncing one last time.'); await settled().catch(() => {}); if (l.state !== 'apart') await syncNow(true); const { waiting } = await look(); if (!still()) return;
  screen('wave', change ? 'Change server' : `Disconnect from ${nameOf(l)}?`, null, form(change ? 'Disconnect and choose another' : 'Disconnect', async () => { await alone(async () => { await leaveAway(); askServer('logout', {}, true).catch(() => {}); await api('sync/link', { link: null }); }); S.content = null; await loadAll(); dispatchEvent(new Event('kk-line')); if (change) return go('#/connect'); go('#/'); toast('Disconnected. Your progress is saved on this device.'); },
    waiting > 0 && h('p', h('strong', `${n(waiting, 'change', 'changes')} on this device ${waiting === 1 ? 'hasn\'t' : 'haven\'t'} reached the server.`), ' If you disconnect now, they stay on this device only.'), h('p', 'Your progress stays on this device and on the server. After you disconnect, they don\'t sync with each other.'), h('p', 'Your account on the server isn\'t deleted, so you can connect again later.')), row('Stay connected', () => go('#/settings')));
}
// They're told once each time the app opens, on a quiet page. Until they choose, nothing is sent.
let told = false; const tell = () => { if (told || linked()?.state !== 'apart' || !/^#?\/?$|^#\/(progress|settings)/.test(location.hash) || document.querySelector('dialog[open]')) return; told = true; const close = sheet('Syncing is paused', h('h2', 'Syncing is paused'), h('p', PAUSED[linked().why] || PAUSED.undone), h('p', 'Your progress is safe on this device. Choose which progress to keep, and syncing starts again.'), h('button.btn.main.wide', { type: 'button', onclick: () => { close(); go('#/connect/copies'); } }, 'Choose now')); };
addEventListener('kk-apart', () => setTimeout(tell, 300)); addEventListener('hashchange', () => setTimeout(tell, 300));

// ---- Settings ----
const when = ts => new Date(ts).toLocaleString('en', { dateStyle: 'medium', timeStyle: 'short' }), ago = ts => { const m = Math.round((Date.now() - ts) / 60000); return m < 1 ? 'just now' : m < 60 ? n(m, 'minute ago', 'minutes ago') : m < 1440 ? n(Math.round(m / 60), 'hour ago', 'hours ago') : when(ts); };
const WHEN = { combine: 'Before merging', replace: 'Before replacing', server: 'Before using the server\'s progress', undo: 'Before restoring a backup' };
const backups = (title, list, put) => list.length > 0 && [h('h4', title), h('ul.jn-copies', list.map(k => h('li', h('span', h('strong', when(k.ts)), h('br'), h('small', WHEN[k.how])), h('button.btn', { type: 'button', 'data-lock-hint': 'restore', 'aria-label': `Restore the backup from ${when(k.ts)}`, onclick: put(k) }, 'Restore'))))];
const putHere = k => async e => { const b = e.currentTarget; if (!confirm(`Restore the backup from ${when(k.ts)}? It replaces the current progress on this device. We'll back that up first, so you can undo this.`)) return; if (!await askFirst('restore')) return; b.disabled = true; try { await settled(); await alone(() => api('sync/undo', { id: k.id })); S.content = null; await loadAll(); dispatchEvent(new Event('kk-line')); toast('Backup restored on this device.'); go(linked() ? '#/connect/copies' : '#/'); } catch (x) { b.disabled = false; toast(x.message); } };
function words({ link: l, waiting, busy, problem: p }) {
  const safe = 'Your progress is saved on this device, and it syncs when the server can be reached.';
  if (busy) return ['Syncing…', null]; if (l.state === 'apart') return ['Syncing is paused', PAUSED[l.why] || PAUSED.undone]; const last = l.last ? `Last synced ${ago(l.last)}` : 'Not synced yet', more = waiting ? `${last}. ${n(waiting, 'change is', 'changes are')} waiting on this device.` : `${last}. Everything is synced.`;
  return [more, !p ? l.lost ? `${n(l.lost, 'change', 'changes')} couldn't be saved on the server.` : l.told && Date.now() - l.told.at < 7 * 86400000 ? l.told.why === 'reset' ? 'Your progress was reset on the server, so it was reset on this device too.' : 'This device took the progress you chose on another device. What was here before is in the backups below.' : null : p.kind === 'away' ? `We can't reach the server right now. ${safe}` : p.kind === 'signin' ? `You need to sign in to the server again. ${safe}` : p.kind === 'old' ? `Auto-sync needs a newer version of Kakueki on the server. Its owner can update it. Your progress is saved on this device.` : p.text];
}
function syncPanel() {
  const l = linked(), line = h('p.jn-state', { role: 'status' }), why = h('p.jn-why'), again = h('a.btn', { href: '#/connect/signin' }, 'Sign in again'), pick = h('a.btn', { href: '#/connect/copies' }, 'Choose which progress to keep'), more = h('div.form.jn-slot'), mine = h('div.form.jn-slot'), joined = look().then(() => askServer('join')), name = h('strong', nameOf(l)), version = h('small.jn-at'), now = h('button.btn.main', { type: 'button', onclick: () => syncNow(true) }, 'Sync now');
  const auto = h('input', { type: 'checkbox', checked: !!l.auto, onchange: e => setAuto(e.target.checked).catch(x => { e.target.checked = !e.target.checked; toast(x.message); }) });
  const draw = () => { const s = status(); if (!s.link) return; const [a, b] = words(s); if (line.textContent !== a) line.textContent = a; if (why.textContent !== (b || '')) why.textContent = b || ''; why.hidden = !b; again.hidden = s.problem?.kind !== 'signin'; now.disabled = s.busy; now.hidden = s.link.state === 'apart'; if (s.link.name) name.textContent = s.link.name; version.textContent = `${short(s.link.url)}${s.link.version ? `, Kakueki ${s.link.version}` : ''}. Signed in as ${s.link.user}.`; };
  let was = false; const on = () => { if (el.isConnected) was = true; else if (was) return stop(); draw(); }, stop = () => { removeEventListener('kk-sync', on); clearInterval(tick); }, tick = setInterval(on, 30000); addEventListener('kk-sync', on); draw();
  const el = h('div.panel.form', h('h2', 'Sync with your server'), h('p.jn-at', 'Connected to ', name, h('br'), version), h('p', 'Your progress is saved on this device and on the server.'),
    h('div.form', { 'data-lock': 'server' }, h('label.switch', auto, h('span', h('strong', 'Auto-sync for offline progress'), h('small', 'Sends what you study to the server, and gets what you studied on your other devices. It works while Kakueki is open.')))), awaySwitch(joined), line, why, again, now, pick, h('small', 'Merge both, or use the copy on this device or on the server. You\'ll see what\'s in each one first.'), more, mine,
    h('a.btn', { href: '#/connect/change', 'data-lock': 'server' }, 'Change server'), h('a.btn', { href: '#/connect/disconnect', 'data-lock': 'server' }, 'Disconnect'), h('small', 'Your progress stays on this device and on the server.'));
  const list = (here, there) => (here.length > 0 || there.length > 0) && h('details', h('summary', 'Progress backups'), h('p.muted', 'Made automatically before your progress is merged or replaced. We keep the last three on this device and the last three on the server.'), backups('On this device', here, putHere), backups('On the server', there, k => () => go('#/connect/restore/' + k.id)));
  look().then(async s => { if (!s.link) return; fill(mine, list(s.kept, [])); const j = await joined; fill(more, lessons(j.course)); fill(mine, list(s.kept, j.kept)); }).catch(() => {}); return el;
}
// The part of Settings about servers: in the full app, and in an app that shows a server's own pages.
export function connectPanel() {
  if (canSync()) {
    if (linked()) return syncPanel(); const mine = h('div.jn-slot'); look().then(s => (s.link ? el.replaceWith(syncPanel()) : fill(mine, s.kept.length > 0 && h('details', h('summary', 'Progress backups'), h('p.muted', 'Made automatically before your progress on this device is merged or replaced. We keep the last three.'), backups('On this device', s.kept, putHere))))).catch(() => {}); // Settings may be drawn before the link is known
    const el = h('div.panel.form', h('h2', 'Sync with a server'), h('p', 'Your progress is saved on this device. If you connect to a Kakueki server, it\'s saved there too, and you can use it on all your devices.'), h('a.btn', { href: '#/connect', 'data-lock': 'server' }, 'Connect to a server'), h('small', 'You can keep studying offline. Your progress syncs by itself, and you can disconnect at any time.'), mine); return el;
  }
  if (!/ KakuekiClient\//.test(navigator.userAgent)) return null; const name = h('strong', location.host), version = h('small'), more = h('div.form.jn-slot');
  api('join').then(j => { if (j.name) name.textContent = j.name; version.textContent = (j.name ? location.host + ', ' : '') + 'Kakueki ' + j.version; fill(more, lessons(j.course)); }).catch(() => {});
  return h('div.panel.form', h('h2', 'Server'), h('p.jn-at', 'Connected to ', name, h('br'), version), h('p', 'Your progress is saved on this server.'), h('p.muted', isSecureContext ? 'You can still study offline. Your answers are saved to the server when you\'re back online. Tests, and audio you haven\'t played yet, need a connection.' : 'You need a connection to the server when you open Kakueki. If you lose the connection while you\'re studying, your answers wait on this device until it\'s back.'), more, h('a.btn', { href: 'kakueki-app:server' }, 'Change server'));
}
const locky = p => { p.box.dataset.lock = 'level'; return p; };
function lessons(c) {
  const diff = changes(c); if (!diff) return null;
  const pick = c.original && locky(picker('Which version of the lessons do you want?', 'lessons', LESSONS, setting('lessons') === 'original' ? 'original' : 'server')); pick?.box.addEventListener('change', async () => { await saveSettings({ lessons: pick.value }); try { if (linked()) { const p = await syncNow(true); if (p) return toast('The lessons change the next time this device syncs with the server.'); } S.content = null; await loadAll(); dispatchEvent(new Event('kk-line')); toast(pick.value === 'original' ? 'You now have the original lessons.' : 'You now have the server\'s lessons.'); } catch (e) { toast(e.message); } });
  return [h('h3', 'This server\'s customized lessons'), diff, h('small', 'If the owner changes the lessons, you get the new version. You keep your progress, even for lessons they remove.'), pick?.box];
}
