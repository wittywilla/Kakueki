// Settings: resetting progress, and deleting the account or everything on this device. The owner of a server decides who may do it, and the server makes sure (server/ERASING.md).
import { h, fill, $app, api, S, flush, loadAll, go, sheet, toast } from './core.js';
import { keyFor } from './account.js';
import { keepCopy } from './inside.js';
import { follow } from './rounds.js';
import { alone, ask as askServer, canSync, linked, look, status } from './sync.js';
import { passwordKey } from './secret.js';
import { sync } from './write.js';
import { mike } from './mascot.js';
import { askFirst, askTheirs, controls } from './parental.js';

const n = (x, one, many) => `${x.toLocaleString()} ${x === 1 ? one : many}`, when = ts => new Date(ts).toLocaleString('en', { dateStyle: 'medium', timeStyle: 'short' });
const inside = () => !!S.user.inside,
  // The full app keeps progress here, and may be connected to a server that has it too. Resetting then starts on the server, and this device takes the empty copy, so nothing can come back. A deletion is one place at a time, and each button names its place.
  server = () => (canSync() ? linked() : null), called = l => l.name || l.url.replace(/^https?:\/\/|\/$/g, ''), here = () => (S.user.desktop ? 'this computer' : inside() ? 'this device' : 'this server');
// What this browser keeps for one person. Everything else it remembers is about the device, such as sound being off.
const MINE = ['kk-anime', 'kk-code-unsaved', 'kk-state', 'kk-content', 'kk-deck'], drop = k => { try { localStorage.removeItem(k); } catch {} };
// Pictures on stamps go too: they can be a present with somebody's name on it.
const forget = name => { try { indexedDB.deleteDatabase('kakueki-stamps'); } catch {} for (const k of [...MINE, ...['queue', 'writing', 'today', 'later', 'express', 'ghosts', 'lesson-notes', 'reports', 'watched', 'food-card', 'psa', 'rooms', 'station', 'place'].map(x => `kk-${x}-${name.toLowerCase()}`)]) drop(k); try { for (const k of Object.keys(localStorage)) if (k.startsWith('kk-graded-')) drop(k); } catch {} };
// Lessons someone was writing and hadn't published. They aren't progress, so a reset leaves them, and only deleting the account takes them.
const dropDrafts = name => { try { for (const k of Object.keys(localStorage)) if (k.startsWith(`kk-draft:${name.toLowerCase()}:`)) drop(k); } catch {} };
// Nobody is signed in here any more, so the copy kept for studying offline goes. Answers that are still waiting stay, for when they sign in again.
export const tidyUp = () => drop('kk-state');

// What would be erased, in numbers, without the lines that are zero.
function erased(x) {
  const say = [[x.words, 'word or character you\'ve studied', 'words and characters you\'ve studied'], [x.answers, 'answer, and your review schedule', 'answers, and your review schedule'], [x.days, 'study day, and your streak', 'study days, and your streak'], [x.stories, 'story, quest or conversation finished', 'stories, quests and conversations finished'], [x.writing, 'character you\'ve practised writing', 'characters you\'ve practised writing'], [x.tests, 'practice test', 'practice tests'], [x.races, 'Express challenge record', 'Express challenge records']].filter(r => r[0]).map(([k, a, b]) => n(k, a, b));
  return [...say, 'Your points, your stamps, and anything you got in the shop'];
}
// Backups belong to whoever runs the server, so this says what may still be in them. me: the reader is that owner.
function kept(b, me) {
  const they = me ? 'you' : 'the owner', put = `until ${they} delete${me ? '' : 's'} them.`;
  if (!b.daily && !b.other) return me ? 'There are no backups right now. If you keep copies somewhere else, they still have your data.' : 'There are no backups on this server right now. If its owner keeps copies somewhere else, they may still have your data.';
  return ['Older backups may still have your data.', b.daily && (b.days ? `Daily ones are replaced after about ${b.days} days.` : `Daily backups are switched off, so the ones already made stay ${put}`), b.other && `${b.daily ? 'Other backups' : 'They'} stay ${put}`, me ? 'Restoring one brings it back.' : 'The owner can use one to bring it back.'].filter(Boolean).join(' ');
}
const list = (title, rows) => [h('h3', title), h('ul.er-list', rows.map(r => h('li', r)))];

