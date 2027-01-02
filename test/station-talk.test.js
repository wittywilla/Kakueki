// What people say at My Station: the format, the readings, a meaning for every word, and which exchange is chosen.
import test from 'node:test'; import assert from 'node:assert/strict';
import { loadContent } from '../server/content.js'; import { parseStation } from '../server/station.js'; import { spokenIds } from '../server/course.js';
import { parseTokens, hasJapanese } from '../client/text.js'; 
import { fits, choose, linesOf } from '../client/station-pick.js'; import { STATION_STAMPS, STATION_SCENES } from '../client/stamp-station.js'; import { PEOPLE, doing } from '../client/station-people.js'; import { WORDS, addJa, addedJa, calledJa, trainsJa, awayJa, whenJa, doingJa, romaji } from '../client/station-ja.js'; import { WHO, dayPlan, partOf, segAt } from '../client/station-life.js';
const PARTICLES = new Set('は が を に で へ と も の や か ね よ な から まで より です でした ます だ'.split(' '));
const c = loadContent('/nonexistent'), all = c.spoken.station, LEVELS = ['NEW', 'N5', 'N4', 'N3', 'N2', 'N1'], vocab = new Map(c.items.filter(i => i.word || i.phrase).map(i => [i.word || i.phrase, i])), grammar = new Set(c.items.filter(i => i.kind === 'grammar').map(i => i.word || i.phrase)), { words } = c.spoken;

