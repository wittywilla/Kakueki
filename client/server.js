// The server has a control room of its own, at /server.html, so it can't be mistaken for the place to study. This sends its owner there.
import { h, add, S } from './core.js';
// Pages have moved since the first version. Old links and bookmarks still arrive at the right place.
const MOVED = { overview: 'status', connect: 'devices', reports: 'problems', log: 'problems', voice: 'options', settings: 'options' }, FIRST = { log: 'log', voice: 'recorded' };
export const roomPath = (tab = '', arg = '') => { const to = MOVED[tab] || tab || 'status', part = arg || FIRST[tab]; return '#/' + to + (part ? '/' + part : ''); };
export function serverPage(page, tab, arg) {
  if (S.user?.owner && !S.user.inside) return void location.replace('/server.html' + roomPath(tab, arg));
  add(page, h('h1', 'Server'), h('p', 'Only the server\'s owner can open this page.'));
}
