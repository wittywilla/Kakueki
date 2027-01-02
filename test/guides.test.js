// The guides: how they're turned into pages, and whether what they say is still true of the app.
import test from 'node:test'; import assert from 'node:assert/strict'; import { execFileSync } from 'node:child_process'; import { createServer } from 'node:http';
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs'; import { tmpdir } from 'node:os'; import { dirname, join, posix } from 'node:path'; import { fileURLToPath } from 'node:url';
import { build, markdown, slug } from '../docs/site/render.mjs'; import { search } from '../docs/site/search.js'; import { createGuides } from '../server/guides.js';
import { ANSWERS, PARTS, answersFor, findAnswers } from '../client/help-answers.js';
const root = join(dirname(fileURLToPath(import.meta.url)), '..'), read = f => readFileSync(join(root, f), 'utf8'), docs = readdirSync(join(root, 'docs')).filter(f => f.endsWith('.md'));
const files = build({ version: '9.9.9' }), pages = [...files].filter(([f]) => f.endsWith('.html')), quiet = pages.filter(([f]) => f.startsWith('app/'));
const to = { heading: (d, html) => `<h${d}>${html}</h${d}>`, link: (u, html) => `<a href="${u}">${html}</a>`, picture: o => `<img alt="${o.alt}">` }, md = t => markdown(t, to);

