// Parental controls from the owner's side: turning them on for someone's account, choosing what's locked, and putting a forgotten PIN right.
import { h, S, toast } from './core.js';
import { act, ask, call, line } from './server-ui.js';
import { box, choices, freshPin, pinForm, twoPins } from './parental.js';
import { CHILD } from './locks.js';

const shared = { inside: false }, cancel = close => h('button.btn.quiet.wide', { type: 'button', onclick: close }, 'Cancel');
const send = async (u, body) => { await call('controls', { id: u.id, ...body }); };
// A new PIN never leaves this page as it was typed, the same as a password.
const pinOf = async pins => { const { send: { salt, key } } = await freshPin(pins.value); return { salt, key }; };
const turnOn = (u, again) => box('Make this a child\'s account', close => {
  const pins = twoPins(), pick = choices({ locks: CHILD, most: null }, shared);
  return [h('h2', `Parental controls for ${u.name}`), h('p', `${u.name} can learn, play and read as before. Anything that could lose progress or change the account needs this PIN, on every device.`), pinForm('Turn them on', async () => { const pin = await pinOf(pins); await send(u, { do: 'on', ...pin, ...pick.value }); close(); toast(`Parental controls are on for ${u.name}.`); again(); }, pins.el, pick.el), cancel(close)];
});
const change = (u, again) => box('What\'s locked', close => { const pick = choices(u.controls, shared); return [h('h2', `What's locked for ${u.name}`), pinForm('Save', async () => { await send(u, { do: 'change', ...pick.value }); close(); toast('Saved.'); again(); }, pick.el), cancel(close)]; });
const newPin = (u, again) => box('Set a new PIN', close => { const pins = twoPins(); return [h('h2', `A new PIN for ${u.name}`), h('p', 'The old one stops working straight away. Progress and settings stay as they are.'), pinForm('Set the PIN', async () => { const pin = await pinOf(pins); await send(u, { do: 'pin', ...pin }); close(); toast('The new PIN is set.'); again(); }, pins.el), cancel(close)]; });
const turnOff = (u, again) => async () => { if (!await ask('Turn off parental controls?', `Everything in ${u.name}'s account will be open to them, without a PIN.`, 'Turn them off', { points: [[1, 'Their progress and settings stay as they are.']] })) return; await send(u, { do: 'off' }); toast(`Parental controls are off for ${u.name}.`); again(); };

export function family(u, again) {
  const on = u.controls, me = u.name === S.user.name, b = (t, f, id) => act(t, f, '', { id: `sv-pc-${id}-${u.id}`, 'aria-label': `${t}: ${u.name}` });
  if (!on) return [me ? line('A child uses this account', 'Keeps progress and settings safe behind a PIN.', h('a.btn', { href: '/#/parents' }, 'Parental controls')) : line(`${u.name} is a child`, 'Keeps their progress and settings safe behind a PIN. Learning stays open.', b('Make this a child\'s account', () => turnOn(u, again), 'on'))];
  return [h('div.line.pc-on', h('div', h('strong', 'Parental controls are on'), h('p', 'Forgotten the PIN? Set a new one here.')), h('div.acts', b('What\'s locked', () => change(u, again), 'what'), b('Set a new PIN', () => newPin(u, again), 'pin'), b('Turn off', turnOff(u, again), 'off')))];
}
