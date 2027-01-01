// The manners games, as side quests with a page of their own. Each level is a different game, with a stamp of its own.
// Kept apart from the pages themselves, because the server reads this list to check what can be saved.
const END = { NEW: ['はじめの一歩', 'First steps'], N5: ['よく見ました', 'Good eyes'], N4: ['ひとこと、先に', 'A word first'], N3: ['気づかい上手', 'Thoughtful'], N2: ['決まりを読む人', 'Reads the small print'], N1: ['町の先輩', 'Somebody to ask'] };
const MOOD = { NEW: 'cheer', N5: 'happy', N4: 'wave', N3: 'proud', N2: 'conductor', N1: 'love' };
const TEXT = { NEW: 'You looked before you pressed the button. That\'s most of it.', N5: 'Every sign got a proper look.', N4: 'You asked, and the answer made the day better either way.', N3: 'You noticed what nobody had to say out loud.', N2: 'You read to the end of the notice. Almost nobody does.', N1: 'Next time somebody isn\'t sure, they\'ll ask you.' };
const endings = Object.fromEntries(Object.keys(END).map(k => [k, [...END[k], MOOD[k], TEXT[k]]]));
export const MANNERS = [
  { id: 'm-take', page: '#/manners/take', title: '撮[と]っても いい ？', en: 'May I take this?', icon: '撮', place: 'A gallery, a platform and an old lane', level: 1, scene: 'park', endings, cover: ['museum', { signs: [{ x: 166, y: 196, w: 62, icon: 'no-flash+no-tripod', text: '', post: 252 }] }],
    about: { en: 'You have a camera. Look around, listen, and decide: take it, ask first, or put the camera away.', ja: 'カメラを 持[も]って います 。 周[まわ]りを よく 見[み]て 、 撮[と]るか 、 聞[き]くか 、 しまうか 、 決[き]めて ください 。' } },
];
