// Checks the hand-written journey files against the format at the top of content/journeys.txt.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

const CONTENT = new URL('../content/', import.meta.url);
const FILES = readdirSync(CONTENT).filter(name => /^journeys.*\.txt$/.test(name)).sort();
const read = name => readFileSync(new URL(name, CONTENT), 'utf8');

const vocab = new Set(
  readdirSync(CONTENT)
    .filter(name => /^vocab-.*\.txt$/.test(name))
    .flatMap(name => read(name).split(/\r?\n/))
    .filter(line => line.trim() && !line.startsWith('#'))
    .map(line => line.split('|')[0].trim()),
);

// A gloss may contain spaces ("ください=:please give me"), so an ASCII piece
// that follows a glossed token still belongs to that gloss.
function tokenize(text) {
  const tokens = [];
  for (const piece of text.trim().split(/\s+/).filter(Boolean)) {
    const last = tokens.at(-1);
    if (last?.includes('=:') && /^[\x20-\x7e]+$/.test(piece) && !piece.includes('=')) {
      tokens[tokens.length - 1] += ` ${piece}`;
    } else tokens.push(piece);
  }
  return tokens;
}

function parse(file) {
  const journeys = [];
  const problems = [];
  let journey, scene;
  read(file).split(/\r?\n/).forEach((line, i) => {
    const at = `${file}:${i + 1}`;
    if (!line.trim() || line.startsWith('//')) return;
    if (line.startsWith('@')) {
      const fields = line.slice(1).split('|').map(s => s.trim());
      if (fields.length !== 8) problems.push(`${at} header has ${fields.length} fields, expected 8`);
      journey = { id: fields[0], next: fields[7], at, scenes: new Map(), texts: [] };
      journeys.push(journey);
      scene = null;
    } else if (!journey) {
      problems.push(`${at} text before the first header`);
    } else if (line.startsWith(':')) {
      const label = line.slice(1).trim();
      if (journey.scenes.has(label)) problems.push(`${at} duplicate scene :${label}`);
      // As in the app's parser, a scene with no exit runs on into the next one.
      if (scene && !scene.targets.length) scene.targets.push({ at, to: label });
      scene = { at, targets: [] };
      journey.scenes.set(label, scene);
    } else if (!scene) {
      problems.push(`${at} text before the first scene`);
    } else if (line.startsWith('->')) {
      scene.targets.push({ at, to: line.slice(2).trim() });
    } else if (line.startsWith('? ')) {
      // The prompt is plain English.
    } else if (line.startsWith('* ')) {
      const [text, , to, verdict] = line.slice(2).split('|').map(s => s.trim());
      if (!['good', 'okay', 'oops'].includes(verdict)) problems.push(`${at} unknown verdict "${verdict}"`);
      scene.targets.push({ at, to });
      journey.texts.push({ at, text });
    } else {
      const speech = line.match(/^([^>|]*)> (.*)$/);
      if (!speech) problems.push(`${at} unrecognised line`);
      else journey.texts.push({ at, text: speech[2].split('|')[0] });
    }
  });
  return { journeys, problems };
}

const parsed = Object.fromEntries(FILES.map(file => [file, parse(file)]));
const allJourneys = FILES.flatMap(file => parsed[file].journeys);
const none = problems => assert.deepEqual(problems, [], `\n${problems.join('\n')}`);

for (const file of FILES) {
  const { journeys, problems } = parsed[file];
  const tokens = journeys.flatMap(j => j.texts.flatMap(({ at, text }) => tokenize(text).map(token => ({ at, token }))));

  test(`${file}: every line parses`, () => {
    assert.ok(journeys.length > 0, 'no journeys found');
    none(problems);
  });

  test(`${file}: every goto and -> target exists`, () => {
    none(journeys.flatMap(j => [...j.scenes.values()].flatMap(s => s.targets)
      .filter(t => !j.scenes.has(t.to))
      .map(t => `${t.at} ${j.id} has no scene :${t.to}`)));
  });

  test(`${file}: every scene is reachable from :start`, () => {
    none(journeys.flatMap(j => {
      if (!j.scenes.has('start')) return [`${j.at} ${j.id} has no :start`];
      const seen = new Set(['start']);
      for (const label of seen) {
        for (const { to } of j.scenes.get(label)?.targets ?? []) seen.add(to);
      }
      return [...j.scenes].filter(([label]) => !seen.has(label))
        .map(([label, s]) => `${s.at} ${j.id} never reaches :${label}`);
    }));
  });

  test(`${file}: every next journey exists`, () => {
    const ids = new Set(allJourneys.map(j => j.id));
    none(journeys.filter(j => j.next && !ids.has(j.next)).map(j => `${j.at} ${j.id} -> ${j.next}`));
  });

  test(`${file}: every =dictionaryform is in a vocab file`, () => {
    none(tokens.filter(({ token }) => token.includes('=') && !token.includes('=:'))
      .filter(({ token }) => !vocab.has(token.slice(token.indexOf('=') + 1)))
      .map(({ at, token }) => `${at} ${token}`));
  });

  test(`${file}: every kanji has furigana`, () => {
    none(tokens.filter(({ token }) => {
      const surface = token.split('=')[0];
      const bare = surface.replace(/[\p{Script=Han}々〆ヶ]+\[[ぁ-ゖァ-ヺー]+\]/gu, '');
      return /\p{Script=Han}|[[\]]/u.test(bare);
    }).map(({ at, token }) => `${at} ${token}`));
  });
}

test('there are journey files to check', () => assert.ok(FILES.includes('journeys.txt')));

test('journey ids are unique across all files', () => {
  const seen = new Map();
  const repeats = [];
  for (const { id, at } of allJourneys) {
    if (seen.has(id)) repeats.push(`${at} ${id} is already used at ${seen.get(id)}`);
    else seen.set(id, at);
  }
  none(repeats);
});
