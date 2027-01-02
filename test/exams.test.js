import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';

const LEVELS = ['N5', 'N4', 'N3', 'N2', 'N1'];
const MINIMUM = { N5: 40, N4: 36, N3: 28, N2: 28, N1: 28 };
const TYPES = {
  language: ['kanji-reading', 'orthography', 'word-formation', 'context', 'paraphrase', 'usage', 'grammar', 'composition', 'text-grammar'],
  reading: ['short-passage', 'mid-passage', 'long-passage', 'integrated-reading', 'info-search'],
  listening: ['task', 'point', 'gist', 'utterance', 'quick-response', 'integrated-listening'],
};
// Which levels a type belongs to, where that is not all of them.
const ONLY = {
  usage: ['N4', 'N3', 'N2', 'N1'],
  'word-formation': ['N2'],
  'long-passage': ['N3', 'N2', 'N1'],
  'integrated-reading': ['N2', 'N1'],
  gist: ['N3', 'N2', 'N1'],
  utterance: ['N5', 'N4', 'N3'],
  'integrated-listening': ['N2', 'N1'],
};
// Every paper after the first is full length: every type in the order of the real test, with its number of questions.
const FULL = {
  N5: { 'kanji-reading': 7, orthography: 5, context: 6, paraphrase: 3, grammar: 9, composition: 4, 'text-grammar': 4,
    'short-passage': 3, 'mid-passage': 2, 'info-search': 1, task: 7, point: 6, utterance: 5, 'quick-response': 6 },
  N4: { 'kanji-reading': 6, orthography: 4, context: 7, paraphrase: 4, usage: 4, grammar: 10, composition: 3, 'text-grammar': 4,
    'short-passage': 3, 'mid-passage': 3, 'info-search': 2, task: 6, point: 5, utterance: 4, 'quick-response': 6 },
  N3: { 'kanji-reading': 6, orthography: 5, context: 8, paraphrase: 4, usage: 4, grammar: 10, composition: 4, 'text-grammar': 4,
    'short-passage': 3, 'mid-passage': 6, 'long-passage': 3, 'info-search': 2, task: 5, point: 5, gist: 3, utterance: 3, 'quick-response': 6 },
  N2: { 'kanji-reading': 5, orthography: 5, 'word-formation': 3, context: 6, paraphrase: 4, usage: 4, grammar: 11, composition: 4, 'text-grammar': 4,
    'short-passage': 4, 'mid-passage': 6, 'integrated-reading': 2, 'long-passage': 3, 'info-search': 2,
    task: 4, point: 5, gist: 4, 'quick-response': 10, 'integrated-listening': 4 },
  N1: { 'kanji-reading': 6, context: 6, paraphrase: 6, usage: 5, grammar: 9, composition: 4, 'text-grammar': 4,
    'short-passage': 4, 'mid-passage': 6, 'long-passage': 6, 'integrated-reading': 2, 'info-search': 2,
    task: 5, point: 5, gist: 5, 'quick-response': 11, 'integrated-listening': 4 },
};
const PAPERS = LEVELS.flatMap((level) => [
  { level, name: `${level} paper 1`, file: `${level.toLowerCase()}.json`, prefix: level.toLowerCase() },
  ...readdirSync(new URL('../content/exams/', import.meta.url)).map((file) => file.match(/^(n\d)-(\d+)\.json$/))
    .filter((m) => m && m[1].toUpperCase() === level).sort((a, b) => a[2] - b[2])
    .map(([file, , n]) => ({ level, name: `${level} paper ${n}`, file, prefix: level.toLowerCase() + String.fromCharCode(96 + Number(n)), full: FULL[level] })),
]);
const THREE_OPTIONS = ['utterance', 'quick-response'];
const SPOKEN = ['utterance', 'quick-response', 'gist'];
const ALLOWED_KEYS = ['id', 'section', 'type', 'stem', 'passage', 'script', 'spokenOptions', 'options', 'answer', 'explain'];
const BLANK = '（　）';
// Four slots, one of them the star. The real test puts the star in different places, so it can be any of the four.
const SLOTS = /[＿★]+(?: [＿★]+){3}/;
const STARS = ['★ ＿＿ ＿＿ ＿＿', '＿＿ ★ ＿＿ ＿＿', '＿＿ ＿＿ ★ ＿＿', '＿＿ ＿＿ ＿＿ ★'];

const load = (file) =>
  JSON.parse(readFileSync(new URL(`../content/exams/${file}`, import.meta.url), 'utf8'));
const isText = (value) => typeof value === 'string' && value.trim() !== '' && value === value.trim();
const squash = (value) => value.replace(/\s/g, '');

const seenIds = new Set();
const seenStems = new Set();

