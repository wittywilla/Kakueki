// My Room: a tatami room to look at, play with and decorate. The picture is room-scene.js, the rules are room-rules.js, and what there is to put in it is things.js.
import { h, add, fill, S, api, toast, sheet } from './core.js';
import { THINGS, thingOf } from './things.js';
import { roomScene, loadArt, picture, calm } from './room-scene.js';
import { RAILS, LOOKS, START, STEP, railOf, railsFor, boxOf, nearest, findRoom, move, putAway, repair, wrong } from './room-rules.js';
import { owns, gifts, thingSheet, collectPage, ruby, fresh } from './collect.js';
import { roomSound } from './room-sound.js';
import { effectsOn } from './sound.js';

// ---- saving ----
// Kept on this device first, then sent. What couldn't be sent waits here, and the newest arrangement wins wherever it was made.
const KEY = () => 'kk-rooms-' + (S.user?.name || '').toLowerCase(), held = () => { try { return JSON.parse(localStorage.getItem(KEY())) || {}; } catch { return {}; } }, hold = o => { try { localStorage.setItem(KEY(), JSON.stringify(o)); } catch {} };
export const roomAt = place => { const saved = S.data.rooms?.find(r => r.place === place), mine = held()[place]; return mine && mine.ts >= (saved?.ts || 0) ? mine : saved || null; };
let sending = null, again = false;
export function sendRooms() {
  if (sending) { again = true; return sending; }
  return sending = (async () => { do { again = false; for (const [place, r] of Object.entries(held())) { try { S.data.rooms = (await api('room', r)).rooms; } catch (e) { if (!e.status || e.status >= 500 || e.status === 401) return; } const now = held(); if (now[place]?.ts === r.ts) { delete now[place]; hold(now); } } } while (again); })().finally(() => { sending = null; });
}
export function keepRoom(r) { const o = held(); o[r.place] = { ...r, ts: Math.max(Date.now() + (S.skew || 0), (roomAt(r.place)?.ts || 0) + 1) }; hold(o); S.data.rooms = [...(S.data.rooms || []).filter(x => x.place !== r.place), o[r.place]]; return sendRooms(); }
addEventListener('online', () => S.user && sendRooms());

const GROUP = [['floor', 'Floor', t => t.at.includes('floor')], ['top', 'Table and shelves', t => t.at.some(k => ['table', 'shelf'].includes(k))], ['toko', 'Alcove', t => t.at.some(k => ['toko', 'scroll'].includes(k))], ['wall', 'On the wall', t => t.at.includes('wall')], ['garden', 'Outside', t => t.at.some(k => ['garden', 'veranda', 'eave'].includes(k))]];
const LOOK = { mats: 'Mats', walls: 'Walls', doors: 'Doors', garden: 'Garden', view: 'View' };

