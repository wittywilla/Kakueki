import test from 'node:test'; import assert from 'node:assert/strict'; import { mayAsk } from '../client/stores.js';
const mac = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko)', chrome = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Safari/537.36';
test('browsers show the donate buttons', () => { for (const ua of [chrome, mac + ' Version/19.0 Safari/605.1.15', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10.15; rv:162.0) Gecko/20100101 Firefox/162.0', 'Mozilla/5.0 (iPhone; CPU iPhone OS 19_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/19.0 Mobile/15E148 Safari/604.1']) assert.ok(mayAsk(ua), ua); });
test('store apps hide them, and so does any wrapper we do not know', () => { for (const s of ['steam', 'epic', 'apple', 'google', 'microsoft', 'somethingnew']) assert.ok(!mayAsk(`${chrome} KakuekiApp/1.0 (${s})`), s); for (const ua of [chrome + ' KakuekiApp/1.0', chrome + ' Electron/40.0', mac, 'Mozilla/5.0 (Linux; Android 16; Pixel 9; wv) AppleWebKit/537.36 Chrome/159.0 Mobile Safari/537.36']) assert.ok(!mayAsk(ua), ua); });
test('open stores may show them', () => { for (const s of ['github', 'itch', 'flathub']) assert.ok(mayAsk(`${chrome} KakuekiApp/1.0 (${s})`), s); });
test('it says what costs money once, and a store app says it without a way to pay', async () => {
  await import('./lesson-kit.js'); const { costs, costNote, donatePanel, canDonate } = await import('../client/donate.js'), was = Object.getOwnPropertyDescriptor(globalThis, 'navigator'), as = ua => Object.defineProperty(globalThis, 'navigator', { value: { userAgent: ua, onLine: true }, configurable: true, writable: true });
  try {
    as(chrome); assert.ok(canDonate()); assert.match(costs(), /included for everyone.*optional support for the developers, once or monthly, and it unlocks nothing/); assert.ok(donatePanel()); assert.ok(!costNote());
    for (const s of ['apple', 'google', 'steam', 'microsoft']) { as(`${chrome} KakuekiApp/1.0 (${s})`); assert.match(costs(), /included for everyone.*optional way to support the developers\. It doesn't unlock anything/); assert.doesNotMatch(costs(), /github|sponsor|http|website|monthly|!/i); assert.ok(costNote(), s); assert.ok(!donatePanel(), s); }
  } finally { Object.defineProperty(globalThis, 'navigator', was); }
});