// The words for each of the two, in each place. ask: the owner has to agree first. l: this is about the connected server's copy.
function words(what, d, ask, l) {
  const on = l ? called(l) : here(), del = what === 'delete', dev = !l && inside(), owner = !l && S.user.owner, other = !l && del && server();
  const gone = erased(d.has); if (del && controls()) gone.push(l ? 'The parental controls on that account' : 'Parental controls, and their PIN'); if (del) gone.push(...(dev ? ['Your settings and backups on this device'] : [`Your account, ${l ? l.user : S.user.name}, with its password and recovery code`, 'Your settings, and any backups of your progress kept with your account', d.has.reports > 0 && n(d.has.reports, 'problem report you sent', 'problem reports you sent'), d.has.designs > 0 && n(d.has.designs, 'stamp you designed', 'stamps you designed'), d.wipes && 'Every backup Kakueki made on this computer'])); else gone.push(dev ? 'Any backups of your progress on this device' : 'Any backups of your progress kept with your account', l && 'The same progress on this device, and its backups');
  const stay = del ? [dev && 'The Kakueki app and its lessons. To remove those too, delete the app.', d.wipes && !dev && 'Kakueki itself, and any lessons you changed', other && `Your account and progress on ${called(other)}. To erase those too, delete that account first.`, l && controls() && 'The parental controls on this device', l && `Your progress on this device, and on any other device with the full app. To erase it here too, come back and choose "${hereButton()}".`] : [dev ? 'Your settings' : 'Your account, password and settings', controls() && 'Parental controls, and their PIN', !dev && d.has.reports > 0 && 'Problem reports you sent'];
  return {
    button: ask ? (del ? `Ask to delete my account${l ? ` on ${on}` : ''}` : 'Ask to reset my progress') : del ? (l ? `Delete my account on ${on}` : other ? hereButton() : dev ? 'Erase everything on this device' : 'Delete my account') : 'Reset my progress',
    title: del ? (dev ? 'Erase everything on this device?' : l ? `Delete your account on ${on}?` : 'Delete your account?') : dev ? 'Reset your progress on this device?' : 'Reset your progress?',
    lead: del ? (dev ? 'Kakueki starts again, as if you\'d just installed it.' : `This deletes your account and everything in it from ${on}.`) : l ? `You start again from the first stop, on ${on} and on this device.` : 'You start again from the first stop.',
    gone: gone.filter(Boolean), stay: stay.filter(Boolean),
    notes: [!dev && !del && 'It counts for every device you use, the next time each one connects. Progress a device hasn\'t sent by then is erased too. The full app asks you about it first.', !dev && del && !l && 'It counts for every device you use. Anything they haven\'t sent yet is erased too.', l && del && 'Syncing stops.', other && status().waiting > 0 && `${n(status().waiting, 'change', 'changes')} on this device ${status().waiting === 1 ? 'hasn\'t' : 'haven\'t'} reached ${called(other)} yet, and will be lost.`, other && 'This device stops syncing first, so nothing is erased there.', !dev && del && 'You\'re signed out everywhere.', dev || d.wipes ? 'Copies you saved yourself aren\'t touched.' : kept(d.backups, owner)].filter(Boolean),
  };
}

