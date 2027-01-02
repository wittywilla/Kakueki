// Signing in, creating an account, and getting back in without a password.
import { plateLine } from './plate.js';
import { h, fill, $app, api, S, sheet, toast, copyText } from './core.js';
import { mike } from './mascot.js';
import { passwordKey, codeKey, newCode, random, weakness, MIN } from './secret.js';

export const field = (id, label, attrs, help) => [h('label', { for: id }, label), h('input.type', { id, required: true, 'aria-describedby': help ? id + '-h' : null, ...attrs }), help && h('small', { id: id + '-h' }, help)], val = id => document.getElementById(id).value;
const name = () => field('nm', 'Name', { autocomplete: 'username', maxlength: 40 }), fresh = label => [field('pw', label, { type: 'password', autocomplete: 'new-password', maxlength: 200 }, `${MIN} characters or more. Three or four unrelated words work well.`), h('label.seepw', h('input', { type: 'checkbox', onchange: e => { document.getElementById('pw').type = e.target.checked ? 'text' : 'password'; } }), 'Show password')];
// Working out the key is slow on purpose, which is what makes guessing a stolen one slow too.
export const form = (label, run, ...kids) => { const err = h('p.err', { role: 'alert' }), go = h('button.btn.main.wide', label); return h('form.panel.form', { onsubmit: async e => { e.preventDefault(); if (go.disabled) return; err.textContent = ''; go.disabled = true; go.textContent = 'Just a moment…'; await new Promise(r => setTimeout(r, 30)); try { await run(); } catch (x) { err.textContent = x.message; } finally { go.disabled = false; go.textContent = label; } } }, ...kids, err, go); };
export const strong = (pw, who) => { const w = weakness(pw, who); if (w) throw new Error(w); };
export const keyFor = async (who, pw) => passwordKey(pw, (await api('salt', { name: who })).salt);
export async function fresher(pw) { const salt = random(16), code = newCode(); return { code, send: { salt, key: await passwordKey(pw, salt), recovery: await codeKey(code) } }; }

// Shown once. Nobody else ever has it, the server included. Until someone says they've saved it, this device remembers to remind them, in case the page is closed first.
const UNSAVED = 'kk-code-unsaved', remember = on => { try { on ? localStorage.setItem(UNSAVED, '1') : localStorage.removeItem(UNSAVED); } catch {} }, unsaved = () => { try { return localStorage.getItem(UNSAVED) === '1'; } catch { return false; } };
export function showCode(code, then) {
  const text = `Kakueki recovery code: ${code}`, err = h('p.err', { role: 'alert' }), stay = e => { e.preventDefault(); e.returnValue = ''; }, ok = h('input', { type: 'checkbox', id: 'rc-ok', onchange: () => { err.textContent = ''; } }); remember(true); addEventListener('beforeunload', stay);
  const next = h('button.btn.main.wide', { type: 'button', onclick: () => { if (!ok.checked) { err.textContent = 'Save the code somewhere first, then switch on "I\'ve saved it".'; ok.focus(); return; } remember(false); removeEventListener('beforeunload', stay); then(); } }, 'Continue');
  fill($app(), h('main.auth', mike('conductor', 120), h('h1', { tabindex: -1 }, 'Save your recovery code'), h('p', h('strong', 'You\'ll only see this once.'), ' If you forget your password, it\'s how you get back in. Write it down, or keep it in a password manager.'), h('div.panel.form', h('p.svpass.codeticket', { translate: 'no' }, code), h('div.svacts', h('button.btn', { type: 'button', onclick: async () => toast(await copyText(text) ? 'Copied. Now paste it somewhere safe.' : 'Couldn\'t copy it. Write it down, or save it as a file.') }, 'Copy'), h('a.btn', { download: 'kakueki-recovery-code.txt', href: 'data:text/plain;charset=utf-8,' + encodeURIComponent(text + '\n'), onclick: () => { removeEventListener('beforeunload', stay); setTimeout(() => !ok.checked && next.isConnected && addEventListener('beforeunload', stay), 500); } }, 'Save as a file')), h('label.switch', ok, h('span', h('strong', 'I\'ve saved it'), h('small', 'Nobody can look it up for you, not even the owner of this server.'))), err, next)));
  document.querySelector('h1').focus(); scrollTo(0, 0);
}
// On the map, if the code was on screen but never marked as saved.
export function codeNotice(boot) {
  if (S.user.inside || !unsaved()) return null; const box = h('section.panel.update', h('h2', 'Did you save your recovery code?'), h('p', 'It\'s the only way back in if you forget your password. If you didn\'t save it, make a new one.'), h('div.stack', h('button.btn.wide.main', { type: 'button', onclick: () => renew(boot) }, 'Make a new code'), h('button.btn.wide', { type: 'button', onclick: () => { remember(false); box.remove(); } }, 'I have it'))); return box;
}
const page = (title, lead, ...kids) => { fill($app(), h('main.auth', mike('wave', 150), h('h1', ...title), h('p.lead', lead), ...kids, plateLine())); document.querySelector('.auth input')?.focus({ preventScroll: true }); };
const brand = [h('img.brandmark', { src: '/favicon.svg', width: 44, height: 44, alt: '' }), h('span', { lang: 'ja' }, '各駅'), ' Kakueki'], link = (t, fn) => h('button.btn.quiet.wide', { type: 'button', onclick: fn }, t);