export function roomPage(page, part, sub) {
  if (part === 'things') return collectPage(page, sub);
  page.classList.add('roompage'); document.body.classList.add('at-room'); sendRooms();
  const saved = roomAt('room') || START; let things = repair(saved.things, owns), look = { ...saved.look }, deco = false, hand = null, undo = [], group = 'floor', timer = 0, alive = true, was = null;
  const said = h('p.rm-said', { role: 'status' }), now = h('p.rm-now'), bar = h('div.rm-bar'), tray = h('div.rm-tray', { hidden: true });
  const scene = roomScene({ onThing: id => (deco ? null : open(id)), onMike: () => { scene.react(['love', 'cheer', 'surprised', 'laugh'][Math.random() * 4 | 0]); if (effectsOn()) roomSound('purr'); }, onSay: t => { now.textContent = `Mike: ${t}`; } });
  const list = h('ul.rm-list'), box = h('details.rm-here', h('summary', 'What\'s in the room'), list);
  add(page, h('div.rm-head', h('h1', 'My Room'), now), scene.el, said, bar, tray, box);

  const draw = () => { scene.draw(things, look); fill(list, things.map(s => h('li', h('button.linkish', { type: 'button', onclick: () => open(s[0]) }, ruby(thingOf(s[0]).ja), ` ${thingOf(s[0]).name}`, h('small', `, ${where(s)}`))))); };
  const where = s => { const r = railOf(s[1], things); return r ? `${r.hang ? 'in' : r.kind === 'floor' ? 'at' : 'on'} ${r.name}`.replace('in the wall', 'on the wall').replace('in the alcove wall', 'on the alcove wall').replace('in the eaves', 'under the eaves').replace('on the alcove', 'in the alcove').replace('in the alcove wall', 'on the alcove wall').replace(/on the (back|front) of the garden/, 'at the $1 of the garden').replace('at the middle', 'in the middle') : ''; };
  const save = () => { clearTimeout(timer); timer = setTimeout(flush, 700); }, flush = () => { if (!timer) return; clearTimeout(timer); timer = 0; keepRoom({ place: 'room', name: '', look, things }); };
  const change = (next, words, nextLook) => { undo.push([things, look]); if (undo.length > 60) undo.shift(); things = next; if (nextLook) look = nextLook; draw(); save(); tools(); drawTray(); if (words) said.textContent = words; };
  const back = () => { if (hand) return drop(false); const u = undo.pop(); if (!u) return; [things, look] = u; draw(); save(); tools(); drawTray(); said.textContent = 'Undone.'; };

  // ---- just being there ----
  function open(id) {
    const x = thingOf(id), act = { sit: 'Ask Mike to sit here', nap: 'Tell Mike it\'s warm', eat: 'Call Mike for a snack', warm: 'Tell Mike it\'s warm', watch: 'Show Mike', play: 'Ask Mike to play' }[x.does];
    thingSheet(x, { acts: [close => act && things.some(s => s[0] === id) && h('button.btn.wide', { type: 'button', onclick: () => { close(); if (scene.go(id)) { scene.look(scene.doing().x); if (x.sound) roomSound(x.sound); } } }, act), close => h('button.btn.wide', { type: 'button', onclick: () => { close(); decorate(true); pick(id); } }, 'Move it')] });
  }
  function tools() {
    fill(bar, deco ? [h('button.btn.main', { type: 'button', onclick: () => decorate(false) }, 'Done'), h('button.btn', { type: 'button', disabled: !undo.length && !hand, 'aria-keyshortcuts': 'Control+Z', onclick: back }, hand ? 'Put it back' : 'Undo'), hand && things.some(s => s[0] === hand.id) && h('button.btn', { type: 'button', onclick: away }, 'Put away')]
      : [h('button.btn.main', { type: 'button', onclick: () => decorate(true) }, 'Decorate'), h('a.btn', { href: '#/room/things' }, 'Collection'), h('button.btn', { type: 'button', 'aria-label': 'Saved rooms', onclick: rooms }, 'Saved')]);
  }
  function decorate(on) { if (hand) drop(true); deco = on; page.classList.toggle('deco', on); scene.still(on); tray.hidden = !on; box.hidden = on; now.hidden = on; said.textContent = on ? 'Tap something to pick it up, or drag it where you want it.' : ''; if (!on) { undo = []; flush(); } tools(); drawTray(); bar.querySelector('.btn')?.focus({ preventScroll: true }); }

  // ---- picking up and putting down ----
  function pick(id) { if (hand) drop(true); const at = things.find(s => s[0] === id); hand = { id, from: things, spot: at || null }; if (!at) { const s = findRoom(id, things); if (!s) { hand = null; said.textContent = 'There\'s no room for it just now. Try putting something away first.'; return; } things = [...things, s]; hand.spot = s; } draw(); marks(); tools(); scene.node(id)?.classList.add('held'); scene.look(hand.spot[2]); tell(); scene.el.focus({ preventScroll: true }); }
  const tell = () => { said.textContent = `${thingOf(hand.id).name}, ${where(hand.spot)}. Tap a glowing place or use the arrow keys, then press Enter or Done.`; };
  // Every rail it could go on glows, where there's room.
  function marks() { const t = thingOf(hand.id), rest = things.filter(s => s[0] !== hand.id); fill(scene.mark, railsFor(t, rest).map(r => h('i', { class: 'rm-mark' + (r.id === hand.spot[1] ? ' on' : ''), style: `left:${r.x0}px;width:${r.x1 - r.x0}px;top:${r.hang ? r.y - 5 : r.y - 7}px` }))); }
  function put(spot) { const next = move(hand.from.some(s => s[0] === hand.id) ? hand.from : [...hand.from.filter(s => s[0] !== hand.id)], spot); if (!next) return false; things = next; hand.spot = spot; draw(); marks(); scene.node(hand.id)?.classList.add('held'); return true; }
  function drop(keep) { if (!hand) return; const { id, from } = hand, after = things; scene.node(id)?.classList.remove('held'); hand = null; fill(scene.mark); things = from; const same = JSON.stringify(from) === JSON.stringify(after); if (keep && !same) change(after, `${thingOf(id).name} is ${where(after.find(s => s[0] === id))}.`.replace(' is ,', ' is in place,')); else { draw(); tools(); drawTray(); said.textContent = ''; } if (keep && !same && effectsOn()) roomSound('pop'); }
  function away() { const id = hand.id, from = hand.from; hand = null; fill(scene.mark); things = from; change(putAway(from, id), `${thingOf(id).name} is back in the cupboard.`); }
  // The best place for a point in the room: the rail that's closest to it, and the nearest free spot along that.
  function aim(x, y) { const t = thingOf(hand.id), rest = hand.from.filter(s => s[0] !== hand.id), far = r => Math.abs(r.y - y) + Math.max(0, r.x0 - x, x - r.x1) * 1.2; for (const r of railsFor(t, rest).sort((a, b) => far(a) - far(b)).slice(0, 4)) { const q = nearest(hand.id, r.id, x, rest); if (q !== null && Math.abs(q - x) < 420 && put([hand.id, r.id, q])) return true; } return false; }

  let grab = null;
  scene.el.addEventListener('pointerdown', e => { if (!deco || e.button) return; const el = e.target.closest?.('.rm-thing'), [x, y] = scene.at(e.clientX, e.clientY); grab = { X: e.clientX, Y: e.clientY, el, x, y, on: false, id: el?.dataset.id, p: e.pointerId }; if (el) { const s = things.find(s => s[0] === grab.id), r = railOf(s[1], things); grab.dx = s[2] - x; grab.dy = r.y - y; } });
  scene.el.addEventListener('pointermove', e => {
    if (!grab?.id || e.pointerId !== grab.p) return; if (!grab.on) { if (Math.hypot(e.clientX - grab.X, e.clientY - grab.Y) < 7) return; grab.on = true; if (hand?.id !== grab.id) pick(grab.id); if (!hand) { grab = null; return; } scene.el.setPointerCapture(e.pointerId); }
    const b = scene.el.getBoundingClientRect(); if (e.clientX < b.left + 36) scene.nudge(-9); if (e.clientX > b.right - 36) scene.nudge(9); const [x, y] = scene.at(e.clientX, e.clientY); aim(x + grab.dx, y + grab.dy);
  });
  const lift = e => { if (!grab) return; const g = grab; grab = null; if (e.type === 'pointercancel') { if (g.on) drop(false); return; } if (g.on) { was = performance.now(); return drop(true); } };
  scene.el.addEventListener('pointerup', lift); scene.el.addEventListener('pointercancel', lift);
  scene.el.addEventListener('click', e => { if (!deco || was && performance.now() - was < 60) return; const id = e.target.closest?.('.rm-thing')?.dataset.id; if (hand) { if (id === hand.id) return drop(true); const [x, y] = scene.at(e.clientX, e.clientY), t = thingOf(hand.id), r = railOf(hand.spot[1], things); if (aim(x, y + (r.hang ? 0 : t.h * .3))) { tell(); marks(); } } else if (id) pick(id); });
  page.addEventListener('keydown', e => {
    if (!deco) { if (e.target === scene.el && /^Arrow(Left|Right)$/.test(e.key)) { e.preventDefault(); scene.nudge(e.key === 'ArrowLeft' ? -90 : 90); } return; }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); return back(); } if (e.target !== scene.el || !hand) { if (e.key === 'Escape' && hand) { e.preventDefault(); drop(false); } return; }
    const step = e.shiftKey ? 100 : STEP * 2, rest = hand.from.filter(s => s[0] !== hand.id), t = thingOf(hand.id), rails = railsFor(t, rest).sort((a, b) => a.y - b.y || a.x0 - b.x0);
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); const d = e.key === 'ArrowLeft' ? -1 : 1; for (let n = step; n < 1400; n += STEP) { const x = hand.spot[2] + d * n; if (!wrong([hand.id, hand.spot[1], x], rest) && put([hand.id, hand.spot[1], x])) { scene.look(x); return tell(); } } said.textContent = 'That\'s as far as it goes.'; }
    else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { e.preventDefault(); const at = rails.findIndex(r => r.id === hand.spot[1]), d = e.key === 'ArrowUp' ? -1 : 1; for (let i = at + d; rails[i]; i += d) { const x = nearest(hand.id, rails[i].id, hand.spot[2], rest); if (x !== null && put([hand.id, rails[i].id, x])) { scene.look(x); return tell(); } } said.textContent = 'There\'s nowhere further that way.'; }
    else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); const id = hand.id; drop(true); tray.querySelector(`[data-id="${id}"]`)?.focus({ preventScroll: true }); } else if (e.key === 'Escape') { e.preventDefault(); drop(false); } else if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); away(); bar.querySelector('.btn')?.focus(); }
  });

  // ---- the cupboard ----
  function drawTray() {
    if (!deco) return fill(tray); const mine = THINGS.filter(t => t.type === 'room' && owns(t.id)), on = tray.querySelector('.rm-items')?.scrollLeft || 0, f = document.activeElement?.closest?.('.rm-tray') && (document.activeElement.dataset.id || document.activeElement.dataset.g), looks = LOOKS.includes(group);
    const row = looks ? [...THINGS.filter(t => t.type === group && owns(t.id))].map(t => h('button.rm-item', { type: 'button', 'data-id': t.id, 'aria-pressed': String((look[group] || THINGS.find(x => x.type === group && x.price === 0)?.id) === t.id), onclick: () => change(things, `${t.name}.`, { ...look, [group]: t.id }) }, h('span.rm-slot'), h('span', t.name)))
      : mine.filter(GROUP.find(g => g[0] === group)[2]).map(t => h('button.rm-item', { type: 'button', 'data-id': t.id, 'aria-pressed': String(things.some(s => s[0] === t.id)), onclick: () => (hand?.id === t.id ? drop(true) : pick(t.id)) }, h('span.rm-slot'), h('span', t.name), things.some(s => s[0] === t.id) && h('small', 'In the room')));
    const items = h('div.rm-items', { role: 'group', 'aria-label': 'Things you own' }, row, h('a.rm-item.more', { href: '#/room/things' }, h('span', 'Find more')));
    fill(tray, h('div.rm-groups', { role: 'group', 'aria-label': 'What to change' }, [...GROUP.map(([k, t]) => [k, t]), ...Object.entries(LOOK)].map(([k, t]) => h('button.chip', { type: 'button', 'data-g': k, 'aria-pressed': String(k === group), onclick: () => { group = k; drawTray(); } }, t))), items);
    items.scrollLeft = on; if (f) tray.querySelector(`[data-id="${f}"],[data-g="${f}"]`)?.focus({ preventScroll: true }); loadArt(row.map(r => r.dataset.id)).then(() => row.forEach(r => fill(r.firstChild, picture(r.dataset.id)))).catch(() => {});
  }

  // ---- saved rooms ----
  function rooms() {
    flush(); const box = h('div.rm-saves'); let close; const slots = [1, 2, 3, 4, 5, 6].map(n => 'room:' + n);
    const show = () => fill(box, slots.map((p, i) => { const r = roomAt(p), full = r?.name; return h('div.rm-save', h('span', h('strong', full || `Space ${i + 1}`), h('small', full ? `${r.things.length} ${r.things.length === 1 ? 'thing' : 'things'}` : 'Empty')), full ? [h('button.btn', { type: 'button', onclick: () => { change(repair(r.things, owns), `${r.name} is set up.`, { ...r.look }); load().then(draw); close(); } }, 'Use'), h('button.btn.quiet', { type: 'button', 'aria-label': `Clear ${full}`, onclick: () => { keepRoom({ place: p, name: '', look: {}, things: [] }); show(); } }, 'Clear')] : h('button.btn', { type: 'button', onclick: () => { const input = h('input.type', { maxlength: 40, 'aria-label': 'Name for this room', value: ['My room', 'Winter room', 'Summer room', 'Tea time', 'Festival day', 'Quiet room'][i] }); fill(box, h('form.rm-name', { onsubmit: e => { e.preventDefault(); keepRoom({ place: p, name: input.value.trim() || `Room ${i + 1}`, look, things }); show(); } }, h('label', h('strong', 'Name for this room'), input), h('button.btn.main.wide', 'Save'))); input.select(); } }, 'Save this room here')); }));
    show(); close = sheet('Saved rooms', h('h2', 'Saved rooms'), h('p.muted', 'Keep up to six arrangements and switch between them. You keep everything you own either way.'), box);
  }

  const load = () => loadArt([...things.map(s => s[0]), ...Object.values(look)]).catch(() => toast('Some pictures couldn\'t be loaded. They\'ll appear once you\'re connected.'));
  tools(); load().then(() => { if (!alive) return; draw(); scene.wake(); });
  gifts().then(got => { if (!alive || !got.length) return; const n = got.map(thingOf).filter(Boolean); said.textContent = n.length === 1 ? `Something new for you: ${n[0].name}. It's in your collection.` : `${n.length} new things for you. They're in your collection.`; });
  const hide = () => flush(), leave = () => { alive = false; flush(); scene.stop(); document.body.classList.remove('at-room'); removeEventListener('hashchange', leave); removeEventListener('pagehide', hide); }; addEventListener('pagehide', hide); setTimeout(() => addEventListener('hashchange', leave));
}
export const roomLink = () => h('a.tile.rm-link', { href: '#/room' }, h('span', h('strong', 'My Room'), h('span', 'Decorate a tatami room with things you earn')));
