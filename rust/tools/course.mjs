// Build step: turns the course text into the files the Rust server reads, using the Node server's own code. Moving this into Rust is a later step (see README.md).
// node rust/tools/course.mjs [folder]
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { CONTENT, LEVELS, loadContent } from '../../server/content.js';
import { problems, readMoves, spokenIds } from '../../server/course.js';
import { MANGA } from '../../client/manga-data.js';
import { QUESTS } from '../../client/quests.js';
import { EARN, GOAL, GOAL_POINTS, MILESTONES, SHOP } from '../../client/shop.js';
import { CAST, CREDITS } from '../../client/cast.js';

const here = dirname(fileURLToPath(import.meta.url)), root = join(here, '../..'), out = resolve(process.argv[2] || join(here, '../build/course'));
const moves = readMoves(CONTENT), c = loadContent(join(here, 'no-such-folder')), bad = problems(c, moves); if (bad.length) throw new Error(bad.slice(0, 5).join('\n'));
const examInfo = Object.fromEntries(LEVELS.map(l => [l, (c.exams[l] || []).reduce((a, x) => { const p = (a[x.paper] ??= {}); p[x.section] = (p[x.section] || 0) + 1; return a; }, {})]));
const endings = Object.fromEntries([...MANGA.map(m => [m.id, m.pick ? m.pick.options.map(o => o.end) : ['read']]), ...spokenIds(c).map(id => [id, ['done']]), ...QUESTS.map(q => [q.id, Object.keys(q.endings)])]);
mkdirSync(out, { recursive: true });
writeFileSync(join(out, 'course.json.gz'), gzipSync(c.json, { level: 9 }));
writeFileSync(join(out, 'rules.json'), JSON.stringify({ version: JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')).version, etag: c.etag, moves: Object.fromEntries(moves), examInfo, exams: c.exams, endings, shop: SHOP.map(({ id, type, price, days }) => ({ id, type, price, days })), earn: EARN, milestones: MILESTONES, goal: GOAL, goalPoints: GOAL_POINTS, cast: Object.keys(CAST), credits: CREDITS, listening: JSON.parse(readFileSync(join(root, 'server/listening.json'), 'utf8')), voice: JSON.parse(readFileSync(join(root, 'server/voice-file.json'), 'utf8')) }));
console.log(`The course is ready in ${out} (${c.items.length} items).`);