test('everyone has plenty to say at every level, and a first hello of their own', () => {
  for (const lv of LEVELS) for (const id of WHO) { const mine = all.filter(t => t.who === id && t.levels.includes(lv)); assert.equal(mine.filter(t => t.first).length, 1, `${id} ${lv} first`); assert.ok(mine.filter(t => !t.first).length >= 2, `${id} ${lv}`); assert.ok(mine.some(t => !t.first && !t.when && !t.came), `${id} ${lv} needs something for any moment`); }
  for (const lv of LEVELS) assert.ok(all.filter(t => t.levels.includes(lv) && !t.first).length >= 36, lv); assert.equal(new Set(all.map(t => t.id)).size, all.length);
  const openings = all.map(t => t.steps[0].jp); assert.equal(new Set(openings).size, openings.length, 'nobody repeats somebody else');
});
test('exchanges are short, with a choice, and every answer gets a reply', () => {
  for (const t of all) { const picks = t.steps.filter(s => s.pick); for (const o of picks.flatMap(s => s.pick)) { assert.ok(o.reply?.length, t.id); const n = t.steps.filter(s => !s.pick).length + picks.length + o.reply.length; assert.ok(n >= 2 && n <= 5, `${t.id}: ${n} lines`); } }
  for (const t of all) for (const l of linesOf(t)) { assert.ok(hasJapanese(l.jp) && !hasJapanese(l.en), `${t.id}: ${l.en}`); assert.doesNotMatch(l.en, /—/, t.id); assert.match(l.en, /[.?!…”]$/, `${t.id}: ${l.en}`); }
});
test('every kanji has its reading and every word can be tapped for a meaning', () => {
  const bare = [], blank = new Map();
  for (const t of all) for (const { jp } of linesOf(t)) for (const k of parseTokens(jp)) { if (k.segs.some(x => !x.r && /[\p{Script=Han}々]/u.test(x.t))) bare.push(`${t.id} ${jp}`); if (k.segs.some(x => x.r && !/^[ぁ-ゖー]+$/.test(x.r))) bare.push(`${t.id} ${jp}`); if (k.punct || k.gloss || PARTICLES.has(k.surface) || vocab.has(k.lemma) || grammar.has(k.surface) || words[k.surface]) continue; blank.set(k.surface, t.id); }
  assert.deepEqual(bare, []); if (process.env.BLANK) console.log([...blank.keys()].join(' ')); assert.equal(blank.size, 0, [...blank].slice(0, 40).join(' '));
});
test('the same word is read the same way, apart from the ones that really do have two readings', () => {
  const two = new Set(['何', '私', '今日', '家', '人', '一', '二', '三', '四', '七', '九', '十', '日', '方', '明日', '後', '間', '前', '上', '下', '中', '年', '月', '分', '時', '一日', '空', '行', '声', '火', '話', '本', '昨日', '足', '手']), seen = new Map(), odd = [];
  for (const t of all) for (const { jp } of linesOf(t)) for (const k of parseTokens(jp)) { const kana = k.segs.map(s => s.r ?? s.t).join(''); if (!/\p{Script=Han}/u.test(k.surface)) continue; const was = seen.get(k.surface); if (was && was !== kana && !two.has(k.surface)) odd.push(`${k.surface}: ${was} / ${kana} (${t.id})`); seen.set(k.surface, was || kana); const v = vocab.get(k.surface); if (v?.kana && !k.gloss && v.kana !== kana && !two.has(k.surface)) odd.push(`${k.surface}: course ${v.kana} / ${kana} (${t.id})`); }
  assert.deepEqual([...new Set(odd)], []);
});
const NOW = { do: 'sit', m: 14 * 60, season: 'spring', key: '2027-04-07', at: 1e12 }, MEM = () => ({ met: {}, seen: {}, knows: [] });
test('people introduce themselves once, and notice what you told them', () => {
  const m = MEM(), steady = () => .5; let t = choose(all, 'mike', 'N5', NOW, m, steady); assert.ok(t.first); m.met.mike = { n: 1 }; m.seen[t.id] = 1;
  for (let i = 0; i < 30; i++) assert.ok(!choose(all, 'mike', 'N5', { ...NOW, at: NOW.at + i }, m).first); m.knows.push('tea'); assert.equal(choose(all, 'mike', 'N5', NOW, m, steady).id, 'mike5-tea');
  assert.ok(!all.filter(t => t.when?.knows).some(t => !all.some(u => linesOf(u).some(l => l.keep === t.when.knows))), 'nobody remembers something you can\'t have said');
});
test('everything the page says can be said in Japanese, with a reading on every kanji', () => {
  const bare = s => parseTokens(s).some(t => t.segs.some(x => !x.r && /[\p{Script=Han}々]/u.test(x.t))), good = s => { assert.ok(hasJapanese(s), s); assert.ok(!bare(s), s); assert.doesNotMatch(s, /undefined|[a-z]{3}/, s); };
  for (const s of [...Object.values(WORDS), addJa(3), addedJa(3), calledJa('ミケ'), trainsJa([['local', 'うみねこ', '12:10'], ['express', 'こもれび', false]]), ...['train', 'home', 'diner', 'office'].flatMap(x => ['', 'soon', '12:30'].map(b => awayJa('ミケ', x, b)))]) good(s);
  for (let h = 0; h < 24; h++) good(whenJa(new Date(2027, 0, 3 + h % 7, h), '12:10')); const seen = new Map(); for (let i = 0; i < 60; i++) for (const l of Object.values(dayPlan(new Date(Date.UTC(2027, 0, 1 + i * 6)).toISOString().slice(0, 10)).people)) for (const s of l) if (!s.off) seen.set(doing(s), doingJa(s, { mike: 'ミケ' }));
  for (const [en, ja] of seen) { good(ja); assert.match(ja, /ます$/); if (!en.startsWith('standing') && !en.startsWith('chatting')) assert.doesNotMatch(ja, /立\[た\]って/, en); }
});
test('newcomers get short lines, and the sounds are spelled the way they are said', () => {
  const mine = all.filter(t => t.levels.includes('NEW')); for (const t of mine) { assert.deepEqual(t.levels, ['NEW']); for (const l of linesOf(t)) { assert.ok(parseTokens(l.jp).filter(k => !k.punct).length <= 9, `${t.id}: ${l.jp}`); assert.match(romaji(l.jp), /^[“…A-Za-z0-9 .,!?”-]+$/, romaji(l.jp)); } }
  assert.equal(romaji('こんにちは 。 ミケ です 。'), 'Konnichiwa. Mike desu.'); assert.equal(romaji('ペン田[だ]さん は 、 どこ へ 行[い]きます か 。'), 'Penda-san wa, doko e ikimasu ka.'); assert.equal(romaji('水[みず] を ください 。'), 'Mizu o kudasai.'); assert.equal(romaji('おはよう … ございます 。'), 'Ohayou… gozaimasu.'); assert.equal(romaji('コーヒー 、 コーヒー … 。'), 'Koohii, koohii…');
});
test('season, date, time and doing are respected', () => {
  const m = { ...MEM(), met: Object.fromEntries(WHO.map(w => [w, { n: 3 }])) };
  for (const t of all.filter(t => t.when && !t.when.knows && !t.came)) { const lv = t.levels[0]; if (t.when.season && !t.when.season.includes('spring')) assert.ok(!fits(t, t.who, lv, NOW, m), t.id); if (t.when.date) { assert.ok(!fits(t, t.who, lv, NOW, m)); assert.ok(fits(t, t.who, lv, { ...NOW, key: '2028-01-03' }, m)); } if (t.when.time) assert.equal(fits(t, t.who, lv, { ...NOW, do: t.when.do?.[0] || 'sit', season: t.when.season?.[0] || 'spring' }, m), t.when.time.includes(partOf(NOW.m)), t.id); }
  const doings = new Set(); for (let i = 0; i < 60; i++) for (const l of Object.values(dayPlan(new Date(Date.UTC(2027, 0, 1 + i * 6)).toISOString().slice(0, 10)).people)) for (const s of l) { if (!s.off) doings.add(s.do); assert.match(doing(s), /^[a-z]/); assert.doesNotMatch(doing(s), /undefined/); } for (const t of all) for (const d of t.when?.do || []) assert.ok(doings.has(d), `${t.id}: nobody ever does "${d}"`);
});
test('a week of visits, six talks a day, doesn\'t repeat itself', () => {
  // Whoever is really there at the time, doing what they'd really be doing, a different start for each level.
  for (const [li, lv] of LEVELS.entries()) { const m = MEM(), said = new Map(); let n = 0; const roll = () => (n = (n * 16807 + 11) % 2147483647) / 2147483647;
    for (let day = 0; day < 7; day++) { const at = new Date(Date.UTC(2027, 1 + li * 2, 3 + day)), d = dayPlan(at.toISOString().slice(0, 10)); for (let i = 0; i < 6; i++) { const t0 = 7.2 * 60 + i * 155, here = WHO.filter(w => !segAt(d.people[w], t0).off).sort((a, b) => (m.met[a]?.last || 0) - (m.met[b]?.last || 0)), id = here[Math.floor(roll() * Math.min(4, here.length))]; if (!id) continue;
      const now = { do: segAt(d.people[id], t0).do, m: t0, season: d.season, key: d.key, at: +at + t0 * 6e4 }, t = choose(all, id, lv, now, m, roll); said.set(t.id, (said.get(t.id) || 0) + 1); m.met[id] = { n: (m.met[id]?.n || 0) + 1, last: now.at }; m.seen[t.id] = now.at; for (const s of t.steps) { const k = s.pick?.[i % 2].keep; if (k && !m.knows.includes(k)) m.knows.push(k); } } }
    if (process.env.BLANK) console.log(lv, [...said].filter(x => x[1] > 1).join(' ')); const again = [...said.values()].reduce((a, x) => a + x - 1, 0), total = [...said.values()].reduce((a, b) => a + b, 0); if (!process.env.BLANK) assert.ok(total > 35 && again <= 4, `${lv}: ${again} of ${total} came round again`); }
});
test('the stamps match moments the server accepts, and are left out when nobody has anything to say', () => {
  const ids = spokenIds(c); for (const s of STATION_STAMPS) { assert.ok(ids.includes(s.earn.id)); assert.equal(s.id, 's:' + s.earn.id); assert.ok(s.ja && s.en && s.how && !/\.$/.test(s.how) && s.how.length <= 120 && s.story.length <= 300); assert.doesNotMatch(s.ja.replace(/\p{Script=Han}+\[[^\]]+\]/gu, ''), /\p{Script=Han}/u); } assert.ok(!spokenIds({ spoken: {} }).some(x => STATION_SCENES.includes(x))); assert.deepEqual(Object.keys(PEOPLE), WHO);
});
test('every line and every tapped word is on the recording list, in the right voice', async () => {
  const { voiceLines } = await import('../scripts/voice-lines.js'), { voiceKey } = await import('../server/recordings.js'), { CAST } = await import('../client/cast.js'), { plain } = await import('../client/text.js'), lines = await voiceLines(c), missing = [];
  for (const id of WHO) assert.ok(CAST[PEOPLE[id].voice], id); const need = (jp, who) => { if (!lines.has(voiceKey(plain(jp), who))) missing.push(`${who} ${plain(jp)}`); };
  for (const t of all) for (const s of t.steps) { if (!s.pick) need(s.jp, PEOPLE[t.who].voice); for (const o of s.pick || []) { need(o.jp, 'n'); for (const r of o.reply) need(r.jp, PEOPLE[t.who].voice); } } for (const t of all) for (const l of linesOf(t)) for (const k of parseTokens(l.jp)) if (!k.punct && words[k.surface]) need(k.surface, 'n'); assert.deepEqual(missing, []);
});
test('mistakes in a station file are explained', () => {
  const bad = (s, re) => assert.throws(() => parseStation(s, 'f.txt'), re), ok = '@ a | mike | N5\n> はい 。|Yes.\n- ね 。|Hm.\n= はい 。|Yes.\n- うん 。|Yes.';
  assert.equal(parseStation(ok).length, 1); bad(ok.replace('mike', 'rex'), /line 1: nobody is called "rex"/); bad(ok.replace('N5', 'N6'), /no level "N6"/); bad(ok.replace('| N5', '| N5 | moon:full'), /"moon:full" isn't something/); bad(ok + '\n' + ok, /used twice/); bad('> はい 。|Yes.', /before the first/); bad(ok.replace('> はい', '> 猫'), /every kanji needs its reading/); bad('@ a | mike | N5\n> はい 。|Yes.', /one or two choices/); bad(ok.replace('|Yes.', ''), /Japanese \| English/); bad('@ a | mike | N5\n> はい 。|Yes.\n- ね 。|Hm.', /two or three answers/); bad(ok + '\nhello', /isn't in the format/);
});

test('everyone has two arms at most, and paws where they hold things', async () => {
  const { portrait, poseOf, held } = await import('../client/station-people.js'), { ARMS } = await import('../client/arms.js'), own = ['penda', 'ponkotsu', 'maimai'];
  for (const id of WHO.filter(x => x !== 'mike')) for (const s of [{ do: 'stand' }, { do: 'sit' }, { do: 'read' }, { do: 'knit' }, { do: 'sweep' }, { do: 'phone' }, { do: 'stretch' }, { do: 'point' }, { do: 'eat', food: 'onigiri' }]) {
    const pose = poseOf(s, id), n = portrait(id, false, pose || undefined).split('class="a-arm ').length - 1; if (own.includes(id)) { assert.equal(pose, '', id); assert.ok(n <= 2); continue; }
    assert.equal(n, 2, `${id} ${s.do}`); for (const p of pose.split(' ')) assert.ok(ARMS[p] || /^-?[\d.]+,-?[\d.]+$/.test(p), p); if (held(s, id)) assert.match(pose, /\d,\d/, `${id} ${s.do} reaches what's held`);
  }
});
