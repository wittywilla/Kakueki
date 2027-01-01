// What Kakueki can say, and how well it listens. Part of Settings.
import { h, fill, api, S, findVoices } from './core.js';
import { voiceBox, extrasBox } from './getvoice.js';
import { docs, guide, icon, plural, restart } from './server-ui.js';

const mb = b => Math.round(b / 1e6) + ' MB';
// Fetches the sound-by-sound model for everyone, and follows the download.
function listenBox() {
  const box = h('div.getvoice', h('p.muted', 'Checking…')), bar = h('progress', { 'aria-label': 'Downloading sound-by-sound listening' }), count = h('small'), live = h('p.vh', { role: 'status' }); let was = '';
  const get = t => h('button.btn', { type: 'button', onclick: async () => { try { show(await api('admin/get-listening', {})); } catch (e) { live.textContent = e.message; fill(box, h('p.err', e.message), get('Try again'), live); } } }, t), look = async () => { if (!box.isConnected) return; try { show(await api('listening')); } catch { setTimeout(look, 4000); } };
  function show(s) {
    if (s.busy) { bar.max = s.bytes; bar.value = s.done; count.textContent = `${mb(s.done)} of ${mb(s.bytes)}`; if (was !== 'busy') { live.textContent = 'Downloading.'; fill(box, h('p', h('strong', 'Downloading…'), ' You can leave this page. It carries on.'), bar, count, live); } was = 'busy'; return void setTimeout(look, 1000); }
    live.textContent = was === 'busy' && s.ready ? 'Ready.' : ''; was = '';
    if (s.ready) return fill(box, h('p.yes', icon('check'), h('strong', 'Ready.')), h('p', 'Each person can add it to their own device in Settings > Speaking.'), live); if (!s.available) return fill(box, h('p.muted', 'This version doesn\'t have it.'));
    fill(box, s.error && h('p.err', { role: 'alert' }, s.error), get(`${s.error ? 'Try again' : 'Get it'} (${mb(s.bytes)})`), live);
  }
  setTimeout(look); return box;
}
export async function voice(d, page) {
  findVoices(1); // so "Hear it" has something to play
  const v = await api('admin/voice').catch(() => null), desk = S.user.desktop, mine = { voices: v && (v.voices || v.setUp.speak), speech: v && (v.speech || v.setUp.listen) };
  const state = (title, what, ready, setUp, yes) => h('li', { 'data-tone': ready ? 'ok' : setUp ? 'look' : 'idle' }, h('h3', title), h('p', what), h('p.yes', icon(ready ? 'check' : setUp ? 'alert' : 'dash'), h('strong', ready ? yes : setUp ? 'Set up, but not answering. It can take a minute to start.' : 'Not added')));
  // One that can be downloaded here describes itself beside its button.
  const offer = (v?.extras || []).filter(x => x.fresh || x.busy || !mine[x.part]), shown = part => mine[part] || !offer.some(x => x.part === part);
  return [v?.held?.length > 0 && h('section.panel.form', h('h2', 'macOS is holding back the files you added'), h('p', 'A browser downloaded them, so macOS would stop each program inside, one at a time. Get them here instead, and there\'s nothing to approve.')),
    h('section.panel.form', { id: 'sv-recorded' }, h('h2', 'Voice'), voiceBox()), h('section.panel.form', { id: 'sv-listening' }, h('h2', 'Sound-by-sound listening'), h('p', 'Shows people exactly which sound to fix when they speak. Their own device does the listening, so nobody\'s voice is sent anywhere.'), listenBox()),
    h('section.panel.form', { id: 'sv-extras' }, h('h2', 'Extra voices and speech recognition'), h('p', `Everything works without these. They run on ${desk ? 'this' : 'the server'} computer, and are bigger downloads.`), v ? h('ul.extras', shown('voices') && state('Extra voices', 'A choice of who\'s speaking, and speech for lessons you\'ve changed.', v.voices, v.setUp.speak, plural(v.voices, 'voice') + ' ready'), shown('speech') && state('Speech recognition', `Gives Say this a second opinion. ${desk ? 'Recordings are' : 'Recordings go to your server, are'} checked and aren't kept.`, v.speech, v.setUp.listen, 'Ready')) : h('p.muted', 'The voices couldn\'t be checked just now. Open this page again in a moment.'),
      offer.length > 0 && extrasBox(offer, d.canRestart && (() => restart(page))), !v?.extras?.length && guide(docs(d, 'INSTALL', '9-add-natural-voices-and-speech-recognition'), 'See how to add them'))];
}
