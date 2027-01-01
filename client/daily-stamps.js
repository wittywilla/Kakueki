// Stamps for the "daily" side quests, drawn with the pieces in stamps.js: [how it was earned, the picture].
export const dailyArt = ({ D, C, E, R, L, T, P, at, tilt, who, pair, heart, star, tick, cross, zzz, ask, coin, say, burst, steam, rays, drops, note, moon, sun, bag, cup, bowl, pot, rice, fish, apple, box, paper, phone, brolly, slip, letter, gift, house, door, tree, book, books, clock, sign, lamp, bin, mic, glass, snip, pill, card, bubbles, sticks, pail, camera, ground }) => {
  const sack = D('M-10 13q-5-3-3-10q2-8 8-10h10q6 2 8 10q2 7-3 10z', 'wash') + D('M-5-8l-4-7q5 1 6 3q3-3 6 0q1-2 6-3l-4 7z') + L('M-5-7.500h10', 2.6), pet = D('M-4-9h8l3 6v14h-14v-14z', 'wash') + R(-3.5, -13, 7, 4, 1, 'ink') + L('M-7 1h14M-7 6h14', 1.4), sheetOf = s => R(-13, -14, 26, 28, 1.5) + R(-13, -14, 26, 7, 1.5, 'ink') + (s || ''), bill = R(-17, -9, 34, 19, 1) + R(-17, -9, 34, 5, 1, 'ink') + L('M-12 1h11M-12 5h7M4 0v6M7 0v6M9 0v6M12 0v6', 1.5), chair = L('M-8-14v28M-8 2h14v12M6 2v-1', 2.8) + R(-9, 0, 16, 4, 1, 'ink'), cell = D('M-6-8h12v20h-12z', 'wash') + R(-3, -12, 6, 4, 1, 'ink') + L('M-3-3h6M0-6v6', 1.6), loop = L('M0-13a13 13 0 0 1 12 8M11 7a13 13 0 0 1-10 7M-7 11A13 13 0 0 1-11-6', 3.4) + D('M15-9v8h-8zM4 18l-8-4l8-5zM-16 0l5-9l6 7z', 'ink');
  return {
    'd-gomi': {
      clean: ['Sorted a whole bag and put it out on time', at(36, 58, 1.1, sack) + who('mike', 65, 48, .95, 'joy') + at(37, 29, .75, tick)], back: ['Had a bag come back, and sorted it again', at(38, 54, 1.3, sack) + at(38, 57, .55, burst('！', 16)) + L('M58 66h14v-18h-10M67 43l-6 5l6 5', 2.6)],
      two: ['Sorted the same things in two towns', at(50, 37, 1.1, pet) + at(31, 66, .75, bin) + at(69, 66, .75, bin) + L('M43 48l-9 7M57 48l9 7', 2.4)], day: ['Read the collection calendar', at(47, 51, 1.5, sheetOf([0, 1, 2].map(x => [0, 1].map(y => (x === 1 && y ? C(0, 8, 4, 'ink') : C(-7 + x * 7, y * 8, 2))).join('')).join(''))) + at(81, 48, .5, star)],
      fixed: ['Worked out why a bag was left behind', at(37, 52, 1.35, paper('！')) + at(67, 57, 1, sack) + at(67, 33, .8, tick)], big: ['Booked a pickup for something big', at(38, 52, 1.5, chair) + at(67, 46, 1, R(-13, -9, 26, 18, 1, 'wash'), T(0, 3, '処理券', 7.5)) + at(67, 68, .7, tick)],
      safe: ['Kept batteries and gas out of the truck', at(31, 52, 1.2, cell) + at(63, 52, 1.05, D('M0-14l17 28h-34z', 'wash'), L('M0-4v9', 3), C(0, 10, 1.7, 'ink'))], night: ['Put the trash out after sunset', at(67, 33, 1, moon) + at(44, 62, 1.25, sack) + at(36, 29, .45, star) + at(76, 58, .4, star)],
      zero: ['Sorted for a town with almost no trash', at(50, 50, 1.9, loop) + at(50, 50, .6, heart())], rules: ['Read a town\'s new rules and explained them', at(36, 50, 1.3, paper()) + who('granny', 66, 51, .9, 'joy', 'ink') + at(64, 26, .7, say('なるほど', 44))],
    },
    'd-konbini': {
      bill: ['Paid a bill at the register', at(50, 42, 1.5, bill) + at(36, 69, .8, coin('円')) + at(64, 69, .9, tick)], late: ['Found out what to do about a late bill', at(42, 42, 1.3, bill) + at(67, 64, 1, phone()) + at(36, 69, .8, ask())],
    },
  };
};
export const dailyShapes = ({ poly, wavy, soft }) => ({ 'd-gomi': ['#2C6E3F', wavy(9, 2.2)], 'd-konbini': ['#1C6A78', soft(5)] });
