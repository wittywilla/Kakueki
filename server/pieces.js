// Which lesson each line of a course file belongs to, so a change can be shown, switched off or put back one lesson at a time.
import { briefId } from './briefs.js';
import { changes } from './merge.js';

const level = f => /-n([1-5])/.exec(f)?.[1], cut = l => l.split('|').map(x => x.trim());
// For every line: { id, stop }. id is what progress is kept under. stop is "N5/First words", or '' for something that isn't at one stop.
export function pieces(file, text, stopOf = new Map()) {
  let id = '', stop = '', lv = ''; const at = i => stopOf.get(i) || '', N = 'N' + level(file);
  return text.split('\n').map(raw => {
    const l = raw.trim(), rest = l.slice(1).trim(), [a, b] = cut(rest); if (!l || l.startsWith('//')) return { id, stop };
    if (/^(vocab|ekimae|tokyo|visiting|living)/.test(file)) { const line = file[0] === 'v' && file[1] === 'o' ? N : { e: 'EK', t: 'TK', v: 'VI', l: 'LV' }[file[0]]; if (l[0] === '#') { if (cut(rest).length === 3) { stop = `${line}/${a}`; id = ''; } return { id: '', stop }; } const [w, k] = cut(l); id = line[0] === 'N' ? `v:${w}:${k}` : `p:${line}:${w}`; }
    else if (/^examples/.test(file)) { if (l[0] === '@') { id = `v:${a}:${b}`; stop = at(id); } else if (l[0] === '#') return { id: id = '', stop: stop = '' }; }
    else if (/^(kanji|grammar)/.test(file)) { if (l[0] === '#') { lv = rest; return { id: id = '', stop: stop = '' }; } if (file[0] === 'k') { id = 'k:' + cut(l)[0]; stop = at(id); } else if (l[0] === '@') { id = `g:${lv}:${a}`; stop = at(id); } }
    else if (l[0] === '@') {
      if (/^journeys/.test(file)) { id = 'j:' + a; stop = ''; } else if (/^briefs/.test(file)) { id = 's:' + briefId(N, a); stop = `${N}/${a}`; } else if (/^(talks|radio|news-n)/.test(file)) { id = 's:' + a; stop = /^talks/.test(file) ? b : ''; }
    }
    return { id, stop };
  });
}
// What someone changed in a file: [{ at, to, from, til, before, after, ids, keys }]. Lines at..to of theirs stand where lines from..til of ours were.
// keys names each lesson it touches: a stop, or the story, conversation or file itself. Lines changed one for one are told apart, so each lesson can be put back alone.
export function differences(file, ours, mine, stopOf, mineOf = stopOf) {
  const a = ours.split('\n'), b = mine.split('\n'), pa = pieces(file, ours, stopOf), pb = pieces(file, mine, mineOf), out = [], key = x => x.stop || x.id || file;
  for (const [p, q, r, t] of changes(a, b)) {
    const even = q - p === t - r, parts = []; if (even) for (let i = 0; i < q - p; i++) { const last = parts.at(-1), k = key(pa[p + i]) + '\n' + key(pb[r + i]); if (last?.k === k) { last.q++; last.t++; } else parts.push({ k, p: p + i, q: p + i + 1, r: r + i, t: r + i + 1 }); } else parts.push({ p, q, r, t });
    for (const x of parts) { const real = (l, from, to) => l.slice(from, to), on = [...real(pa, x.p, x.q).filter((_, i) => a[x.p + i].trim()), ...real(pb, x.r, x.t).filter((_, i) => b[x.r + i].trim())]; out.push({ at: x.r, to: x.t, from: x.p, til: x.q, before: a.slice(x.p, x.q), after: b.slice(x.r, x.t), ids: [...new Set(on.map(o => o.id).filter(Boolean))], keys: [...new Set(on.length ? on.map(key) : [file])] }); }
  }
  return out;
}