test('every guide becomes a page, twice, with sound links, unique ids and described pictures', () => {
  assert.equal(pages.length, docs.length * 2 - 1); const bad = []; // the quiet copy has no page about donations
  const ids = new Map(pages.map(([f, h]) => { const all = [...h.matchAll(/ id="([^"]+)"/g)].map(m => m[1]); if (new Set(all).size !== all.length) bad.push(f + ': an id is used twice'); return [f, new Set(all)]; }));
  for (const [f, h] of pages) {
    if ((h.match(/<h1/g) || []).length !== 1) bad.push(f + ': not one h1');
    for (const m of h.matchAll(/<img (?![^>]*alt="[^"]+")[^>]*>/g)) bad.push(f + ': ' + m[0]);
    for (const m of h.matchAll(/(?:href|src)="([^"]+)"/g)) { const u = m[1]; if (/^(https?:|mailto:|\/)/.test(u)) continue; const [p, id] = u.split('#'), at = p ? posix.join(posix.dirname(f), p) : f, want = at === '.' || at === './' ? 'index.html' : at.endsWith('/') ? at + 'index.html' : at; if (!files.has(want)) bad.push(`${f}: ${u}`); else if (id && !ids.get(want)?.has(decodeURIComponent(id))) bad.push(`${f}: no heading ${u}`); }
  }
  assert.deepEqual(bad, []);
});
test('pages load nothing from elsewhere and have no scripts or styles inside them', () => { for (const [f, h] of pages) { assert.ok(!/<(?:script|link|img|iframe)[^>]+(?:src|href)="(?:https?:)?\/\/[^"]/.test(h), f); assert.ok(!/ style="| on[a-z]+="|<style|<script(?! type="module" src=)/.test(h), f); } });
test('the copy for store apps never leads to GitHub, the website or a donate button', () => { assert.ok(quiet.length > 15); for (const [f, h] of quiet) { assert.ok(!/href="https?:\/\/(?:[\w-]+\.)?(?:github\.com\/(?:wittywilla|sponsors)|kakueki\.app)/.test(h), f); assert.ok(!/donations\//.test(h) && h.includes('noindex'), f); } });
test('hostile text comes out as text, or stops the build', () => {
  for (const t of ['a < b & "c" \'d\'', '`<script>alert(1)</script>`', '| a |\n|---|\n| `"><img onerror=x>` |', '```\n</code><script>x</script>\n```']) assert.ok(!/<script|<img|onerror=x>(?!`)/.test(md(t).replace(/&lt;[^&]*&gt;/g, '')), t);
  for (const t of ['<script>alert(1)</script>', 'hi <b onclick="x">y</b>', '<iframe src="x"></iframe>', '<img src="images/a.webp" onerror="x" alt="a">', '<svg/onload=x>', '<!-- hidden -->', '<a href="x">y</a>', '<details open>\n<summary>x</summary>\n</details>', '&lt;script&gt;']) assert.throws(() => md(t), /text:\d+: /, t);
  // Through the real link and picture rules, in a guide of its own.
  const dir = mkdtempSync(join(tmpdir(), 'kk-guides-')); try {
    const page = t => { writeFileSync(join(dir, 'README.md'), '# All\n\n## New here\n\n- **[Ex](EX.md)**: about it\n\n## Go deeper\n'); writeFileSync(join(dir, 'EX.md'), '# Ex\n\n' + t + '\n'); return build({ dir }).get('ex/index.html'); };
    for (const t of ['[x](javascript:alert(1))', '[x](JaVaScRiPt:alert1)', '[x](data:text/html,hi)', '[x](//evil.example)', '[x](/etc/passwd)', '[x](../../../secret)', '[x](https://a.example/"onclick=x)', '[x](NOPE.md)', '[x](#nope)', '![a](https://evil.example/a.webp)', '![a](images/../../x.svg)', '![a](images/none.webp)']) assert.throws(() => page(t), /EX\.md:3: /, t);
    assert.match(page('[x](https://a.example/?a=1&b=2)'), /href="https:\/\/a\.example\/\?a=1&amp;b=2"/); assert.ok(!page('"><script>'.replace('<script>', '`<script>`')).includes('"><script>'));
  } finally { rmSync(dir, { recursive: true }); }
});
test('Markdown we don\'t support says where it is', () => {
  for (const t of ['a\n\n+ b', '* b', '    code', '~~x~~', '_x_', '[x][y]', '[x]: y', 'x[^1]', '**x', '`x', '```perl\nx\n```', '```\nx', '##### x', '> [!CAUTION]\n> x', '| a | b |\n|---|---|\n| c |', '| a |\nx', 'https://x.example', '1. a\n3. b', '- a\nb', 'a  \nb', '<details>\nx\n</details>']) assert.throws(() => md(t), /^Error: text:\d+: ./, JSON.stringify(t));
  for (const [t, h] of [['**a *b* `c*`**', '<p><strong>a <em>b</em> <code>c*</code></strong></p>'], ['- a\n  - b', '<ul><li>a\n<ul><li>b</li></ul></li></ul>'], ['1. a\n\n   b\n2. c', '<ol><li><p>a</p>\n<p>b</p></li><li>c</li></ol>'], ['2 * 3 \\* 4', '<p>2 * 3 * 4</p>'], ['<ruby>駅<rt>えき</rt></ruby>', '<p><ruby lang="ja">駅<rt>えき</rt></ruby></p>'], ['あ and b', '<p><span lang="ja">あ</span> and b</p>']]) assert.equal(md(t), h);
  assert.equal(slug('3. Where your progress is'), '3-where-your-progress-is'); assert.equal(slug('How they\'re made, and why'), 'how-theyre-made-and-why');
});
test('search finds what people ask for', () => {
  const rows = JSON.parse(files.get('search.json')), top = (q, n = 3) => search(rows, q).slice(0, n).map(r => r.path + '#' + r.id);
  for (const [q, want] of [['forgot password', 'troubleshooting/#signing-in'], ['microphone', 'the-microphone'], ['backup', 'backups'], ['tailscale', 'connect/#tailscale'], ['docker', 'docker'], ['EADDRINUSE', 'starting-a-server'], ['HOST', 'install/#7-settings'], ['furigana', ''], ['ねこ', ''], ['wifi', '']]) assert.ok(top(q).length && top(q).some(x => x.includes(want)), `${q}: ${top(q)}`);
  assert.deepEqual(search(rows, 'zzqx'), []); assert.deepEqual(search(rows, '  '), []); assert.ok(search(rows, '(.*+?[').length === 0); assert.ok(!files.get('app/search.json').includes('"donations/"'));
});
test('a server shows the guides, and tells only signed-in people its version', async () => {
  const guides = createGuides('1.2.3-test'); let who = false; const s = createServer(async (q, r) => { if (!await guides(q, r, { 'X-Test': '1' }, () => who)) { r.writeHead(404); r.end(); } }); await new Promise(r => s.listen(0, '127.0.0.1', r)); const get = (p, o) => fetch(`http://127.0.0.1:${s.address().port}${p}`, { redirect: 'manual', ...o });
  try {
    let r = await get('/docs/guide/'), t = await r.text(); assert.equal(r.status, 200); assert.equal(r.headers.get('x-test'), '1'); assert.ok(!t.includes('1.2.3-test') && !t.includes('<!--version-->')); who = true; assert.match(await (await get('/docs/')).text(), /match Kakueki 1\.2\.3-test/);
    for (const [a, b] of [['/docs', '/docs/'], ['/docs/guide', '/docs/guide/'], ['/docs/GUIDE.md', '/docs/guide/'], ['/docs/README.md', '/docs/']]) { r = await get(a); assert.deepEqual([r.status, r.headers.get('location')], [302, b]); }
    for (const p of ['/docs/nope/', '/docs/..%2f..%2fpackage.json', '/docs/%2e%2e/%2e%2e/server/index.js', '/docs/site/render.mjs', '/docs/%', '/docsx', '/docs//evil.example/']) assert.equal((await get(p)).status, 404, p);
    r = await get('/docs/docs.css', { method: 'HEAD' }); assert.equal(r.headers.get('content-type'), 'text/css; charset=utf-8'); assert.equal(await r.text(), '');
  } finally { s.close(); }
});

// ---- Is it still true? ----
// What Git would list. A copy without Git, such as the zip, has its folders read instead.
const SKIP = /(^|\/)(node_modules|build|dist|target|\.[^/]+)(\/|$)/, walk = p => { const at = join(root, p); return SKIP.test(p) || !existsSync(at) ? [] : statSync(at).isDirectory() ? readdirSync(at).flatMap(f => walk(p + '/' + f)) : [p]; };
const listed = (flags, ...paths) => { try { return execFileSync('git', ['ls-files', ...flags, ...paths], { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).split('\n').filter(Boolean); } catch { return paths.flatMap(p => (p.includes('*') ? readdirSync(root).filter(f => new RegExp('^' + p.replace(/\./g, '\\.').replace('*', '.*') + '$').test(f)) : walk(p))); } };
const code = listed(['-co', '--exclude-standard'], 'client', 'server', 'desktop', 'mobile', 'start.sh', 'start.bat', 'start.mjs').filter(f => /\.(m?js|html|java|kt|swift|xml|sh|bat)$/.test(f) && !/help-answers|\/tests?\/|Tests\//.test(f) && existsSync(join(root, f))).map(read).join('\n').replace(/\\'/g, '\'').replace(/&amp;/g, '&');
const shown = t => code.includes(t) && ['\'', '"', '`', '>', '&', ' '].some(a => ['\'', '"', '`', '<', '.', ',', ':', '?', '…', ' '].some(b => code.includes(a + t + b) && (a !== ' ' || b !== ' ' || t.includes(' '))));
// Buttons on other companies' screens, and bold words that only look like buttons.
const THEIRS = new Set(['Trust', 'Show this iPhone when on WiFi', 'Install AltStore', 'Run as administrator', 'Developer Mode', 'Sources', 'ADD', 'FREE', 'Background Refresh', 'Background App Refresh', 'My Apps', 'Refresh All', 'Archive', 'Camera', 'App info', 'Permissions', 'Privacy & security', 'Microphone access', 'Let desktop apps access your microphone', 'you can say no to all of it and still study', 'Assets', 'About This Mac', 'Product', 'Share', 'Networking', 'HTTPS Certificates', 'General', 'VPN & Device Management', 'Certificate Trust Settings', 'Install anyway', 'Authentication', 'Zero Trust', 'Access controls', 'Applications', 'Integrations', 'Identity providers', 'Tunnels', 'Create a tunnel', 'Service URL', 'Open Anyway', 'More info', 'Run anyway', 'Add to Home Screen', 'Open as Web App', 'Install and create shortcut', 'Add to Dock', 'Signing & Capabilities', 'KakuekiLite', 'Google', 'meet these words again', 'the owner of your server', 'deleting the app deletes it from there']);
// On another branch for now. Take each one out when it arrives: this test says when.
const WAITING = { 'How these pages look': 'server-ui', 'Bring back someone who was removed': 'server-ui', 'Make a lesson': 'lesson-maker', 'Put it on the map': 'lesson-maker', 'Take off the map': 'lesson-maker', 'Add one from a file': 'lesson-maker', 'Add a person': 'server-ui', Problems: 'server-ui', 'Choose a person': 'server-ui', 'Put it back': 'server-ui', 'Restore my data': 'inside-core', 'Connect to a server instead': 'inside-core', 'Graded tests': 'graded-tests', Express: 'timed-lessons', 'Do it without the clock': 'timed-lessons', 'Show Express challenges': 'timed-lessons', 'Join the leaderboard': 'timed-lessons' };
test('every button and setting a guide names is in the app', () => {
  const near = /(?:choose|choosing|press|pressing|open|turn(?:ed)? on|turn(?:ed)? off|tap|select|under|called|find|allow|set|to|then|or|and|on|in|see|says?)\s+(?:the\s+)?$/i, gone = new Set();
  for (const f of docs) { const t = read('docs/' + f).replace(/```[\s\S]*?```/g, ''); for (const m of t.matchAll(/\*\*([^*]+)\*\*/g)) if (m[1].includes(' > ') || near.test(t.slice(Math.max(0, m.index - 40), m.index))) for (const part of m[1].split(' > ')) { const p = part.replace(/[.:,]$/, '').replace(/<[^>]+>|`|\[|\]\([^)]*\)/g, ''); if (!shown(p) && !THEIRS.has(p) && !WAITING[p]) gone.add(`${f}: ${p}`); } }
  for (const x of ANSWERS) for (const m of x.a.join('\n').matchAll(/\*\*([^*]+)\*\*/g)) if (!/\.$/.test(m[1]) && !shown(m[1]) && !THEIRS.has(m[1]) && !WAITING[m[1]]) gone.add(`help-answers.js ${x.id}: ${m[1]}`);
  assert.deepEqual([...gone], []); assert.deepEqual(Object.keys(WAITING).filter(shown), [], 'These have arrived, so take them out of WAITING');
});
test('every command, setting, file and address a guide gives is real', () => {
  const bad = [], scripts = JSON.parse(read('package.json')).scripts, all = docs.map(f => [f, read('docs/' + f)]);
  for (const [f, t] of [...all, ['../README.md', read('README.md')]]) {
    for (const m of t.matchAll(/npm run ([\w:-]+)/g)) if (!scripts[m[1]] && !JSON.parse(read('desktop/package.json')).scripts[m[1]] && !JSON.parse(read('mobile/package.json')).scripts?.[m[1]]) bad.push(`${f}: ${m[0]}`);
    for (const m of t.matchAll(/`((?:server|client|content|scripts|desktop|deploy|docs|test)\/[\w./-]+\.\w+)`/g)) if (!existsSync(join(root, m[1]))) bad.push(`${f}: ${m[1]}`);
    for (const m of t.matchAll(/node ((?:server|scripts|desktop|mobile)\/[\w./-]+)/g)) if (!existsSync(join(root, m[1])) && m[1] !== 'mobile/tools/pack.mjs') bad.push(`${f}: ${m[0]}`); // pack.mjs is waiting for inside-core
  }
  const settings = /## Settings\n([\s\S]*?)\n## /.exec(read('docs/SERVER.md'))[1], env = listed([], 'server', 'start.mjs', 'compose*.yaml').map(read).join('\n'); for (const m of settings.matchAll(/`([A-Z][A-Z_]{2,})`/g)) if (!env.includes(m[1])) bad.push('SERVER.md setting ' + m[1]);
  const src = read('server/index.js') + read('server/admin.js'), real = new Set([...src.matchAll(/'((?:GET|POST) \/api\/[\w/-]+)'/g)].map(m => m[1])), said = new Set([...read('docs/API.md').matchAll(/`((?:GET|POST) \/api\/[\w/-]+?)\/?…?`/g)].map(m => m[1]));
  for (const r of real) if (!said.has(r)) bad.push('API.md leaves out ' + r); for (const r of said) if (!real.has(r) && !src.includes(r.split(' ')[1])) bad.push('API.md has ' + r);
  assert.deepEqual(bad, []);
});
test('every kanji in a guide has its reading', () => { const bad = []; for (const f of ['README.md', ...docs.map(d => 'docs/' + d)]) { const t = read(f).replace(/```[\s\S]*?```/g, '').replace(/`[^`\n]*`/g, '').replace(/<ruby>[^<]+<rt>[^<]+<\/rt><\/ruby>/g, ''); for (const m of t.matchAll(/.{0,12}[\u3400-\u9FFF].{0,8}/g)) bad.push(`${f}: ${m[0]}`); } assert.deepEqual(bad, []); });

test('downloads have one address, and iPhone and iPad are described the same way everywhere', () => {
  const all = ['README.md', ...docs.map(d => 'docs/' + d)], say = 'We plan to release Kakueki officially on iPhone and iPad later. There\'s no date yet. For now, the best way is your own Kakueki server, opened in your web browser.';
  assert.deepEqual(all.filter(f => read(f).match(/wittywilla\/Kakueki\/releases(?!\/download)/)), ['docs/DOWNLOAD.md']); for (const f of ['README.md', ...['IPHONE', 'START', 'INSTALL', 'MOBILE', 'FAQ', 'DOWNLOAD'].map(x => `docs/${x}.md`)]) assert.ok(read(f).includes(say), f);
});

// ---- Help inside the app ----
test('the app\'s own Help shows only what applies, and every "Read more" leads somewhere', () => {
  const heads = new Map(docs.map(f => [f, new Set([...read('docs/' + f).replace(/```[\s\S]*?```/g, '').matchAll(/^#{1,4} (.+)$/gm)].map(m => slug(m[1])))]));
  assert.equal(new Set(ANSWERS.map(x => x.id)).size, ANSWERS.length);
  for (const x of ANSWERS) { const [f, id] = x.more.split('#'); assert.ok(heads.has(f) && (!id || heads.get(f).has(id)), `${x.id}: ${x.more}`); assert.notEqual(f, 'DONATIONS.md'); assert.ok(PARTS.includes(x.part), x.id); assert.ok(x.a.length && x.a.length <= 5 && x.a.join(' ').length < 420, x.id + ' is too long for a short answer'); assert.ok(!/donat|github/i.test(x.q + x.a), x.id); }
  const all = (place, owner) => answersFor({ place, owner }), text = l => l.map(x => x.a.join(' ')).join(' ');
  assert.ok(!/server|recovery code/i.test(text(all('inside', true).filter(x => x.part !== 'Your server')))); assert.ok(!/Manage this server/.test(text(all('browser', false)))); assert.ok(!/Get the voice|Change server/.test(text(all('inside', true)))); assert.match(text(all('lite', false)), /Change server/); assert.match(text(all('desktop', true)), /Manage Kakueki/);
  for (const [place, owner] of [['inside', true], ['lite', false], ['desktop', true], ['browser', true], ['browser', false]]) { const l = all(place, owner); assert.equal(new Set(l.map(x => x.q)).size, l.length, place); for (const q of ['microphone', 'backup', 'how do I update', 'free', 'sound', 'offline']) if (q !== 'how do I update' || owner || place === 'lite') assert.ok(findAnswers(l, q).length, `${place}: ${q}`); assert.deepEqual(findAnswers(l, 'zzqx'), []); assert.equal(findAnswers(l, ' ').length, l.length); }
});
test('Help leads store apps to the quiet copy, and never to GitHub', async () => {
  const src = read('client/help.js'), body = /export function guideAt\(([\s\S]*?)\n/.exec(src)[0].replace('export ', ''), webPath = /const webPath = .*\n/.exec(src)[0]; const at = new Function('GITHUB', 'QUIET_SITE', webPath + body + 'return guideAt')('https://github.com/x/', 'https://site/docs/app/');
  assert.equal(at('GUIDE.md#map', { inside: false, ask: true }), '/docs/guide/#map'); assert.equal(at('GUIDE.md#map', { inside: false, ask: false }), '/docs/app/guide/#map'); assert.equal(at('README.md', { inside: false, ask: false }), '/docs/app/'); assert.equal(at('FAQ.md', { inside: true, ask: false }), 'https://site/docs/app/faq/'); assert.match(at('FAQ.md', { inside: true, ask: true }), /github/);
  const none = new Function('GITHUB', 'QUIET_SITE', webPath + body + 'return guideAt')('g', ''); assert.ok(!none('FAQ.md', { inside: true, ask: false }));
});
test('the guides go wherever a server goes', () => { assert.match(read('Dockerfile'), /COPY .* docs \.\/docs/); assert.match(read('.dockerignore'), /^!docs$/m); assert.match(read('desktop/build.mjs'), /SHIP = \[[^\]]*'docs'/); });
