// Stamps for the "life in Japan" side quests, drawn with the pieces in stamps.js: [how it was earned, the picture].
export const lifeArt = ({ box, P, D, C, E, R, L, T, at, tilt, who, heart, star, tick, cross, zzz, ask, coin, say, bag, cup, phone, sign, bus, hill, pin, paper }) => {
  const card = (s = 'IC') => R(-16, -10, 32, 20, 3, 'wash') + R(-16, 4, 32, 6, 1, 'ink') + T(-4, 0, s, 9) + L('M7-6q3 3 0 6M10-8q5 5 0 10', 1.4), waves = L('M0-6q6 6 0 12M5-9q9 9 0 18M10-12q12 12 0 24', 2);
  const gate = R(-22, -12, 9, 30, 2, 'wash') + R(13, -12, 9, 30, 2, 'wash'), bike = C(-12, 7, 9) + C(12, 7, 9) + L('M-12 7l7-14h13l-8 14zM-6-7L0 7M12 7L7-9h6M-10-9h7', 2.6), key = C(-9, 0, 6) + C(-9, 0, 2, 'ink') + L('M-3 0h17M9 0v6M14 0v5', 2.6);
  const satchel = R(-13, -12, 26, 28, 5, 'wash') + D('M-13-7q13-9 26 0v13q-13 5-26 0z') + R(-3, 3, 6, 6, 1, 'ink') + L('M-6-12q6-6 12 0', 2), note = L('M-3 7v-17l10-3v15', 2.6) + E(-6, 8, 4, 3, 'ink') + E(4, 5, 4, 3, 'ink'), pencil = R(-16, -3, 24, 6, 1, 'wash') + D('M8-3l8 3l-8 3z') + D('M13-1l3 1l-3 1z', 'ink');
  const torii = L('M-11 18v-32M11 18v-32M-15-7h30', 3.6) + D('M-20-20q20 6 40 0v5q-20 6-40 0z', 'ink'), flame = D('M0 14q-16-8-6-23q2 5 5 5q-2-9 5-15q0 8 5 13q8 11-9 20z', 'ink'), rays2 = L('M0-15v-4M11-11l3-3M15 0h4M11 11l3 3M0 15v4M-11 11l-3 3M-15 0h-4M-11-11l-3-3', 2), burst = (x, y, k) => C(x, y, 2, 'ink') + [0, 1, 2, 3, 4, 5, 6, 7].map(i => { const a = i * Math.PI / 4, c = Math.cos(a), s = Math.sin(a); return L(`M${(x + c * k * .35).toFixed(1)} ${(y + s * k * .35).toFixed(1)}L${(x + c * k).toFixed(1)} ${(y + s * k).toFixed(1)}`, 2.2); }).join('');
  const envelope = R(32, 24, 36, 54, 1), keep = [[28, 54, 44, 12], [34, 40, 32, 9], [40, 27, 20, 8]].map(([x, y, w, h]) => R(x, y, w, h) + D(`M${x - 6} ${y + 1}q5-2 8-7h${w - 4}q3 5 8 7z`, 'ink')).join('') + D('M24 78l5-12h42l5 12z', 'wash');
  return {
    'l-tap': {
      trip: ['Tapped in and out with your first card', tilt(39, 44, 1.25, -12, card()) + at(66, 42, 1, waves) + at(50, 71, .8, tick)], halt: ['Found the reader at a station with no gates', at(36, 58, 1.1, hill) + L('M68 76V54', 4) + R(57, 30, 22, 26, 3, 'ink') + T(68, 41, '出場', 9, P) + C(68, 49, 3.4, 'cut')],
      forgot: ['Left a small station without tapping out', who('mike', 38, 48, 1.1, 'gasp') + tilt(68, 42, .9, 10, card('？')) + at(68, 66, .8, cross)], drink: ['Bought tea with your card', R(26, 24, 26, 50, 3, 'wash') + [31, 39].flatMap(x => [30, 42].map(y => R(x, y, 6, 9, 1.5, 'ink'))).join('') + R(31, 62, 16, 7, 1) + tilt(69, 46, .8, 8, card()) + at(68, 68, .6, heart())],
    },
    'l-card': {
      topped: ['Topped up a card that was too low', at(50, 62, 1.3, card()) + at(38, 34, 1, coin('1000')) + L('M62 27v14M56 35l6 7l6-7', 2.6)], stopped: ['Stopped a lost card in time', at(50, 46, 1.5, card('記名')) + C(50, 46, 27, 'none').replace(/fill="[^"]*"/, 'fill="none"') + at(50, 77, .6, tick)],
      luck: ['Got back a card with no name on it', who('pup', 34, 48, 1, 'joy', 'ink') + tilt(66, 48, 1, 8, card('？')) + at(66, 28, .7, heart())], refund: ['Handed your card back for a refund', at(35, 42, 1, card()) + L('M54 42h9M59 37l6 5l-6 5', 2.4) + at(74, 42, .9, coin('円')) + at(50, 68, 1.05, coin('500'))],
      spent: ['Spent the last of your balance before handing the card back', at(50, 38, 1.15, card('０')) + at(38, 65, .8, bag) + at(62, 64, .8, cup)], family: ['Got a card for a child', who('mike', 35, 40, .85, 'joy') + who('kitten', 65, 46, .7, 'joy') + at(37, 72, .6, card()) + at(64, 72, .6, card('小'))],
      locker: ['Used your card as the key to a locker', R(24, 28, 30, 44, 2, 'wash') + L('M24 50h30', 1.6) + C(48, 39, 2, 'ink') + C(48, 61, 2, 'ink') + at(70, 42, 1, key) + at(69, 62, .6, card())], cash: ['Paid in coins where cards don\'t work', at(50, 42, 1.2, bus) + at(36, 68, .8, coin('100')) + at(54, 70, .8, coin('50')) + at(70, 66, .8, coin('10'))],
      phone: ['Got out with a flat battery', at(40, 50, 1.5, phone()) + R(35, 42, 10, 6, 1) + R(36.5, 43.5, 1.6, 3, 0, 'ink') + at(66, 38, 1, zzz) + at(68, 62, .7, ask('！'))],
    },
    'l-road': {
      there: ['Followed spoken directions to the door', L('M26 74V50h26V28h18', 4) + at(70, 26, .8, pin) + who('pup', 34, 34, .7, 'joy')], detour: ['Took the long way round', L('M24 72V54h20V36H28V24h44v24H58v24', 3.2) + at(72, 70, .8, cup)],
      signs: ['Read the signs on a walk across town', D('M50 78L22 30h56z', 'ink') + T(50, 46, '止まれ', 13, P)], address: ['Found a house from its address', D('M22 52L50 26l28 26v24H22z', 'wash') + L('M16 54L50 22l34 32', 3) + T(50, 66, '3-5-8', 13)],
      waited: ['Waited for the next green light', R(34, 20, 32, 56, 5, 'wash') + C(50, 35, 9) + C(50, 60, 9, 'ink')], rail: ['Waited for both trains at a level crossing', L('M26 30l40 28M66 30L26 58', 6) + L('M46 44v34', 4) + C(72, 64, 6, 'ink') + C(72, 46, 6) + L('M20 78h60', 3)],
      drive: ['Learnt to keep left at the wheel', C(50, 50, 24, 'wash') + C(50, 50, 7, 'ink') + L('M27 48h18M55 48h18M50 56v17', 5)],
      helped: ['Reported an accident and said where it was', at(38, 50, 1.4, phone('110')) + at(68, 42, .9, say('！')) + at(67, 68, .7, tick)],
    },
    'l-bike': {
      mine: ['Registered your own bicycle', at(50, 46, 1.5, bike) + at(50, 76, .6, heart())], safe: ['Rode home by the rules, lights on', at(40, 54, 1.25, bike) + L('M66 42l14-6M67 50h16M66 58l14 6', 2.6)], parked: ['Parked in an underground garage', T(50, 38, 'P', 26) + at(50, 62, 1.05, bike) + L('M22 80h56', 3)],
      pass: ['Got a monthly space for your bicycle', R(26, 24, 48, 34, 5, 'wash') + T(50, 41, '定期', 17) + at(50, 72, .85, bike)], waiting: ['Joined the waiting list for a space', at(38, 50, 1.05, bike) + C(70, 42, 13, 'wash') + L('M70 34v8l6 4', 2.6)],
      back: ['Got your bicycle back from the depot', at(50, 40, 1.2, bike) + L('M28 66h40M34 60l-7 6l7 6', 3) + at(76, 66, .6, coin('円'))], shared: ['Borrowed a bicycle and returned it properly', at(50, 50, 1.15, bike) + L('M26 32q24-18 46 0M74 70q-24 16-48 0', 2.8) + L('M72 24v9h-9M26 78v-9h9', 2.8)],
    },
    'l-school': {
      ready: ['Packed a school bag with nothing missing', at(50, 48, 1.7, satchel) + at(74, 28, .9, tick)], lent: ['Borrowed what you left at home', who('kitten', 32, 46, .85, 'joy') + who('bunny', 68, 46, .85, 'joy') + tilt(50, 70, 1, 0, pencil)],
      lunch: ['Served lunch to the class', D('M26 50h48q-3 24-24 24t-24-24z', 'wash') + L('M38 42q-4-5 0-9t0-9M50 42q-4-5 0-9t0-9M62 42q-4-5 0-9t0-9', 2.4)], clean: ['Cleaned the classroom together', tilt(42, 46, 1, 20, L('M0-24v34', 3.6), D('M-10 10h20l4 16h-28z', 'wash')) + at(70, 40, .9, star) + at(66, 66, .6, star)],
      club: ['Joined a club after school', at(40, 48, 1.7, note) + who('pup', 66, 46, .8, 'joy')], home: ['Decided to think about joining', R(32, 50, 36, 26, 1, 'wash') + D('M26 52l24-20l24 20z', 'ink') + R(45, 60, 10, 16, 0)], exam: ['Got to an entrance exam in the snow', R(32, 26, 36, 46, 2, 'wash') + L('M38 36h24M38 44h24M38 52h14', 2.4) + tilt(66, 62, 1, 20, pencil) + [[24, 30], [76, 28], [22, 56]].map(([x, y]) => L(`M${x - 4} ${y}h8M${x} ${y - 4}v8`, 2)).join('')], sports: ['Took part in sports day', who('pup', 34, 44, .75, 'joy') + who('kitten', 62, 44, .75, 'joy') + L('M22 72h56', 3) + L('M48 28v-10', 2.4) + D('M48 18l13 5l-13 5z', 'ink')], letter: ['Answered a letter from school', at(50, 48, 1.6, paper('手紙')) + at(72, 72, .8, tick)],
    },
    'l-uni': {
      full: ['Built a timetable that works', [0, 1, 2].flatMap(y => [0, 1, 2, 3].map(x => R(24 + x * 13.500, 30 + y * 14, 12, 12, 1, (x + y * 2) % 3 ? '' : 'ink'))).join('') + at(72, 76, .8, tick)], clash: ['Found a clash before term began', R(24, 34, 30, 24, 2, 'wash') + R(44, 44, 30, 24, 2) + T(59, 61, '！', 17)],
      seminar: ['Spoke up in a seminar', E(50, 60, 27, 11, 'wash') + who('bear', 50, 34, .7) + at(26, 42, .8, say('私')) + at(76, 42, .8, say('は'))], circle: ['Went along to a student circle', who('pup', 30, 42, .7, 'joy') + who('bunny', 50, 52, .7, 'joy') + who('kitten', 70, 42, .7, 'joy')],
      job: ['Got a part-time job that fits your classes', C(40, 46, 17, 'wash') + L('M40 35v11l8 5', 2.8) + at(70, 62, .95, coin('円'))], offer: ['Was offered a job', at(42, 48, 1.4, phone('内定')) + at(70, 40, 1, star) + at(68, 66, .7, heart())], placed: ['Found your class at a language school', R(24, 30, 52, 34, 2, 'wash') + T(50, 54, 'あA', 20) + L('M34 64l-6 12M66 64l6 12', 3)], campus: ['Got help from the student office', D('M50 24L80 38L50 52L20 38z', 'ink') + L('M32 46v14q18 10 36 0V46M76 40v20', 3)],
    },
    'l-visit': {
      castle: ['Climbed a castle in your socks', keep], temple: ['Stood in front of the great Buddha', E(50, 70, 28, 7, 'wash') + D('M28 66q4-22 22-22t22 22z', 'wash') + C(50, 34, 13) + D('M37 31q2-15 13-15t13 15q-13-6-26 0z', 'ink') + C(50, 29, 1.6, 'ink') + L('M43 36q2 1.500 4 0M53 36q2 1.500 4 0M47 41q3 1.500 6 0', 1.5)],
      tide: ['Walked to the sea gate at low tide', at(50, 44, 1.2, torii) + L('M24 76h52M34 70h6M60 70h6', 2.4)], boat: ['Saw the gate floating at high tide', at(50, 42, 1.2, torii) + L('M22 64q7-5 14 0t14 0t14 0t14 0M26 73q7-5 14 0t14 0t14 0', 2.4)],
      torii: ['Walked through a tunnel of red gates', at(50, 50, 1.7, torii) + at(50, 54, 1.05, torii) + at(50, 57, .6, torii)], village: ['Visited a village of steep thatched roofs', D('M22 68L50 24L78 68z', 'wash') + L('M18 70L50 20L82 70', 5) + R(44, 54, 12, 14, 0, 'ink') + R(45, 40, 10, 8, 0)], quiet: ['Put your camera away where photos aren\'t allowed', R(28, 36, 44, 30, 4, 'wash') + C(50, 51, 10) + R(42, 30, 16, 7, 1, 'ink') + L('M26 74L74 26', 4)],
    },
    'l-drill': {
      shake: ['Practised staying safe in an earthquake', R(24, 34, 52, 6, 1, 'ink') + L('M29 40v36M71 40v36', 4) + who('kitten', 50, 56, .8, 'gasp')], fire: ['Put out a practice fire', R(28, 36, 18, 38, 7, 'ink') + L('M37 36v-8h-8M44 32q16 2 16 20', 3) + at(68, 62, 1, flame)],
      bag: ['Packed a bag for emergencies', R(30, 36, 40, 38, 9, 'wash') + L('M40 36q0-10 10-10t10 10', 3) + R(38, 52, 24, 13, 2, 'ink') + T(50, 61.500, '非常', 8, P)], shelter: ['Checked in at a shelter and lent a hand', D('M22 50L50 26l28 24v26H22z', 'wash') + who('pup', 40, 58, .55, 'ok') + who('granny', 61, 58, .55, 'joy')],
    },
    'l-bath': {
      soak: ['Soaked in a public bath', T(50, 62, 'ゆ', 42) + L('M34 24q-4-5 0-9M50 22q-4-5 0-9M66 24q-4-5 0-9', 2.6)], milk: ['Drank cold milk after your bath', D('M42 30h16v8l4 8v28q0 4-4 4H42q-4 0-4-4V46l4-8z', 'wash') + R(41, 23, 18, 7, 2, 'ink') + T(50, 63, '牛乳', 10)],
      cover: ['Asked about your tattoo at the desk', C(38, 48, 15, 'wash') + at(38, 48, 1.1, star) + at(68, 42, .9, say('？')) + at(67, 66, .7, tick)], private: ['Booked a bath to yourselves', R(24, 50, 52, 22, 6, 'wash') + who('mike', 40, 42, .6, 'nap', 0) + who('bunny', 61, 42, .6, 'nap', 0) + T(50, 67, '貸切', 11)],
    },
    'l-parcel': {
      evening: ['Booked a second delivery and were home for it', at(40, 52, 1.4, box) + C(69, 38, 12) + L('M69 31v7l-5 4', 2.5)], box: ['Opened the delivery locker with the code', [0, 1].flatMap(y => [0, 1].map(x => R(28 + x * 23, 28 + y * 23, 21, 21, 2, x && y ? '' : 'wash'))).join('') + at(61.500, 62, .6, box)],
      window: ['Collected a parcel at the post office', T(50, 40, '〒', 26) + at(50, 62, 1.1, box)], back: ['Left a parcel too long, and it went back', at(56, 46, 1.25, box) + L('M62 72H30M38 64l-9 8l9 8', 3.2)],
    },
    'l-home': {
      cool: ['Set the air conditioner just right', R(24, 28, 52, 16, 4, 'wash') + L('M30 39h40', 2) + L('M36 52q-4 6 0 12M50 52q-4 8 0 16M64 52q-4 6 0 12', 2.6)], warm: ['Turned the heating on in August', C(36, 40, 11, 'ink') + at(36, 40, 1.15, rays2) + at(66, 54, 1, flame) + T(50, 78, '暖房', 11)],
      wash: ['Did a load of washing', R(30, 26, 40, 50, 4, 'wash') + C(50, 54, 14) + L('M40 56q5-5 10 0t10 0', 2.5) + C(38, 33, 2, 'ink') + C(45, 33, 2, 'ink')], rice: ['Cooked perfect rice', D('M26 48h48q-2 26-24 26t-24-26z', 'ink') + D('M29 48q3-18 21-18t21 18z') + L('M42 24q-3-4 0-8M56 24q-3-4 0-8', 2.3)],
      tub: ['Ran a bath at the press of a button', R(22, 48, 56, 24, 8, 'wash') + L('M28 54q6-4 11 0t11 0t11 0t11 0', 2.2) + R(60, 24, 16, 14, 2, 'ink') + L('M36 42q-3-5 0-10M48 42q-3-5 0-10', 2.3)], flush: ['Found the right button in a high-tech toilet', R(24, 30, 52, 38, 4, 'wash') + [0, 1, 2].flatMap(x => [0, 1].map(y => R(29 + x * 15, 35 + y * 15, 12, 11, 2, x + y * 3 === 4 ? 'ink' : ''))).join('') + T(50, 80, '流す', 11)],
    },
    'l-year': {
      newyear: ['Said Happy New Year the right way', E(50, 64, 26, 11) + E(50, 48, 18, 9) + C(50, 34, 7, 'wash') + D('M50 27q8-10 14-6q-4 8-14 6z', 'ink') + R(24, 74, 52, 4, 1, 'ink')], beans: ['Threw beans at a demon', at(40, 46, 1.25, C(0, 2, 13, 'wash') + D('M-9-8l-2-12l8 8zM9-8l2-12l-8 8z', 'ink') + C(-5, 0, 2, 'ink') + C(5, 0, 2, 'ink') + L('M-7-5l5 2M7-5l-5 2M-6 8h12', 2)) + [[68, 34], [76, 46], [67, 54], [75, 64], [64, 68]].map(([x, y]) => C(x, y, 2.6, 'ink')).join('')],
      shut: ['Found everything closed on a public holiday', R(26, 30, 48, 42, 3, 'wash') + R(26, 30, 48, 11, 2, 'ink') + T(50, 62, '休', 21)], summer: ['Watched fireworks by the river', burst(40, 38, 15) + burst(67, 52, 9) + L('M20 76q8-5 15 0t15 0t15 0t15 0', 2.4)],
      moon: ['Looked at the autumn moon', C(50, 40, 20, 'wash') + who('bunny', 50, 45, .5, 'ok', 0) + [[40, 74], [50, 74], [60, 74], [45, 66], [55, 66]].map(([x, y]) => C(x, y, 5)).join('')], yearend: ['Said goodbye to the year', D('M34 64q0-36 16-36t16 36z', 'wash') + R(29, 64, 42, 5, 2, 'ink') + C(50, 24, 4) + L('M76 36q5 10 0 20M24 36q-5 10 0 20', 2.6)],
    },
    'l-gift': {
      wedding: ['Went to a friends\' wedding', envelope + D('M50 54q-12-10-15 0q3 10 15 0q12-10 15 0q-3 10-15 0z', '') + T(50, 42, '寿', 14)], funeral: ['Said goodbye to a neighbour', envelope + L('M30 54h40M50 48v12', 2.6) + L('M50 76v-8', 1.6)], sick: ['Visited a friend in hospital', who('panda', 38, 44, .9, 'joy') + R(56, 52, 22, 15, 2, 'wash') + L('M67 55v9M62.500 59.500h9', 3) + at(68, 34, .7, heart())],
      omiyage: ['Brought back something for everyone', R(24, 34, 52, 36, 2, 'wash') + [0, 1, 2].flatMap(x => [0, 1].map(y => C(35 + x * 15, 44 + y * 16, 5.5))).join('') + L('M24 28h52', 3)], thanks: ['Thanked a neighbour for their oranges', [[38, 60], [62, 60], [50, 42]].map(([x, y]) => C(x, y, 11, 'wash') + D(`M${x} ${y - 10}q6-7 9-3q-3 5-9 3z`, 'ink')).join('')],
    },
  };
};
export const lifeShapes = ({ poly, wavy, soft }) => ({ 'l-tap': ['#0B6291', soft(6)], 'l-card': ['#1F6F5C', wavy(10, 2)], 'l-road': ['#9A4A12', poly(6)], 'l-bike': ['#2C5F2D', soft(8)], 'l-school': ['#8A3B5C', wavy(12, 2)], 'l-uni': ['#4B3F8F', poly(8)], 'l-visit': ['#A5352A', soft(5)], 'l-drill': ['#B3541E', poly(5)], 'l-bath': ['#1D6A8C', wavy(8, 3)], 'l-parcel': ['#7A5322', soft(4)], 'l-home': ['#3F6E7A', poly(10)], 'l-year': ['#9B2F4F', wavy(16, 2)], 'l-gift': ['#6B3E86', soft(7)] });
