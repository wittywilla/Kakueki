// The first screen, shared by both apps. The app does the network calls, because a page isn't allowed to read another address's answer.
const { plan, read, worst, say, isHome, PORT } = KakuekiAddress, $ = id => document.getElementById(id);

// One way to ask the app for something, whichever app it is. Each call resolves to an object.
const waiting = new Map(); let calls = 0;
globalThis.kakuekiReply = (id, answer) => { waiting.get(id)?.(answer); waiting.delete(id); };
const app = (what, more = {}) => {
  const ios = globalThis.webkit?.messageHandlers?.kakueki; if (ios) return ios.postMessage({ what, ...more });
  return new Promise(done => { const id = ++calls; waiting.set(id, done); globalThis.KakuekiAndroid.post(JSON.stringify({ id, what, ...more })); });
};

const short = url => url.replace(/\/$/, ''); let ready = null, server = null, busy = false;
const MIKE = { wave: 'Mike the cat, waving', think: 'Mike the cat, thinking' };
function show(part, mood = 'wave') {
  for (const id of ['ask', 'plain', 'lost']) $(id).hidden = id !== part;
  $('more').hidden = part !== 'ask'; $('mike').src = `mike-${mood}.svg`; $('mike').alt = MIKE[mood];
  scrollTo(0, 0); document.querySelector(`#${part} h1`).focus({ preventScroll: true });
}
function problem(text, guide) { $('problem').textContent = text || ''; $('problem').hidden = !text; $('trust').hidden = !guide; if (text) $('problem').scrollIntoView({ block: 'nearest' }); }
function working(on, button = $('go')) {
  busy = on; for (const b of document.querySelectorAll('button')) b.disabled = on;
  if (on) { button.dataset.was = button.textContent; button.textContent = 'Looking…'; } else for (const b of document.querySelectorAll('[data-was]')) { b.textContent = b.dataset.was; delete b.dataset.was; }
}
// Tries each address in turn. Resolves to the server's address, or to { no } with the reason.
async function look(tries) {
  const why = [];
  for (const url of tries) {
    const r = read(await app('check', { url })); if (r.yes) return r;
    why.push(r.no); if (['cert', 'gate'].includes(r.no)) break; // never fall back to an address that's less safe than the one that answered
  }
  return { no: worst(why) };
}
async function connect(text, button) {
  if (busy) return; problem(); const p = plan(text); if (p.problem) { problem(say[p.problem]); return $('address').focus(); }
  working(true, button); let r; try { r = await look(p.tries); } catch { r = { no: 'timeout' }; } working(false);
  if (!r.yes) return problem(say[r.no] || say.timeout, r.no === 'cert');
  if (r.yes.startsWith('http:')) { ready = r.yes; return show('plain'); }
  app('open', { url: r.yes });
}
$('ask').onsubmit = e => { e.preventDefault(); $('address').blur(); connect($('address').value); };
$('scan').onclick = async () => { const { text } = await app('scan'); if (text) { $('address').value = text; connect(text, $('scan')); } };
$('find').onclick = async () => {
  if (busy) return; problem(); working(true, $('find')); let r; try { r = await look([`https://kakueki.local/`, `http://kakueki.local:${PORT}/`]); } catch { r = { no: 'timeout' }; } working(false);
  if (r.yes) { $('address').value = r.yes; if (r.yes.startsWith('http:')) { ready = r.yes; return show('plain'); } return app('open', { url: r.yes }); }
  problem(['cert', 'network', 'offline'].includes(r.no) ? say[r.no] : 'We couldn\'t find it by name. Not every phone and router allows that, so type the address or scan the code instead.');
};
$('board').onclick = () => app('open', { url: ready });
for (const b of document.querySelectorAll('[data-inside]')) b.onclick = () => app('inside');
$('demo').onclick = () => app('demo');
$('keep').onclick = () => app('open', { url: server });
$('change').onclick = () => { $('address').value = server; show('ask'); };
$('again').onclick = async () => {
  working(true, $('again')); let r; try { r = await look([server]); } catch { r = { no: 'timeout' }; } working(false);
  if (r.yes) app('open', { url: r.yes }); else $('why').textContent = say[r.no] || say.timeout;
};
for (const b of document.querySelectorAll('[data-open]')) b.onclick = () => app('browse', { url: b.dataset.open });

// "full" has the course inside, so a server is optional. "lite" needs one, and so does an older app that doesn't say which it is.
function edition(which) {
  const full = which === 'full'; for (const x of document.querySelectorAll('[data-for]')) x.hidden = (x.dataset.for === 'full') !== full;
  if (full) { $('title').textContent = 'Connect to a server'; $('none').textContent = 'Want your own server?'; }
  if (which === 'lite') $('who').textContent = $('name').textContent = document.title = 'Kakueki Lite';
}
const reveal = () => document.body.classList.remove('wait'); setTimeout(reveal, 1500); // nothing shows until we know which app this is, so nobody reads the wrong advice
app('start').then(s => {
  edition(s.edition); server = s.server || null; $('scan').hidden = !s.camera; if (s.needsHttps) $('voice').textContent = 'To record your voice or study offline, you\'ll need https. It\'s free, and our guide shows you how to set it up.';
  reveal();
  if (server && s.why) { $('why').textContent = say[s.why] || say.timeout; $('where').textContent = short(server); return show('lost', 'think'); }
  if (server) { $('title').textContent = 'Use another server'; $('intro').textContent = `You're connected to ${short(server)}. Each server has its own accounts and progress.`; $('intro').hidden = false; $('keep').hidden = false; }
});
