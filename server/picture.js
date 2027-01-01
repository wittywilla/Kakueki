// Takes in one picture for a stamp, and gives back a new one that this server drew itself. Only PNG gets in: the page turns a photo into one before sending it.
// Every size is checked before any memory is set aside, and nothing of the old file is kept except what its dots look like: no notes, no location, no colour tables, no leftovers.
import { createHash } from 'node:crypto';
import { crc32, deflateSync, inflateSync } from 'node:zlib';

export const SIDE = 200, LARGEST = 1400000, WIDEST = 2000; // dots along the longer side of what's kept, bytes sent at most, dots along a side at most
const SIGN = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), CHANNELS = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 };
const no = m => { const e = new Error(m); e.status = 400; throw e; }, BROKEN = 'That picture is damaged. Try another one.';

// -> { w, h, rgb }, on white where the picture is see-through.
export function readPng(buf) {
  if (!Buffer.isBuffer(buf) || buf.length > LARGEST) no('That picture is too big. Try a smaller one.'); if (buf.length < 57 || !buf.subarray(0, 8).equals(SIGN)) no('That isn\'t a picture Kakueki can use. Try a PNG or JPEG.');
  let at = 8, head = null, plte = null, trns = null, ended = false; const data = [];
  while (at + 12 <= buf.length) {
    const n = buf.readUInt32BE(at), type = buf.toString('latin1', at + 4, at + 8), body = buf.subarray(at + 8, at + 8 + n); if (n > buf.length - at - 12 || (crc32(buf.subarray(at + 4, at + 8 + n)) >>> 0) !== buf.readUInt32BE(at + 8 + n)) no(BROKEN); at += 12 + n;
    if (!head !== (type === 'IHDR')) no(BROKEN);
    if (type === 'IHDR') {
      if (n !== 13) no(BROKEN); head = { w: body.readUInt32BE(0), h: body.readUInt32BE(4), depth: body[8], color: body[9] }; if (!head.w || !head.h) no(BROKEN); if (head.w > WIDEST || head.h > WIDEST) no('That picture is too big. Try a smaller one.');
      if (head.depth !== 8 || !CHANNELS[head.color] || body[10] || body[11] || body[12]) no('That kind of PNG can\'t be used here. Save it again in another program, then try once more.');
    } else if (type === 'PLTE') { if (plte || n % 3 || n > 768 || !n) no(BROKEN); plte = body; } else if (type === 'tRNS') trns = body; else if (type === 'IDAT') data.push(body); else if (type === 'IEND') { ended = true; break; } else if (type[0] < 'a') no(BROKEN); // a part nobody may skip, and that isn't known here
  }
  if (!ended || !data.length || (head.color === 3 && !plte)) no(BROKEN);
  const { w, h, color } = head, c = CHANNELS[color], row = w * c, want = (row + 1) * h; let raw; try { raw = inflateSync(Buffer.concat(data), { maxOutputLength: want + 1 }); } catch { no(BROKEN); } if (raw.length !== want) no(BROKEN);
  const px = Buffer.alloc(row * h); for (let y = 0; y < h; y++) {
    const f = raw[y * (row + 1)], from = y * (row + 1) + 1, to = y * row; if (f > 4) no(BROKEN);
    for (let x = 0; x < row; x++) { const a = x >= c ? px[to + x - c] : 0, b = y ? px[to + x - row] : 0, d = y && x >= c ? px[to + x - row - c] : 0; let p = 0; if (f === 1) p = a; else if (f === 2) p = b; else if (f === 3) p = (a + b) >> 1; else if (f === 4) { const q = a + b - d, i = Math.abs(q - a), j = Math.abs(q - b), k = Math.abs(q - d); p = i <= j && i <= k ? a : j <= k ? b : d; } px[to + x] = raw[from + x] + p; }
  }
  const rgb = Buffer.alloc(w * h * 3); for (let i = 0; i < w * h; i++) {
    let r, g, b, a = 255; if (color === 3) { const k = px[i]; if (k * 3 + 2 >= plte.length) no(BROKEN); r = plte[k * 3]; g = plte[k * 3 + 1]; b = plte[k * 3 + 2]; if (trns && k < trns.length) a = trns[k]; } else if (c < 3) { r = g = b = px[i * c]; if (c === 2) a = px[i * 2 + 1]; } else { r = px[i * c]; g = px[i * c + 1]; b = px[i * c + 2]; if (c === 4) a = px[i * 4 + 3]; }
    const on = v => Math.round((v * a + 255 * (255 - a)) / 255); rgb[i * 3] = on(r); rgb[i * 3 + 1] = on(g); rgb[i * 3 + 2] = on(b);
  }
  return { w, h, rgb };
}
// Makes it smaller by averaging the dots that fall together. Never larger.
export function shrink({ w, h, rgb }, side = SIDE) {
  const k = Math.min(1, side / Math.max(w, h)), W = Math.max(1, Math.round(w * k)), H = Math.max(1, Math.round(h * k)); if (W === w && H === h) return { w, h, rgb }; const out = Buffer.alloc(W * H * 3);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const x0 = Math.floor(x * w / W), x1 = Math.max(x0 + 1, Math.floor((x + 1) * w / W)), y0 = Math.floor(y * h / H), y1 = Math.max(y0 + 1, Math.floor((y + 1) * h / H)), n = (x1 - x0) * (y1 - y0), s = [0, 0, 0]; for (let j = y0; j < y1; j++) for (let i = x0; i < x1; i++) for (let c = 0; c < 3; c++) s[c] += rgb[(j * w + i) * 3 + c]; for (let c = 0; c < 3; c++) out[(y * W + x) * 3 + c] = Math.round(s[c] / n); }
  return { w: W, h: H, rgb: out };
}
const chunk = (type, body) => { const b = Buffer.alloc(body.length + 12); b.writeUInt32BE(body.length, 0); b.write(type, 4, 'latin1'); body.copy(b, 8); b.writeUInt32BE(crc32(b.subarray(4, 8 + body.length)) >>> 0, 8 + body.length); return b; };
export function writePng({ w, h, rgb }) {
  const head = Buffer.alloc(13); head.writeUInt32BE(w, 0); head.writeUInt32BE(h, 4); head[8] = 8; head[9] = 2; const row = w * 3, raw = Buffer.alloc((row + 1) * h);
  for (let y = 0; y < h; y++) { raw[y * (row + 1)] = 1; for (let x = 0; x < row; x++) raw[y * (row + 1) + 1 + x] = rgb[y * row + x] - (x >= 3 ? rgb[y * row + x - 3] : 0); }
  return Buffer.concat([SIGN, chunk('IHDR', head), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}
// base64 in, { id, png } out. The id comes from the dots, so the same picture is only kept once.
export function redraw(base64) {
  if (typeof base64 !== 'string' || base64.length > LARGEST * 1.4 || !/^[\w+/]+=*$/.test(base64)) no('That picture didn\'t arrive in one piece. Try again.');
  const pic = shrink(readPng(Buffer.from(base64, 'base64'))), png = writePng(pic); return { id: createHash('sha256').update(`${pic.w}x${pic.h}:`).update(pic.rgb).digest('hex').slice(0, 32), png };
}
