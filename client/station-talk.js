// Short exchanges with the people at My Station: choosing one that fits, showing it, and what they remember about you.
// There's no wrong answer here, nothing is scored, and nobody minds if you wander off.
import { h, add, fill, S, api, card, jp, record, speak, sayBtn, dayId, setting, engine, PARTICLES } from './core.js';
import { tapWord } from './read.js';
import { parseTokens, plain } from './text.js';
import { mike } from './mascot.js';
import { react, feeling } from './react.js';
import { more, LEVELS } from './talks.js';
import { PEOPLE, portrait, doing } from './station-people.js';
import { WHO, partOf } from './station-life.js';
import { choose } from './station-pick.js';
import { STATION_SCENES } from './stamp-station.js';

// None of these lines has been recorded yet, so they're silent. When the voice file has them, this becomes true and nothing else changes.
export const RECORDED = false;
const J = (src, tap = true) => jp(src, { more, tap: tap ? i => tapWord({ ...i, quiet: !RECORDED && !i.item }) : undefined });
const aloud = () => RECORDED && engine().voices.length > 0;
export const talksHere = () => S.content.spoken?.station || []; // a course kept from an older version has none

// ---- what they remember ----
// Kept on this device, one for each person who signs in. Only small things: who you've met, what you've talked about, and the odd favourite.
const KEY = () => 'kk-station-' + (S.user?.name || '').toLowerCase();
export const memory = () => { let m; try { m = JSON.parse(localStorage.getItem(KEY())); } catch {} return { met: {}, seen: {}, knows: [], level: '', ...m }; };
export const remember = m => { try { localStorage.setItem(KEY(), JSON.stringify(m)); } catch {} };
export const levelNow = (m = memory()) => (LEVELS.includes(m.level) ? m.level : LEVELS.includes(setting('line')) ? setting('line') : LEVELS.includes(setting('level')) ? setting('level') : 'N5');

const wordsIn = lines => { const m = new Map(); for (const l of lines) for (const k of parseTokens(l.jp)) { const v = !k.punct && !PARTICLES.has(k.surface) && S.byWord.get(k.lemma); if (v) m.set(v.id, v); } return [...m.values()]; };

// ---- special moments ----
export async function moment(id) { if (!STATION_SCENES.includes(id) || S.data.scenes?.[id]) return; try { const r = await api('scenes', { id, ending: 'done', day: dayId() }); S.data.scenes = r.scenes; S.data.wallet = r.wallet; } catch {} } // offline, it waits for the next time

// ---- on screen ----
export const faceOf = (id, mood = 'happy') => { const e = h('span.st-face', { 'aria-hidden': 'true' }); if (id === 'mike') { const m = mike(mood, 64); m.removeAttribute('role'); m.removeAttribute('aria-label'); e.append(m); } else { e.innerHTML = portrait(id); } return e; }; // only ever our own drawings
export const nameOf = id => [h('span', { lang: 'ja' }, J(PEOPLE[id].ja, false)), ' ', h('small', PEOPLE[id].en)];
export function talk(box, { id, now, came = false, react: scene, done }) {
  const m = memory(), level = levelNow(m), t = choose(talksHere(), id, level, { ...now, came, at: Date.now() }, m); if (!t) return false;
  const said = [], log = h('div.st-log', { role: 'log', 'aria-label': 'What was said' }), face = faceOf(id), foot = h('div.st-foot'), title = h('h2.st-name', { tabindex: -1 }, nameOf(id)); let en = m.en === true;
  const english = h('button.btn.quiet', { type: 'button', 'aria-pressed': String(en), onclick: () => { en = !en; english.setAttribute('aria-pressed', String(en)); log.classList.toggle('en', en); foot.classList.toggle('en', en); const now = memory(); now.en = en; remember(now); } }, 'English'), bye = h('button.btn.quiet', { type: 'button', onclick: () => done() }, 'Leave');
  const line = (l, me) => { said.push(l); const s = h('p.sentence', J(l.jp)); add(log, h('div.line.talk' + (me ? '.me' : ''), h('p.vh', me ? 'You' : PEOPLE[id].en), h('div.lrow', s, aloud() && sayBtn(plain(l.jp), 'Play audio', () => ({ role: me ? undefined : PEOPLE[id].voice === 'n' ? undefined : PEOPLE[id].voice }))), h('p.tr', l.en))); if (!me) { const f = feeling(l.en); if (f) { react(face, f); scene?.(id, f); } if (aloud()) speak(plain(l.jp), { role: PEOPLE[id].voice === 'n' ? undefined : PEOPLE[id].voice }); } };
  // Keep the newest line and the answers in sight, above the tabs.
  const show = () => foot.scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  let at = 0;
  const on = () => {
    while (at < t.steps.length && !t.steps[at].pick) line(t.steps[at++]); const s = t.steps[at]; if (!s) return end(); at++;
    fill(foot, h('div.opts', { role: 'group', 'aria-label': 'What do you say?' }, s.pick.map(o => h('button.opt', { type: 'button', onclick: () => { line(o, true); if (o.keep) { const k = memory(); if (!k.knows.includes(o.keep)) { k.knows.push(o.keep); remember(k); } } for (const x of o.reply || []) line(x); on(); foot.querySelector('button')?.focus({ preventScroll: true }); show(); } }, h('span', J(o.jp, false), h('span.tr', o.en))))));
  };
  const end = () => {
    const k = memory(), was = k.met[id]?.n || 0; k.met[id] = { n: was + 1, last: Date.now() }; k.seen[t.id] = Date.now(); remember(k);
    moment('st-hello').then(() => came && moment('st-came')).then(() => partOf(now.m) === 'night' && moment('st-night')).then(() => WHO.every(w => k.met[w]) && moment('st-everyone'));
    const fresh = wordsIn(said).filter(v => !card(v.id)).slice(0, 6);
    fill(foot, h('div.st-end', fresh.length > 0 && h('button.btn', { type: 'button', onclick: e => { record(fresh.map(v => ({ item: v.id, skill: 'recognise', rating: 1, source: 'story' }))); e.currentTarget.replaceWith(h('p.muted', { role: 'status' }, `${fresh.length} ${fresh.length === 1 ? 'word' : 'words'} added to your reviews.`)); } }, `Add ${fresh.length} new ${fresh.length === 1 ? 'word' : 'words'} to my reviews`), h('button.btn.main', { type: 'button', onclick: () => done() }, 'See you!')));
    bye.hidden = true;
  };
  if (en) { log.classList.add('en'); foot.classList.add('en'); }
  fill(box, h('section.st-talk', { 'aria-label': `Talking with ${PEOPLE[id].en}` }, h('header', face, h('div', title, h('p.muted', doing(now.seg))), english, bye), log, foot)); on(); title.focus({ preventScroll: true }); requestAnimationFrame(show); return true;
}
