// Hands-on pieces for the quests about visiting and living in Japan. scenes.js adds these to the ones every quest has.
// setup: move to a room and say what's going on. letter: read a letter, sign or contract and say what it wants. steps: put actions in order.
import { h, fill } from './core.js';
export const abroadTools = (s, { panel, g, J, T, only, tell, react, judge, next, live, mood, sfx, show, english, count, talk }) => ({
  async setup(text, room, npc) { show(room + '-room', npc); mood('think'); sfx({ call: 'phone-ring', entry: 'doorbell', locker: 'keys', gate: 'door-auto', hanko: 'door-open' }[room]); talk(''); fill(panel, h('p.kicker', T('Your situation')), h('p.brief', T(text))); await next('I\'m ready'); return live(); },
  // asks: [question, [[answer, English or null], …] with the right one first, why]. Japanese answers get their English after you've chosen.
  async letter({ kind = 'letter', from, title, lines, asks }) {
    const both = ([ja, en], tag, cls = '') => h(tag + cls, h('span', J(ja)), !only && h('small.tr', { hidden: !english() }, en)), sheet = h('div.vpaper.' + kind, from && both(from, 'p', '.vfrom'), both(title, 'h2'), lines.map(l => (l.length > 2 ? h('div.vrow', both([l[0], l[1]], 'span'), both([l[2], l[3]], 'strong')) : both(l, 'p'))));
    sfx('paper'); let all = true;
    for (const [q, opts, why] of asks) all = await s.solve(q, { answer: opts[0][0], right: why, wrong: 'Have another look. Tap any word for its meaning, or turn on English.', before: sheet, list: s.shuffle(opts).map(([t, en]) => ({ t, en, v: t })), box: bs => h('div.opts', bs), draw: (b, o) => { b.className = 'opt'; b.append(h('span', o.en ? J(o.t, { tap: false }) : T(o.t), o.en && !only && h('small.tr.keep', { hidden: !english() }, o.en))); } }) && all;
    return all;
  },
  // Tap the steps from first to last. A wrong tap is explained, and you carry on.
  async steps({ prompt, steps, why }) {
    count.asked(); mood('think'); talk(''); let at = 0, missed = false; const list = h('ol.vsteps', { 'aria-label': 'In order' }), note = h('p.nearnote', { role: 'status', hidden: true });
    await new Promise(done => {
      const bs = s.shuffle(steps.map((x, i) => [x, i])).map(([[ja, en], i]) => h('button.opt', { type: 'button', onclick: e => { const b = e.currentTarget; if (i !== at) { missed = true; mood('think'); sfx('tap'); note.hidden = false; fill(note, h('strong', { lang: 'ja' }, 'おしい！'), ' ', T(`Something else comes ${at ? 'before that' : 'first'}.`)); return; } note.hidden = true; sfx('drop'); b.remove(); list.append(h('li', h('span', J(ja)), !only && h('small', en))); if (++at === steps.length) done(); else box.querySelector('button')?.focus({ preventScroll: true }); } }, h('span', J(ja, { tap: false }), !only && h('small', en)))), box = h('div.opts', bs);
      fill(panel, h('p.cue', T(prompt)), list, note, box); panel.scrollTop = 0; fill(g.foot);
    });
    if (!missed) count.right(); judge(missed ? 'okay' : 'good'); tell(missed ? h('div.react', { role: 'status' }, h('strong.good', T('That\'s the order.')), h('p', T(why))) : react('good', why)); await next('Continue'); return live(!missed);
  },
});
