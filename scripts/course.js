// Course upkeep.
//   npm run course -- check                               what changed since the last release, and is it safe?
//   npm run course -- release "Name" "What is new"        make it official; learners see a small update
//   npm run course -- release "Name" "What is new" --big  learners are offered the refresher
import { writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadContent } from '../server/content.js';
import { problems, compare, readMoves, readRelease, allIds, stopKey } from '../server/course.js';
const dir = process.env.CONTENT_DIR || join(dirname(fileURLToPath(import.meta.url)), '..', 'content'), [cmd = 'check', name, note = ''] = process.argv.slice(2).filter(a => a !== '--big'), big = process.argv.includes('--big');
const stop = m => { console.error(m); process.exit(1); };
let c, moves; try { moves = readMoves(dir); c = loadContent('/nonexistent', dir); } catch (e) { stop('The course could not be read. ' + e.message); }
const bad = problems(c, moves), { versions, lock } = readRelease(dir), last = versions.at(-1), diff = lock.size ? compare(c, lock, moves) : { added: allIds(c), lost: [] };
const show = (list, f = x => x) => list.slice(0, 20).map(x => '  ' + f(x)).join('\n') + (list.length > 20 ? `\n  and ${list.length - 20} more` : '');
if (bad.length) stop(`${bad.length} mistake${bad.length === 1 ? '' : 's'} to fix. The app will keep using the last good course until then.\n${show(bad)}`);
if (diff.lost.length) stop(`${diff.lost.length} thing${diff.lost.length === 1 ? ' has' : 's have'} disappeared since version ${last.version}. Learners would lose that progress.\nAdd a line for each to content/moves.txt: the new id after the arrow, or "-" to retire it.\n${show(diff.lost, x => `${x.id} -> ${x.guess || '-'}`)}`);
if (cmd === 'check') console.log(`The course is sound. ${diff.added.length} new since version ${last.version}.${diff.added.length ? '\n' + show(diff.added) : ''}`);
else if (cmd === 'release') {
  if (!name) stop('Give the release a name, for example: npm run course -- release "Spring course" "40 new N3 words"');
  const first = !lock.size, version = first ? 1 : last.version + 1, date = new Date().toISOString().slice(0, 10), next = first ? [{ version, name, note, date }] : [...versions, { version, name, note, date, ...(big && { big: true }) }];
  // Renamed items keep the version of the old one. Whatever is new or has moved gets this version.
  const at = new Map(c.stations.flatMap(s => s.items.map(id => [id, stopKey(s)])));
  writeFileSync(join(dir, 'course.lock.txt'), allIds(c).map(id => [id, c.course.since[id] || 1, at.get(id)].filter(Boolean).join('\t')).sort().join('\n') + '\n');
  writeFileSync(join(dir, 'course.json'), JSON.stringify({ versions: next }, null, 2) + '\n'); console.log(`Released version ${version}: ${name}.${first ? '' : ` ${diff.added.length} new.`}`);
} else stop('Use "check" or "release".');
