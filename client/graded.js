// Graded tests: a new one every time, saved as you go, with a grade at the end. The server draws and marks them (server/exam.js).
import { h, fill, go, S, $app, api, card, record, hush, muted, silent, toast, sheet, dayId, dueCards, face, loadAll } from './core.js';
import { startReview, teach } from './learn.js';
import { hasKanji } from './text.js';
import { mike } from './mascot.js';
import { LEVELS, SECTION, TYPE, seg, rich, talk, playScript } from './exam.js';

const LENGTH = { short: 'Short test', full: 'Full test' }, HOW = 'A, B and C would pass: C only just, B comfortably, and A with lots to spare. D is close, and E means this level needs more time.';
const clockOf = s => `${s / 60 | 0}:${String(s % 60).padStart(2, '0')}`, mins = s => `about ${Math.round(s / 60)} minutes`, dateOf = (ts, o = { day: 'numeric', month: 'short', year: 'numeric' }) => new Date(ts).toLocaleDateString('en', o), plural = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;
const timerText = (r, s) => (r.timer === 'off' ? 'Timer off' : r.timer === 'over' ? 'Went on after time was up' : 'Timer on') + (s ? `, ${clockOf(s)}` : '');
const roundel = (g, cls = '') => h('span.roundel.letter' + cls, { 'aria-hidden': 'true' }, g || '–');
const down = (page, e) => fill(page, h('a.backlink', { href: '#/tests' }, 'Tests'), h('h1', 'Graded test'), h('p', e.status ? e.message : 'You need to be online for this. Try again once you\'re connected.'), h('button.btn.main', { onclick: () => dispatchEvent(new HashChangeEvent('hashchange')) }, 'Try again'));

export const gradedTiles = () => h('section', h('h2', 'Graded tests'), h('p.muted', 'A new test every time, with a grade at the end. Take them as often as you like.'), h('div.tiles', LEVELS.map(l => {
  const g = S.data.graded?.[l], can = Object.keys(S.data.gradedInfo?.[l] || {}).length > 0, on = g?.going;
  return h('a.tile', { href: can ? '#/graded/' + l : '#/tests', 'data-line': l, 'aria-disabled': can ? null : 'true' }, h('span.roundel', l), h('span', h('strong', l + ' graded test'), h('small', !can ? 'Questions still to come' : on ? `Unfinished: ${on.answered} of ${on.count} answered` : g?.best ? `Best: ${g.best.grade || '–'} · Latest: ${g.last.grade || '–'}` : 'Not taken yet')));
})));

