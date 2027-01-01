// More at the konbini: everything people do there besides buying lunch.
import { G, K, X, run } from './daily-talk.js';
const welcome = async s => { s.weather(s.pick(['sun', 'evening', 'rain'])); await s.act('door'); await s.say('店員', 'いらっしゃいませ 。', 'Welcome.'); };
const BILLS = [['電気[でんき]', 'electricity', 3870], ['ガス', 'gas', 4120], ['水道[すいどう]', 'water', 2950], ['電話[でんわ]', 'phone', 2480]];
const JOBS = {
  async bill(s) {
    const [ja, en, sum] = s.vary('dk-bill', BILLS), late = s.chance(.3), [m, d] = s.pick([[2, 25], [5, 15], [9, 28], [11, 13]]), ask = s.pick(['due', 'sum']);
    await s.say('ミケ', `${ja} の 請求書[せいきゅうしょ]=:bill が 来[き]ました=来る 。`, `The ${en} bill has come.`);
    await s.readoff({ prompt: ask === 'due' ? 'When does it have to be paid by?' : 'How much do you have to pay?', kind: 'bill', k: 'bill', title: [`${ja} 料金[りょうきん] の お知[し]らせ`, `Your ${en} bill`], answer: ask, good: ask === 'due' ? '期限 is a deadline. You\'ll see it on bills, coupons and milk.' : '金額 is an amount of money.',
      rows: [{ v: 'no', ja: 'お客様[きゃくさま] 番号[ばんごう] 40271', en: 'Customer number' }, { v: 'use', ja: `ご利用[りよう] 期間[きかん] ${m - 1}月[がつ]`, en: 'Period of use' }, { v: 'sum', ja: `ご請求[せいきゅう] 金額[きんがく] ${sum}円[えん]`, en: 'Amount due' }, { v: 'due', ja: `お支払[しはら]い 期限[きげん] ${m}月[がつ]${d}日[にち]`, en: 'Pay by' }, { v: 'tel', ja: 'お問[と]い合[あ]わせ 電話番号[でんわばんごう] 0120', en: 'Phone number for questions' }] });
    await welcome(s); await s.act('counter');
    await run(s, [{ q: 'You put the bill on the counter.', o: [['これ 、 お願[ねが]いします 。', 'This, please.', G], ['支払[しはら]い を お願[ねが]いします 。', "I'd like to pay this, please.", G], ['これ を ください 。', "I'll take this, please.", X, 'ください asks for something to be given to you. The clerk already wishes you well with it.']] }]);
    if (late) {
      await run(s, [
        ['店員', '申[もう]し訳[わけ] ございません 。 こちら は 期限[きげん] が 過[す]ぎて いる ので 、 お取[と]り扱[あつか]い できません 。', "I'm very sorry. This is past its deadline, so we can't take it."],
        { q: 'Oh. What now?', o: [['どう すれば いい です か 。', 'What should I do?', G], ['すみません 、 気[き]づきません でした 。', "Sorry, I didn't notice.", G], ['じゃあ 、 捨[す]てます 。', "Then I'll throw it away.", X, 'Tempting. They\'d only send another one.']] },
        ['店員', 'こちら の 番号[ばんごう] に お問[と]い合[あ]わせ ください 。', 'Please contact them at this number.'],
      ]);
      await s.readoff({ prompt: 'Which line has what you need now?', kind: 'bill', k: 'bill', title: [`${ja} 料金[りょうきん] の お知[し]らせ`, `Your ${en} bill`], answer: 'tel', good: 'お問い合わせ is a polite word for getting in touch with a question. They send a new slip, and you pay that one.', rows: [{ v: 'no', ja: 'お客様[きゃくさま] 番号[ばんごう] 40271', en: 'Customer number' }, { v: 'due', ja: `お支払[しはら]い 期限[きげん] ${m}月[がつ]${d}日[にち]`, en: 'Pay by' }, { v: 'tel', ja: 'お問[と]い合[あ]わせ 電話番号[でんわばんごう] 0120', en: 'Phone number for questions' }] });
      await s.act('leave'); return 'late';
    }
    await run(s, [['店員', 'お支払[しはら]い は 現金[げんきん] のみ です が 、 よろしい です か 。', 'Bills can only be paid in cash. Is that all right?'],
      { q: 'You have enough cash.', o: [['はい 、 大丈夫[だいじょうぶ] です 。', "Yes, that's fine.", G], ['カード は 使[つか]えません か 。', "Can't I use a card?", G, 'Worth asking. Some shops take their own app for bills, but cash always works.', ['店員', '申[もう]し訳[わけ] ございません 。 現金[げんきん] だけ なん です 。', "I'm sorry, it's cash only."]], ['いいえ 、 元気[げんき] です 。', "No, I'm well.", X, '現金 is cash. 元気 is being well. They do sound close, and the clerk is glad to hear it.']] }]);
    await s.screen({ goal: 'The screen in front of you shows the same amount as your bill.', line: ['店員', '画面[がめん] の ボタン を 押[お]して ください 。', 'Please press the button on the screen.'], keys: [['確認[かくにん]', 'Confirm', 1], ['取[と]り消[け]し', 'Cancel', 2]], answer: 1 });
    await s.pay(sum, { only: 'cash' });
    await run(s, [['店員', 'こちら が お控[ひか]え です 。', "Here's your copy."],
      { q: 'You get a small slip with a stamp on it.', o: [['家[いえ] で 取[と]って おきます 。', "I'll keep it at home.", G, 'It\'s the proof that you paid. Keep it until the next bill comes.'], ['ここ で 捨[す]てます 。', "I'll throw it away here.", K, 'The clerk gently gives it back. It\'s the only proof that you paid.']] }]);
    await s.act('leave'); return 'bill';
  },
};
export const KONBINI = [{
  id: 'd-konbini', title: 'コンビニで 何[なに]を する ？', en: 'More than shopping: the konbini', place: 'Open all night, and it does nearly everything', scene: 'konbini', icon: '便', level: 1,
  endings: {
    bill: ['支払い、完了！', 'Bill paid', 'proud', 'The lights stay on for another month. Mike was worried about the heated blanket.'],
    late: ['期限切れ', 'Past the date', 'surprised', 'It happens to everyone. One short phone call, and a new slip is on its way.'],
  },
  async play(s) { return JOBS[await s.menu({ key: 'dk-menu', list: [{ v: 'bill', k: 'bill', ja: '電気代[でんきだい]を 払[はら]う', en: 'Pay a bill', level: 'N4' }] })](s); },
}];
