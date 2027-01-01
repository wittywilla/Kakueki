// The lines someone might hear on the way around Japan. The games say them, and scripts/voice-lines.js lists them for recording.
import { hasKanji } from './text.js';
import { toHira } from './kana.js';
// 青森県 as 青森県[あおもりけん], and サロマ湖 as サロマ湖[こ]: kana in a name needs no reading.
export function marked(p) {
  const runs = p.word.match(/[㐀-鿿々ヶ]+|[^㐀-鿿々ヶ]+/g), m = new RegExp('^' + runs.map(r => (hasKanji(r) ? '(.+)' : toHira(r).replace(/ー/g, '.'))).join('') + '$').exec(p.kana); let n = 0;
  return m ? runs.map(r => (hasKanji(r) ? `${r}[${m[++n]}]` : r)).join('') : p.word;
}
const SKY = [['晴[は]れる でしょう', 'will be sunny'], ['くもり でしょう', 'will be cloudy'], ['雨[あめ] が 降[ふ]る でしょう', 'will rain']];
export const hereLine = p => (p.type === 'city' ? [`まもなく 、 ${marked(p)} に 入[はい]ります 。`, `We'll soon be in ${p.en}.`] : [`明日[あした] の ${marked(p)} は 、 ${SKY[p.in[0] % 3][0]} 。`, `It ${SKY[p.in[0] % 3][1]} in ${p.en} tomorrow.`]);