// How someone shows they mean it: their password on a server, and a typed word on a device of their own. Where there are parental controls, a grown-up's PIN has been asked for already (how: 'pin'), so the word isn't needed.
// key: what to send. It's null if they have to try again.
const hereButton = () => (inside() ? 'Erase everything on this device' : 'Delete my account on this computer');
function confirmation(what, how, no, l) {
  const dev = !l && inside(), word = what === 'delete' ? 'erase' : 'reset'; if (dev && how === 'pin') return { parts: [], key: async () => ({ sure: true }) };
  const rest = { 'aria-describedby': 'er-err', required: true }, field = dev ? h('input.type', { id: 'er-word', autocomplete: 'off', autocapitalize: 'none', autocorrect: 'off', spellcheck: 'false', ...rest }) : h('input.type', { id: 'er-pw', type: 'password', autocomplete: 'current-password', maxlength: 200, ...rest });
  return {
    field, parts: [!dev && h('input', { type: 'text', autocomplete: 'username', value: l ? l.user : S.user.name, hidden: true }), h('label', { for: field.id }, dev ? ['Type ', h('strong', word), ' to confirm'] : l ? `Your password for ${called(l)}` : 'Your password'), field],
    key: async () => { if (l) return { key: await passwordKey(field.value, (await askServer('salt', { name: l.user })).salt) }; if (!dev) return { key: await keyFor(S.user.name, field.value) }; if (field.value.trim().toLowerCase() === word) return { sure: true }; no(`Type ${word} to carry on. Nothing has been erased.`); return null; },
  };
}
function box(what, d, how, { redraw, boot, l }) {
  const ask = d[what].mode === 'ask', dev = !l && inside(), del = what === 'delete', w = words(what, d, ask, l), err = h('p.err', { id: 'er-err', role: 'alert' });
  const yes = h('button.btn.wide.er-go', w.button), no = m => { err.textContent = m; sure.field?.select(); yes.disabled = false; (sure.field || yes).focus(); }, sure = confirmation(what, how, no, l);
  const copy = h('button.btn', { type: 'button', onclick: async () => { copy.disabled = true; try { await flush(); await sync(); await keepCopy(); } finally { copy.disabled = false; } } }, 'Save a copy of my progress');
  async function send(e) {
    e.preventDefault(); if (yes.disabled) return; err.textContent = '';
    yes.disabled = true; yes.textContent = 'Just a moment…'; await new Promise(r => setTimeout(r, 30));
    try {
      const key = await sure.key(); if (!key) return; const other = dev && del && server(), r = await (l ? askServer : api)('erase', { what, mode: d[what].mode, ...key });
      if (r.waiting) { close(); toast('Your request was sent to the owner.'); return redraw(); } if (l) return await after(what, l, close, redraw); if (other) askServer('logout', {}, true).catch(() => {}); const name = S.user.name || ''; forget(name); close(); if (del) { dropDrafts(name); return bye(dev, boot); }
      await loadAll(); dispatchEvent(new Event('kk-line')); go('#/'); toast('Your progress was reset. Welcome back to the first stop.');
    } catch (x) {
      if (x.status === 401) { close(); if (!l) return boot(); toast(`You need to sign in to ${called(l)} again.`); return go('#/connect/signin'); } if (x.data?.changed) { close(); toast(x.message); return redraw(); }
      no(x.status ? x.message : 'We lost the connection, so we can\'t tell if that went through. Check your connection, then try again. It\'s safe to do it twice.');
    } finally { yes.disabled = false; yes.textContent = w.button; }
  }
  const top = h('h2', { tabindex: -1 }, w.title), close = sheet(w.title, h('div.erase', top, h('p', w.lead, ' ', h('strong', 'You can\'t undo this.')), ask && h('p.er-ask', h('strong', `The owner of ${l ? called(l) : 'this server'} has to agree first.`), ' They\'ll see your name, what you asked for, and the numbers below. Until they answer, nothing changes, and you can withdraw your request. Anything you study while you wait is erased too.', del && ' If they agree, you\'ll be signed out. That\'s how you\'ll know it\'s done.'),
    list('What\'s erased', w.gone), w.stay.length > 0 && list('What stays', w.stay), list('Good to know', w.notes), h('div.er-copy', copy, h('small', 'A file with everything you\'ve done. The full Kakueki app can open it if you change your mind.')),
    h('form.form', { onsubmit: send, novalidate: true }, sure.parts, err, yes)));
  document.querySelector('#sheet-root .sheet-in>.btn:last-child').textContent = 'Cancel'; top.focus({ preventScroll: true });
}
// It's done on the server. Now this device: it takes the empty copy, or stops syncing with an account that's gone.
async function after(what, l, close, redraw) {
  if (what === 'delete') { await alone(() => api('sync/link', { link: null }, true)).catch(() => {}); close(); S.content = null; await loadAll(); dispatchEvent(new Event('kk-line')); toast(`Your account on ${called(l)} is deleted. Your progress is still on this device.`); return redraw(); }
  let here = true; try { await alone(() => follow(api, askServer)); } catch { here = false; } forget(S.user.name || ''); close(); S.content = null; await loadAll(); dispatchEvent(new Event('kk-line')); go('#/');
  toast(here ? 'Your progress was reset. Welcome back to the first stop.' : `Your progress was reset on ${called(l)}. This device follows the next time it can reach it.`);
}
function bye(dev, boot) {
  if (dev) try { for (const k of Object.keys(localStorage)) if (k.startsWith('kk-')) localStorage.removeItem(k); } catch {} // nothing else here belongs to anyone
  const again = () => { S.user = S.data = null; S.content = null; S.cards = new Map(); dispatchEvent(new Event('kk-line')); history.replaceState(null, '', '#/'); boot(); }, at = h('h1', { tabindex: -1 }, dev ? 'Everything is erased' : 'Your account is deleted'), desk = S.user.desktop; S.user = null;
  fill($app(), h('main.auth', mike('wave', 130), at, h('p.lead', dev ? 'Nothing you did in Kakueki is on this device any more.' : 'Your progress is gone, and you\'re signed out everywhere.'), h('p', 'Thank you for travelling with us. You\'re welcome back at any time.'), h('button.btn.main', { type: 'button', onclick: again }, dev || desk ? 'Start again' : 'Done'))); scrollTo(0, 0); at.focus({ preventScroll: true });
}