for (const { level, name, file, prefix, full } of PAPERS) {
  test(`${name} questions are well formed`, () => {
    const exam = load(file);
    assert.equal(exam.level, level);
    assert.ok(Array.isArray(exam.questions));
    assert.ok(exam.questions.length >= MINIMUM[level], `${name} has only ${exam.questions.length} questions`);

    for (const q of exam.questions) {
      const at = `${name} ${q.id}`;
      assert.match(q.id, new RegExp(`^${prefix}-[lrh]-\\d{2}$`), at);
      assert.ok(!seenIds.has(q.id), `${at}: duplicate id`);
      seenIds.add(q.id);
      for (const key of Object.keys(q)) assert.ok(ALLOWED_KEYS.includes(key), `${at}: unknown field ${key}`);

      assert.ok(TYPES[q.section], `${at}: bad section`);
      assert.ok(TYPES[q.section].includes(q.type), `${at}: ${q.type} is not a ${q.section} type`);
      assert.ok((ONLY[q.type] ?? LEVELS).includes(level), `${at}: ${q.type} is not used at ${level}`);

      assert.ok(isText(q.stem), `${at}: stem`);
      assert.ok(isText(q.explain) && q.explain.length >= 40, `${at}: explain`);
      assert.match(q.explain, /[a-z]{3}/i, `${at}: explain must be in English`);

      assert.ok(Array.isArray(q.options), `${at}: options`);
      assert.equal(q.options.length, THREE_OPTIONS.includes(q.type) ? 3 : 4, `${at}: option count`);
      for (const option of q.options) assert.ok(isText(option), `${at}: empty or padded option`);
      assert.equal(new Set(q.options.map(squash)).size, q.options.length, `${at}: duplicate options`);
      assert.ok(Number.isInteger(q.answer) && q.answer >= 0 && q.answer < q.options.length, `${at}: answer index`);

      const key = JSON.stringify([q.stem, q.passage, q.script, [...q.options].sort()]);
      assert.ok(!seenStems.has(key), `${at}: duplicate question`);
      seenStems.add(key);
    }
  });

  test(`${name} questions follow the rules of their type`, () => {
    for (const q of load(file).questions) {
      const at = `${name} ${q.id}`;
      if (['kanji-reading', 'orthography', 'paraphrase'].includes(q.type)) {
        assert.match(q.stem, /^[^<>]*<u>[^<>]+<\/u>[^<>]*$/, `${at}: needs one <u> mark`);
      }
      if (q.type === 'kanji-reading') {
        for (const option of q.options) assert.match(option, /^[ぁ-んー]+$/, `${at}: readings must be hiragana`);
      }
      if (['context', 'grammar', 'word-formation'].includes(q.type)) {
        assert.equal(q.stem.split(BLANK).length, 2, `${at}: needs exactly one blank`);
      }
      if (q.type === 'text-grammar') {
        // Either one plain blank, or numbered blanks with the stem naming one of them.
        const passage = q.passage ?? '';
        const number = q.stem.match(/（[１-９]）/g);
        if (number) {
          assert.equal(number.length, 1, `${at}: stem must name one blank`);
          assert.equal(passage.split(number[0]).length, 2, `${at}: passage needs ${number[0]} once`);
        } else assert.equal(passage.split(BLANK).length, 2, `${at}: passage needs exactly one blank`);
      }
      if (q.type === 'composition') {
        const parts = q.stem.split(SLOTS);
        assert.equal(parts.length, 2, `${at}: needs the four slots`);
        const star = STARS.indexOf(q.stem.match(SLOTS)[0]);
        assert.ok(star >= 0, `${at}: needs four slots with one star`);
        // Exactly one arrangement must appear in the explanation, with the key on the star.
        const explain = squash(q.explain);
        const orders = permutations([0, 1, 2, 3]).filter((order) =>
          explain.includes(squash(parts[0] + order.map((i) => q.options[i]).join('') + parts[1])));
        assert.equal(orders.length, 1, `${at}: explain must hold the full sentence built from the options`);
        assert.equal(orders[0][star], q.answer, `${at}: key is not the piece on the star`);
      }
      if (q.section === 'reading') assert.ok(isText(q.passage), `${at}: passage`);

      if (q.section === 'listening') {
        assert.ok(Array.isArray(q.script) && q.script.length > 0, `${at}: script`);
        for (const line of q.script) {
          assert.deepEqual(Object.keys(line).sort(), ['text', 'voice'], `${at}: script line fields`);
          assert.ok(['A', 'B', 'N'].includes(line.voice), `${at}: voice`);
          assert.ok(isText(line.text), `${at}: script text`);
          assert.doesNotMatch(line.text, /[<>＿★（）()]/, `${at}: markup cannot be read aloud`);
        }
        // In integrated listening the first questions have heard options and the last pair has printed ones.
        if (q.type === 'integrated-listening') assert.ok([true, undefined].includes(q.spokenOptions), `${at}: spokenOptions`);
        else assert.equal(q.spokenOptions, SPOKEN.includes(q.type) ? true : undefined, `${at}: spokenOptions`);
      } else {
        assert.equal(q.script, undefined, `${at}: script is for listening only`);
        assert.equal(q.spokenOptions, undefined, `${at}: spokenOptions is for listening only`);
      }
    }
  });

  if (full) {
    test(`${name} has the types and order of a full test`, () => {
      const order = load(file).questions.map((q) => q.type);
      assert.deepEqual(order, Object.entries(full).flatMap(([type, count]) => Array(count).fill(type)));
    });
  }

  test(`${name} covers every section and varies the answer position`, () => {
    const { questions } = load(file);
    for (const section of Object.keys(TYPES)) {
      assert.ok(questions.filter((q) => q.section === section).length >= 5, `${name}: too few ${section} questions`);
    }
    for (const size of [3, 4]) {
      const group = questions.filter((q) => q.options.length === size);
      const counts = Array(size).fill(0);
      for (const q of group) counts[q.answer] += 1;
      if (group.length >= size) assert.ok(counts.every((n) => n > 0), `${name}: unused position in ${counts}`);
      if (group.length >= 12) assert.ok(Math.max(...counts) <= group.length * 0.4, `${name}: lopsided ${counts}`);
    }
    let run = 0;
    questions.forEach((q, i) => {
      run = i > 0 && q.answer === questions[i - 1].answer ? run + 1 : 1;
      assert.ok(run <= 3, `${name} ${q.id}: same position more than three times in a row`);
    });
  });
}

function permutations(items) {
  if (items.length < 2) return [items];
  return items.flatMap((item, i) => permutations(items.toSpliced(i, 1)).map((rest) => [item, ...rest]));
}
