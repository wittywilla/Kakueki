// IC cards: a short first go for complete beginners, and the card counter for everything that can happen later. Same format as quests.js.
// Amounts and rules are typical ones, checked on operators' own pages on 1 January 2027. docs/LIFE.md lists the sources.
import { L, O, story } from './life-say.js';
import { PINS } from './life-art.js';
const ID = [
  { jp: 'はい 、 在留[ざいりゅう] カード です 。', en: 'Yes, my residence card.', v: 1, tone: 'good' },
  { jp: 'はい 、 パスポート です 。', en: 'Yes, my passport.', v: 1, tone: 'good' },
  { jp: 'はい 、 図書館[としょかん] カード です 。', en: 'Yes, my library card.', v: 0, tone: 'oops', note: 'They need something official with your photo or date of birth on it.' },
];

// A different first trip for each level. What the learner does is always the same: buy, load, tap in, tap out.
const first = {
  id: 'l-tap', title: 'はじめて の IC カード', en: 'Your first IC card', place: 'A quiet station, with plenty of time', scene: 'card', icon: '札', level: 1,
  levels: {
    NEW: L('One card, one beep in, one beep out. Mike does it with you.', 'カード を 一枚[いちまい] 買[か]って=買う 、 ミケ と 電車[でんしゃ] に 乗[の]ります=乗る 。'),
    N5: L('Buy a card at the counter, ride to the sea, and buy a cold tea with what\'s left.', 'カード を 買[か]って=買う 、 海[うみ] へ 行[い]きます=行く 。 お茶[ちゃ] も 買[か]います=買う 。'),
    N4: L('The little station at the other end has no gates. Nothing stops you, so you have to remember.', '改札[かいさつ] が ない 駅[えき] で 降[お]ります=降りる 。 忘[わす]れないで=忘れる ください 。'),
    N3: L('The gate shuts in front of you. Work out why, tell the staff, and get through.', '改札[かいさつ] が 閉[し]まって=閉まる しまいました=しまう 。 駅員[えきいん]さん に 説明[せつめい] しましょう=する 。'),
    N2: L('Your card is gone. Explain where you last had it, and get it stopped in time.', 'カード を なくしました=なくす 。 事情[じじょう]=:circumstances を 説明[せつめい] して=する 、 止[と]めて=止める もらいましょう=もらう 。'),
    N1: L('You tapped in one region and got out in another. Read the small print and sort it out politely.', '別[べつ] の 区域[くいき]=:area で 降[お]りて=降りる しまいました=しまう 。 規則[きそく] を 読[よ]み=読む 、 丁寧[ていねい] に 相談[そうだん] しましょう=する 。'),
  },
  endings: {
    trip: ['いってらっしゃい！', 'Tap in, tap out', 'cheer', 'One beep to get in and one to get out. The card worked out the fare by itself.', '入[はい]る とき に ピッ 、 出[で]る とき に ピッ 。 カード が 全部[ぜんぶ] して くれました=くれる 。'],
    drink: ['ピッでお茶', 'Tea with a tap', 'love', 'The card pays for more than trains. Mike would like to test this on every machine.', 'カード で お茶[ちゃ] も 買[か]えました=買える 。 冷[つめ]たくて=冷たい おいしい です 。'],
    halt: ['小さな駅', 'The station with no gates', 'proud', 'No gates and no staff, only a reader on a post. You found it.', '改札[かいさつ] は ありません でした が 、 機械[きかい] を 見[み]つけました=見つける 。'],
    forgot: ['タッチを忘れた', 'You forgot to tap out', 'oops', 'Your card thinks you\'re still travelling. Show it at a staffed station, and they\'ll sort it out.', 'カード は まだ 電車[でんしゃ] の 中[なか] だ と 思[おも]って=思う います 。 駅員[えきいん]さん に 見[み]せれば=見せる 、 大丈夫[だいじょうぶ] です 。'],
    short: ['チャージして、もう一度', 'Topped up and through', 'happy', 'The gate shut, you said what was wrong, and nobody behind you minded.', '残高[ざんだか] が 足[た]りません でした が 、 チャージ して 出[で]られました=出る 。'],
    stopped: ['間に合った！', 'Stopped in time', 'proud', 'Your name was on the card, so the money on it is safe. A new one is on its way.', '名前[なまえ] が 入[はい]って=入る いた ので 、 残高[ざんだか] は 無事[ぶじ] でした 。'],
    across: ['区域をまたいで', 'Across the line', 'proud', 'Two card areas, one puzzled gate and one very clear explanation. They thanked you for it.', '事情[じじょう]=:circumstances を 正確[せいかく] に 説明[せつめい] できました=できる 。 駅員[えきいん]さん に も 感謝[かんしゃ] されました=する 。'],
  },
  play: story({
    async NEW(s) {
      await s.say('ミケ', 'これ は カード です 。', 'This is a card.');
      await s.say('ミケ', '電車[でんしゃ] で 使[つか]います=使う 。', 'You use it on the train.');
      s.balance(0); await s.charge(); s.place('gate-in');
      await s.say('ミケ', 'ここ に ピッ 。 右[みぎ] です よ 。', "Beep it here. It's on your right.");
      await s.tapCard({ prompt: L('Hold your card to the reader, or press the button.', 'カード を タッチ しましょう=する 。'), fare: 0, after: ['どうぞ 。', 'Go ahead.'] });
      s.going('海[うみ]'); await s.act('train'); await s.act('ride'); await s.say('アナウンス', '次[つぎ] は 、 海[うみ] です 。', 'Next stop: the sea.');
      s.place('gate-out'); await s.signs({ prompt: L('You\'d like to leave the station. Which sign?', '出[で]る ところ は どちら です か 。'), signs: s.shuffle([['exit', '出口[でぐち]', 'Exit', 'out'], ['info', '入口[いりぐち]', 'Entrance', 'in']]), answer: 'out' });
      await s.tapCard({ prompt: L('Once more on the way out.', '出[で]る とき も タッチ しましょう=する 。'), fare: 190 }); return 'trip';
    },
    async N5(s) {
      await s.say('駅員', 'こんにちは 。', 'Hello.');
      await s.blank(L('You want one card.', 'カード を 買[か]いましょう=買う 。'), 'IC カード を ＿＿ ください 。', ['一枚[いちまい]', '一人[ひとり]', '一本[いっぽん]'], '一枚[いちまい]', L('One IC card, please.|Cards are flat, so they\'re counted with 枚. Machines sell them too, and most have an English button.', 'カード は 「 枚[まい] 」 で 数[かぞ]えます=数える 。'));
      await s.say('駅員', 'はい 。 預[あずか]り金[きん]=:deposit は 500円[えん] です 。', 'Certainly. The deposit is 500 yen.');
      await s.blank(L('You don\'t lose that money. What happens when you hand the card back?', 'カード を 返[かえ]す と 、 500円[えん] は どう なります=なる か 。'), 'カード を 返[かえ]す と 、 500円[えん] が ＿＿ 。', ['戻[もど]ります', '落[お]ちます', '歩[ある]きます'], '戻[もど]ります', L('When you return the card, the 500 yen comes back.|戻る is to go back to where it was.', '500円[えん] は あなた に 返[かえ]ります=返る 。'));
      s.balance(0); const put = await s.charge(), fare = s.pick([170, 190, 210]);
      s.place('gate-in'); await s.tapCard({ prompt: L('Now the gate. The reader is on your right.', '改札[かいさつ] です 。 機械[きかい] は 右[みぎ] に あります 。'), fare: 0, after: [`残高[ざんだか] ${put}円[えん]`, `${put} yen on the card`] });
      s.going('海[うみ]'); await s.act('train'); await s.act('ride'); await s.say('アナウンス', '次[つぎ] は 、 海[うみ] です 。 お出口[でぐち] は 右側[みぎがわ] です 。', 'Next stop: the sea. The doors open on the right.');
      s.place('gate-out'); await s.tapCard({ prompt: L('You\'re there. Tap once more to get out.', '着[つ]きました=着く 。 もう 一度[いちど] タッチ しましょう=する 。'), fare });
      await s.number({ prompt: L('How much was the train? Listen, then type it in.', '電車[でんしゃ] は いくら でした か 。'), line: ['ミケ', `電車[でんしゃ] は ${fare}円[えん] でした 。`, `The train was ${fare} yen.`], answer: fare });
      s.place('vending-room'); await s.say('ミケ', '喉[のど] が 渇[かわ]きました=渇く 。 カード で お茶[ちゃ] も 買[か]えます=買える よ 。', "I'm thirsty. You can buy tea with the card, too.");
      await s.screen({ goal: L('Buy the tea.', 'お茶[ちゃ] を 買[か]いましょう=買う 。'), line: ['アナウンス', '飲[の]み物[もの] を 選[えら]んで=選ぶ ください 。', 'Please choose a drink.'], keys: [['お茶[ちゃ]', 'Tea', 'tea'], ['お水[みず]', 'Water', 'water'], ['コーヒー', 'Coffee', 'coffee']], answer: 'tea', price: { tea: 160, water: 130, coffee: 150 } });
      await s.tapCard({ prompt: L('The machine has a reader as well.', '機械[きかい] に も カード を タッチ しましょう=する 。'), fare: 160 }); return 'drink';
    },
    async N4(s) {
      s.balance(s.pick([1200, 1680, 2340])); s.place('gate-in');
      await s.say('ミケ', '今日[きょう] は 、 小[ちい]さい 駅[えき] まで 行[い]きます=行く 。 駅員[えきいん]さん が いない そう です 。', "We're going to a tiny station today. Apparently there aren't any staff.");
      await s.tapCard({ prompt: L('In you go.', '改札[かいさつ] を 通[とお]りましょう=通る 。'), fare: 0 }); s.going('海[うみ]'); await s.act('train'); await s.act('ride');
      await s.say('車掌', '次[つぎ] の 駅[えき] で は 、 一番[いちばん] 前[まえ] の ドア だけ 開[あ]きます=開く 。', 'At the next station, only the front door will open.');
      await s.blank(L('You\'re in the last carriage. What do you have to do?', 'あなた は 一番[いちばん] 後[うし]ろ に います 。 どう します か 。'), '降[お]りる 前[まえ] に 、 前[まえ] の 車両[しゃりょう]=:carriage へ ＿＿ なりません 。', ['行[い]かなければ', '行[い]っては', '行[い]くと'], '行[い]かなければ', L('I have to go to the front carriage before getting off.|なければなりません is "must". ては なりません would mean you mustn\'t.', '「 なければ なりません 」 は 、 必[かなら]ず する と いう 意味[いみ] です 。'));
      s.place('halt-room'); await s.say('ミケ', 'あれ ？ 改札[かいさつ] が ありません=ある ね 。', "Oh? There aren't any gates.");
      const tap = await s.choose(L('There are no gates here, only two readers on posts.', '改札[かいさつ] は ありません が 、 機械[きかい] が 二[ふた]つ あります 。'), [O('あの 機械[きかい] に タッチ して から 出[で]ます=出る 。', "I'll tap on that machine and then leave.", 'good', 'Exactly. The machine is trusting you.', 'そう です 。 タッチ する と 、 運賃[うんちん] が 払[はら]えます=払える 。', true), O('だれ も いない から 、 このまま 行[い]きます=行く 。', "Nobody's here, so I'll just go.", 'oops', 'Nothing stops you, so it\'s easy to forget. Without the second tap, the card can\'t work out your fare.', 'タッチ しない と 、 カード は 運賃[うんちん] が 分[わ]かりません=分かる 。', false)]);
      if (!tap) {
        await s.say('ミケ', '次[つぎ] の 日[ひ] 、 カード が 使[つか]えません=使える でした 。 駅員[えきいん]さん に 話[はな]しましょう=話す 。', "The next day, the card didn't work. Let's talk to the staff."); s.place('card-room', 'tanuki');
        await s.choose(L('What do you tell them?', '何[なに] と 言[い]います=言う か 。'), [O('昨日[きのう] 、 出[で]る とき に タッチ する の を 忘[わす]れました=忘れる 。', 'Yesterday I forgot to tap when I left.', 'good', 'That\'s all they need. They ask where you got off and take the fare from the card.', '降[お]りた=降りる 駅[えき] を 聞[き]いて=聞く 、 すぐ 直[なお]して=直す くれました=くれる 。'), O('昨日[きのう] 、 カード を 忘[わす]れました=忘れる 。', 'Yesterday I forgot my card.', 'okay', 'They look at the card in your hand. 忘れるの is "forgetting to": タッチするのを忘れました.', 'カード は 手[て] に あります 。 「 タッチ する の を 忘[わす]れました=忘れる 」 と 言[い]いましょう=言う 。')]); return 'forgot';
      }
      await s.signs({ prompt: L('You\'re leaving the station. Which reader do you tap?', '駅[えき] を 出[で]ます=出る 。 どちら に タッチ します か 。'), signs: s.shuffle([['exit', '出場[しゅつじょう]', 'Leaving', 'out'], ['info', '入場[にゅうじょう]', 'Entering', 'in']]), answer: 'out' });
      await s.stroll(PINS['halt-room'].out); await s.tapCard({ prompt: L('Tap out.', '「 出場[しゅつじょう] 」 に タッチ しましょう=する 。'), fare: 240 }); return 'halt';
    },
    async N3(s) {
      const [have, fare] = s.pick([[120, 190], [90, 210], [140, 180]]), short = fare - have; s.balance(have); s.place('gate-out');
      await s.say('アナウンス', 'IC カード を ご利用[りよう] の お客様[きゃくさま] は 、 残高[ざんだか] を お確[たし]かめ ください 。', 'If you\'re using an IC card, please check your balance.');
      await s.tapCard({ prompt: L('You\'ve arrived. Time to go out.', '着[つ]きました=着く 。 外[そと] へ 出[で]ましょう=出る 。'), fare, after: ['残高[ざんだか] が 足[た]りません=足りる 。', "There isn't enough on the card."], ok: false });
      await s.choose(L('The gate has closed. What do you say to the staff?', '改札[かいさつ] が 閉[し]まりました=閉まる 。 駅員[えきいん]さん に 何[なに] と 言[い]います=言う か 。'), [O('すみません 、 残高[ざんだか] が 足[た]りなくて=足りる 出[で]られない=出る ん です が 。', "Excuse me, there isn't enough on my card, and I can't get out.", 'good', 'You said what\'s wrong and left the rest to them. The unfinished が is a polite way to ask for help.', '理由[りゆう] を 言[い]って=言う 、 「 が 」 で 終[お]わる と 、 丁寧[ていねい] に 聞[き]こえます=聞こえる 。'), O('すみません 、 出[で]たく ない ん です が 。', "Excuse me, I don't want to go out.", 'oops', 'They offer you a bench. 出られない is "can\'t get out". 出たくない is "don\'t want to".', '「 出[で]たく ない 」 は 、 気持[きも]ち の 話[はなし] です 。 できない とき は 「 出[で]られない=出る 」 です 。'), O('この 改札[かいさつ] 、 壊[こわ]れて=壊れる います よ 。', 'This gate is broken.', 'okay', 'They check it kindly. The screen did say 残高, the balance.', '画面[がめん]=:screen に 「 残高[ざんだか] 」 と 出[で]て=出る います ね 。')]);
      await s.number({ prompt: L('How many yen are missing? Type it in.', 'いくら 足[た]りません=足りる か 。'), line: ['駅員', `運賃[うんちん] が ${fare}円[えん] で 、 残高[ざんだか] が ${have}円[えん] です から 、 差額[さがく]=:the difference を チャージ して いただけます=いただける か 。`, `The fare is ${fare} yen and you have ${have}, so could you top up the ${short} yen difference?`], answer: short });
      await s.charge(); s.place('gate-out'); await s.tapCard({ prompt: L('Try the gate again.', 'もう 一度[いちど] タッチ しましょう=する 。'), fare });
      await s.blank(L('A friend asks why you\'re late.', '友達[ともだち] に 、 遅[おく]れた=遅れる 理由[りゆう] を 話[はな]します=話す 。'), 'チャージ する の を 忘[わす]れて=忘れる 、 改札[かいさつ] で ＿＿ ちゃった 。', ['止[と]められ', '止[と]まらせ', '止[と]めさせ'], '止[と]められ', L('I forgot to top up and got stopped at the gate.|The gate stopped you, so it\'s the passive, and ちゃった adds "oh dear".', '「 止[と]められる=止める 」 は 受[う]け身[み] です 。 困[こま]った=困る 気持[きも]ち が 出[で]ます=出る 。')); return 'short';
    },
    async N2(s) {
      s.place('card-room', 'tanuki'); await s.say('駅員', 'どう なさいました=なさる か 。', "What's the matter?");
      const [p, pEn] = s.pick([['電車[でんしゃ] の 中[なか]', 'on the train'], ['駅[えき] の トイレ', 'in the station toilets'], ['バス の 中[なか]', 'on the bus']]);
      await s.choose(L(`You had your card this morning, ${pEn}. Now it isn't in your pocket. Explain.`, `今朝[けさ] 、 ${p} で は ありました=ある が 、 今[いま] は ありません=ある 。 説明[せつめい] しましょう=する 。`), [O(`IC カード を なくして しまいました=しまう 。 今朝[けさ] 、 ${p} で 使[つか]った=使う の が 最後[さいご] だ と 思[おも]います=思う 。`, `I've lost my IC card. I think the last time I used it was this morning, ${pEn}.`, 'good', 'When, where and what, in two sentences. The form half fills itself in.', 'いつ 、 どこ で 、 何[なに] を 。 必要[ひつよう] な こと が 全部[ぜんぶ] 入[はい]って=入る います 。'), O('カード が ない ん です けど 、 どう なって いる ん です か 。', "My card's gone. What's going on here?", 'okay', 'It sounds as though they took it. Say なくしてしまいました first.', '相手[あいて] の せい に 聞[き]こえます=聞こえる 。 まず 「 なくして しまいました=しまう 」 と 言[い]いましょう=言う 。')]);
      await s.say('駅員', '記名[きめい]=:with your name on it の もの でしたら 、 利用[りよう] 停止[ていし]=:stopping の 手続[てつづ]き が できます=できる 。', 'If it has your name on it, we can go through the steps to stop it.');
      await s.form({ prompt: L('Fill in the lost card form.', '用紙[ようし] に 記入[きにゅう] しましょう=する 。'), facts: [L('Your name is on the card', 'カード に 名前[なまえ] が 入[はい]って=入る います 。'), L(`You last had it this morning, ${pEn}`, `最後[さいご] に 使[つか]った=使う の は 今朝[けさ] 、 ${p} です 。`)], rows: [['カード の 種類[しゅるい]', 'Type of card', ['記名[きめい]', '無記名[むきめい]'], '記名[きめい]'], ['なくした 日[ひ]', 'Day you lost it', ['今日[きょう]', '昨日[きのう]', '先週[せんしゅう]'], '今日[きょう]'], ['なくした 場所[ばしょ]', 'Where you lost it', ['電車[でんしゃ] の 中[なか]', '駅[えき] の トイレ', 'バス の 中[なか]'], p]] });
      await s.say('駅員', '停止[ていし]=:stopping の 手続[てつづ]き が 済[す]みました=済む ので 、 他[ほか] の 方[かた] が 使[つか]う こと は できません=できる 。', "It's been stopped, so nobody else can use it.");
      await s.blank(L('What about the money that was on it?', '残高[ざんだか] は どう なります=なる か 。'), '残高[ざんだか] は 新[あたら]しい カード に ＿＿ 。', ['引[ひ]き継[つ]がれます', '引[ひ]き返[かえ]されます', '引[ひ]っ越[こ]されます'], '引[ひ]き継[つ]がれます', L('The balance is carried over to the new card.|引き継ぐ is to take over or carry on. There\'s a fee for the new card, and a new deposit.', '「 引[ひ]き継[つ]ぐ 」 は 、 そのまま 受[う]け取[と]って=受け取る 続[つづ]ける こと です 。'));
      await s.choose(L('They\'ve been very kind.', '最後[さいご] に 一言[ひとこと] 。'), [O('お手数[てすう]を おかけしました=かける 。 助[たす]かりました=助かる 。', "Sorry for the trouble. That's a great help.", 'good', 'お手数をおかけしました thanks someone for going to trouble for you.', '手間[てま]=:trouble を かけた=かける とき の 、 丁寧[ていねい] な お礼[れい] です 。'), O('ご苦労[くろう]さま でした 。', 'Good work today.', 'okay', 'It\'s what a boss says to staff, so it can sound as if you\'re above them.', '目上[めうえ]=:someone senior から 言[い]う 言葉[ことば] なので 、 避[さ]けた=避ける ほう が いい です 。')]); return 'stopped';
    },
    async N1(s) {
      s.balance(1860); s.place('gate-out'); await s.tapCard({ prompt: L('Two hours on a slow train, all on one card. Time to get out.', '各駅停車[かくえきていしゃ] で 二時間[にじかん] 。 やっと 着[つ]きました=着く 。'), ok: false, after: ['係員[かかりいん] の いる 改札[かいさつ] へ お回[まわ]り ください 。', 'Please go to the gate with staff.'] });
      await s.paper({ prompt: L('There\'s a notice beside the gate. What went wrong?', '改札[かいさつ] の 横[よこ] の お知[し]らせ です 。 何[なに] が 問題[もんだい] です か 。'), title: ['IC カード の ご利用[りよう] エリア に ついて', 'About IC card areas'], lines: [['エリア を またがる=:to straddle or to cross over ご利用[りよう] は できません=できる 。', 'Cards can\'t be used for a journey from one area into another.'], ['エリア 内[ない] で も 、 一部[いちぶ] の 駅[えき] で は ご利用[りよう] いただけない=いただける 場合[ばあい] が ございます=ござる 。', 'Even within an area, some stations may not accept them.'], ['あらかじめ 乗車券[じょうしゃけん] を お買[か]い求[もと]め ください 。', 'Please buy a ticket in advance.']], options: [['乗[の]った 駅[えき] と 降[お]りた 駅[えき] の エリア が 違[ちが]う 。', 'You got on in one area and off in another.', 'area'], ['残高[ざんだか] が 足[た]りない 。', "There isn't enough on the card.", 'low'], ['カード の 有効[ゆうこう] 期限[きげん]=:expiry date が 切[き]れて いる 。', 'The card has expired.', 'old']], answer: 'area', note: L('またがる is to straddle. The card works in both areas, but not for one trip between them.', '「 またがる 」 は 、 二[ふた]つ の もの に 渡[わた]る こと です 。 両方[りょうほう] で 使[つか]えて=使える も 、 続[つづ]けて は 使[つか]えません=使える 。') });
      await s.choose(L('You\'re at the staffed gate. It was your mistake. How do you begin?', '駅員[えきいん]さん の 前[まえ] です 。 自分[じぶん] の 間違[まちが]い でした 。 どう 切[き]り出[だ]します=切り出す か 。'), [O('恐[おそ]れ入[い]ります=恐れ入る 。 エリア を またがって 乗[の]って しまった よう な の です が 、 精算[せいさん]=:fare adjustment を お願[ねが]い できます=できる でしょう か 。', "Excuse me. I seem to have ridden from one area into another. Could I settle the fare, please?", 'good', 'You named the problem, owned it gently with ようなのですが, and asked for the right thing.', '状況[じょうきょう] を 伝[つた]え=伝える 、 「 よう な の です が 」 で 柔[やわ]らかく=柔らかい し 、 頼[たの]む こと が はっきり して います 。'), O('ここ で も 使[つか]える と 書[か]いて ありました=ある けど 。', 'But it said I could use it here.', 'okay', 'True of the station, not of the trip. It starts an argument you\'d lose.', '駅[えき] で は 使[つか]えます=使える が 、 この 乗[の]り方[かた] で は 使[つか]えません=使える 。 言[い]い争[あらそ]い に なって しまいます=しまう 。'), O('うっかり して おりまして 、 ご迷惑[めいわく] を おかけします=かける 。 どう すれば よろしい でしょう か 。', "That was careless of me, and I'm sorry for the trouble. What should I do?", 'good', 'A full apology and an open question. They take it from there.', 'お詫[わ]び と 質問[しつもん] が 一緒[いっしょ] に なって いて 、 相手[あいて] も 動[うご]きやすい です 。')]);
      await s.say('駅員', '恐[おそ]れ入[い]ります=恐れ入る が 、 ご乗車[じょうしゃ] 分[ぶん] の 運賃[うんちん] を 現金[げんきん] で 頂戴[ちょうだい] し 、 カード の 入場[にゅうじょう] 記録[きろく] は 後[のち]ほど 取[と]り消[け]し と いう 形[かたち] に なります=なる 。', "I'm afraid we'll take the fare for your journey in cash, and the entry record on the card will be cancelled later.");
      await s.blank(L('Check that you\'ve understood: until the record is cancelled, what about the card?', '記録[きろく] が 消[き]える まで 、 カード は どう なります=なる か 。'), '取[と]り消[け]し が 済[す]む まで は 、 この カード は ＿＿ と いう こと です ね 。', ['使[つか]えない', '使[つか]わせない', '使[つか]いきれない'], '使[つか]えない', L('So I can\'t use this card until that\'s been done, is that right?|ということですね checks what you\'ve heard. 使いきれない would be "too much to use up".', '「 と いう こと です ね 」 は 、 理解[りかい] を 確認[かくにん] する 言[い]い方[かた] です 。'));
      await s.coins(1340, L('The fare was 1,340 yen. Pay in cash.', '運賃[うんちん] は 1340円[えん] です 。 現金[げんきん] で 払[はら]いましょう=払う 。')); return 'across';
    },
  }),
};

