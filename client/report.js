// "Report an issue". A short activity log is kept in memory only, and people see all of it before they choose to send it.
import { h, api, sheet, toast, fill } from './core.js';
const lines = [], stamp = () => new Date().toISOString().slice(11, 19);
export const note = t => { lines.push(`${stamp()} ${String(t).slice(0, 300)}`); lines.splice(0, lines.length - 40); };
const place = u => { try { return new URL(u).pathname; } catch { return ''; } };
addEventListener('error', e => { if (e.message) note(`Error: ${e.message} (${place(e.filename)}:${e.lineno})`); });
addEventListener('unhandledrejection', e => note(`Error: ${e.reason?.message || e.reason}`));
addEventListener('kk-api', e => note(`Server request failed: ${e.detail}`));
addEventListener('hashchange', () => note(`Opened ${location.hash || '#/'}`));
const device = async () => { const s = await api('status').catch(() => ({})); return [`Kakueki ${s.version || 'version unknown'}`, `Browser: ${navigator.userAgent}`, `Screen: ${innerWidth} x ${innerHeight}${matchMedia('(display-mode: standalone)').matches ? ', installed app' : ''}`, `Language: ${navigator.language}`]; };

export async function reportIssue() {
  const logs = [...await device(), '', 'Recent activity (times are UTC):', ...(lines.length ? lines : ['Nothing yet'])].join('\n');
  const text = h('textarea.type', { id: 'rp-text', rows: 5, maxlength: 4000, required: true }), kind = h('select', { id: 'rp-kind' }, [['problem', 'Something isn\'t working'], ['lesson', 'A mistake in a lesson'], ['idea', 'An idea']].map(([v, t]) => h('option', { value: v }, t)));
  const err = h('p.err', { role: 'alert' }), box = h('pre.logbox', { tabindex: 0, 'aria-label': 'What will be included' }, logs), more = h('details', h('summary', 'See exactly what\'s included'), box);
  const send = h('input', { type: 'checkbox', checked: true, onchange: () => { more.hidden = !send.checked; } });
  const close = sheet('Report an issue', h('form.form.report', { onsubmit: async e => { e.preventDefault(); err.textContent = ''; try { await api('report', { kind: kind.value, text: text.value, logs: send.checked ? logs : '' }); close(); toast('Sent to the owner of this server. Thank you!'); } catch (x) { err.textContent = x.message; } } },
    h('h2', 'Report an issue'), h('label.field', { for: 'rp-kind' }, h('strong', 'What is it about?'), kind), h('label.field', { for: 'rp-text' }, h('strong', 'What happened?'), text, h('small', 'It helps to say what you were doing and what you expected.')),
    h('label.switch', send, h('span', h('strong', 'Include technical details'), h('small', 'Your browser, your screen size, the last screens you opened and any errors. Never your answers or password.'))), more,
    h('p.muted', 'This goes to the owner of this server, who\'ll see your name. They might post it on Kakueki\'s public GitHub page, without your name, and add error lines from the server\'s own log.'), err, h('button.btn.main.wide', 'Send report')));
}
