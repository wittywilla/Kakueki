// Who lives around My Station: what they're called, how they look, which voice they have, and what to say about what they're doing.
// What they do all day is in station-life.js. What they say is in content/station-*.txt. All original characters, drawn for Kakueki.
import { animal, staffArt, icon, thing } from './art.js';

// voice is a letter from CAST in cast.js. about is one line for the list, never a spoiler.
export const PEOPLE = {
  mike: { ja: 'ミケ', en: 'Mike', voice: 'n', about: 'The stationmaster. Sleeps in the sun when nobody’s looking' },
  penda: { ja: 'ペン田[だ] 係長[かかりちょう]', en: 'Section Chief Penda', short: 'Penda', voice: 'C', about: 'Works in the station office, powered by coffee' },
  ponkotsu: { ja: 'ポンコツ3号[ごう]', en: 'Ponkotsu No. 3', short: 'Ponkotsu', voice: 'P', about: 'A home-made ticket robot. Nearly always beeps correctly' },
  maimai: { ja: 'マイマイ', en: 'Maimai', voice: 'G', about: 'A snail who adores express trains' },
  mimi: { ja: 'ミミ', en: 'Mimi', voice: 'T', about: 'Opens the kiosk, and hears everything' },
  kumada: { ja: 'くまだ', en: 'Kumada', voice: 'U', about: 'Knits, eats, and keeps the kiosk in the evening' },
  akari: { ja: 'アカリ', en: 'Akari', voice: 'G', about: 'Drives the train that stops everywhere' },
  sato: { ja: '佐藤[さとう]', en: 'Satō', voice: 'B', about: 'Catches the same train every morning. Lives with Nao' },
  nao: { ja: 'ナオ', en: 'Nao', voice: 'U', about: 'Cooks at the diner. Lives with Satō' },
  haruko: { ja: 'はるこ', en: 'Haruko', voice: 'G', about: 'Knows every tree and flower on the street' },
  haru: { ja: 'ハル', en: 'Haru', voice: 'B', about: 'A student with big headphones and a small alarm clock' },
  sora: { ja: 'ソラ', en: 'Sora', voice: 'T', about: 'At primary school. Counts trains, jumps over lines' },
};

