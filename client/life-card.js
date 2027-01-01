// IC cards: a short first go for complete beginners, and the card counter for everything that can happen later. Same format as quests.js.
// Amounts and rules are typical ones, checked on operators' own pages on 1 January 2027. docs/LIFE.md lists the sources.
const ID = [
  { jp: 'はい 、 在留[ざいりゅう] カード です 。', en: 'Yes, my residence card.', v: 1, tone: 'good' },
  { jp: 'はい 、 パスポート です 。', en: 'Yes, my passport.', v: 1, tone: 'good' },
  { jp: 'はい 、 図書館[としょかん] カード です 。', en: 'Yes, my library card.', v: 0, tone: 'oops', note: 'They need something official with your photo or date of birth on it.' },
];
const HOLD = ['カード を タッチ して ください 。', 'Please tap your card.'];
const left = n => [`残高[ざんだか] ${n}円[えん]`, `${n} yen left`];

const first = {
  id: 'l-tap', title: 'はじめて の IC カード', en: 'Your first IC card', place: 'A quiet station, with plenty of time', scene: 'card', icon: '札', level: 1,
  endings: {
    trip: ['いってらっしゃい！', 'Tap in, tap out', 'cheer', 'One beep to get in and one to get out. The card worked out the fare by itself.'],
    halt: ['小さな駅', 'The station with no gates', 'proud', 'No gates and no staff, only a reader on a post. You found it.'],
    forgot: ['タッチを忘れた', 'You forgot to tap out', 'oops', 'Your card thinks you\'re still travelling. Show it at a staffed station, and they\'ll sort it out.'],
    drink: ['ピッでお茶', 'Tea with a tap', 'love', 'The card pays for more than trains. Mike would like to test this on every machine.'],
  },
  async play(s) {
    await s.say('ミケ', 'これ は IC カード です 。 電車[でんしゃ] や バス で 使[つか]います=使う 。', 'This is an IC card. You use it on trains and buses.');
    await s.say('駅員', 'こんにちは 。', 'Hello.');
    await s.blank('You want one card.', 'IC カード を ＿＿ ください 。', ['一枚[いちまい]', '一人[ひとり]', '一本[いっぽん]'], '一枚[いちまい]', 'One IC card, please.|Cards are flat, so they\'re counted with 枚. Machines sell them too, and most have an English button.');
    await s.say('駅員', 'はい 。 預[あずか]り金[きん]=:deposit は 500円[えん] です 。', 'Certainly. The deposit is 500 yen.');
    await s.blank('You don\'t lose that money. What happens when you hand the card back?', 'カード を 返[かえ]す と 、 500円[えん] が ＿＿ 。', ['戻[もど]ります', '落[お]ちます', '歩[ある]きます'], '戻[もど]ります', 'When you return the card, the 500 yen comes back.|戻る is to go back to where it was.');
    await s.say('ミケ', 'カード に お金[かね] を 入[い]れましょう=入れる 。', "Let's put some money on the card.");
    const n = await s.charge() || 1000, fare = s.pick([170, 190, 210]);
    s.place('station-gate'); await s.tap({ prompt: 'Now the gate. Hold your card to the reader, or press the button.', idle: HOLD, after: left(n) });
    const how = s.vary('life-first', ['trip', 'halt', 'drink']); s.going('海[うみ]'); await s.act('train'); await s.act('ride');
    await s.say('アナウンス', '次[つぎ] は 、 海[うみ] です 。', 'Next stop: the sea.');
    if (how === 'halt') {
      s.place('halt-room'); await s.say('ミケ', 'あれ ？ 改札[かいさつ] が ありません=ある 。', "Oh? There aren't any gates.");
      const tap = await s.choose('There are no gates here, only two readers on posts.', [
        { jp: 'あの 機械[きかい] に タッチ します=する 。', en: "I'll tap on that machine.", v: true, tone: 'good' },
        { jp: 'このまま 海[うみ] へ 行[い]きます=行く 。', en: "I'll go straight to the sea.", v: false, tone: 'oops', note: 'Nothing stops you, so it\'s easy to forget. Without the second tap, the card can\'t work out your fare.' },
      ]);
      if (!tap) return 'forgot';
      await s.signs({ prompt: 'You\'re leaving the station. Which reader do you tap?', signs: s.shuffle([['exit', '出場[しゅつじょう]', 'Leaving', 'out'], ['info', '入場[にゅうじょう]', 'Entering', 'in']]), answer: 'out' });
      await s.tap({ prompt: 'Tap out.', idle: HOLD, after: left(n - fare) }); return 'halt';
    }
    await s.act('exit'); await s.tap({ prompt: 'You\'re there. Tap once more to get out.', idle: HOLD, after: left(n - fare) });
    await s.say('ミケ', `電車[でんしゃ] は ${fare}円[えん] でした 。`, `The train was ${fare} yen.`);
    if (how === 'trip') return 'trip';
    s.place('vending-room'); await s.say('ミケ', '喉[のど] が 渇[かわ]きました=渇く 。 カード で お茶[ちゃ] も 買[か]えます=買う よ 。', "I'm thirsty. You can buy tea with the card, too.");
    await s.screen({ goal: 'Buy the tea.', line: ['アナウンス', '飲[の]み物[もの] を 選[えら]んで ください 。', 'Please choose a drink.'], keys: [['お茶[ちゃ]', 'Tea', 'tea'], ['お水[みず]', 'Water', 'water'], ['コーヒー', 'Coffee', 'coffee']], answer: 'tea', price: { tea: 160, water: 130, coffee: 150 } });
    await s.tap({ prompt: 'The machine has a reader as well.', idle: HOLD, after: left(n - fare - 160) }); return 'drink';
  },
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
      const [have, fare] = s.pick([[120, 190], [90, 210], [140, 180]]), short = fare - have; await s.act('exit');
      await s.tap({ prompt: `You've arrived. There are ${have} yen on your card, and the fare is ${fare} yen.`, idle: HOLD, after: ['残高[ざんだか] が 足[た]りません 。', "There isn't enough on the card."], ok: false });
      await s.choose('The gate has closed. What do you say to the staff?', [{ jp: 'すみません 、 残高[ざんだか] が 足[た]りません=足りる 。', en: "Excuse me, there isn't enough on my card.", v: 1, tone: 'good' }, { jp: 'すみません 、 出[で]られません=出る 。', en: "Excuse me, I can't get out.", v: 1, tone: 'good' }, { jp: 'すみません 、 出[で]ません=出る 。', en: "Excuse me, I won't go out.", v: 0, tone: 'oops', note: '出られません is "I can\'t get out". 出ません says you don\'t want to, and they look a little worried.' }]);
      await s.number({ prompt: 'How many yen are missing? Type it in.', line: ['駅員', `あと ${short}円[えん] 足[た]りません=足りる 。`, `You're ${short} yen short.`], answer: short });
      await s.say('駅員', 'あちら の 機械[きかい] で チャージ できます=できる よ 。', 'You can top up at the machine over there.'); const n = await s.charge() || 1000;
      await s.tap({ prompt: 'Try the gate again.', idle: HOLD, after: left(have + n - fare) }); return 'topped';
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
      const [have, back, wrong] = s.pick([[720, 1000, 1440], [420, 700, 1140], [1220, 1500, 1940]]);
      await s.blank('You\'re leaving Japan, and you don\'t need the card any more.', 'この カード を ＿＿ です 。', ['返[かえ]したい', '借[か]りたい', '直[なお]したい'], '返[かえ]したい', "I'd like to return this card.|The word on the sign is 払い戻し, a refund. Cards usually have to go back to a company in the same area.");
      await s.say('駅員', `残高[ざんだか] が ${have}円[えん] あります=ある 。 手数料[てすうりょう]=:fee が 220円[えん] かかります=かかる 。`, `There are ${have} yen left. There's a fee of 220 yen.`);
      const spend = await s.choose('The fee comes out of what\'s left on the card.', [{ jp: 'はい 、 お願[ねが]いします 。', en: 'Yes, please go ahead.', v: false, tone: 'good' }, { jp: '先[さき] に 買[か]い物[もの] を して 、 また 来[き]ます=来る 。', en: "I'll do some shopping first and come back.", v: true, tone: 'good', note: 'If nothing\'s left on the card, there\'s usually nothing to take a fee from.' }]);
      if (spend) { await s.tap({ prompt: 'You buy snacks for the flight, and pay with the card.', idle: HOLD, after: left(0) }); await s.say('駅員', 'では 、 預[あずか]り金[きん]=:deposit の 500円[えん] です 。', "Here's your 500 yen deposit, then."); return 'spent'; }
      await s.blank(`Balance ${have}, fee 220, deposit 500. How much comes back?`, '全部[ぜんぶ] で ＿＿ 戻[もど]ります 。', [`${back}円[えん]`, '500円[えん]', `${wrong}円[えん]`], `${back}円[えん]`, `You get ${back} yen back in all.|${have} − 220 + 500 = ${back}. The deposit always comes back with the card.`); return 'refund';
    }
    if (job === 'family') {
      await s.say('ミケ', '今日[きょう] は 子供[こども] と 一緒[いっしょ] です 。', "There's a child with us today."); s.place('station-gate'); await s.tap({ prompt: 'You tap in, then try to tap the same card for the child.', idle: HOLD, after: ['この カード は 使[つか]えません 。', "This card can't be used."], ok: false });
      await s.say('駅員', 'カード は 、 一人[ひとり] 一枚[いちまい] 必要[ひつよう] です 。', 'Each person needs their own card.');
      await s.choose('The child is six. What do you ask for?', [{ jp: '子供[こども] の カード を 作[つく]りたい です 。', en: "I'd like to get a child's card.", v: 1, tone: 'good', note: 'A child\'s card takes the child fare by itself.' }, { jp: '子供[こども] の 切符[きっぷ] を 一枚[いちまい] ください 。', en: "One child's ticket, please.", v: 1, tone: 'good', note: 'That works as well. They tell you about the child\'s card, too.' }, { jp: '子供[こども] を 一枚[いちまい] ください 。', en: 'One child, please.', v: 0, tone: 'oops', note: 'You left out the word for card. The child finds this very funny.' }]);
      await s.say('駅員', 'お子[こ]さん の 生年月日[せいねんがっぴ]=:date of birth が わかる もの は あります か 。', "Do you have something with the child's date of birth on it?");
      await s.choose('What do you show?', [{ jp: 'はい 、 子供[こども] の パスポート です 。', en: "Yes, the child's passport.", v: 1, tone: 'good' }, { jp: 'はい 、 写真[しゃしん] です 。', en: 'Yes, a photo.', v: 0, tone: 'oops', note: 'Very sweet, but they need something official with the date on it.' }]);
      await s.tap({ prompt: 'Two cards, two beeps.', idle: HOLD, after: ['どうぞ 。', 'Please go through.'] }); return 'family';
    }
    if (job === 'locker') {
      s.place('locker-room'); await s.say('ミケ', '荷物[にもつ] が 重[おも]い です 。 ロッカー に 入[い]れましょう=入れる 。', "This bag is heavy. Let's put it in a locker.");
      await s.signs({ prompt: 'Which locker can you use?', signs: s.shuffle([['info', '空[あ]き', 'Free', 'free'], ['exit', '使用中[しようちゅう]', 'In use', 'used'], ['exit', '故障中[こしょうちゅう]', 'Out of order', 'broken']]), answer: 'free' });
      const keys = [['預[あず]ける', 'Leave luggage', 'in'], ['取[と]り出[だ]す', 'Collect luggage', 'out'], ['やめる', 'Cancel', 'x']]; await s.screen({ goal: 'Your bag is inside, and the door is shut.', line: ['アナウンス', 'ボタン を 押[お]して ください 。', 'Please press a button.'], keys, answer: 'in' });
      await s.tap({ prompt: 'Pay with your card.', idle: HOLD, after: ['500円[えん] です 。 カード が 鍵[かぎ] に なります 。', "That's 500 yen. Your card is now the key."] }); await s.say('ミケ', '三時間[さんじかん] 歩[ある]きました=歩く 。 荷物[にもつ] を 取[と]りましょう=取る 。', "We've walked for three hours. Let's get the bag.");
      await s.blank('Which card opens it?', '＿＿ カード で 開[あ]けます=開ける 。', ['同[おな]じ', '違[ちが]う', '古[ふる]い'], '同[おな]じ', 'I open it with the same card.|Many lockers like this print a slip as well. Keep it until you\'ve got your bag.');
      await s.screen({ goal: 'You want your bag back.', line: ['アナウンス', 'ボタン を 押[お]して ください 。', 'Please press a button.'], keys, answer: 'out' }); await s.tap({ prompt: 'Same card as before.', idle: HOLD, after: ['ドア が 開[あ]きました 。', 'The door is open.'] }); return 'locker';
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
