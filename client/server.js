// The server's pages, for its owner. They're fetched only when an owner opens them, so learners never download them.
import { h, add, S } from './core.js';
export async function serverPage(page, tab, arg) {
  if (!S.user?.owner || S.user.inside) return void add(page, h('h1', 'Server'), h('p', 'Only the server\'s owner can open this page.'));
  let room; try { room = await import('./server-room.js'); } catch { return void (page.isConnected && add(page, h('h1', 'Server'), h('div.panel', h('p', 'This page couldn\'t be fetched. Check that the server is running and this device is connected, then try again.'), h('button.btn.main', { onclick: () => location.reload() }, 'Try again')))); }
  if (page.isConnected) room.open(page, tab, arg);
}
