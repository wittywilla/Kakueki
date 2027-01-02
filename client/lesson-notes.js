// A quiet note on the map when the server's owner changed, switched off or brought back a lesson someone is partway through. Nobody else is told.
import { h, S, card } from './core.js';
import { stationState } from './learn.js';

const KEY = () => `kk-lesson-notes-${(S.user?.name || '').toLowerCase()}`, seen = () => { try { return +localStorage.getItem(KEY()) || 0; } catch { return 0; } }, FRESH = 30 * 86400000;
const SAY = {
  off: n => [`${n} isn't on the map for now`, 'The server\'s owner switched this lesson off. Everything you learned there is kept, and its words still come up in your reviews.'],
  back: n => [`${n} is back`, 'It\'s on the map again, and you can carry on where you left off.'],
  changed: n => [`${n} has changed`, 'The server\'s owner edited this lesson since you started it. What you\'ve learned is kept.'],
  restored: n => [`${n} is the original again`, 'The server\'s owner put this lesson back as Kakueki made it. What you\'ve learned is kept.'],
};
export function notesFor(notices, { stations, has, state, since = 0, now = Date.now() }) {
  return (notices || []).filter(n => { if (n.ts <= since || now - n.ts > FRESH || !SAY[n.what]) return false; const s = stations.find(s => s.id === n.id); if (!s) { const k = (n.items || []).filter(has).length; return n.what === 'off' && k > 0 && k < n.items.length; } const x = state(s); return n.what !== 'off' && x.n > 0 && !x.done; });
}
export function lessonNotes() {
  const all = notesFor(S.content.notices, { stations: S.content.stations, has: id => !!card(id), state: stationState, since: seen() }); if (!all.length) return null;
  const box = h('section.panel.lesson-notes', { 'aria-label': 'Changes to your lessons' }, all.slice(0, 3).map(n => { const [t, about] = SAY[n.what](n.name); return h('div', h('h2', t), h('p', about), n.what !== 'off' && h('p', h('a', { href: '#/station/' + n.id }, `Go to ${n.name}`))); }), all.length > 3 && h('p.muted', `${all.length - 3} more of your lessons changed too.`),
    h('button.btn.wide', { type: 'button', onclick: () => { try { localStorage.setItem(KEY(), Math.max(...all.map(n => n.ts))); } catch {} box.remove(); document.querySelector('main')?.focus?.(); } }, 'OK'));
  return box;
}