// ---- choosing a test, and the ones you've taken ----
export async function gradedPage(page, level) {
  const info = S.data.gradedInfo?.[level]; if (!info || !Object.keys(info).length) return void go('#/tests'); page.dataset.line = level; fill(page, h('a.backlink', { href: '#/tests' }, 'Tests'), h('h1', level + ' graded test'), h('p.muted', { role: 'status' }, 'Just a moment…'));
  let d; try { d = await api('graded?level=' + level); } catch (e) { return page.isConnected && down(page, e); } if (!page.isConnected) return;
  const on = d.going, done = on && Object.keys(merged(on).answers).length, quiet = silent(), o = { length: info.short ? 'short' : 'full', timer: 'on', sound: quiet ? 'read' : 'hear' };
  const begin = async e => { const b = e.currentTarget; if (on && done && !confirm('Start a new test? You\'ll lose the answers in the unfinished one.')) return; b.disabled = true; try { const s = await api('graded/start', { level, ...o }); if (on) drop(on.id); fresh = s; go(`#/graded/${level}/go`); } catch (x) { b.disabled = false; toast(x.status ? x.message : 'You need to be online to start a test.'); } };
  fill(page, h('a.backlink', { href: '#/tests' }, 'Tests'), h('h1', level + ' graded test'), h('p.muted', 'A new mix of our own questions each time, balanced like the real test.'),
    on && h('section.panel.going', h('h2', 'Carry on where you left off'), h('p', `${LENGTH[on.length]}: ${done} of ${on.questions.length} answered.`), h('button.btn.main.wide', { onclick: () => { fresh = on; go(`#/graded/${level}/go`); } }, 'Continue')),
    h('div.panel.form', on && h('h2', 'Or start a new one'), seg('Length', Object.entries(info).map(([k, x]) => [k, `${k === 'short' ? 'Short' : 'Full'}: ${x.count} questions, ${mins(x.seconds)}`]), () => o.length, v => (o.length = v)), h('small', 'The short one is a rough guide. The full one is as long as the real test, so its grade is steadier.'),
      seg('Timer', [['on', 'On'], ['off', 'Off']], () => o.timer, v => (o.timer = v)), h('small', 'You get as long per question as in the real test. The clock stops if you leave.'),
      quiet ? h('p.note', muted() ? 'Sound is off, so you\'ll read the listening questions instead. You can turn it on in Settings.' : 'There\'s no voice here yet, so you\'ll read the listening questions instead.') : seg('Listening questions', [['hear', 'Listen'], ['read', 'Read them instead']], () => o.sound, v => (o.sound = v)),
      h('button.btn.wide' + (on ? '' : '.main'), { onclick: begin }, 'Start')),
    h('details.behind.howgraded', h('summary', 'How the grades work'), h('p', HOW), h('p', 'The pass marks are the published ones for the JLPT. Real scores are worked out in a different way, so a grade here is only Kakueki\'s estimate. It isn\'t an official result.')), d.past.length > 0 && history(level, d.past));
}
function history(level, past) {
  const scored = past.filter(r => r.score !== null), best = scored.reduce((a, b) => (!a || b.score > a.score ? b : a), null), last = past[past.length - 1], one = (name, r) => h('a.gbest', { href: `#/graded/${level}/${r.id}` }, roundel(r.grade), h('span', h('small', name), h('strong', `Grade ${r.grade}`), h('small', `${r.score} of 180`)));
  const line = r => h('li', h('a', { href: `#/graded/${level}/${r.id}`, 'aria-label': `${dateOf(r.ts)}, ${LENGTH[r.length]}, ${r.grade ? `grade ${r.grade}, ${r.score} of 180` : 'no grade'}. ${timerText(r)}.${r.read ? ' Listening read.' : ''}` }, roundel(r.grade), h('span', h('strong', dateOf(r.ts)), h('small', [LENGTH[r.length], timerText(r), r.read > 0 && 'Listening read'].filter(Boolean).join(' · '))), h('b', r.score === null ? '–' : String(r.score)))), all = [...past].reverse();
  return h('section.ghistory', h('h2', 'Your tests so far'), best && last.grade && h('div.gbests', one('Best', best), one('Latest', last)), scored.length > 1 && chart(scored.slice(-12)), h('ul.glist', all.slice(0, 8).map(line)), all.length > 8 && h('details.behind', h('summary', `${all.length - 8} more`), h('ul.glist', all.slice(8).map(line))));
}
// Scores over time. The list under it says the same in words, so it's one picture to a screen reader.
function chart(rs) {
  const need = rs[0].need, x = i => (rs.length > 1 ? 4 + 92 * i / (rs.length - 1) : 50), y = v => 100 - v / 1.8, first = rs[0], last = rs[rs.length - 1], both = new Set(rs.map(r => r.length)).size > 1;
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), put = (tag, o) => { const e = document.createElementNS('http://www.w3.org/2000/svg', tag); for (const k in o) e.setAttribute(k, o[k]); svg.append(e); }; svg.setAttribute('viewBox', '0 0 100 100'); svg.setAttribute('preserveAspectRatio', 'none');
  put('line', { class: 'need', x1: 0, x2: 100, y1: y(need), y2: y(need) }); put('polyline', { points: rs.map((r, i) => `${x(i)},${y(r.score)}`).join(' ') });
  return h('figure.gchart', h('div.plot', { role: 'img', 'aria-label': `Scores from your last ${rs.length} tests, from ${first.score} to ${last.score} out of 180. ${rs.filter(r => r.pass).length} would probably pass.` }, svg, h('span.needlabel' + (first.score < need ? '.over' : ''), { style: `top:${y(need)}%` }, `Pass ${need}`), rs.map((r, i) => h('i' + (r.length === 'short' ? '.short' : ''), { style: `left:${x(i)}%;top:${y(r.score)}%`, title: `${dateOf(r.ts)}: ${r.score} of 180, grade ${r.grade}` })), h('b', { style: `left:${x(rs.length - 1)}%;top:${y(last.score)}%` }, String(last.score))), h('figcaption.muted', h('span', dateOf(first.ts, { day: 'numeric', month: 'short' })), both && h('span.glegend', h('i'), 'Full', h('i.short'), 'Short'), h('span', dateOf(last.ts, { day: 'numeric', month: 'short' }))));
}

