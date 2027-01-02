// Turns the guides in docs/ into web pages. The website and the server both use this file, so they always match. No dependencies.
// It knows exactly the Markdown the guides use and stops at anything else, naming the file and line, because GitHub might show it and we might not.
// docs/CONTRIBUTING.md explains what you can write. To see the pages: node scripts/docs.mjs --preview
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url)), DOCS = join(HERE, '..'), REPO = 'https://github.com/wittywilla/Kakueki';
export const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const bare = html => html.replace(/<rt>[^<]*<\/rt>/g, '').replace(/<[^>]+>/g, '').replace(/&(amp|lt|gt|quot|#39);/g, (_, e) => ({ amp: '&', lt: '<', gt: '>', quot: '"', '#39': "'" })[e]);
const JA = /[\u3000-\u30FF\u3400-\u9FFF々ー]+(?:[\s・]*[\u3000-\u30FF\u3400-\u9FFF々ー]+)*/g, japanese = s => esc(s).replace(JA, m => `<span lang="ja">${m}</span>`);
// The same id GitHub gives a heading, so one link works in both places.
export const slug = t => t.replace(/<[^>]+>/g, '').trim().toLowerCase().replace(/[^\p{L}\p{N}\s_-]/gu, '').replace(/\s/g, '-');
const halt = (at, why) => { throw new Error(`${at.file}:${at.n}: ${why}`); };

// How big a picture is, so the page doesn't jump as it loads.
export function measure(b, name) {
  if (name.endsWith('.svg')) { const m = /viewBox="[-\d.]+ [-\d.]+ ([\d.]+) ([\d.]+)"/.exec(b.toString('utf8', 0, 600)); return m && [+m[1], +m[2]]; }
  if (b.toString('latin1', 8, 12) !== 'WEBP') return null; const kind = b.toString('latin1', 12, 16);
  if (kind === 'VP8X') return [b.readUIntLE(24, 3) + 1, b.readUIntLE(27, 3) + 1]; if (kind === 'VP8 ') return [b.readUInt16LE(26) & 16383, b.readUInt16LE(28) & 16383];
  const n = b.readUInt32LE(21); return [(n & 16383) + 1, ((n >> 14) & 16383) + 1];
}

// ---- Words inside a line ----
function inline(s, at, to) {
  let out = '', text = ''; const flush = () => { out += japanese(text); text = ''; }, put = html => { flush(); out += html; };
  for (let i = 0; i < s.length;) {
    const rest = s.slice(i), c = s[i]; let m;
    if (c === '\\' && /^\\[!-/:-@[-`{-~]/.test(rest)) { text += s[i + 1]; i += 2; }
    else if (c === '`') { m = /^(`+)([\s\S]*?[^`])\1(?!`)/.exec(rest); if (!m) halt(at, 'a ` with no partner'); put(`<code>${esc(m[2].replace(/^ (.*) $/, '$1'))}</code>`); i += m[0].length; }
    else if (rest.startsWith('**')) { const end = close(s, i + 2, '**'); if (end < 0 || end === i + 2) halt(at, '** with no partner'); put(`<strong>${inline(s.slice(i + 2, end), at, to)}</strong>`); i = end + 2; }
    else if (c === '*' && /^\*\S/.test(rest)) { const end = close(s, i + 1, '*'); if (end < 0) halt(at, '* with no partner'); put(`<em>${inline(s.slice(i + 1, end), at, to)}</em>`); i = end + 1; }
    else if ((m = /^!\[([^\]]*)\]\(([^)\s]+)\)/.exec(rest))) { put(to.picture({ src: m[2], alt: m[1] }, at)); i += m[0].length; }
    else if ((m = /^\[((?:[^[\]`]|`[^`]*`)*)\]\(([^()\s]+)\)/.exec(rest))) { put(to.link(m[2], inline(m[1], at, { ...to, link: () => halt(at, 'a link inside a link') }), at)); i += m[0].length; }
    else if (/^\[[^\]]*\](?:\[|:|\()/.test(rest) || rest.startsWith('[^')) halt(at, 'only [words](address) links work here');
    else if ((m = /^<(https?:\/\/[^<>\s]+)>/.exec(rest))) { put(to.link(m[1], esc(m[1]), at)); i += m[0].length; }
    else if ((m = /^<ruby>([^<>&]+)<rt>([^<>&]+)<\/rt><\/ruby>/.exec(rest))) { put(`<ruby lang="ja">${esc(m[1])}<rt>${esc(m[2])}</rt></ruby>`); i += m[0].length; }
    else if ((m = /^<img ([^<>]*)>/.exec(rest))) { put(to.picture(attrs(m[1], at), at)); i += m[0].length; }
    else if ((m = /^<span lang="ja">([^<>&]+)<\/span>/.exec(rest))) { put(`<span lang="ja">${esc(m[1])}</span>`); i += m[0].length; }
    else if (rest.startsWith('<br>')) { put('<br>'); i += 4; }
    else if (/^<[a-z/!?]/i.test(rest)) halt(at, `${rest.slice(0, 20)}… isn't a tag the guides use. Put it in \`code\` marks to show it as text`);
    else if (/^&(?:#\w+|\w+);/.test(rest)) halt(at, 'write the character itself, not its code');
    else if (/^https?:\/\//.test(rest)) halt(at, 'put < and > around an address, or make it a link');
    else if (rest.startsWith('~~')) halt(at, '~~ isn\'t used in the guides'); else if (c === '_' && !/\w$/.test(s.slice(0, i)) && /^_\S[^_]*_(?!\w)/.test(rest)) halt(at, 'use * for italics, not _');
    else { text += c; i++; }
  }
  flush(); return out;
}
// Finds the partner of ** or *, stepping over code and escaped marks.
function close(s, i, mark) {
  for (; i < s.length; i++) { if (s[i] === '\\') { i++; continue; } if (s[i] === '`') { const t = /^`+/.exec(s.slice(i))[0], e = s.indexOf(t, i + t.length); if (e < 0) return -1; i = e + t.length - 1; continue; } if (s.startsWith('**', i)) { if (mark === '**') return i; const e = close(s, i + 2, '**'); if (e < 0) return -1; i = e + 1; continue; } if (mark === '*' && s[i] === '*') return i; } return -1;
}
function attrs(s, at) {
  const o = {}, left = s.replace(/([a-z]+)="([^"]*)"/g, (_, k, v) => { o[k] = v; return ''; }).replace(/\/\s*$/, '').trim();
  const odd = left || Object.keys(o).find(k => !['src', 'alt', 'width', 'align'].includes(k)); if (odd) halt(at, `a picture can't have "${odd}"`);
  if (o.width && !/^\d{1,4}$/.test(o.width)) halt(at, 'a picture\'s width is a plain number'); if (o.align && o.align !== 'right') halt(at, 'a picture can only be aligned right'); return o;
}

// ---- Blocks ----
const ALERT = { NOTE: 'Note', TIP: 'Tip', IMPORTANT: 'Important', WARNING: 'Take care' }, LANG = ['', 'sql', 'bash', 'sh', 'json', 'text', 'js'];
const START = /^(?:#{1,6}\s|```|>|\||[-*+]\s|\d+[.)]\s|-{3,}$|<(?:details|\/details|summary|br|img|p|table|picture|div|!))/;
function row(t, at) { if (!/^\|.*[^\\]\|$/.test(t)) halt(at, 'a table row starts and ends with |'); const out = ['']; for (let i = 1; i < t.length - 1; i++) { if (t[i] === '\\' && t[i + 1] === '|') { out[out.length - 1] += '|'; i++; } else if (t[i] === '|') out.push(''); else out[out.length - 1] += t[i]; } return out.map(x => x.trim()); }
function blocks(lines, to) {
  const out = []; let i = 0; const at = () => lines[i], words = (t, a) => inline(t, a, to);
  while (i < lines.length) {
    const a = at(), t = a.t; let m;
    if (!t.trim()) { i++; continue; }
    if (/^\s/.test(t)) halt(a, 'this line is indented, but it isn\'t part of a list');
    if ((m = /^(#{1,6})\s+(.*)$/.exec(t))) { if (m[1].length > 4) halt(a, 'headings go down to ####'); out.push(to.heading(m[1].length, words(m[2], a), a)); i++; }
    else if (t.startsWith('```')) {
      const lang = t.slice(3).trim(), code = []; if (!LANG.includes(lang)) halt(a, `code marked "${lang}" isn't supported`); for (i++; ; i++) { if (i >= lines.length) halt(a, 'this code never ends'); if (/^```\s*$/.test(at().t)) break; code.push(at().t); } i++;
      out.push(`<div class="code"><pre tabindex="0" role="group" aria-label="${lang === 'bash' || lang === 'sh' ? 'Command' : 'Example'}"><code>${esc(code.join('\n'))}</code></pre><button type="button" class="copy" hidden>Copy</button></div>`);
    }
    else if (t.startsWith('>')) {
      const part = []; for (; i < lines.length && at().t.startsWith('>'); i++) part.push({ ...at(), t: at().t.replace(/^> ?/, '') });
      if ((m = /^\[!(\w+)\]$/.exec(part[0].t.trim()))) { const name = ALERT[m[1]]; if (!name) halt(a, `[!${m[1]}] isn't a note the guides use`); out.push(`<div class="note ${m[1].toLowerCase()}" role="note"><p class="note-name">${name}</p>${blocks(part.slice(1), to)}</div>`); } else out.push(`<blockquote>${blocks(part, to)}</blockquote>`);
    }
    else if (t.startsWith('|')) {
      const head = row(t, a), line = lines[i + 1]; if (!line || !/^\|(?:\s*:?-+:?\s*\|)+$/.test(line.t)) halt(a, 'a table needs a |---| line under its first row'); const side = row(line.t, line).map(x => (/^:-+:$/.test(x) ? ' class="mid"' : '')); if (side.length !== head.length) halt(line, 'the lines of this table have different numbers of columns'); i += 2; const names = head.map(h => words(h, a)), rows = [];
      for (; i < lines.length && at().t.startsWith('|'); i++) { const r = row(at().t, at()); if (r.length !== head.length) halt(at(), `this row has ${r.length} columns, and its table has ${head.length}`); rows.push(`<tr role="row">${r.map((x, k) => `<td role="cell"${side[k]}${names[k] && k ? ` data-name="${esc(bare(names[k]))}"` : ''}>${words(x, at())}</td>`).join('')}</tr>`); }
      out.push(`<div class="table"><table role="table" class="${head.length > 2 ? 'cards' : 'pair'}"><thead role="rowgroup"><tr role="row">${names.map((h, k) => (h ? `<th role="columnheader" scope="col"${side[k]}>${h}</th>` : '<td role="cell"></td>')).join('')}</tr></thead><tbody role="rowgroup">${rows.join('')}</tbody></table></div>`);
    }
    else if (/^-{3,}$/.test(t)) { out.push('<hr>'); i++; }
    else if ((m = /^(-|\d+\.)\s+/.exec(t))) {
      const num = m[1] !== '-', items = [], first = num ? parseInt(m[1]) : 0; let n = first;
      while (i < lines.length && (m = /^(-|\d+\.)(\s+)(.*)$/.exec(at().t)) && (m[1] !== '-') === num) {
        if (num && parseInt(m[1]) !== n++) halt(at(), 'the numbers in this list aren\'t in order'); const wide = m[1].length + m[2].length, part = [{ ...at(), t: m[3] }]; i++;
        while (i < lines.length && (!at().t.trim() ? lines.slice(i).find(l => l.t.trim())?.t.startsWith(' '.repeat(wide)) : at().t.startsWith(' '.repeat(wide)))) { part.push({ ...at(), t: at().t.slice(wide) }); i++; }
        if (i < lines.length && at().t.trim() && !START.test(at().t)) halt(at(), 'put an empty line after a list, or indent this line'); let html = blocks(part, to); if ((html.match(/<p>/g) || []).length === 1) html = html.replace(/<\/?p>/g, ''); items.push(`<li>${html}</li>`);
        let j = i; while (j < lines.length && !lines[j].t.trim()) j++; if (j < lines.length && (m = /^(-|\d+\.)\s/.exec(lines[j].t)) && (m[1] !== '-') === num) i = j;
      }
      out.push(num ? `<ol${first !== 1 ? ` start="${first}"` : ''}>${items.join('')}</ol>` : `<ul>${items.join('')}</ul>`);
    }
    else if (t === '<details>') {
      m = /^<summary>(.+)<\/summary>$/.exec(lines[i + 1]?.t || ''); if (!m) halt(a, '<details> needs <summary>words</summary> on the next line'); const sum = words(m[1], lines[i + 1]), part = []; for (i += 2; ; i++) { if (i >= lines.length) halt(a, 'this <details> never ends'); if (at().t === '</details>') break; if (at().t === '<details>') halt(at(), '<details> inside <details>'); part.push(at()); } i++;
      out.push(`<details><summary>${sum}</summary><div>${blocks(part, to)}</div></details>`);
    }
    else if (/^<br clear="right">$/.test(t)) { out.push('<div class="clear"></div>'); i++; }
    else if (/^<img [^<>]*>$/.test(t)) { out.push(words(t, a)); i++; }
    else if (/^[*+]\s|^\d+\)\s/.test(t)) halt(a, 'lists start with - or 1.');
    else { const part = [t]; for (i++; i < lines.length && at().t.trim() && !START.test(at().t); i++) part.push(at().t); if (/ {2}$/.test(part.slice(0, -1).find(x => / {2}$/.test(x)) || '')) halt(a, 'two spaces at the end of a line make a break on GitHub. Start a new paragraph instead'); out.push(`<p>${words(part.join('\n'), a)}</p>`); }
  }
  return out.join('\n');
}
export const markdown = (text, to, file = 'text') => blocks(text.replace(/\r\n?/g, '\n').split('\n').map((t, i) => ({ t: t.replace(/^<!-- (?:end [\w -]+|[\w -]+: made by [^<>]*) -->$/, '').replace(/\s+$/, x => (x.includes('  ') ? '  ' : '')), n: i + 1, file })).map(l => (l.t.trim() ? l : { ...l, t: '' })), to);

// ---- Every guide together ----
const WHERE = f => (f === 'README.md' ? '' : f.replace(/\.md$/, '').toLowerCase() + '/');
// Headings first, because links need to know them.
function headings(text, file) {
  const ids = new Map(), all = []; let code = false;
  text.split('\n').forEach((t, k) => { if (/^\s*```/.test(t)) code = !code; const m = !code && /^(#{1,4})\s+(.*)$/.exec(t); if (!m) return; const s = slug(m[2].replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')), n = ids.get(s) || 0; ids.set(s, n + 1); all.push({ id: n ? `${s}-${n}` : s, deep: m[1].length, n: k + 1 }); });
  if (all[0]?.deep !== 1 || all.filter(h => h.deep === 1).length !== 1) halt({ file, n: 1 }, 'a guide needs one # heading, at the top'); all.forEach((h, k) => { if (k && h.deep > all[k - 1].deep + 1) halt({ file, n: h.n }, 'this heading skips a level'); }); return all;
}
// docs/README.md is the contents page, and its lists decide the order, the groups and who each guide is for.
function order(text, known) {
  const groups = []; let level = null;
  text.split('\n').forEach((t, k) => {
    let m; if ((m = /^## (.*)$/.exec(t))) level = ['New here', 'Go deeper'].includes(m[1]) ? m[1] : null; else if (level && (m = /^### (.*)$/.exec(t))) groups.push({ level, name: m[1], guides: [] });
    else if (level && (m = /^- \*\*\[([^\]]+)\]\(([A-Z0-9-]+\.md)\)\*\*: (.+)$/.exec(t))) { if (!known.includes(m[2])) halt({ file: 'README.md', n: k + 1 }, `there's no guide called ${m[2]}`); if (!groups.length || groups.at(-1).level !== level) groups.push({ level, name: '', guides: [] }); groups.at(-1).guides.push({ file: m[2], name: m[1], about: m[3] }); }
  });
  const listed = groups.flatMap(g => g.guides.map(x => x.file)), twice = listed.find((f, i) => listed.indexOf(f) !== i), lost = known.find(f => f !== 'README.md' && !listed.includes(f));
  if (twice || lost) halt({ file: 'README.md', n: 1 }, twice ? `${twice} is listed twice` : `${lost} isn't on the contents page`); return groups;
}

// Everything the pages need, as a Map of path to text or bytes. Write it to a folder, or answer requests from it.
//   version  shown at the foot, such as "0.1.1-alpha". Left out, the page says nothing about it.
//   home     { href, name }: the link back, at the top
//   branch   where "Edit this page" and links to code go
// Everything is there twice. The copy in app/ is for apps from stores that don't allow links to a donate button: nothing in it leads to GitHub or kakueki.app. See docs/DONATIONS.md.
export function build({ dir = DOCS, version = '', home = { href: '/', name: 'Kakueki' }, branch = 'alpha' } = {}) {
  const text = Object.fromEntries(readdirSync(dir).filter(f => f.endsWith('.md') && f === f.toUpperCase().replace(/MD$/, 'md')).sort().map(f => [f, readFileSync(join(dir, f), 'utf8').replace(/\r\n?/g, '\n')])), heads = Object.fromEntries(Object.entries(text).map(([f, t]) => [f, headings(t, f)])), groups = order(text['README.md'], Object.keys(text));
  const files = new Map(), used = new Map();
  for (const f of ['docs.css', 'docs.js', 'search.js']) files.set(f, readFileSync(join(HERE, f), 'utf8'));
  for (const quiet of [false, true]) {
    const line = groups.map(g => ({ ...g, guides: g.guides.filter(x => !quiet || x.file !== 'DONATIONS.md') })), stops = [{ file: 'README.md', name: 'All guides', level: '' }, ...line.flatMap(g => g.guides.map(x => ({ ...x, level: g.level })))], index = [], set = quiet ? 'app/' : '';
    stops.forEach((stop, k) => {
      const { file } = stop, up = file === 'README.md' ? '' : '../', all = up + (quiet ? '../' : ''), toc = []; let next = 0, pictures = 0, section = null; const done = [];
      const hidden = url => quiet && /^https:\/\/(?:github\.com\/(?:wittywilla|sponsors)\b|(?:[\w-]+\.)?kakueki\.app\b)/i.test(url), plain = (url, html) => (bare(html).includes('/') ? html : `${html} (${esc(url.replace('https://', ''))})`);
      const to = {
        heading(deep, html, at) { const h = heads[file][next++]; if (h.n !== at.n) halt(at, 'headings can\'t go inside a list or a note'); const name = bare(html); done.push({ id: deep > 1 ? h.id : '', name: deep > 1 ? name : '' }); if (deep > 1 && deep < 4) toc.push({ ...h, html }); return `<!--§${done.length - 1}--><h${deep} id="${esc(h.id)}"${deep > 1 ? ' tabindex="-1"' : ''}>${html}</h${deep}>`; },
        picture({ src, alt, width, align }, at) {
          if (!alt && alt !== '') halt(at, 'every picture needs a description in alt'); if (!/^images\/[\w-]+\.(?:webp|svg)$/.test(src)) halt(at, 'pictures live in docs/images, as .webp or .svg'); const f = join(dir, src); if (!existsSync(f)) halt(at, `${src} isn't there`);
          if (!used.has(src)) { const b = readFileSync(f); used.set(src, measure(b, src) || halt(at, `${src} isn't a picture we can measure`)); files.set(src, b); } const [w, h] = used.get(src), wide = Math.min(+width || w, w); return `<img src="${all}${src}" alt="${esc(alt)}" width="${wide}" height="${Math.round(h * wide / w)}" ${pictures++ ? 'loading="lazy" ' : ''}decoding="async"${align ? ' class="aside"' : ''}>`;
        },
        link(url, html, at) {
          if (/^(?:https?:\/\/|mailto:)[^\s"'<>\\]+$/i.test(url)) return hidden(url) ? plain(url, html) : `<a href="${esc(url)}" rel="noopener"${/^https?:\/\/localhost/.test(url) ? '' : ' class="out"'}>${html}</a>`;
          if (!/^(?:\.\.\/)?[\w./-]*(?:#[\p{L}\p{N}_-]+)?$/u.test(url) || /^\/|\.\.\/.*\.\.|^\.\.$/.test(url)) halt(at, `the address ${url} isn't allowed`); const [p, id] = url.split('#');
          if (p.startsWith('../')) { if (!existsSync(join(dir, p))) halt(at, `${url} leads nowhere`); const web = `${REPO}/blob/${branch}/${p.slice(3)}${id ? '#' + id : ''}`; return quiet ? html : `<a href="${esc(web)}" rel="noopener" class="out">${html}</a>`; }
          if (p.includes('/')) { if (!existsSync(join(dir, p))) halt(at, `${url} leads nowhere`); const web = `${REPO}/blob/${branch}/docs/${p}${id ? '#' + id : ''}`; return quiet ? html : `<a href="${esc(web)}" rel="noopener" class="out">${html}</a>`; } // notes in a folder of docs/ aren't guides
          const f = p || file; if (!heads[f]) halt(at, `there's no guide called ${p}`); if (id && !heads[f].some(h => h.id === id)) halt(at, `${f} has no heading for #${id}`); if (!stops.some(s => s.file === f)) return html;
          return `<a href="${p ? up + WHERE(f) || './' : ''}${id ? '#' + esc(id) : ''}">${html}</a>`;
        },
      };
      let html = markdown(text[file], to, file); if (next !== heads[file].length) halt({ file, n: heads[file][next].n }, 'this heading is inside something else');
      // Lists of links to this page's own headings are for GitHub. Here, the contents are always beside the page.
      html = html.replace(/<(p|ul|ol)>(?:(?:<strong>[^<]*<\/strong>|<\/?li>|[\s·:])*<a href="#[^"]*">[^<]*<\/a>)+(?:<\/?li>|[\s·.])*<\/\1>\n?/g, '');
      html.split(/<!--§(\d+)-->/).forEach((part, j) => { if (j % 2) section = done[+part]; else if (section) index.push([WHERE(file), stop.file === 'README.md' ? 'All guides' : stop.name, section.id, section.name, bare(part.replace(/<h\d[\s\S]*?<\/h\d>/, '').replace(/<button[\s\S]*?<\/button>/g, '').replace(/<\/(?:p|li|td|th|h\d|summary|pre)>/g, ' ')).replace(/\s+/g, ' ').trim(), [...part.matchAll(/<(?:p|li|td role="cell")><strong>(.*?)<\/strong>/g)].map(m => bare(m[1])).join(' ')]); });
      html = html.replace(/<!--§\d+-->/g, ''); const split = html.indexOf('</h1>') + 5;
      files.set(set + WHERE(file) + 'index.html', page({ stop, no: k + 1, line, prev: stops[k - 1], next: stops[k + 1], head: html.slice(0, split), body: html.slice(split), toc, up, all, version, home, edit: quiet ? '' : `${REPO}/edit/testing/docs/${file}`, quiet }));
    });
    files.set(set + 'search.json', JSON.stringify(index));
  }
  return files;
}

// ---- The page around a guide ----
export const VERSION = '<!--version-->'; // the server fills this in, or leaves it out for people who aren't signed in
const to = (up, f) => up + WHERE(f) || './';
function page({ stop, no, line, prev, next, head, body, toc, up, all, version, home, edit, quiet }) {
  const first = stop.file === 'README.md', title = first ? 'Kakueki help' : `${stop.name} · Kakueki help`, near = (s, way, say) => (s ? `<a class="${way}" href="${to(up, s.file)}"><small>${say}</small><span>${esc(s.name)}</span></a>` : '<span></span>');
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(title)}</title>
<meta name="description" content="${esc(stop.about ? bare(stop.about).replace(/[*`]/g, '').replace(/\[([^\]]*)\]\([^)]*\)/g, '$1') : 'Guides to Kakueki, for people who are new and for people who want to go deeper.')}">
${quiet ? '<meta name="robots" content="noindex">\n' : ''}<meta name="theme-color" content="#FFF5EA" media="(prefers-color-scheme: light)">
<meta name="theme-color" content="#171930" media="(prefers-color-scheme: dark)">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="stylesheet" href="${all}docs.css">
<script type="module" src="${all}docs.js"></script>
</head>
<body data-up="${up || './'}">
<a class="skip" href="#top">Skip to the guide</a>
<header class="bar">
<a class="back" href="${esc(home.href)}"><span class="vh">Back to </span>${esc(home.name)}</a>
<a class="brand" href="${up || './'}"><b lang="ja" aria-hidden="true">各駅</b> Help</a>
<form class="find" role="search" hidden><label class="vh" for="q">Search the guides</label><input id="q" type="search" placeholder="Search" autocomplete="off" autocapitalize="none" spellcheck="false" enterkeyhint="search"></form>
<button type="button" class="menu" aria-expanded="false" aria-controls="guides" hidden>Guides</button>
</header>
<div class="found" id="found" hidden><p role="status" id="count"></p><ul></ul></div>
<div class="frame">
<nav class="side" id="guides" aria-label="Guides">
<p class="all"><a href="${up || './'}"${first ? ' aria-current="page"' : ''}>All guides</a></p>
${['New here', 'Go deeper'].map(l => `<div class="route ${l === 'New here' ? 'new' : 'deep'}"><p class="route-name">${l}</p>${line.filter(g => g.level === l).map(g => `${g.name ? `<p class="part">${esc(g.name)}</p>` : ''}<ul aria-label="${esc(g.name || l)}">${g.guides.map(x => `<li><a href="${to(up, x.file)}"${x.file === stop.file ? ' aria-current="page"' : ''}>${esc(x.name)}</a></li>`).join('')}</ul>`).join('')}</div>`).join('\n')}
</nav>
<main id="top" tabindex="-1" class="${first ? 'first' : stop.level === 'New here' ? 'new' : 'deep'}">
<div class="sign">${stop.level ? `<p class="level">${stop.level}</p>` : ''}${head}<p class="band" aria-hidden="true"><b>KK<i>${String(no).padStart(2, '0')}</i></b></p></div>
${toc.length > 1 && !first ? `<details class="toc"><summary>On this page</summary><nav aria-label="On this page"><ul>${toc.map(h => `<li${h.deep === 3 ? ' class="sub"' : ''}><a href="#${esc(h.id)}">${h.html.replace(/<\/?a\b[^>]*>/g, '')}</a></li>`).join('')}</ul></nav></details>` : ''}
<article>${body}</article>
<nav class="near" aria-label="Previous and next guide">${near(prev, 'prev', 'Previous')}${near(next, 'next', 'Next')}</nav>
<footer>${edit ? `<p><a href="${edit}" rel="noopener" class="out">Edit this page on GitHub</a></p>` : ''}${version === VERSION ? VERSION : version ? `<p>These guides match Kakueki ${esc(version)}.</p>` : ''}</footer>
</main>
</div>
</body>
</html>
`;
}