// The part of Settings with both choices. It asks the server each time, because the owner may have changed something.
export function erasePanel(boot) {
  const body = h('div.form', h('p.muted', 'Just a moment…')), panel = h('section.panel.form', { id: 'erase', 'aria-labelledby': 'er-title' }, h('h2', { id: 'er-title' }, inside() ? 'Reset or erase' : 'Reset or delete'), body), dev = inside();
  const wrong = (e, l) => (e.status === 404 ? `${called(l)} needs a newer version of Kakueki before you can do this here. Its owner can update it.` : e.status === 401 ? `You need to sign in to ${called(l)} again first.` : e.status ? e.message : `We can't reach ${called(l)} right now, so your progress there can't be reset and your account there can't be deleted.`);
  let drawn = null; const place = () => server()?.url || null;
  const draw = async () => {
    // Settings can be the first page to open, before anything has read whether this app is connected.
    if (canSync()) try { await look(); } catch {} drawn = place();
    const at = panel.contains(document.activeElement) && document.activeElement.id, l = server(), again = h('button.btn', { type: 'button', onclick: () => draw() }, 'Try again'); let d, far = null, why = ''; try { d = await api('erase'); } catch (e) { return fill(body, h('p', e.status ? e.message : 'You\'re offline. Connect to the server to reset your progress or delete your account.'), again); }
    if (l) try { far = await askServer('erase'); } catch (e) { why = wrong(e, l); }
    fill(body, !l ? ['reset', 'delete'].map(what => part(what, d)) : [far ? ['reset', 'delete'].map(what => part(what, far, l)) : [h('p', { role: 'status' }, why), again], part('delete', d)]); if (at) (document.getElementById(at) || body.querySelector('button'))?.focus({ preventScroll: true });
  };
  const open = async (what, l, id) => {
    if (canSync()) try { await look(); } catch { return toast('Something went wrong on this device. Nothing has changed.'); } if (place() !== drawn) { await draw(); return toast('This app was just connected or disconnected. Look again before you carry on.'); }
    const how = await askFirst(what); if (!how) return; let d; try { await flush(); await sync(); if (l && !await askTheirs(askServer, what, called(l))) return; d = await (l ? askServer : api)('erase'); } catch (e) { return toast(l ? wrong(e, l) : e.status ? e.message : 'You\'re offline. Nothing has changed.'); }
    const m = d[what].mode, was = document.getElementById(id)?.dataset.mode; if (m !== was || d[what].request?.status === 'waiting') { await draw(); return toast('The owner of this server has just changed how this works. Look again before you carry on.'); } box(what, d, how, { redraw: draw, boot, l });
  };
  function part(what, d, l) {
    const { mode, request: r } = d[what], del = what === 'delete', w = words(what, d, mode === 'ask', l), id = !l && del && server() ? 'er-here' : 'er-' + what, where = l ? called(l) : 'this server', thing = del ? 'delete your account' : 'reset your progress';
    const note = t => h('small', { id: id + '-why' }, t), btn = (label, run) => h('button.btn', { type: 'button', id, 'data-mode': mode, 'data-lock-hint': what, 'aria-describedby': id + '-why', onclick: run }, label);
    if (r?.status === 'waiting') return h('div.er-part', h('p', { role: 'status' }, h('strong', del ? 'Waiting for the owner to delete your account' : 'Waiting for the owner to reset your progress')), h('button.btn', { type: 'button', id, 'aria-describedby': id + '-why', onclick: async () => { try { await (l ? askServer : api)('erase/withdraw', { what }); toast('Your request was withdrawn. Nothing was erased.'); await draw(); } catch (e) { toast(e.status ? e.message : l ? `We can't reach ${where} right now. Your request is still waiting.` : 'You\'re offline. Your request is still waiting.'); } } }, 'Withdraw my request'), note(`You asked on ${when(r.ts)}. Nothing changes until they answer.`));
    // It can still be reached with the keyboard, so that the reason is read out with it.
    const off = t => h('div.er-part', h('button.btn.er-off', { type: 'button', id, 'data-mode': mode, 'aria-disabled': 'true', 'aria-describedby': id + '-why', onclick: () => toast(t) }, w.button), note(t));
    if (mode === 'off') return off(`The owner of ${where} has turned this off. If you'd like to ${thing}, ask them.`);
    if (mode === 'owner') return off(l ? `You look after ${where}, and it needs an owner, so your account there can't be deleted on its own.` : 'You look after this server, and it needs an owner, so your account can\'t be deleted on its own. To close the server and delete everyone\'s data, stop Kakueki and delete its data folder.');
    return h('div.er-part', r?.status === 'declined' && h('p', h('strong', 'The owner said no to your last request.'), ' Nothing was erased. You can talk to them, or ask again.'), btn(w.button, () => open(what, l, id)), note(mode === 'ask' ? `The owner of ${where} has to agree first. You'll see what's erased before you ask.` : l ? (del ? `Erases your account on ${where}. Your progress on this device stays.` : `Starts again from the first stop, on ${where} and on all your devices. Your settings stay.`) : del && dev ? 'Erases your progress and settings, and starts again. You\'ll see what\'s erased before you confirm.' : del ? 'Erases your account and everything in it. You\'ll see what\'s erased before you confirm.' : 'Starts again from the first stop, and keeps your settings. You\'ll see what\'s erased before you confirm.'));
  }
  draw(); return panel;
}