// ---- taking it ----
// What hasn't reached the server yet stays on this device, so a lost connection or a closed tab loses nothing.
const key = id => 'kk-graded-' + id, drop = id => { try { localStorage.removeItem(key(id)); } catch {} }, here = id => { try { return JSON.parse(localStorage.getItem(key(id))) || {}; } catch { return {}; } };
const merged = s => { const m = here(s.id); return { ...s, answers: { ...s.answers, ...m.answers }, read: [...new Set([...s.read, ...(m.read || [])])], at: m.at ?? s.at, spent: Math.max(s.spent, m.spent || 0), timer: s.timer === 'on' && m.timer === 'over' ? 'over' : s.timer }; };
let fresh = null, marked = null; // a test that has just been drawn, and one that has just been marked
export async function takeGraded(level) {
  let s = fresh?.level === level ? fresh : null; fresh = null; const at = location.hash, page = h('main.page', { tabindex: -1 }, h('p.muted', { role: 'status' }, 'Just a moment…')); fill($app(), page);
  if (!s) { try { s = (await api('graded?level=' + level)).going; } catch (e) { return location.hash === at && down(page, e); } if (location.hash !== at) return; }
  if (!s?.questions.length) return void location.replace(`#/graded/${level}`); run(level, merged(s));
}
function run(level, s) {
  const qs = s.questions, ans = s.answers, read = new Set(s.read), base = s.spent; let i = Math.min(s.at, qs.length - 1), since = Date.now(), before = 0, live = true, playing = 0, timer = s.timer, told = false, busy = false, sending = null, again = false;
  document.body.classList.add('playing');
  // The clock stops while the page is hidden, and when you leave.
  const spent = () => base + Math.floor((before + (since ? Date.now() - since : 0)) / 1000), late = () => timer === 'on' && spent() >= s.limit;
  const body = () => ({ level, id: s.id, answers: ans, read: [...read], at: i, spent: spent(), timer }), note = () => { try { const { level: _, id, ...rest } = body(); localStorage.setItem(key(id), JSON.stringify(rest)); } catch {} };
  const save = () => { note(); if (sending) return void (again = true); sending = api('graded/save', body()).catch(e => { if (e.status === 410 && live) { stop(); drop(s.id); toast(e.message); go('#/graded/' + level); } }).finally(() => { sending = null; if (again && live) { again = false; save(); } }); };
  const clock = h('span.score', { role: 'timer' }), count = h('button.btn.quiet.gcount', { type: 'button', onclick: () => overview() }), stage = h('main.stage', { tabindex: -1 }), foot = h('footer.foot');
  const tick = () => { const t = timer === 'on' ? s.limit - spent() : spent(); clock.textContent = timer === 'on' && t <= 0 ? 'Time\'s up' : clockOf(Math.max(0, t)); if (timer === 'on' && t === 300) toast('Five minutes left.'); if (late() && !told) { told = true; timeUp(); } if (spent() % 10 === 0) note(); }, beat = setInterval(tick, 1000);
  const away = () => { if (document.hidden) { if (since) before += Date.now() - since; since = 0; hush(); playing++; save(); } else since ||= Date.now(); };
  const keys = e => {
    if (document.querySelector('dialog[open]') || e.metaKey || e.ctrlKey || e.altKey) return; const n = +e.key; if (e.key === 'Escape') leave(); else if (n) { const o = stage.querySelectorAll('.opt')[n - 1]; if (o && !o.getClientRects().length) stage.querySelector('.gsplit button:last-child').click(); o?.click(); } else if (e.key === 'Enter' && !e.target.closest('button,summary,a')) { e.preventDefault(); /* or the same press would also choose something in the sheet it opens */ foot.querySelector('.main')?.click(); }
    else if ((e.key === 'ArrowRight' && i < qs.length - 1) || (e.key === 'ArrowLeft' && i)) move(i + (e.key === 'ArrowRight' ? 1 : -1));
  };
  const stop = () => { if (!live) return; if (!busy) save(); live = false; playing++; clearInterval(beat); hush(); document.body.classList.remove('playing'); removeEventListener('hashchange', stop); removeEventListener('keydown', keys); document.removeEventListener('visibilitychange', away); removeEventListener('pagehide', note); removeEventListener('resize', relay); };
  const leave = () => { stop(); toast('Your test is saved. Carry on whenever you like.'); go('#/graded/' + level); };
  addEventListener('keydown', keys); addEventListener('pagehide', note); document.addEventListener('visibilitychange', away); setTimeout(() => live && addEventListener('hashchange', stop));
  const left = () => qs.filter(q => ans[q.id] === undefined).length, move = n => { i = n; save(); draw(); };
  const timeUp = () => { const close = sheet('Time\'s up', h('h2', 'Time\'s up'), h('p', 'You can hand it in now, or keep going without the timer. Your grade will just say that you went on.'), h('div.stack', h('button.btn.main.wide', { onclick: () => { close(); send(); } }, 'Hand it in'), h('button.btn.wide', { onclick: () => close() }, 'Keep going'))); };
  const overview = () => {
    const n = left(), close = sheet('All questions', h('h2', 'All questions'), h('p', n ? `${plural(n, 'question')} still to answer.` : 'You\'ve answered them all.'), h('ol.qgrid', qs.map((q, k) => h('li', h('button', { type: 'button', class: ans[q.id] === undefined ? '' : 'done', 'aria-current': k === i ? 'step' : null, autofocus: k === i, 'aria-label': `Question ${k + 1}, ${SECTION[q.section]}, ${ans[q.id] === undefined ? 'not answered' : 'answered'}`, onclick: () => { close(); move(k); } }, String(k + 1))))), h('button.btn.wide', { onclick: () => { close(); finish(); } }, 'Hand it in'));
  };
  const finish = () => {
    const n = left(); if (n === qs.length) return toast('Answer at least one question first.'); if (!n) return send();
    const close = sheet('Hand it in?', h('h2', 'Hand it in?'), h('p', `You haven't answered ${n} of these. They'll count as missed.`), h('div.stack', h('button.btn.main.wide', { onclick: () => { close(); move(qs.findIndex(q => ans[q.id] === undefined)); } }, 'Go to the first one'), h('button.btn.wide', { onclick: () => { close(); send(); } }, 'Hand it in')));
  };
  const send = async () => {
    if (busy) return; if (left() === qs.length) return toast('Answer at least one question first.'); busy = true; note(); foot.querySelectorAll('button').forEach(b => (b.disabled = true));
    try { await sending; marked = await api('graded/finish', { ...body(), day: dayId() }); } catch (e) { busy = false; if (live) { foot.querySelectorAll('button').forEach(b => (b.disabled = false)); toast(e.status ? e.message : 'You\'re offline, so it can\'t be marked yet. Your answers are saved here.'); } return; }
    drop(s.id); stop(); await intoReviews(marked, s.id); await loadAll().catch(() => {}); go(`#/graded/${level}/${marked.id}`);
  };
  // Where a text and its question can't both be read at once, as on small phones, each gets the whole screen in turn.
  let laying = false; const lay = first => {
    if (laying) return; laying = true; const q = stage.querySelector('.q'), long = q.querySelector('.passage'), fit = () => { q.classList.remove('flow'); dispatchEvent(new Event('resize')); }, flow = () => { if (q.querySelector('.stem.scroller')) { q.classList.add('flow'); dispatchEvent(new Event('resize')); } } /* with very large text, one long page beats a question you can only see a line of */, show = text => { q.classList.toggle('text', text); q.querySelectorAll('.gsplit button').forEach((b, n) => b.setAttribute('aria-pressed', String(!n === text))); fit(); flow(); }, was = q.classList.contains('split') ? q.classList.contains('text') : first;
    q.querySelector('.gsplit')?.remove(); q.classList.remove('split', 'text'); fit();
    if (long && (q.querySelector('.opts.scroller,.stem.scroller') || stage.matches('.scroller') || (long.matches('.scroller') && long.clientHeight < 170))) { q.classList.add('split'); long.before(h('div.gsplit', { role: 'group', 'aria-label': 'Show' }, ['Text', 'Question'].map((t, n) => h('button', { type: 'button', onclick: () => { laying = true; show(!n); laying = false; } }, t)))); show(was); } else flow();
    laying = false;
  }, relay = () => { if (!laying && live) lay(true); }; addEventListener('resize', relay);
  const draw = () => {
    playing++; hush(); const me = playing, q = qs[i], prev = qs[i - 1], written = q.script && (q.written || read.has(q.id)), hidden = q.spokenOptions && !written; count.textContent = `${i + 1} / ${qs.length}`; count.setAttribute('aria-label', `Question ${i + 1} of ${qs.length}. Show all questions`);
    const bs = q.options.map((t, n) => h('button.opt', { type: 'button', 'aria-pressed': String(ans[q.id] === n), onclick: () => { if (late()) timer = 'over'; ans[q.id] = n; bs.forEach((b, j) => b.setAttribute('aria-pressed', String(j === n))); save(); } }, h('span.key', n + 1), hidden ? `Option ${n + 1}` : rich(t)));
    const text = () => { read.add(q.id); save(); draw(); }, play = q.script && !q.written && h('div.row.hear', h('button.btn', { type: 'button', onclick: async () => { if (muted()) return toast('Sound is off. Turn it on in Settings, or read it instead.'); const id = ++playing; if (await playScript(q, () => live && id === playing) === false && live && id === playing && !written) text(); } }, 'Play audio'), !written && h('button.btn.quiet', { type: 'button', onclick: text }, 'Read it instead'));
    const title = h('h1.qtitle', { tabindex: -1 }, written ? q.type === 'utterance' ? 'What do you say?' : q.type === 'quick-response' ? 'Choose the best reply' : 'Read it and answer' : TYPE[q.type] || 'Choose the best answer');
    fill(stage, h('div.q.exam', h('p.kicker', SECTION[q.section] + (written ? ', to read' : '')), title, talk(q) && talk(q) === talk(prev) && h('p.note', 'This is the same conversation as before, but the question at the end is different.'), q.passage && q.passage === prev?.passage && h('p.note', 'This is the same text as before, with a new question.'), play, written && h('div.passage.said', lines(q)), q.passage && h('div.passage', rich(q.passage)), q.stem && !(written && q.spokenOptions) && h('p.stem', rich(q.stem)), h('div.opts', bs))); stage.scrollTop = 0; lay(!prev || talk(q) !== talk(prev) || (q.passage || null) !== (prev.passage || null) || !!q.script); title.focus({ preventScroll: true });
    const end = i === qs.length - 1; fill(foot, h('div.row', i > 0 && h('button.btn.quiet', { type: 'button', onclick: () => move(i - 1) }, 'Back'), h('button.btn.main', { type: 'button', onclick: () => (end ? finish() : move(i + 1)) }, end ? 'Finish' : 'Next')));
  };
  fill($app(), h('div.player.graded', { 'data-line': level }, h('header.phead', h('button.x', { type: 'button', 'aria-label': 'Leave the test. It stays saved', onclick: leave }, '×'), h('strong.gname', level, h('span.vh', ' test')), count, clock), stage, foot)); tick(); draw();
}
const WHO = { N: 'Narrator', A: 'Speaker A', B: 'Speaker B' }, lines = q => q.script.map(l => h('p', h('b', WHO[l.voice] || l.voice), ' ', rich(l.text)));

