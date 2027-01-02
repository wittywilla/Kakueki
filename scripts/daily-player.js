import { LEVELS } from '../client/daily-levels.js';
// An imaginary visitor for the hands-on steps in client/daily-tools.js. It answers at random, and passes on every line someone says.
export const dailyPlayer = ({ line = () => {}, theme, rnd = a => a[Math.random() * a.length | 0] } = {}) => {
  const hear = o => { if (o.line) line(o.line[1], o.line[0]); }, yes = async o => { hear(o); return Math.random() < .6; }, slips = async o => { hear(o); return rnd([0, 0, 0, 1, 2, 3]); };
  return { level: rnd(LEVELS), balance() {}, out: async () => {}, menu: async ({ list }) => (list.some(x => x.v === theme) ? theme : rnd(list).v), spot: async () => {}, readoff: yes, gauge: yes, gather: yes, dayof: yes, picture: yes, putin: slips, bench: slips };
};
