// Stamps for the trash stories, drawn with the pieces in stamps.js: [how it was earned, the picture].
export const litterArt = ({ D, C, E, R, L, T, at, who, heart, tick, burst, bin }) => {
  const sack = D('M-10 13q-5-3-3-10q2-8 8-10h10q6 2 8 10q2 7-3 10z', 'wash') + D('M-5-8l-4-7q5 1 6 3q3-3 6 0q1-2 6-3l-4 7z') + L('M-5-7.500h10', 2.6);
  const crow = D('M-17-5q7-3 11-3q4-8 13-8q9 1 9 8l8 3l-8 2q-2 9-12 9q-9 0-13-6q-5-1-8-5z', 'ink') + C(8, -9, 1.3, 'cut') + L('M-1 6v6M5 6v6', 2), net = D('M-20 13q1-26 12-28h16q11 2 12 28z') + L('M-17 3h34M-13-6h26M-10 13l5-27M0 13v-28M10 13l-5-27', 1.3);
  const truck = D('M-26 10v-16l6-9h6v25z', 'ink') + R(-14, -17, 24, 27, 1.5, 'wash') + D('M12 10v-22h8l7 11v11z') + C(-12, 12, 4.5, 'ink') + C(17, 12, 4.5, 'ink') + C(-12, 12, 1.5, 'cut') + C(17, 12, 1.5, 'cut');
  return { 'g-bag': {
    net: ['Put the right trash out on the right morning, under the net', at(50, 57, 1.35, net) + at(50, 60, .8, sack) + at(50, 29, .7, heart())],
    crows: ['Left a bag out overnight, and met the crows', at(38, 57, 1.25, crow) + at(68, 60, 1, sack) + at(64, 31, .7, crow) + C(30, 76, 1.6, 'ink') + C(51, 77, 1.6, 'ink') + L('M38 77l6-2M58 78h5', 2)],
    sticker: ['Put cans out on burnable day', at(50, 51, 1.9, sack) + at(50, 58, 1, R(-16, -6, 32, 12, 1, 'ink'), T(0, 3.5, 'できません', 6, '#FFFBF0'))],
    fire: ['Saw what a battery can do inside a garbage truck', at(54, 62, 1.15, truck) + E(27, 42, 5, 4.5, 'wash') + E(32, 33, 7, 6, 'wash') + E(41, 24, 9, 7, 'wash') + D('M24 62q-5-7 1-13q1 4 3 4q0-6 5-9q0 6 3 9q2 7-4 10z', 'ink')],
  } };
};
export const litterShapes = ({ wavy }) => ({ 'g-bag': ['#9A4A17', wavy(7, 2.4)] });
