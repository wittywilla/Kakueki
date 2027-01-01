// The very first visit. It starts with reading a real word, and the practical notes come after. Each step has its own address, so Back and a reload both work.
import { h, fill, S, $app, go, saveSettings, sayBtn } from './core.js';
import { mike } from './mascot.js';
import { canDonate } from './donate.js';
import { startLesson } from './learn.js';
import { diorama, parked } from './diorama.js';
const jp = t => h('span', { lang: 'ja' }, t), row = (a, b, c) => h('li', h('b', { lang: 'ja', 'aria-hidden': 'true' }, a), h('span', h('strong', b), h('small', c)));
export function welcome() {
  const page = h('main.page.welcome', { tabindex: -1 }), at = Math.max(0, Math.min(3, (+location.hash.split('/')[2] || 1) - 1)), leave = () => saveSettings({ tour: true }), on = to => h('button.btn.main.wide', { type: 'button', onclick: () => go('#/welcome/' + to) }, 'Next'), back = to => h('button.btn.quiet.wide', { type: 'button', onclick: () => go('#/welcome/' + to) }, 'Back');
  const begin = () => { leave(); history.replaceState(null, '', '#/'); startLesson(S.content.stations.find(s => s.line === 'KANA').id); };
  const read = () => {
    const cat = h('div.wcat', mike('wave', 124)), said = h('p.wsaid', { role: 'status' }, 'Put the two together. What does it say?'), word = h('div.wword', [['ね', 'ne'], ['こ', 'ko']].map(([k, r]) => h('div.wkana', h('b', { lang: 'ja' }, k), h('span', r))));
    const opts = ['koko', 'neko', 'nene'].map(r => h('button.opt', { type: 'button', onclick: e => {
      if (r !== 'neko') { opts.forEach(o => o.classList.remove('near')); e.currentTarget.classList.add('near'); said.textContent = 'Not quite! Read from the left: ne, then ko.'; return; }
      opts.forEach(o => { o.disabled = true; o.classList.remove('near'); }); e.currentTarget.classList.add('ok'); fill(cat, mike('love', 124)); word.classList.add('joined');
      fill(title, 'You just read Japanese!'); fill(said, h('strong', jp('ねこ'), ' means "cat". That\'s me!'), h('span', 'Now say it out loud: ', h('b', 'neko'), '.'), sayBtn('ねこ')); fill(nav, on(2)); nav.firstChild.focus({ preventScroll: true });
    } }, r)), title = h('h1', { tabindex: -1 }, 'Hi, I\'m Mike! Let\'s read a word.'), nav = h('div.stack', h('button.btn.quiet.wide', { type: 'button', onclick: () => go('#/welcome/2') }, 'Skip this'));
    return [stand(cat), title, word, h('div.opts', opts), said, nav];
  };
  const how = () => [stand(h('div.wcat', mike('conductor', 116)), true), h('h1', { tabindex: -1 }, 'All aboard!'), h('ul.tourlist', row('駅', 'Every stop is a few short lessons', 'Learn something new, then play, read or chat with it.'), row('復', 'Mike brings words back', 'Each one returns just before you\'d forget it.'), row('休', 'Take a break whenever you like', 'You never lose anything, however long you\'re away.')), h('div.stack', on(3), back(1))];
  const notes = () => [stand(h('div.wcat', mike('happy', 116)), true), h('h1', { tabindex: -1 }, 'Good to know'), h('ul.tourlist',
    row('無', 'Free and open source, always', 'You never need a subscription, and nothing is locked.' + (canDonate() ? ' If you\'d like to help fund it, that\'s optional.' : '')),
    row('英', 'Japanese, taught in English', 'We\'d like to add more languages, but there\'s no date yet.'),
    row('新', 'Early access, built with heavy use of AI', 'No native speaker has checked the lessons yet. They\'re still good practice, but from N2 up, work with a tutor too.')), h('div.stack', on(4), back(2))];
  const start = () => [stand(h('div.wcat', mike('excited', 116)), true), h('h1', { tabindex: -1 }, 'Where shall we start?'), h('div.stack', h('button.btn.main.wide', { type: 'button', onclick: begin }, 'I\'m new to Japanese'), h('button.btn.wide', { type: 'button', onclick: () => { leave(); location.hash = '#/placement'; } }, 'I know some already'), h('button.btn.quiet.wide', { type: 'button', onclick: () => { leave(); location.hash = '#/'; } }, 'Look around first')), h('p.muted', 'If you know some, you can pick your level or take a short quiz.'), h('div.stack', back(3))];
  // Mike on the platform of the Kana line, and from the second step his train is in.
  const stand = (cat, train) => { const d = diorama('KANA', '.dio-welcome'); d.append(h('i.dio-plat'), train ? parked() : '', cat); return d; }, STEPS = [read, how, notes, start];
  fill(page, h('p.tourbar', h('span.vh', `Step ${at + 1} of ${STEPS.length}`), STEPS.map((_, k) => h('i', { class: k === at ? 'here' : k < at ? 'past' : '' }))), ...STEPS[at]()); fill($app(), page); scrollTo(0, 0);
  setTimeout(() => page.isConnected && page.querySelector('h1').focus({ preventScroll: true })); // once the page itself has been given focus
}
