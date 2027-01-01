// Everything that can be collected, as plain data. Nothing here draws anything: the pictures are in room-art-*.js, one file for each theme, loaded only when they're needed.
//
//   id      lower-case letters, numbers and dashes. It's saved in people's wallets, so it never changes and is never used again for something else.
//   type    room (an object), one of the looks (mats walls doors garden view), or station (for My Station)
//   ja      its name, in the course's own format, with a reading on every kanji: 招[まね]き猫[ねこ]
//   name    its name in English. note: how it's really used. ex: a sentence with it, and what that means.
//   w, h    how big it is, in the room's units (see room-rules.js)
//   at      where it can go, best place first: scroll toko shelf eave garden veranda wall floor table
//   price   in points, 0 if everyone has it. Or earn: { what, n, of } (see room-rules.js).
//   theme   traditional station food seasons plants toys festival. season: spring summer autumn winter, for the shelf of things that suit right now. They can be had all year.
//   does    sit, nap, eat, warm, watch or play: what Mike does with it. sound: a sound in room-sound.js. lit: it gives light after dark. rare: one of a few.
//   top     { y, half }: other things can stand on it, y up from the floor and half as far to each side
const T = (id, ja, name, at, w, h, cost, theme, note, ex, more = {}) => ({ id, type: 'room', ja, name, at: at.split(' '), w, h, ...(typeof cost === 'number' ? { price: cost } : { earn: cost }), theme, note, ex, ...more });
export const THINGS = [
  T('chabudai', 'ちゃぶ台[だい]', 'Low table', 'floor', 214, 66, 0, 'traditional', 'A round, low table for eating and talking, used while sitting on the floor. The legs fold, so it can be put away and the same room used for sleeping.', ['ちゃぶ台[だい]で ご飯[はん]を 食[た]べます 。', 'We eat at the low table.'], { top: { y: 58, half: 92 }, does: 'eat' }),
  T('zabuton', '座布団[ざぶとん]', 'Floor cushion', 'floor veranda', 112, 26, 0, 'traditional', 'For sitting on tatami. It\'s polite to wait until you\'re offered one, and to move onto it from your knees without stepping on it.', ['座布団[ざぶとん]に 座[すわ]って ください 。', 'Please sit on the cushion.'], { does: 'sit' }),
  T('kakejiku', '掛[か]け軸[じく]', 'Hanging scroll', 'scroll', 92, 210, 0, 'traditional', 'Hung in the alcove and changed to suit the season or the guest. This one says 一期一会, いちごいちえ: every meeting happens only once.', ['床[とこ]の間[ま]に 掛[か]け軸[じく]を 掛[か]けました 。', 'I hung a scroll in the alcove.']),
  T('kotatsu', 'こたつ', 'Kotatsu', 'floor', 272, 96, 260, 'seasons', 'A low table with a heater underneath and a thick quilt to keep the warmth in. Hard to leave in winter.', ['こたつで 寝[ね]て しまった 。', 'I fell asleep in the kotatsu.'], { top: { y: 82, half: 92 }, does: 'nap', season: 'winter' }),
  T('ikebana', '生[い]け花[ばな]', 'Flower arrangement', 'toko shelf table', 84, 112, 90, 'plants', 'Flowers, branches and the space between them, arranged with care. In the alcove it goes to one side of the scroll, so that it doesn\'t hide it.', ['母[はは]は 生[い]け花[ばな]を 習[なら]って います 。', 'My mother is learning flower arranging.']),
  T('manekineko', '招[まね]き猫[ねこ]', 'Lucky cat', 'shelf toko table', 60, 74, 40, 'traditional', 'Shops put one near the door to invite good luck in. In Japan you beckon with the palm facing down, which is why the paw looks like that. People often say that a raised right paw brings money, and a left one brings customers.', ['店[みせ]の 入[い]り口[ぐち]に 招[まね]き猫[ねこ]が います 。', 'There\'s a lucky cat at the shop entrance.'], { sound: 'coin' }),
  T('daruma', 'だるま', 'Daruma', 'shelf toko table', 56, 58, 60, 'traditional', 'You paint in its left eye, the one on your right, when you set a goal, and the other when you reach it. It\'s round and heavy at the bottom, so it always gets back up.', ['だるまに 目[め]を 入[い]れました 。', 'I painted in the daruma\'s eye.'], { sound: 'wood' }),
  T('furin', '風鈴[ふうりん]', 'Wind chime', 'eave', 40, 96, 50, 'seasons', 'Hung from the eaves in summer. The strip of paper catches the breeze and makes it ring, and the sound is said to help you feel cooler.', ['風鈴[ふうりん]の 音[おと]は 涼[すず]しい 。', 'The sound of a wind chime is cool and refreshing.'], { sound: 'chime', season: 'summer' }),
  T('ishidoro', '石灯籠[いしどうろう]', 'Stone lantern', 'garden', 70, 118, 180, 'traditional', 'First used at temples and shrines, and later in tea gardens, to light the path for guests who came in the evening.', ['庭[にわ]に 石灯籠[いしどうろう]が あります 。', 'There\'s a stone lantern in the garden.'], { lit: [0, -76, 90] }),
  T('andon', '行灯[あんどん]', 'Paper lamp', 'floor', 56, 104, 120, 'traditional', 'A wooden frame covered in paper, which keeps the flame from blowing out and softens the light. In the old days it burned oil. Today there\'s a bulb inside.', ['行灯[あんどん]の 明[あ]かりは やわらかい 。', 'The light of a paper lamp is soft.'], { lit: [0, -60, 150] }),
];
const BY = new Map(THINGS.map(t => [t.id, t]));
export const thingOf = id => BY.get(id);

// The sections of the collection.
export const THEMES = [
  { id: 'traditional', name: 'Traditional' }, { id: 'food', name: 'Food and drink' }, { id: 'seasons', name: 'Through the year' }, { id: 'plants', name: 'Plants and garden' }, { id: 'toys', name: 'Toys and games' }, { id: 'station', name: 'From the station' }, { id: 'festival', name: 'Festivals' },
];
export const GROUPS = [
  { id: 'room', name: 'The room itself', types: ['mats', 'walls', 'doors', 'garden', 'view'] }, { id: 'wear', name: 'Mike\'s wardrobe', types: ['hat', 'outfit', 'glasses', 'neck', 'bag'] }, { id: 'card', name: 'Your card', types: ['design', 'case', 'charm', 'beep', 'gate'] }, { id: 'mystation', name: 'For My Station', types: ['station'] },
];
