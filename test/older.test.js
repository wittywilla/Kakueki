// The app has to run in Safari 15.0 (iOS 15). Anything newer needs a plain rule before it, or help from client/older.js.
// Versions come from MDN's browser compatibility data.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import vm from 'node:vm';

const at = new URL('../', import.meta.url), read = f => readFileSync(new URL(f, at), 'utf8'), list = (dir, end) => readdirSync(new URL(dir, at)).filter(f => f.endsWith(end)).map(f => dir + f);
const older = read('client/older.js'), sheets = [...list('client/', '.css'), 'mobile/shared/connect.css'];
// ort.js is someone else's, and only runs where the listening model can, from 16.4. sw.js only runs in a browser, where it's optional.
const helped = [...list('client/', '.js'), ...list('mobile/inside/', '.js'), 'server/fsrs.js', 'server/progress.js', 'server/exam.js'].filter(f => !/\/(ort|older)\.js$/.test(f)), alone = list('mobile/shared/', '.js');

// Every rule as [where it is, selector, [[property, value], …]], with the @ rules around it.
function rules(css) {
  const out = [], around = []; let buf = '', quote = '', deep = 0;
  for (const c of css.replace(/\/\*[\s\S]*?\*\//g, '')) {
    if (quote) { if (c === quote) quote = ''; buf += c; } else if (c === '"' || c === "'") { quote = c; buf += c; }
    else if (c === '{') { around.push(buf.trim()); buf = ''; }
    else if (c === '}') { const sel = around.pop(); if (buf.trim()) out.push([around.join(' '), sel, buf.split(/;(?![^(]*\))/).map(d => [d.slice(0, d.indexOf(':')).trim(), d.slice(d.indexOf(':') + 1).trim()]).filter(d => d[0])]); buf = ''; }
    else { if (c === '(') deep++; if (c === ')') deep--; buf += c; }
  }
  assert.equal(deep, 0); assert.equal(around.length, 0); return out;
}
const NEW_VALUE = /\d(?:d|s|l)v(?:h|w|min|max|b|i)\b|\dcq(?:w|h|i|b|min|max)\b|\b(?:color-mix|light-dark|oklch|oklab|lab|lch|color|linear|round|mod|rem|sin|cos|tan|pow|sqrt|hypot|exp|log|abs|sign|anchor|anchor-size|calc-size|image-set|xywh|rect|shape|attr\([^)]*type)\((?!--)|\banywhere\b|\bsafe (?:center|start|end)\b|\bsubgrid\b|\b(?:allow-discrete|plus-lighter)\b|\d(?:lh|rlh|cap|rcap|ric|rex|rch)\b/;
const NEW_PROPERTY = /^(?:mask(?:-\w+)*|appearance|user-select|backdrop-filter|hyphens|print-color-adjust|text-size-adjust|box-decoration-break|offset(?:-\w+)*|content-visibility|contain-intrinsic.*|grid-template-(?:rows|columns)-masonry|animation-timeline|view-transition.*|anchor-name|position-(?:anchor|area|try.*)|interpolate-size|field-sizing|zoom|d)$/;
// These only add a finishing touch, and nothing is lost without them.
const TOUCH = /^(?:hyphens|user-select)$/;
const NEW_RULE = /@(?:layer|property|scope|starting-style|view-transition|position-try|font-palette-values)\b/, NEW_SELECTOR = /&|:(?:modal|popover-open|open|user-valid|user-invalid|state|autofill|dir|target-current|playing|paused|nth-(?:last-)?child\([^)]*\bof\b)\b/;

export function tooNew(css, name = '') {
  const bad = [], all = rules(css), say = (sel, what) => bad.push(`${name} ${sel.slice(0, 70)}: ${what.slice(0, 90)}`);
  for (const [around, sel, ds] of all) {
    if (NEW_RULE.test(around + sel)) say(sel, 'a new kind of rule'); if (NEW_SELECTOR.test(sel)) say(sel, 'a new selector');
    ds.forEach(([k, v], i) => {
      const plain = s => !NEW_VALUE.test(s.replace(/var\(--(cq[wh]),1\1\)/g, '0')), before = ds.slice(0, i).some(([k2, v2]) => (k2 === k || k.startsWith(k2 + '-')) && plain(v2)) || css.includes(`@supports not (${k}:${v})`);
      // A custom property always counts as understood, so a plain one before it would never be used.
      if (!plain(v) && (k.startsWith('--') || !before)) say(sel, `${k}:${v}`);
      if (NEW_PROPERTY.test(k) && !TOUCH.test(k) && !ds.some(([k2]) => k2 === '-webkit-' + k)) say(sel, `${k} without -webkit-${k}`);
    });
  }
  return bad;
}

test('styles newer than Safari 15.0 have a plain rule before them', () => {
  assert.deepEqual(sheets.flatMap(f => tooNew(read(f), f)), []);
  for (const bad of ['a{height:10dvh}', 'a{color:light-dark(#fff,#000)}', 'a{--x:color-mix(in srgb,red 5%,blue)}', 'a{width:10cqw}', 'a{b{c:d}}&{e:f}', '@layer x{a{b:c}}', 'a{appearance:none}', 'a{align-content:safe center}', 'a{height:10dvh;height:10vh}']) assert.ok(tooNew(bad).length, bad);
  for (const fine of ['a{height:10vh;height:10dvh}', 'a{width:calc(10*var(--cqw,1cqw))}', 'a{-webkit-appearance:none;appearance:none}', 'a{border:1px solid red;border-color:color-mix(in srgb,red 5%,blue)}']) assert.deepEqual(tooNew(fine), [], fine);
});

test('older.js knows every box the styles measure by', () => {
  const boxes = /BOXES = '([^']+)'/.exec(older)[1].split(',');
  for (const f of sheets) {
    const all = rules(read(f));
    for (const [, sel, ds] of all) if (ds.some(d => d[0].startsWith('container'))) for (const s of sel.split(',')) assert.ok(boxes.includes(s), `${f}: ${s} is a container older.js doesn't measure`);
    for (const [around, sel, ds] of all) if (around.includes('@container')) assert.ok(all.some(([a, s, d]) => !a.includes('@container') && /^\[data-(slim|wide)\] /.test(s) && s.endsWith(sel) && String(d) === String(ds)), `${f}: ${sel} has no [data-slim] or [data-wide] twin`);
  }
  assert.ok(read('client/index.html').indexOf('/older.js') < read('client/index.html').indexOf('stylesheet'), 'older.js loads first');
  // The page for choosing a server doesn't load it.
  const page = read('mobile/shared/connect.css'); assert.doesNotMatch(page, /:has\(|cq[wh]|container/); assert.match(page, /@supports not selector\(:focus-visible\)/);
});

const HELPED = ['at', 'findLastIndex', 'hasOwn'];
const NEW_SCRIPT = [[/\(\?<[=!]/, 'lookbehind'], [/[(,=:]\s*\/[^/\n*][^/\n]*\/[dgimsy]*v[dgimsy]*[,;).]/, 'the v flag'], [/\bstatic\s*\{/, 'a static block'], [/#\w+ in /, 'a private name check'], [/\bimport\s*\(?[^;\n]*\bwith\s*\{/, 'import attributes'],
  [/\.(?:findLast|toSorted|toReversed|toSpliced|with|isWellFormed|toWellFormed|checkVisibility|togglePopover|showPopover|hidePopover|replaceWithHTML|setHTMLUnsafe|startViewTransition|moveBefore|isSubsetOf|symmetricDifference|union|intersection)\(/, 'a new method'], [/\b(?:structuredClone|reportError|requestIdleCallback)\(/, 'a new function'],
  [/\b(?:Object|Map)\.groupBy|Promise\.(?:withResolvers|try)|Array\.fromAsync|AbortSignal\.(?:any|timeout)|crypto\.randomUUID|navigator\.locks|URL\.(?:parse|canParse)|CSS\.(?:escape\.|registerProperty)/, 'a new function'], [/new (?:BroadcastChannel|OffscreenCanvas|CompressionStream|DecompressionStream|CSSStyleSheet|Highlight|CloseWatcher)\b/, 'a new object'], [/\.inert\b|\.popover\b/, 'a new property']];
const scriptsNew = s => { const code = s.replace(/^\s*\/\/.*$/gm, ''); return NEW_SCRIPT.filter(([re]) => re.test(code)).map(x => x[1]); };

test('scripts use nothing newer than Safari 15.0 without help', () => {
  for (const f of helped) assert.deepEqual(scriptsNew(read(f)), [], f);
  for (const f of alone) { assert.deepEqual(scriptsNew(read(f)), [], f); assert.doesNotMatch(read(f), new RegExp(`\\.(?:${HELPED.join('|')})\\(`), f); }
  assert.deepEqual(scriptsNew(older), [], 'older.js itself'); for (const k of HELPED) assert.match(older, new RegExp(`'${k}'`));
  for (const bad of ['/(?<=a)b/', 'a.toSorted()', 'a.findLast(x)', 'structuredClone(a)', 'class A { static { b } }', 'x.replace(/a/v, b)']) assert.ok(scriptsNew(bad).length, bad);
});

test('what older.js adds works like the real thing', () => {
  const box = vm.createContext({ document: { documentElement: {}, createElement: () => ({ showModal() {} }) }, CSS: { supports: () => true } });
  vm.runInContext('delete Array.prototype.at; delete String.prototype.at; delete Object.getPrototypeOf(Int8Array).prototype.at; delete Array.prototype.findLastIndex; delete Object.hasOwn;', box); vm.runInContext(older, box);
  const both = code => assert.equal(JSON.stringify(vm.runInContext(code, box)), JSON.stringify(vm.runInNewContext(code)), code);
  for (const c of ['[1,2,3].at(-1)', '[1,2,3].at(0)', '[1,2,3].at(9)??null', '[1,2,3].at(-4)??null', '[1,2,3].at()', '"あいう".at(-1)', '"abc".at(1)', 'new Float32Array([1,2]).at(-1)', '[1,5,2].findLastIndex(x=>x>1)', '[1].findLastIndex(x=>x>1)', '[].findLastIndex(x=>1)', 'Object.hasOwn({a:1},"a")', 'Object.hasOwn({},"toString")', 'Object.keys([1])', '(()=>{const o=[];for(const k in [1])o.push(k);return o})()']) both(c);
});
test('no :has() inside another, which browsers ignore along with its whole rule', () => {
  const nested = sel => { for (let i = sel.indexOf(':has('); i >= 0; i = sel.indexOf(':has(', i + 1)) { let d = 1, j = i + 5; while (j < sel.length && d) { if (sel[j] === '(') d++; if (sel[j] === ')') d--; j++; } if (sel.slice(i + 5, j).includes(':has(')) return true; } return false; };
  assert.ok(nested('.a:not(:has(.b:not(:has(.c))))')); assert.ok(!nested('.a:has(.b):has(.c)')); assert.deepEqual(sheets.flatMap(f => rules(read(f)).map(r => r[1]).filter(nested)), []);
});
