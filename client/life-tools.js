// Hands-on pieces for the "life in Japan" side quests. scenes.js adds these to the ones every quest has.
// tap: hold your card to a reader. paper: read something and answer. sort: put each thing where it goes. place: change the scene.
// order: tap the steps in order. walk: follow spoken directions. roadsigns and spaces: pick the right picture.
import { h, fill } from './core.js';
import { icCard, draggable } from './card.js';
import { AT, bikeSpace, grid, roadSign } from './life-signs.js';
const html = (k, x) => { const e = h('span.' + k); e.innerHTML = x; return e; }, TURN = { l: 3, s: 0, r: 1 }, GO = [[0, -1], [1, 0], [0, 1], [-1, 0]];
export const lifeTools = (s, { panel, g, J, tell, react, judge, next, live, mood, sfx, show, english, count, talk, wait, hear, speaker }) => ({
  place: (name, npc) => { if (npc) show.npc(npc); show(name); mood('happy'); },
  // The reader shows `idle` first and `after` once it's tapped. ok: false is a tap that doesn't go through.
  async tap({ prompt, idle, after, ok = true }) {
    mood('think'); talk(''); const line = h('span', { role: 'status' }, J(idle[0], { tap: false })), sub = h('small.tr', { hidden: !english() }, idle[1]), c = icCard(), reader = h('div.reader', h('div.rd-screen', h('span', line, sub)), h('div.rd-pad', { 'aria-hidden': 'true' }, h('b', 'IC'))), box = h('div.gate.lifetap', reader, c);
    await new Promise(done => {
      let busy = false; const hit = held => { if (busy) return; busy = true; if (!held) box.classList.add('go'); setTimeout(() => { sfx(ok ? 'tap' : 'already'); box.classList.add(ok ? 'lit' : 'refused'); fill(line, J(after[0], { tap: false })); sub.textContent = after[1]; mood(ok ? 'conductor' : 'surprised'); done(); }, held ? 0 : 200); };
      draggable(c, reader, hit); c.classList.add('ready'); fill(panel, h('p.cue', prompt), box); panel.scrollTop = 0; const b = h('button.btn.main.wide', { onclick: () => hit(false) }, 'Tap the card'); fill(g.foot, b); b.focus({ preventScroll: true });
    });
    await wait(500); sub.hidden = false; box.classList.remove('go'); await next('Continue'); return live(ok);
  },
  // A notice, a slip or a contract, with one question about it.
  paper({ prompt, title, lines, options, answer, note, kind = 'notice' }) {
    const both = ([ja, en], tag) => h(tag, h('span', J(ja)), h('small.tr', { hidden: !english() }, en));
    return s.solve(prompt, { answer, right: note, wrong: 'Read it once more. You can tap any word.', list: s.shuffle(options).map(([ja, en, v]) => ({ ja, en, v })), before: h('div.lifepaper.' + kind, both(title, 'h2'), lines.map(l => both(l, 'p'))), box: bs => h('div.opts', bs), draw: (b, o) => { b.className = 'opt'; b.append(h('span', J(o.ja, { tap: false })), h('small.tr.keep', { hidden: !english() }, o.en)); } });
  },
  // One thing at a time. A wrong place is explained and you try again. Gives back how many went wrong.
  async sort({ prompt, bins, items }) {
    count.asked(); mood('think'); talk(''); let wrong = 0; const held = new Map(bins.map(b => [b[2], h('span.held')])), now = h('div.sortnow', { role: 'status' }), why = h('p.sortwhy', { role: 'status' });
    await new Promise(done => {
      let i = 0, missed = false; const draw = () => { const [ja, en] = items[i]; fill(now, h('small', `${i + 1} of ${items.length}`), h('strong', J(ja, { tap: false })), h('span', en)); };
      const bs = bins.map(([ja, en, v]) => h('button.bin', { type: 'button', onclick: () => { const [name, , to, reason] = items[i]; if (v !== to) { if (!missed) wrong++; missed = true; sfx('tap'); mood('think'); fill(why, h('strong', { lang: 'ja' }, 'おしい！'), ' ' + reason); return; } missed = false; sfx('drop'); mood('happy'); held.get(v).append(h('i', J(name, { tap: false }))); fill(why, h('strong.good', 'Right. '), reason); if (++i < items.length) draw(); else { bs.forEach(b => (b.disabled = true)); done(); } } }, h('b', J(ja, { tap: false })), h('small', en), held.get(v)));
      fill(panel, h('p.cue', prompt), now, why, h('div.bins', bs)); panel.scrollTop = 0; fill(g.foot); draw();
    });
    now.remove(); if (!wrong) count.right(); judge(wrong ? 'okay' : 'good'); tell(wrong ? h('div.react', { role: 'status' }, h('strong.good', 'All sorted.')) : react('good', 'All sorted, first time.')); await next('Continue'); return live(wrong);
  },
  // Steps to do in order. A step tapped too early is explained by what has to come first.
  async order({ prompt, steps, note = '' }) {
    count.asked(); mood('think'); talk(''); let at = 0, slips = 0, missed = false; const done = h('ol.stepsdone'), why = h('p.sortwhy', { role: 'status' });
    await new Promise(end => {
      const bs = s.shuffle(steps.map((x, i) => [x, i])).map(([[ja, en, first], i]) => { const b = h('button.opt', { type: 'button', onclick: () => { if (i !== at) { if (!missed) slips++; missed = true; sfx('tap'); mood('think'); fill(why, h('strong', { lang: 'ja' }, 'おしい！'), ' ' + (steps[at][2] || 'Something else comes first.')); return; } missed = false; sfx('drop'); mood('happy'); fill(why); b.remove(); done.append(h('li', h('span', J(ja)), h('small.tr', { hidden: !english() }, en))); if (++at === steps.length) end(); else box.querySelector('button')?.focus({ preventScroll: true }); } }, h('span', J(ja, { tap: false })), h('small.tr', { hidden: !english() }, en)); return b; }), box = h('div.opts', bs);
      fill(panel, h('p.cue', prompt), done, why, box); panel.scrollTop = 0; fill(g.foot);
    });
    why.remove(); if (!slips) count.right(); judge(slips ? 'okay' : 'good'); panel.querySelectorAll('.stepsdone .tr').forEach(x => (x.hidden = false)); tell(slips ? h('div.react', { role: 'status' }, h('strong.good', 'All in order.'), note && h('p', note)) : react('good', note || 'In order, first time.')); await next('Continue'); return live(slips);
  },
  // A walk through town by ear. turns is a list of l, s and r, and lines says each one. Gives back how many turns went wrong.
  async walk({ prompt, who, turns, lines }) {
    count.asked(); mood('think'); let wrong = 0, x = 1, y = 3, face = 0, spin = 0; const me = h('span.walker', { 'aria-hidden': 'true' }, '▲'), map = h('div.walkmap', html('smap', grid()), me), say = h('div.lrow'), tr = h('p.tr', { hidden: !english() }), why = h('p.sortwhy', { role: 'status' });
    const put = () => { const [dx, dy] = GO[face]; me.style.left = (AT.x[x] - dx * 27) / 3.22 + '%'; me.style.top = (AT.y[y] - dy * 23) / 2.46 + '%'; me.style.transform = `translate(-50%,-50%) rotate(${spin}deg)`; };
    const row = h('div.turns', { role: 'group', 'aria-label': 'Which way?' }), names = [['l', '←', 'Left'], ['s', '↑', 'Straight on'], ['r', '→', 'Right']]; fill(panel, h('p.cue', prompt), say, tr, map, row, why); panel.scrollTop = 0; fill(g.foot); put();
    for (const [i, turn] of turns.entries()) {
      const [ja, en] = lines[i]; fill(say, h('p.sentence', J(ja)), speaker(ja, who)); tr.textContent = en; hear(ja, who); let ok = true;
      await new Promise(done => fill(row, names.map(([v, mark, name]) => h('button.btn', { type: 'button', onclick: () => { if (v !== turn) { ok = false; sfx('tap'); mood('think'); fill(why, h('strong', { lang: 'ja' }, 'おしい！'), ' Listen for 右 (right), 左 (left) or まっすぐ (straight on).'); return; } done(); } }, h('span', { 'aria-hidden': 'true' }, mark), ' ' + name))));
      if (!ok) wrong++; fill(why); face = (face + TURN[turn]) % 4; spin += turn === 'l' ? -90 : turn === 'r' ? 90 : 0; x += GO[face][0]; y += GO[face][1]; sfx('drop'); mood('happy'); put(); await wait(450);
    }
    row.remove(); say.remove(); tr.remove(); map.append(h('span.walkgoal', { style: { left: me.style.left, top: me.style.top }, 'aria-hidden': 'true' }, '★')); if (!wrong) count.right(); judge(wrong ? 'okay' : 'good'); tell(wrong ? h('div.react', { role: 'status' }, h('strong.good', 'You got there.')) : react('good', 'Every turn right, first time.')); await next('Continue'); return live(wrong);
  },
  roadsigns({ prompt, signs, answer, note }) {
    return s.solve(prompt, { answer, right: note, wrong: 'Look at the shape and the colour first. Red says no, blue says this is allowed.', list: signs.map(([k, name]) => ({ k, name, v: k })), box: bs => h('div.signs.roadsigns', bs), draw: (b, o, i) => { b.className = 'signbox'; b.setAttribute('aria-label', o.name); b.append(html('pic', roadSign(o.k)), h('small.tr.keep', { hidden: !english() }, o.name)); } });
  },
  spaces({ prompt, line, spots, answer, note, wrong = 'Read the board above each space.' }) {
    return s.solve(prompt, { line, answer, right: note, wrong, list: spots.map(([k, name, up]) => ({ k, name, up, v: k + (up ? '-up' : '') })), box: bs => h('div.signs.spaces', bs), draw: (b, o) => { b.className = 'signbox'; b.setAttribute('aria-label', o.name); b.append(html('pic', bikeSpace(o.k, o.up)), h('small.tr.keep', { hidden: !english() }, o.name)); } });
  },
});
