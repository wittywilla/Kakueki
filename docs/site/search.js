// Finds guides as you type. Each row of search.json is [address, guide, heading id, heading, words, the bold openings of paragraphs].
const SAME = { login: 'sign in', 'log in': 'sign in', logout: 'sign out', signin: 'sign in', signup: 'create account', wifi: 'wi-fi', mic: 'microphone', audio: 'sound', mute: 'sound', voice: 'voice', ssl: 'https', tls: 'https', certificate: 'certificate', ipad: 'ipad', apk: 'android', ios: 'iphone', mac: 'mac', pc: 'windows', laptop: 'computer', lost: 'forgot', forgotten: 'forgot', transfer: 'move', restore: 'restore', srs: 'reviews', flashcards: 'reviews', anki: 'reviews', price: 'free', cost: 'free', pay: 'free', money: 'free', uninstall: 'remove', env: 'settings', port: 'port', furigana: 'furigana', crash: 'stopped' };
export const tidy = s => String(s).normalize('NFKC').toLowerCase().replace(/[’‘]/g, "'").replace(/\s+/g, ' ').trim();
const safe = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), from = w => new RegExp(`(?:^|[^\\p{L}\\p{N}])${safe(w)}`, 'u');
const whole = w => new RegExp(`(?:^|[^\\p{L}\\p{N}])${safe(w)}(?![\\p{L}\\p{N}])`, 'u');
export function search(rows, asked, most = 12) {
  const q = tidy(asked); if (q.length < 2 && !/[\u3040-\u9FFF]/.test(q)) return []; const words = [...new Set(q.split(' '))].slice(0, 8).map(w => [w, ...(SAME[w] && SAME[w] !== w ? [SAME[w]] : [])]), out = [];
  for (const [path, guide, id, head, text, leads = ''] of rows) {
    const g = tidy(guide), h = tidy(head || guide), t = tidy(text), l = tidy(leads); let score = 0, all = true;
    for (const ways of words) { let best = 0; ways.forEach((w, k) => { const re = /[\u3040-\u9FFF]/.test(w) ? new RegExp(safe(w), 'u') : from(w), n = (re.test(h) ? 30 : 0) + (re.test(l) ? 20 : 0) + (re.test(g) ? 8 : 0) + (re.test(t) ? 5 + Math.min(5, t.split(w).length - 1) : 0) + (whole(w).test(t) ? 6 : 0); best = Math.max(best, k ? n * .8 : n); }); if (!best) { all = false; break; } score += best; }
    if (!all) continue; if (h === q) score += 60; else if (h.includes(q)) score += 25; if (t.includes(q)) score += 8; if (!id) score += 3; if (path === 'troubleshooting/') score += 12; // people mostly search when something's wrong
    out.push({ path, id, guide, head: head || guide, text: cut(text, words.flat()), score, at: out.length });
  }
  return out.sort((a, b) => b.score - a.score || a.at - b.at).slice(0, most);
}
// The part of the text around the first match.
function cut(text, words) {
  const low = text.toLowerCase(), hit = Math.min(...words.map(w => { const m = from(w).exec(low); return m ? m.index : Infinity; })); let a = hit === Infinity || hit < 60 ? 0 : text.lastIndexOf(' ', hit - 40) + 1; const b = text.length > a + 150 ? text.lastIndexOf(' ', a + 150) : text.length; return (a ? '…' : '') + text.slice(a, b > a ? b : a + 150) + (b < text.length ? '…' : '');
}
