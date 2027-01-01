// Answers the app's requests inside the page. This first version only hands out the course; the rest follows.
const real = globalThis.fetch.bind(globalThis), about = real('/local/about.json').then(r => r.json()), json = (x, status = 200) => new Response(JSON.stringify(x), { status, headers: { 'Content-Type': 'application/json' } });
globalThis.fetch = async (input, init) => {
  const url = new URL(input instanceof Request ? input.url : input, location.href); if (url.origin !== new URL(location.href).origin) return real(input, init);
  if (url.pathname === '/api/status') return json({ user: { name: '', inside: true }, needsSetup: false, signup: false, version: (await about).version });
  if (url.pathname === '/api/content') return real('/local/content.json');
  if (url.pathname.startsWith('/strokes/')) return real('/local' + url.pathname);
  return url.pathname.startsWith('/api/') ? json({ error: 'This part isn\'t ready yet.' }, 501) : real(input, init);
};