// ---- what a question was about ----
const ENDS = 'うくぐすつぬぶむる', under = s => /<u>(.*?)<\/u>/.exec(s)?.[1] || '';
// A word as it stands, or the verb or adjective it's a form of: 遅れて is 遅れる, and 重くて is 重い.
function wordOf(w) {
  if (S.byWord.has(w)) return S.byWord.get(w);
  for (let n = w.length - 1; n > 0; n--) { const p = w.slice(0, n); if (n < 2 && !hasKanji(p)) break; for (const e of ENDS + 'い') { const v = S.byWord.get(p + e); if (v) return v; } } return null;
}
const titles = g => g.title.replace(/\([^)]*\)/g, '').split('・').map(t => t.replace(/[〜~\s]/g, '')).filter(t => /^[ぁ-ゖァ-ヶー一-龠]+$/.test(t));
function about(q, level) {
  const pick = q.options[q.answer];
  if (['kanji-reading', 'orthography', 'context', 'paraphrase', 'usage', 'word-formation'].includes(q.type)) { const w = ['orthography', 'context', 'word-formation'].includes(q.type) ? pick : under(q.stem), v = wordOf(w); return v ? [v] : q.type === 'kanji-reading' || q.type === 'orthography' ? [...w].filter(hasKanji).map(c => S.items.get('k:' + c)).filter(Boolean).slice(0, 2) : []; }
  if (!['grammar', 'composition', 'text-grammar'].includes(q.type)) return [];
  let best = null, size = 2; for (const g of S.content.items) if (g.kind === 'grammar') for (const t of titles(g)) { const n = t.length + (g.level === level ? .5 : 0); if ((q.type === 'grammar' ? pick === t || (t.length > 2 && pick.includes(t)) : t.length > 2 && (pick + q.explain).includes(t)) && (n > size || (pick === t && !best))) { best = g; size = n; } } return best ? [best] : [];
}
// Anything answered wrong comes back in reviews, as in the other tests. The same test never adds them twice.
async function intoReviews(r, id) { const all = new Map(); for (const q of r.questions) if (!q.gone && !q.ok && q.given !== null) for (const i of about(q, r.level)) all.set(i.id, i); await record([...all.keys()].map((item, n) => ({ id: `graded-${id}-${n}`, item, skill: 'recognise', rating: 1, source: 'test' }))).catch(() => {}); }

