// Stamps for the "life in Japan" side quests, drawn with the pieces in stamps.js: [how it was earned, the picture].
export const lifeArt = ({ P, D, C, E, R, L, T, at, tilt, who, heart, star, tick, cross, zzz, ask, coin, say, bag, cup, phone, sign, bus, hill, pin, paper }) => {
  const card = (s = 'IC') => R(-16, -10, 32, 20, 3, 'wash') + R(-16, 4, 32, 6, 1, 'ink') + T(-4, 0, s, 9) + L('M7-6q3 3 0 6M10-8q5 5 0 10', 1.4), waves = L('M0-6q6 6 0 12M5-9q9 9 0 18M10-12q12 12 0 24', 2);
  const gate = R(-22, -12, 9, 30, 2, 'wash') + R(13, -12, 9, 30, 2, 'wash'), key = C(-9, 0, 6) + C(-9, 0, 2, 'ink') + L('M-3 0h17M9 0v6M14 0v5', 2.6);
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
  };
};
export const lifeShapes = ({ poly, wavy, soft }) => ({ 'l-tap': ['#0B6291', soft(6)], 'l-card': ['#1F6F5C', wavy(10, 2)] });
