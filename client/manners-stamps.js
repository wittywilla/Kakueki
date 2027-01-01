// The stamps for the manners games, one for each level. They're made from the same pieces as every other stamp in client/stamps.js.
export const mannersArt = ({ D, C, R, L, T, P, at, tilt, who, heart, tick, say }) => {
  const cam = R(-15, -8, 30, 20, 4, 'wash') + D('M-6-8l2-5h8l2 5z', 'ink') + C(0, 2, 6.5) + C(0, 2, 3, 'ink'), no = C(0, 0, 17, 'none') + L('M-12-12L12 12', 2.6), board = R(-14, -12, 28, 22, 2, 'wash') + L('M0 10v14M-6 24h12', 2.4);
  return {
    'm-take': {
      NEW: ['Chose when to take a photo, as a newcomer', at(50, 56, 1.35, cam) + at(50, 29, .8, tick)], N5: ['Chose when to take a photo, at N5', at(33, 50, 1, board) + at(33, 49, .46, cam) + who('mike', 68, 50, .82, 'ok')],
      N4: ['Chose when to take a photo, at N4', who('mike', 34, 54, .85, 'joy') + who('bunny', 68, 58, .8, 'joy') + at(38, 28, .8, say('いい？', 30))], N3: ['Chose when to take a photo, at N3', at(44, 55, 1.2, cam) + at(70, 32, .7, heart())],
      N2: ['Chose when to take a photo, at N2', at(50, 50, 1.2, R(-18, -20, 36, 38, 2)) + [34, 42, 50, 58].map(y => L(`M35 ${y}h${y === 58 ? 16 : 30}`, 2)).join('') + at(62, 62, .7, tick)], N1: ['Chose when to take a photo, at N1', who('mike', 50, 44, 1.1, 'love') + at(50, 70, .8, cam)],
    },
  };
};
export const mannersShapes = ({ poly, wavy, soft }) => ({ 'm-take': ['#0B6291', soft(6)] });
