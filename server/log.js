// Keeps the last few hundred log lines for the server page. Home folders, addresses and long keys are taken out, because lines may be shared in a public issue.
import { homedir } from 'node:os';
import { format } from 'node:util';
const lines = [], MAX = 300, home = homedir();
export const scrub = t => { let s = String(t); if (home.length > 3) s = s.replaceAll(home, '~'); return s.replace(/(\/Users\/|\/home\/|[A-Z]:\\Users\\)[^/\\\s:]+/gi, '$1someone').replace(/\b(?!127\.0\.0\.1\b)\d{1,3}(\.\d{1,3}){3}\b/g, '[address]').replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, '[email]').replace(/\b[0-9a-f]{32,}\b/gi, '[key]'); };
export function keepLog() {
  for (const [level, name] of [['info', 'log'], ['warn', 'warn'], ['error', 'error']]) { const was = console[name].bind(console); console[name] = (...a) => { was(...a); for (const l of scrub(format(...a)).split('\n').slice(0, 12)) lines.push({ ts: Date.now(), level, text: l.slice(0, 400) }); lines.splice(0, lines.length - MAX); }; }
}
export const recentLog = (n = MAX) => lines.slice(-n);
