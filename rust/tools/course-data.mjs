// Copies the lists the course needs from the client's JavaScript into rust/course/src/data.json, so the Rust course has no JavaScript in it.
// Run it after changing quests, manga, the shop, the cast, kana, the version or the download lists:  node rust/tools/course-data.mjs   (rust/test/course.test.js says when it's needed)
import { readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { REFERENCE } from '../../server/content.js';
import { TOPICS } from '../../server/news.js';
import { CAST, CREDITS } from '../../client/cast.js';
import { KANA, KANA_ROWS } from '../../client/kana.js';
import { ANIME } from '../../client/anime-list.js';
import { MANGA } from '../../client/manga-data.js';
import { STATION_SCENES } from '../../client/stamp-station.js';
import { QUESTS } from '../../client/quests.js';
import { EARN, GOAL, GOAL_POINTS, MILESTONES, SHOP } from '../../client/shop.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..'), read = f => JSON.parse(readFileSync(join(root, f), 'utf8'));
export const FILE = join(root, 'rust/course/src/data.json');
// The characters Unicode calls Han, as pairs of first and last.
function han() { const out = []; for (let c = 0, on = false; c < 0x110000; c++) { const is = (c < 0xD800 || c > 0xDFFF) && /\p{Script=Han}/u.test(String.fromCodePoint(c)); if (is) { if (on) out.at(-1)[1] = c; else out.push([c, c]); } on = is; } return out; }
export function courseData() {
  const d = {
    version: read('package.json').version, kana: KANA, rows: KANA_ROWS, reference: REFERENCE, topics: TOPICS, han: han(),
    manga: MANGA.map(m => [m.id, m.pick ? m.pick.options.map(o => o.end) : ['read']]), quests: QUESTS.map(q => [q.id, Object.keys(q.endings)]),
    anime: ANIME.map(a => [a.id, ['good', 'oops']]), station: STATION_SCENES,
    shop: SHOP.map(({ id, type, price, days }) => ({ id, type, price, days })), earn: EARN, milestones: MILESTONES, goal: GOAL, goalPoints: GOAL_POINTS,
    cast: Object.keys(CAST), credits: CREDITS, listening: read('server/listening.json'), voice: read('server/voice-file.json'),
  };
  return '{\n' + Object.entries(d).map(([k, v]) => `${JSON.stringify(k)}:${JSON.stringify(v)}`).join(',\n') + '\n}\n';
}
if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) { writeFileSync(FILE, courseData()); console.log('Written: ' + FILE); }
