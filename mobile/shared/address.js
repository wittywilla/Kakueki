// Works out which addresses to try from what someone typed or scanned, and what to say about the answer. Plain script: the apps load it from a file, where modules aren't allowed.
(() => {
  const PORT = 4649;
  // Names and numbers that only exist on a home or private network. The apps allow plain http for these alone (Server.swift and Server.kt hold the same rule, and test/addresses.json checks all three).
  function isHome(host) {
    host = host.toLowerCase().replace(/^\[|\]$/g, '');
    if (host.includes(':')) return host === '::1' || /^f[cd][0-9a-f]{2}:/.test(host) || /^fe[89ab][0-9a-f]:/.test(host);
    const n = /^(\d+)\.(\d+)\.(\d+)\.(\d+)$/.exec(host)?.slice(1).map(Number);
    if (n) return n[0] === 10 || n[0] === 127 || (n[0] === 172 && n[1] >= 16 && n[1] <= 31) || (n[0] === 192 && n[1] === 168) || (n[0] === 169 && n[1] === 254) || (n[0] === 100 && n[1] >= 64 && n[1] <= 127);
    return host === 'localhost' || host.endsWith('.local') || !host.includes('.');
  }
  // { tries: [addresses, best first] } or { problem: 'empty' | 'unclear' | 'insecure' }
  function plan(typed) {
    const text = String(typed || '').trim().replace(/^<|>$/g, ''); if (!text) return { problem: 'empty' };
    const scheme = /^([a-z][a-z0-9+.-]*):\/\//i.exec(text)?.[1].toLowerCase(); if (scheme && !['http', 'https'].includes(scheme)) return { problem: 'unclear' };
    let url; try { url = new URL(scheme ? text : 'https://' + text); } catch { return { problem: 'unclear' }; }
    if (!url.hostname || url.username || /\s/.test(text) || (!scheme && /@/.test(text))) return { problem: 'unclear' };
    const home = isHome(url.hostname), at = (s, port) => `${s}://${url.hostname}${port ? ':' + port : ''}/`;
    if (scheme === 'http') return !home ? { problem: 'insecure', safer: at('https') } : { tries: [at('http', url.port), ...(url.port ? [] : [at('http', PORT)])] };
    if (scheme === 'https') return { tries: [at('https', url.port)] };
    // The secure address comes first, because the microphone and offline study need it.
    return { tries: [at('https', url.port), ...(home ? [at('http', url.port || PORT)] : [])] };
  }
  // What the app found at an address: { status, url, body } or { failed }
  function read(found) {
    if (found.failed) return { no: found.failed };
    let d; try { d = JSON.parse(found.body); } catch {}
    if (found.status === 200 && d && typeof d.needsSetup === 'boolean' && typeof d.signup === 'boolean' && 'user' in d) return { yes: new URL('/', found.url).href, fresh: d.needsSetup };
    return { no: /\.cloudflareaccess\.com$/.test(new URL(found.url).hostname) ? 'gate' : found.status >= 502 && found.status <= 504 ? 'asleep' : 'other' };
  }
  // When several addresses fail, the most useful reason wins.
  const WORTH = ['cert', 'gate', 'asleep', 'other', 'insecure', 'offline', 'network', 'tls', 'refused', 'timeout', 'notfound'];
  const worst = list => WORTH.find(w => list.includes(w)) || list[0] || 'timeout';
  const say = {
    empty: 'Type your server\'s address first.',
    unclear: 'That doesn\'t look like an address. It should be something like 192.168.1.20:4649 or https://kakueki.example.com.',
    insecure: 'This address isn\'t encrypted, and the app only allows that at home. Use the one that starts with https://.',
    notfound: 'We couldn\'t find that address. Check the spelling. If it ends in .local, try the one with numbers instead.',
    refused: 'We found that device, but Kakueki isn\'t answering on it. Check that the server is running, and that it lets your home network in.',
    timeout: 'Nothing answered. Check that the server computer is awake and that this device is on the same Wi-Fi, or that Tailscale is on if you use it.',
    offline: 'This device isn\'t connected to a network. Check your Wi-Fi and try again.',
    network: `We couldn't reach your home network. Check your Wi-Fi, and that the server is on. If both are fine, check that Kakueki is allowed to use the local network: ${/Android/.test(globalThis.navigator?.userAgent || '') ? 'Settings > Apps > Kakueki > Permissions > Nearby devices' : 'Settings > Privacy & Security > Local Network'}.`,
    cert: 'This device doesn\'t trust the server\'s certificate yet. Install and trust it first, then try again.',
    tls: 'We couldn\'t make a secure connection. If you haven\'t set up https on your server, start the address with http://.',
    other: 'Something answered, but it isn\'t Kakueki. Check the address and the number at the end. It\'s usually :4649.',
    asleep: 'The address works, but Kakueki isn\'t running behind it. Start it on the server computer and try again.',
    gate: 'This address asks for another sign-in before Kakueki, and the app can\'t show that. Use it in your browser, or connect with Tailscale instead.',
  };
  globalThis.KakuekiAddress = { isHome, plan, read, worst, say, PORT };
})();