const counter = {
  id: 'l-card', title: 'IC カード の 窓口[まどぐち]', en: 'The card counter', place: 'The station counter, where cards get fixed', scene: 'card', icon: '窓', level: 2,
  endings: {
    topped: ['チャージ完了', 'Topped up and through', 'happy', 'The gate shut, you found the machine, and nobody behind you minded.'],
    stopped: ['カードを止めた', 'Stopped in time', 'proud', 'Your name was on the card, so the money on it is safe. A new one is on its way.'],
    luck: ['届いていた！', 'Somebody handed it in', 'love', 'It had no name on it, so it couldn\'t be stopped. A stranger brought it back anyway.'],
    refund: ['払い戻し', 'Goodbye, little card', 'happy', 'You got back the deposit and the balance, less the fee.'],
    spent: ['使い切った', 'Down to the last yen', 'cheer', 'You spent the balance first, so there was nothing to take a fee from.'],
    family: ['一人一枚', 'One card each', 'love', 'Two beeps, one high and one low. They insisted on tapping by themselves.'],
    locker: ['カードが鍵', 'Your card is the key', 'proud', 'No coins and no little key to lose. Don\'t lend anyone that card today.'],
    cash: ['現金の町', 'A town that takes coins', 'surprised', 'The card stayed in your pocket all day. The bus driver waved at you twice.'],
    phone: ['電池切れ', 'The battery ran out', 'oops', 'Your ticket was inside a phone that had gone to sleep. The staff have seen it all before.'],
  },
  async play(s) {
    const job = ['low', 'lost', 'refund', 'family', 'locker', 'away', 'battery'].includes(s.theme) ? s.theme : s.vary('life-card', ['low', 'lost', 'refund', 'family', 'locker', 'away', 'battery', 'lost', 'refund']);
    if (job === 'low') {
      const [have, fare] = s.pick([[120, 190], [90, 210], [140, 180]]), short = fare - have; s.balance(have); s.place('gate-out');
      await s.tapCard({ prompt: `You've arrived. There are ${have} yen on your card, and the fare is ${fare} yen.`, after: ['残高[ざんだか] が 足[た]りません 。', "There isn't enough on the card."], ok: false });
      await s.choose('The gate has closed. What do you say to the staff?', [{ jp: 'すみません 、 残高[ざんだか] が 足[た]りません=足りる 。', en: "Excuse me, there isn't enough on my card.", v: 1, tone: 'good' }, { jp: 'すみません 、 出[で]られません=出る 。', en: "Excuse me, I can't get out.", v: 1, tone: 'good' }, { jp: 'すみません 、 出[で]ません=出る 。', en: "Excuse me, I won't go out.", v: 0, tone: 'oops', note: '出られません is "I can\'t get out". 出ません says you don\'t want to, and they look a little worried.' }]);
      await s.number({ prompt: 'How many yen are missing? Type it in.', line: ['駅員', `あと ${short}円[えん] 足[た]りません=足りる 。`, `You're ${short} yen short.`], answer: short });
      await s.say('駅員', 'あちら の 機械[きかい] で チャージ できます=できる よ 。', 'You can top up at the machine over there.'); await s.charge(); s.place('gate-out');
      await s.tapCard({ prompt: 'Try the gate again.', fare }); return 'topped';
    }
    if (job === 'lost') {
      const named = s.vary('life-named', [true, false]); await s.say('駅員', 'どう しました か 。', "What's the matter?");
      await s.blank('You can\'t find your card.', 'IC カード を ＿＿ 。', ['なくしました', '使[つか]いました', '作[つく]りました'], 'なくしました', 'I\'ve lost my IC card.|Say it soon. The sooner a card is stopped, the better.');
      await s.say('駅員', 'お名前[なまえ] が 入[はい]って いる カード です か 。', 'Is it a card with your name on it?');
      if (named) {
        await s.blank('Yes, it has your name on it.', 'はい 、 ＿＿ の カード です 。', ['記名[きめい]', '無記名[むきめい]', '有名[ゆうめい]'], '記名[きめい]', 'Yes, it\'s a registered card.|記名 has your name on it. 無 means without, so 無記名 has none. 有名 is famous.');
        const [w, wEn] = s.pick([['今朝[けさ]', 'this morning'], ['昨日[きのう]', 'yesterday']]), [p, pEn] = s.pick([['電車[でんしゃ] の 中[なか]', 'on the train'], ['駅[えき] の トイレ', 'in the station toilets'], ['バス の 中[なか]', 'on the bus']]);
        await s.form({ prompt: 'Fill in the lost card form.', facts: ['Your name is on the card', `You last had it ${wEn}, ${pEn}`], rows: [['カード の 種類[しゅるい]', 'Type of card', ['記名[きめい]', '無記名[むきめい]'], '記名[きめい]'], ['なくした 日[ひ]', 'Day you lost it', ['今日[きょう]', '昨日[きのう]', '先週[せんしゅう]'], w === '今朝[けさ]' ? '今日[きょう]' : w], ['なくした 場所[ばしょ]', 'Where you lost it', ['電車[でんしゃ] の 中[なか]', '駅[えき] の トイレ', 'バス の 中[なか]'], p]] });
        await s.say('駅員', '本人[ほんにん] 確認[かくにん]=:checking who you are が できる もの は あります か 。', 'Do you have anything that shows who you are?'); await s.choose('What do you show?', ID);
        await s.say('駅員', 'カード を 止[と]めました=止める 。 もう 誰[だれ] も 使[つか]えません=使える 。', "I've stopped the card. Nobody can use it now.");
        await s.blank('What about the money that was on it?', '残高[ざんだか] は 、 新[あたら]しい カード に ＿＿ 。', ['移[うつ]ります', '消[き]えます', '足[た]ります'], '移[うつ]ります', 'The balance moves to the new card.|There\'s a fee for the new card, and a new deposit.'); return 'stopped';
      }
      await s.blank('It\'s a plain one that you bought from a machine.', 'いいえ 、 名前[なまえ] は ＿＿ 。', ['入[はい]って いません', '知[し]りません', '読[よ]めません'], '入[はい]って いません', "No, my name isn't on it.");
      await s.say('駅員', 'すみません 。 名前[なまえ] が ない カード は 止[と]められません=止める 。', "I'm sorry. A card without a name can't be stopped."); await s.say('駅員', '落[お]とし物[もの] を 調[しら]べて みます=みる ね 。 … あ 、 ありました よ ！', "I'll check the lost property. Oh, here it is!");
      await s.choose('What do you say?', [{ jp: 'よかった ！ ありがとうございます 。', en: 'What a relief! Thank you.', v: 1, tone: 'good' }, { jp: '名前[なまえ] を 入[い]れて もらえます か 。', en: 'Could you put my name on it?', v: 1, tone: 'good', note: 'Good thinking. A card with your name on it can be stopped and replaced.' }, { jp: 'いくら です か 。', en: 'How much is it?', v: 0, tone: 'oops', note: "It's yours already." }]); return 'luck';
    }
    if (job === 'refund') {
      const [have, back, wrong] = s.pick([[720, 1000, 1440], [420, 700, 1140], [1220, 1500, 1940]]); s.balance(have);
      await s.blank('You\'re leaving Japan, and you don\'t need the card any more.', 'この カード を ＿＿ です 。', ['返[かえ]したい', '借[か]りたい', '直[なお]したい'], '返[かえ]したい', "I'd like to return this card.|The word on the sign is 払い戻し, a refund. Cards usually have to go back to a company in the same area.");
      await s.say('駅員', `残高[ざんだか] が ${have}円[えん] あります=ある 。 手数料[てすうりょう]=:fee が 220円[えん] かかります=かかる 。`, `There are ${have} yen left. There's a fee of 220 yen.`);
      const spend = await s.choose('The fee comes out of what\'s left on the card.', [{ jp: 'はい 、 お願[ねが]いします 。', en: 'Yes, please go ahead.', v: false, tone: 'good' }, { jp: '先[さき] に 買[か]い物[もの] を して 、 また 来[き]ます=来る 。', en: "I'll do some shopping first and come back.", v: true, tone: 'good', note: 'If nothing\'s left on the card, there\'s usually nothing to take a fee from.' }]);
      if (spend) { await s.tapCard({ prompt: 'You buy snacks for the flight, and pay with the card.', fare: have }); await s.say('駅員', 'では 、 預[あずか]り金[きん]=:deposit の 500円[えん] です 。', "Here's your 500 yen deposit, then."); return 'spent'; }
      await s.blank(`Balance ${have}, fee 220, deposit 500. How much comes back?`, '全部[ぜんぶ] で ＿＿ 戻[もど]ります 。', [`${back}円[えん]`, '500円[えん]', `${wrong}円[えん]`], `${back}円[えん]`, `You get ${back} yen back in all.|${have} − 220 + 500 = ${back}. The deposit always comes back with the card.`); return 'refund';
    }
    if (job === 'family') {
      await s.say('ミケ', '今日[きょう] は 子供[こども] と 一緒[いっしょ] です 。', "There's a child with us today."); s.place('gate-in'); await s.tapCard({ prompt: 'You tap in, then try to tap the same card for the child.', after: ['この カード は 使[つか]えません 。', "This card can't be used."], ok: false });
      await s.say('駅員', 'カード は 、 一人[ひとり] 一枚[いちまい] 必要[ひつよう] です 。', 'Each person needs their own card.');
      await s.choose('The child is six. What do you ask for?', [{ jp: '子供[こども] の カード を 作[つく]りたい です 。', en: "I'd like to get a child's card.", v: 1, tone: 'good', note: 'A child\'s card takes the child fare by itself.' }, { jp: '子供[こども] の 切符[きっぷ] を 一枚[いちまい] ください 。', en: "One child's ticket, please.", v: 1, tone: 'good', note: 'That works as well. They tell you about the child\'s card, too.' }, { jp: '子供[こども] を 一枚[いちまい] ください 。', en: 'One child, please.', v: 0, tone: 'oops', note: 'You left out the word for card. The child finds this very funny.' }]);
      await s.say('駅員', 'お子[こ]さん の 生年月日[せいねんがっぴ]=:date of birth が わかる もの は あります か 。', "Do you have something with the child's date of birth on it?");
      await s.choose('What do you show?', [{ jp: 'はい 、 子供[こども] の パスポート です 。', en: "Yes, the child's passport.", v: 1, tone: 'good' }, { jp: 'はい 、 写真[しゃしん] です 。', en: 'Yes, a photo.', v: 0, tone: 'oops', note: 'Very sweet, but they need something official with the date on it.' }]);
      await s.tapCard({ prompt: 'Two cards, two beeps.', after: ['どうぞ 。', 'Please go through.'] }); return 'family';
    }
    if (job === 'locker') {
      s.place('locker-room'); await s.say('ミケ', '荷物[にもつ] が 重[おも]い です 。 ロッカー に 入[い]れましょう=入れる 。', "This bag is heavy. Let's put it in a locker.");
      await s.signs({ prompt: 'Which locker can you use?', signs: s.shuffle([['info', '空[あ]き', 'Free', 'free'], ['exit', '使用中[しようちゅう]', 'In use', 'used'], ['exit', '故障中[こしょうちゅう]', 'Out of order', 'broken']]), answer: 'free' });
      const keys = [['預[あず]ける', 'Leave luggage', 'in'], ['取[と]り出[だ]す', 'Collect luggage', 'out'], ['やめる', 'Cancel', 'x']]; await s.screen({ goal: 'Your bag is inside, and the door is shut.', line: ['アナウンス', 'ボタン を 押[お]して ください 。', 'Please press a button.'], keys, answer: 'in' });
      await s.tapCard({ prompt: 'Pay with your card.', fare: 500, after: ['500円[えん] です 。 カード が 鍵[かぎ] に なります 。', "That's 500 yen. Your card is now the key."] }); await s.say('ミケ', '三時間[さんじかん] 歩[ある]きました=歩く 。 荷物[にもつ] を 取[と]りましょう=取る 。', "We've walked for three hours. Let's get the bag.");
      await s.blank('Which card opens it?', '＿＿ カード で 開[あ]けます=開ける 。', ['同[おな]じ', '違[ちが]う', '古[ふる]い'], '同[おな]じ', 'I open it with the same card.|Many lockers like this print a slip as well. Keep it until you\'ve got your bag.');
      await s.screen({ goal: 'You want your bag back.', line: ['アナウンス', 'ボタン を 押[お]して ください 。', 'Please press a button.'], keys, answer: 'out' }); await s.tapCard({ prompt: 'Same card as before.', after: ['ドア が 開[あ]きました 。', 'The door is open.'] }); return 'locker';
    }
    if (job === 'away') {
      s.place('busstop-room'); await s.say('ミケ', '山[やま] の 町[まち] に 来[き]ました=来る 。 ここ で バス に 乗[の]ります=乗る 。', "We've come to a town in the mountains. We take the bus from here.");
      await s.paper({ prompt: 'There\'s a notice at the stop. How can you pay?', title: ['お知[し]らせ', 'Notice'], lines: [['この バス で は 、 IC カード は 使[つか]えません 。', "You can't use IC cards on this bus."], ['現金[げんきん] で お支払[しはら]い ください 。', 'Please pay in cash.']], options: [['現金[げんきん]', 'Cash', 'cash'], ['IC カード', 'IC card', 'ic'], ['何[なに] も 要[い]りません', "You don't need anything", 'free']], answer: 'cash', note: 'Most cities take the same cards, but not every area does. Some buses take bank cards instead.' });
      await s.blank('You only have a 1,000-yen note. Ask the driver.', '両替[りょうがえ]=:changing money は ＿＿ か 。', ['できます', 'わかります', '要[い]ります'], 'できます', 'Can I get change?|Many buses have a machine by the driver that changes notes into coins. Do it before your stop.');
      await s.coins(s.pick([230, 280, 340]), 'Put the exact fare in the box.', { label: 'Pay and get off' }); await s.choose('You\'re getting off. What do you say to the driver?', [{ jp: 'ありがとうございました 。', en: 'Thank you.', v: 1, tone: 'good', note: 'Lots of people say it as they get off.' }, { jp: 'いってきます 。', en: "I'm off.", v: 0, tone: 'okay', note: 'You say that when you leave home. The driver says いってらっしゃい anyway.' }]); return 'cash';
    }
    await s.say('ミケ', '今日[きょう] は スマホ の カード で 乗[の]ります=乗る 。', "Today I'm using the card on my phone."); await s.act('exit'); await s.say('ミケ', 'あ 、 スマホ が 動[うご]きません=動く 。', "Oh, my phone isn't working.");
    await s.say('駅員', 'どう しました か 。', "What's the matter?"); await s.blank('Your battery has run out.', 'スマホ の 電池[でんち]=:battery が ＿＿ 。', ['切[き]れました', '切[き]りました', '着[き]ました'], '切[き]れました', "My phone's battery has died.|切れる is to run out. 切る is to cut something yourself.");
    await s.say('駅員', 'どこ から 乗[の]りました=乗る か 。', 'Where did you get on?'); const [p, en] = s.pick([['東京[とうきょう]', 'Tokyo'], ['新宿[しんじゅく]', 'Shinjuku'], ['横浜[よこはま]', 'Yokohama']]); await s.blank(`You got on at ${en}.`, `${p} ＿＿ 乗[の]りました=乗る 。`, ['から', 'まで', 'より'], 'から', `I got on at ${en}.|から is from, まで is as far as.`);
    await s.pay(s.pick([190, 210, 480]), { who: '駅員', only: 'cash' }); await s.say('駅員', '次[つぎ] に 使[つか]う 前[まえ] に 、 窓口[まどぐち] で 見[み]せて ください 。', 'Before you use it again, please show it at the counter.');
    await s.choose('The card still thinks you\'re inside the station.', [{ jp: 'わかりました=分かる 。 すみません でした 。', en: "I understand. Sorry about that.", v: 1, tone: 'good' }, { jp: 'はい 、 先[さき] に 充電[じゅうでん]=:charging (a battery) します=する 。', en: "Yes. I'll charge my phone first.", v: 1, tone: 'good', note: '充電 is for batteries. チャージ is for money.' }, { jp: 'はい 、 先[さき] に チャージ します=する 。', en: "Yes. I'll top up first.", v: 0, tone: 'okay', note: 'In Japanese, チャージ is for money on a card. For a battery, say 充電します.' }]); return 'phone';
  },
};
export const CARD_QUESTS = [first, counter];
export const CARD_TRIPS = { 'N5-01': ['l-tap', 'first', 'Get your first IC card'], 'EK-07': ['l-card', 'low', 'Get out when your card is low'] };