// ---- how they look ----
const r = (x, y, w, h, f, rx = 0, more = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${f}" rx="${rx}" ${more}/>`, c = (x, y, q, f, more = '') => `<circle cx="${x}" cy="${y}" r="${q}" fill="${f}" ${more}/>`, p = (d, f = 'none', more = '') => `<path d="${d}" fill="${f}" ${more}/>`;
const ln = (d, s, w = 2) => p(d, 'none', `stroke="${s}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"`);
const HAT = /<path d="M-20-20q20-20 40 0l-2 5q-18-7-36 0z"[^>]*\/><rect x="-20" y="-19"[^>]*\/><circle cx="0" cy="-23"[^>]*\/>/;
// An animal from art.js with other colours, clothes on its front and something on its head.
const dressed = (kind, { dye = {}, front = '', worn = '', bare = false, feet = '#8A6A4C' }) => { let s = animal(kind, 0, 0, 1, '', feet, worn); if (bare) s = s.replace(HAT, ''); for (const [a, b] of Object.entries(dye)) s = s.replaceAll(a, b); return s.replace('<g class="a-head">', front + '<g class="a-head">'); };
const apron = (q, edge) => p('M-15 58q0-30 15-30t15 30z', q) + p('M-9 30q9 5 18 0v6q-9 5-18 0z', edge) + r(-7, 43, 14, 9, edge, 2);
const LOOK = {
  penda: () => staffArt('penda'), ponkotsu: () => staffArt('ponkotsu'),
  // Walking left, Maimai turns round, and the sign on the shell still reads the right way.
  maimai: left => (left ? `<g transform="scale(-1 1)">${staffArt('maimai').replace('<text ', '<text transform="translate(-36 0) scale(-1 1)" ')}</g>` : staffArt('maimai')),
  mimi: () => dressed('rabbit', { dye: { '#9A78B5': '#E2708C' }, feet: '#CFC4BE', front: p('M-7 30L0 44L7 30z', '#FFFFFF') + ln('M0 44v13', '#B94A68', 1.6) + p('M0 32l-8-4v9zM0 32l8-4v9z', '#2F7FC1') + c(3.5, 50, 1.4, '#FFFFFF') }),
  kumada: () => dressed('bear', { dye: { '#C4402F': '#F4EBDD' }, feet: '#7A5238', front: p('M-14 58q0-26 14-26t14 26z', '#3E7C6B') + ln('M-11 44l4-4l4 4l3-4l3 4l4-4l4 4', '#F2C14E', 2.2) + ln('M-12 52l4-3l4 3l4-3l4 3l4-3l4 3', '#F4EBDD', 1.8) }),
  akari: () => dressed('redpanda', { feet: '#5A2C1E', front: p('M-6 31L0 41L6 31z', '#FFFFFF') + p('M-1.500 34h3l1.500 8l-3 3l-3-3z', '#C4402F') + [44, 50].map(y => c(-5, y, 1.5, '#F2C14E') + c(5, y, 1.5, '#F2C14E')).join('') }),
  sato: () => dressed('shiba', { dye: { '#2F9A63': '#41517D' }, feet: '#B87B34', front: p('M-7 30L0 50L7 30z', '#FFFFFF') + p('M-2 33h4l2 13l-4 5l-4-5z', '#2F9A63') }),
  nao: () => dressed('tanuki', { bare: true, dye: { '#28405E': '#F7F1E4' }, feet: '#6B5138', front: apron('#B5533F', '#F4D9A5'), worn: p('M-25-15q5-17 25-17t25 17q-25-9-50 0z', '#B5533F') + ln('M-13-22h.1M0-25h.1M13-22h.1', '#FFF4DC', 3.4) + p('M24-15l11-3l-3 8z', '#B5533F') }),
  haruko: () => dressed('rabbit', { dye: { '#F3EDEA': '#DAD2D8', '#9A78B5': '#8A9A5B' }, feet: '#B7ABB2', front: p('M-21 34q21 20 42 0l3 8q-24 20-48 0z', '#C98BA6') + c(0, 47, 2.6, '#F2C14E'), worn: c(-10, -5, 6.5, 'none', 'stroke="#7A5A34" stroke-width="1.8"') + c(10, -5, 6.5, 'none', 'stroke="#7A5A34" stroke-width="1.8"') + ln('M-3.500-5h7', '#7A5A34', 1.8) + p('M15-22q8-8 12 0q-2 7-12 0z', '#C4402F') }),
  haru: () => dressed('shiba', { dye: { '#E0A050': '#6E5A52', '#2F9A63': '#E9B93F' }, feet: '#4E3F3A', front: ln('M-4 31v9M4 31v8', '#FFF8E6', 2), worn: ln('M-26-6q-2-26 26-26t26 26', '#2F7FC1', 4.5) + r(-32, -12, 9, 17, '#2F7FC1', 4) + r(23, -12, 9, 17, '#2F7FC1', 4) }),
  sora: () => dressed('shiba', { dye: { '#2F9A63': '#5FA8D3' }, feet: '#B87B34', front: ln('M-12 32v22M12 32v22', '#C4402F', 4.5), worn: p('M-23-15q2-19 23-19t23 19z', '#FFD23F') + p('M-28-14q28-9 56 0l-3 5q-25-7-50 0z', '#F0B818') }),
};
// Everyone but Mike, who comes from mascot.js. Feet are at 0,62. Sora is small.
export const portrait = (id, left = false) => `<svg viewBox="-50 -72 100 136" aria-hidden="true" focusable="false">${id === 'sora' ? `<g transform="translate(0 15) scale(.76)">${LOOK[id]()}</g>` : LOOK[id](left)}</svg>`;

// ---- what they're holding ----
const K = '#3A2B2B', draw = s => `<svg viewBox="0 0 48 48" aria-hidden="true">${s}</svg>`;
const HOLD = {
  read: draw(p('M24 14q-9-6-19-3v25q10-3 19 3q9-6 19-3V11q-10-3-19 3z', '#FFFDF5', `stroke="${K}" stroke-width="2.5" stroke-linejoin="round"`) + ln('M24 14v24M10 18q5-1 9 2M10 24q5-1 9 2M38 18q-5-1-9 2M38 24q-5-1-9 2', '#A58F86', 1.8)),
  phone: thing('keitai', '#5A6FB0'), sweep: draw(ln('M36 3L20 30', '#A9744A', 4) + p('M12 28l14 8l-7 11q-10 0-15-8z', '#E9B93F', `stroke="${K}" stroke-width="2"`)), knit: draw(c(20, 30, 12, '#E8776A') + ln('M10 26q10-6 20 6M12 36q6-10 16-12', '#C4503F', 2) + ln('M14 8l16 28M38 10L18 34', '#A9744A', 2.5)),
  garden: draw(p('M12 22h20v18H12z', '#4BA3B8', `stroke="${K}" stroke-width="2"`) + ln('M32 28l12-8M14 22q8-14 16 0', '#3A7F90', 3)), tickets: draw(r(8, 16, 32, 18, '#F9CDB8', 3, 'stroke="#A85A3A" stroke-width="2"') + ln('M15 25h12', '#A85A3A', 2)),
};
export const held = s => (s.food && ['eat', 'drink', 'chat'].includes(s.do) ? icon(s.food) : HOLD[s.do] || '');

// ---- what they're doing, in words ----
const FOODS = { onigiri: 'a rice ball', sakana: 'some grilled fish', coffee: 'a coffee', sando: 'a sandwich', purin: 'a pudding', bento: 'a boxed lunch', nikuman: 'a steamed bun', melonpan: 'some melon bread', ocha: 'some green tea', mizu: 'some water', gyunyu: 'some milk', ice: 'an ice cream', hakusai: 'a cabbage leaf' };
const PLACE = { bench: 'on a platform bench', townbench: 'on the bench outside', table: 'at the kiosk table', kiosk: 'at the kiosk', counter: 'at the kiosk', vending: 'by the drinks machine', platform: 'on the platform', gates: 'by the ticket gates', board: 'by the departure board', tree: 'under the tree', street: 'on the street outside', dinerfront: 'outside the diner', garden: 'by the flowers', plug: 'by the ticket gates', cushion: 'outside the station', home: 'outside the flats', diner: 'outside the diner', office: 'by the office door', door: 'on the platform' };
const TO = { home: 'going home', diner: 'going into the diner', office: 'going into the office', kiosk: 'on the way to the kiosk', counter: 'on the way to the kiosk', bench: 'on the way to a bench', townbench: 'on the way to a bench', vending: 'on the way to the drinks machine', board: 'on the way to the departure board', gates: 'walking to the ticket gates', tree: 'strolling over to the tree' };
const at = s => PLACE[s.at] || 'at the station';
export function doing(s) {
  if (s.off) return { train: 'away on the train', home: 'at home', diner: 'in the diner', office: 'in the station office' }[s.off];
  switch (s.do) {
    case 'walk': return s.onto !== undefined ? 'getting on the train' : s.offof !== undefined ? 'getting off the train' : TO[s.at] || 'out for a walk';
    case 'eat': return `having ${FOODS[s.food] || 'a snack'} ${at(s)}`; case 'drink': return `having ${FOODS[s.food] || 'a drink'} ${at(s)}`; case 'chat': return `chatting with ${PEOPLE[s.with].short || PEOPLE[s.with].en} ${at(s)}`;
    case 'wait': return 'waiting for the train'; case 'watch': return 'watching the trains'; case 'sit': return `sitting ${at(s)}`; case 'nap': return `having a nap ${at(s)}`; case 'sleep': return 'fast asleep outside the station'; case 'sunbathe': return 'napping in the sun'; case 'charge': return 'charging up by the ticket gates';
    case 'read': return `reading ${at(s)}`; case 'phone': return `looking at a phone ${at(s)}`; case 'music': return `listening to music ${at(s)}`; case 'order': return 'choosing something at the kiosk'; case 'vend': return 'choosing a drink from the machine'; case 'board': return 'reading the departure board'; case 'greet': return 'saying hello to everyone by the gates';
    case 'tickets': return 'checking tickets at the gates'; case 'point': return 'checking the track is clear'; case 'sweep': return `sweeping up ${at(s)}`; case 'tree': return 'looking up at the tree'; case 'play': return 'playing outside'; case 'garden': return 'watering the flowers'; case 'front': return 'getting some air outside the diner'; case 'towntalk': return 'watching the street go by'; case 'knit': return `knitting ${at(s)}`; case 'stretch': return 'having a good stretch';
    case 'join': return s.en; case 'serve': return 'serving at the kiosk'; case 'tidy': return 'tidying the kiosk shelves'; case 'cook': return 'warming up snacks at the kiosk'; default: return `standing ${at(s)}`;
  }
}
