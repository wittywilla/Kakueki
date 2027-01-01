// The rivers and lakes on the map of Japan, drawn by hand for Kakueki: a river is a line through places it's known to flow past, and a lake is a simple shape about the right size. They're for finding your way around a lesson, not for navigation.
import { toSheet } from './japan-sheet.js';
import { BIWA } from './japan-map.js';
const f1 = n => +n.toFixed(1);
// Longitude and latitude, from the spring to the sea.
const RIVERS = {
  ishikari: [142.95, 43.7, 142.77, 43.85, 142.37, 43.78, 142.05, 43.72, 141.92, 43.55, 141.7, 43.2, 141.53, 43.12, 141.36, 43.26],
  teshio: [142.9, 44.1, 142.4, 44.18, 142.46, 44.36, 142.35, 44.48, 142.26, 44.73, 142.07, 44.81, 141.73, 44.88], tokachi: [142.87, 43.5, 142.84, 43.08, 143.2, 42.94, 143.45, 42.92, 143.68, 42.69],
  kitakami: [141.23, 40, 141.15, 39.7, 141.12, 39.39, 141.13, 39.28, 141.17, 38.93, 141.28, 38.66, 141.31, 38.42], mogami: [140.1, 37.76, 140.11, 37.92, 140.04, 38.1, 140.28, 38.37, 140.38, 38.5, 140.25, 38.75, 139.83, 38.91],
  abukuma: [140, 37.17, 140.21, 37.13, 140.4, 37.4, 140.48, 37.75, 140.78, 37.97, 140.92, 38.05], tone: [139.04, 37, 139.04, 36.65, 139.06, 36.39, 139.2, 36.28, 139.4, 36.22, 139.7, 36.14, 139.78, 36.09, 140.05, 35.9, 140.5, 35.9, 140.84, 35.74],
  shinano: [138.73, 35.91, 138.48, 36.25, 138.25, 36.4, 138.22, 36.6, 138.37, 36.85, 138.76, 37.13, 138.8, 37.31, 138.83, 37.45, 138.93, 37.62, 139.06, 37.94],
  fuji: [138.46, 35.55, 138.44, 35.37, 138.53, 35.2, 138.63, 35.12], tenryu: [138.05, 36.07, 137.96, 35.83, 137.84, 35.5, 137.8, 35.1, 137.81, 34.9, 137.79, 34.65],
  kiso: [137.75, 35.97, 137.69, 35.84, 137.6, 35.6, 137.5, 35.49, 137.1, 35.45, 136.94, 35.39, 136.72, 35.28, 136.73, 35.05], yodo: [135.91, 34.97, 135.81, 34.89, 135.68, 34.87, 135.63, 34.81, 135.5, 34.71, 135.43, 34.68],
  kino: [136, 34.28, 135.69, 34.35, 135.4, 34.28, 135.14, 34.22], gono: [132.85, 34.81, 132.8, 34.9, 132.55, 34.92, 132.4, 34.97, 132.23, 35.02], yoshino: [133.2, 33.78, 133.6, 33.76, 133.77, 33.89, 133.8, 34.03, 134.1, 34.05, 134.6, 34.08],
  shimanto: [133.03, 33.35, 133.13, 33.2, 132.85, 33.2, 132.75, 33.12, 132.83, 33, 132.95, 32.98, 132.99, 32.93], chikugo: [131.1, 33.1, 130.94, 33.32, 130.7, 33.36, 130.51, 33.32, 130.37, 33.2, 130.34, 33.14], kuma: [130.9, 32.3, 130.76, 32.21, 130.65, 32.33, 130.57, 32.51],
};
// Middle, length and width in km, and how far it's turned.
const LAKES = { saroma: [143.83, 44.13, 24, 7, 25], kussharo: [144.33, 43.61, 13, 9, 0], shikotsu: [141.33, 42.76, 13, 6, 20], toya: [140.85, 42.6, 10, 9, 0], towada: [140.88, 40.46, 10, 8, 0], tazawa: [140.66, 39.72, 6, 6, 0], inawashiro: [140.09, 37.48, 10, 13, 0], kasumigaura: [140.38, 36.04, 26, 8, 35], chuzenji: [139.46, 36.74, 6, 3, 0], suwa: [138.08, 36.05, 4, 4, 0], hamana: [137.58, 34.75, 7, 10, 0], shinji: [132.95, 35.45, 16, 6, 0], nakaumi: [133.18, 35.47, 13, 8, 30] };
const pairs = a => Array.from({ length: a.length / 2 }, (_, i) => toSheet(a[i * 2], a[i * 2 + 1]));
// A line that bends gently through its points.
const bend = p => { let d = `M${f1(p[0][0])} ${f1(p[0][1])}`; for (let i = 1; i < p.length - 1; i++) d += `Q${f1(p[i][0])} ${f1(p[i][1])} ${f1((p[i][0] + p[i + 1][0]) / 2)} ${f1((p[i][1] + p[i + 1][1]) / 2)}`; return d + `L${f1(p.at(-1)[0])} ${f1(p.at(-1)[1])}`; };
export const RIVER = Object.fromEntries(Object.entries(RIVERS).map(([k, a]) => { const p = pairs(a); return [k, { d: bend(p), at: p[p.length >> 1], mouth: p.at(-1) }]; }));
const line = s => { let x = 0, y = 0; return s.split(' ').map(q => { const [a, b] = q.split(','); return [x += +a, y += +b]; }).map(([a, b]) => `${a / 10} ${b / 10}`).join('L'); };
export const LAKE = { biwa: { d: `M${line(BIWA)}Z`, at: toSheet(136.12, 35.3) }, ...Object.fromEntries(Object.entries(LAKES).map(([k, [lon, lat, w, h, t]]) => { const [x, y] = toSheet(lon, lat), a = w / 3.58, b = h / 3.58; return [k, { at: [x, y], d: `M${[...Array(12)].map((_, i) => { const r = i * Math.PI / 6, u = a * Math.cos(r) * (i % 3 ? 1 : .86), v = b * Math.sin(r) * (i % 2 ? 1 : .9), q = t * Math.PI / 180; return `${f1(x + u * Math.cos(q) - v * Math.sin(q))} ${f1(y + u * Math.sin(q) + v * Math.cos(q))}`; }).join('L')}Z` }]; })) };