// ---- the result ----
const MIKE = { A: ['love', 'すごーい！', 'Wow! You really know your stuff.'], B: ['proud', 'やったね！', 'You did it! That\'s a solid result.'], C: ['cheer', 'いいかんじ！', 'You\'re there. A little more practice will make it comfortable.'], D: ['happy', 'あとすこし！', 'So close! You\'re nearly there.'], E: ['wave', 'いっしょにがんばろう！', 'Thanks for giving it a go. Now we know what to practise together.'] };
const GROUPS = [['Kanji and spelling', ['kanji-reading', 'orthography'], ['#/test/kanji', 'Kanji test']], ['Words', ['context', 'paraphrase', 'usage', 'word-formation'], ['#/games', 'Word games']], ['Grammar', ['grammar', 'composition', 'text-grammar']], ['Reading', ['short-passage', 'mid-passage', 'long-passage', 'integrated-reading', 'info-search'], ['#/library/news', 'Newspaper']], ['Listening for details', ['task', 'point', 'gist', 'integrated-listening'], ['#/library/radio', 'Radio']], ['Replying', ['utterance', 'quick-response'], ['#/library/talks', 'Conversations']]];
export async function gradedResult(page, level, id) {
  page.dataset.line = level; page.classList.add('gresult'); const now = marked && String(marked.id) === id && marked; marked = null; let r = now; if (!r) { fill(page, h('p.muted', { role: 'status' }, 'Just a moment…')); try { r = await api('graded/result?id=' + encodeURIComponent(id)); } catch (e) { return page.isConnected && down(page, e); } if (!page.isConnected) return; }
  const e = r.estimate, g = r.graded, [mood, ja, en] = MIKE[g.grade] || MIKE.E, due = dueCards().length, listen = g.read && (g.read === g.heard ? 'Listening questions read, not heard' : `${g.read} of ${g.heard} listening questions read, not heard`);
  const bar = (name, n, of, right, min) => h('li', h('span', name), h('b', right), h('i.gbar', { 'aria-hidden': 'true' }, h('i', { style: `width:${of ? 100 * n / of : 0}%` }), min > 0 && h('u', { style: `left:${100 * min / of}%` })));
  const groups = GROUPS.map(([name, types, link]) => { const mine = r.questions.filter(q => types.includes(q.type)); return { name, link, right: mine.filter(q => q.ok).length, count: mine.length }; }).filter(x => x.count), weak = groups.filter(x => x.right / x.count < .75).sort((a, b) => a.right / a.count - b.right / b.count).slice(0, 3);
  const missed = r.questions.filter(q => !q.gone && !q.ok), items = [...new Set(missed.flatMap(q => about(q, level)))], stops = items.map(i => [i, S.content.stations.find(s => s.items.includes(i.id))]).filter(x => x[1]), places = [...new Set(stops.map(x => x[1]))].map(s => [s, stops.filter(x => x[1] === s).map(x => x[0])]).sort((a, b) => b[1].length - a[1].length).slice(0, 4);
  const list = h('div'), show = all => fill(list, r.questions.map((q, n) => (all || !q.ok) && answer(q, n, level)));
  fill(page, h('a.backlink', { href: '#/graded/' + level }, level + ' graded test'),
    h('header.ghead', mike(mood, 120), h('div', h('h1', { tabindex: -1 }, e ? [h('span.vh', `${level} graded test: `), `Grade ${g.grade}`] : 'No grade this time'), h('p', h('b', { lang: 'ja' }, ja), ' ', en))),
    e ? h('section.panel', h('h2', `${e.score} out of 180`), h('p', `You need ${e.need} to pass ${level}, so this `, h('strong', e.pass ? 'would probably be a pass' : 'probably wouldn\'t be a pass yet'), e.pass ? '.' : e.score >= e.need ? '. The total is high enough, but every part has its own minimum.' : '.'),
      h('div.grange', { 'aria-hidden': 'true' }, h('i', { style: `left:${g.low / 1.8}%;width:${(g.high - g.low) / 1.8}%` }), h('u', { style: `left:${e.need / 1.8}%` }), h('b', { style: `left:${e.score / 1.8}%` })),
      h('p', `How sure is that? With different questions you could easily have scored anywhere from ${g.low} to ${g.high}. `, g.sure ? 'The answer would probably be the same.' : 'That\'s on both sides of the line, so it could go either way.', g.length === 'short' ? ' A short test is only a rough guide.' : ''), h('p', HOW), h('p.muted', 'This is Kakueki\'s own estimate. It isn\'t an official result.')) : h('p.note', 'Some of these questions have left the course, so there weren\'t enough for a grade.'),
    now && h('p.note', { role: 'status' }, r.points ? `You earned ${plural(r.points, 'point')}.` : 'You\'ve already earned today\'s points for graded tests.', items.length && missed.some(q => q.given !== null) ? ' What you missed is in your reviews.' : ''),
    h('p.gfacts', [LENGTH[g.length], dateOf(r.ts), timerText(g, r.seconds), listen].filter(Boolean).map(t => h('span', t))),
    h('section', h('h2', 'Each section'), h('ul.gbars', Object.entries(r.sections).map(([s, x]) => bar(SECTION[s], x.right, x.count, `${x.right} of ${x.count}`))), e && h('details.behind', h('summary', 'How that becomes a score'), h('ul.gbars', e.parts.map(p => bar(p.name, p.score, p.max, `${p.score} of ${p.max}, minimum ${p.min}`, p.min))), h('p.muted', 'To pass, you need the total and the minimum in each part.'))),
    h('section', h('h2', 'What to work on'), weak.length ? h('ul.gwork', weak.map(x => h('li', h('span', h('strong', x.name), h('small', `${x.right} of ${x.count} right`)), x.link && h('a.btn', { href: x.link[0] }, x.link[1])))) : h('p', 'Nothing stands out. You did well in every area.'),
      places.length > 0 && [h('h3', 'Stops that teach what you missed'), h('div.tiles', places.map(([s, its]) => h('a.tile', { href: '#/station/' + s.id, 'data-line': s.line }, h('span.roundel', s.line), h('span', h('strong', s.name), h('small', { lang: 'ja' }, its.slice(0, 4).map(face).join('、'))))))], due > 0 && h('button.btn.wide', { onclick: () => startReview() }, `Review ${due} ready now`)),
    h('section', h('h2', 'Your answers'), missed.length > 0 && missed.length < r.questions.length && seg('Show', [[false, `Missed (${r.questions.filter(q => !q.ok).length})`], [true, `All (${r.questions.length})`]], () => false, show), list),
    h('div.stack', h('a.btn.main.wide', { href: '#/graded/' + level }, 'Take another test'), h('a.btn.quiet.wide', { href: '#/tests' }, 'All tests'))); show(!missed.length || missed.length === r.questions.length); if (now) page.querySelector('h1').focus({ preventScroll: true });
}
const brief = t => (t.length > 60 ? t.replace(/<\/?u>/g, '').slice(0, 56) + '…' : t);
function answer(q, n, level) {
  if (q.gone) return h('p.note', `Question ${n + 1} isn't in the course any more.`); const word = about(q, level)[0];
  return h('details.ans', h('summary', h('b', { class: q.ok ? 'good' : 'bad' }, q.ok ? 'Right' : q.given === null ? 'Skipped' : 'Missed'), ` ${n + 1}. `, rich(brief(q.spokenOptions ? q.script[q.script.length - 1].text : q.stem || q.passage || ''))), q.passage && h('div.passage', rich(q.passage)), q.script && h('div.passage.said', lines(q)), q.stem && !q.spokenOptions && h('p.stem', rich(q.stem)),
    h('ol.gopts', q.options.map((o, k) => h('li', { class: k === q.answer ? 'yes' : k === q.given ? 'no' : '' }, rich(o), k === q.answer ? h('small', q.ok ? 'Your answer, and it\'s right' : 'The answer') : k === q.given && h('small', 'You chose this')))), h('p', q.explain), word && h('button.btn.quiet', { type: 'button', onclick: () => sheet(face(word), teach(word)) }, 'See ', h('span', { lang: 'ja' }, face(word))));
}