export function auth(st, boot, view = st.needsSetup ? 'join' : 'in') {
  const go = v => () => auth(st, boot, v);
  if (view === 'join') return page(brand, st.needsSetup ? 'Learn Japanese one station at a time. ' + (st.desktop ? 'Your account is kept on this computer only. There\'s no email to give, and nothing to sign up for online.' : 'Let\'s set up your account.') : 'Create your account.', form('Create account', async () => { const who = val('nm').trim(), pw = val('pw'); strong(pw, who); const f = await fresher(pw); await api('signup', { name: who, ...f.send }); showCode(f.code, boot); }, name(), fresh('Password')), !st.needsSetup && link('I have an account', go('in')));
  if (view === 'forgot') return page(['Back on track'], 'Use your recovery code, or a reset code from the owner of this server.', form('Set new password', async () => { const who = val('nm').trim(), pw = val('pw'); strong(pw, who); const code = await codeKey(val('cd')), f = await fresher(pw); await api('recover', { name: who, code, ...f.send }); showCode(f.code, boot); }, name(), field('cd', 'Recovery or reset code', { autocomplete: 'off', autocapitalize: 'characters', spellcheck: 'false', maxlength: 40 }), fresh('New password')), link('Back to sign in', go('in')));
  page(brand, 'Welcome back.', form('Sign in', async () => { const who = val('nm').trim(); await api('login', { name: who, key: await keyFor(who, val('pw')) }); await boot(); }, name(), field('pw', 'Password', { type: 'password', autocomplete: 'current-password', maxlength: 200 })), link('I forgot my password', go('forgot')), st.signup && link('Create an account', go('join')));
}
const current = () => field('cp', 'Current password', { type: 'password', autocomplete: 'current-password' }), who = () => h('input', { type: 'text', autocomplete: 'username', value: S.user.name, hidden: true });
const renew = boot => { const close = sheet('New recovery code', h('div.report', h('h2', 'New recovery code'), h('p.muted', 'Your old code stops working as soon as you make a new one.'), form('Make a new code', async () => { const code = newCode(); await api('recovery-code', { key: await keyFor(S.user.name, val('cp')), recovery: await codeKey(code) }); close(); showCode(code, boot); }, who(), current()))); };
export function accountButtons(boot) {
  return [h('button.btn', { 'data-lock': 'account', onclick: () => { const close = sheet('Change password', h('div.report', h('h2', 'Change password'), h('p.muted', 'Your other devices will be signed out.'), form('Change password', async () => { const pw = val('pw'); strong(pw, S.user.name); const salt = random(16); await api('password', { key: await keyFor(S.user.name, val('cp')), salt, next: await passwordKey(pw, salt) }); close(); toast('Password changed.'); }, who(), current(), fresh('New password')))); } }, 'Change password'),
    h('button.btn', { 'data-lock': 'account', onclick: () => renew(boot) }, 'New recovery code')];
}
