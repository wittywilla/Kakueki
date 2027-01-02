// The pictures of every set in psa-sets.js: { poster, board, ad, scene }, each a list of drawings by name. ad: several pictures, one for each line. scene: what goes inside a 400 x 240 picture of a story.
import { PSA_ART } from './psa-art.js';
import { SCENE } from './litter-art.js';
import { SETS, setOf } from './psa-sets.js';
export const PICTURES = { litter: { ...PSA_ART, scene: SCENE } };
const of = x => PICTURES[setOf(x).id];
export const picture = (x, n = 0) => (x.form === 'ad' ? of(x).ad[x.art][n]() : of(x)[x.form][x.art]());
export const frames = x => of(x).ad[x.art].length;
export const scene = (story, k) => `<svg viewBox="0 20 400 220" aria-hidden="true">${of(story).scene[k]()}</svg>`;
export const hasScene = (story, k) => !!of(story).scene?.[k];
export const missing = () => SETS.map(s => s.id).filter(id => !PICTURES[id]);
