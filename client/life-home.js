// Everyday life at home and in the neighbourhood: a disaster drill, the public bath, parcels and the buttons on everything. Same format as quests.js. docs/LIFE.md lists the sources.
const drill = {
  id: 'l-drill', title: '町[まち] の 防災[ぼうさい] 訓練[くんれん]', en: 'The neighbourhood drill', place: 'The park on a Sunday morning', scene: 'drill', icon: '防', level: 2,
  endings: {
    shake: ['まず、頭を守る', 'Head first', 'proud', 'Under the table, hands over your head, and count. Your body will remember it for you.'],
    fire: ['火が消えた', 'The fire is out', 'cheer', 'Pin, hose, lever. It was only a painted board, and you gave it everything.'],
    bag: ['非常袋', 'The bag by the door', 'happy', 'Water, a torch and the biscuits Mike keeps looking at. You hope to never open it.'],
    shelter: ['避難所の朝', 'A place for everyone', 'love', 'You were counted, given a blanket, and then asked to carry some. That\'s how it works.'],
  },
  async play(s) {
    const job = ['shake', 'fire', 'bag', 'shelter'].includes(s.theme) ? s.theme : s.vary('life-drill', ['shake', 'fire', 'bag', 'shelter']);
    await s.say('隣の人', '今日[きょう] は 練習[れんしゅう] です 。 安心[あんしん] して ください ね 。', "Today is only practice, so don't worry.");
    if (job === 'shake') {
      await s.say('係の人', '地震[じしん] です 。 頭[あたま] を 守[まも]って ください 。', "It's an earthquake. Protect your head.");
      await s.order({ prompt: 'You\'re at home, and everything starts to shake.', note: 'Don\'t run outside while it\'s shaking: glass and tiles fall. In a wheelchair, lock the wheels and cover your head.', steps: [['机[つくえ] の 下[した] に 入[はい]る', 'Get under a table', 'Protect yourself first.'], ['揺[ゆ]れ が 止[と]まる まで 待[ま]つ', 'Wait until it stops', 'Stay there until the shaking stops.'], ['火[ひ] を 消[け]す', 'Turn off anything hot', 'Only now is it safe to go to the cooker.'], ['ドア を 開[あ]けて 、 出口[でぐち] を 作[つく]る', 'Open a door so you can get out', 'Doors can jam later.']] });
      await s.choose('You\'re in a lift when the alarm sounds.', [{ jp: '全部[ぜんぶ] の 階[かい] の ボタン を 押[お]します=押す 。', en: 'I press the button for every floor.', v: 1, tone: 'good', note: 'Get out at the first floor where it stops, then use the stairs.' }, { jp: '一階[いっかい] まで 待[ま]ちます=待つ 。', en: "I'll wait until the ground floor.", v: 0, tone: 'oops', note: 'It could stop on the way. Get out at the nearest floor.' }]);
      await s.blank('The neighbour next door is calling. Ask the most useful question.', '＿＿ は ありません か 。', ['けが', 'お金[かね]', '宿題[しゅくだい]'], 'けが', "Are you hurt?|けが is an injury. 大丈夫ですか works, too."); return 'shake';
    }
    if (job === 'fire') {
      await s.say('係の人', '火事[かじ] だ ！ と 、 大[おお]きい 声[こえ] で 言[い]って ください 。', 'Shout "Fire!" as loud as you can.');
      await s.order({ prompt: 'Use the extinguisher on the painted fire.', note: 'If the flames reach the ceiling, leave, close the door and call 119.', steps: [['「 火事[かじ] だ ！ 」 と 言[い]う', 'Shout "Fire!"', 'Let everyone know first.'], ['ピン を 抜[ぬ]く', 'Pull out the pin', 'The lever won\'t move with the pin in.'], ['ホース を 火[ひ] の 下[した] に 向[む]ける', 'Aim the hose at the base of the fire', 'Aim before you squeeze.'], ['レバー を 握[にぎ]る', 'Squeeze the lever', 'Now squeeze.']] });
      await s.say('電話', '119番[ばん] です 。 火事[かじ] です か 、 救急[きゅうきゅう] です か 。', 'Fire and ambulance. Is it a fire or a medical emergency?');
      await s.blank('Practise the call.', '＿＿ です 。 桜町[さくらちょう] 三丁目[さんちょうめ] です 。', ['火事[かじ]', '救急[きゅうきゅう]', '事故[じこ]'], '火事[かじ]', "It's a fire. I'm in Sakura-chō, area 3.|Say which one it is, then where. They keep asking, so you don't have to remember everything."); return 'fire';
    }
    if (job === 'bag') {
      await s.sort({ prompt: 'What goes in the bag by the door?', bins: [['袋[ふくろ] に 入[い]れる', 'In the bag', 'in'], ['家[いえ] に 置[お]く', 'Leave at home', 'out']], items: s.shuffle([['水[みず]', 'Water', 'in', 'For the home, people are often told to keep three litres a person for each day.'], ['懐中電灯[かいちゅうでんとう]', 'A torch', 'in', 'The power may be off.'], ['いつも 飲[の]む 薬[くすり]', 'Medicine you take every day', 'in', 'With a note of its name.'], ['テレビ', 'The television', 'out', 'A small radio does the job.'], ['電池[でんち]', 'Batteries', 'in', 'For the torch and the radio, and a charger for your phone.'], ['花瓶[かびん]', 'A vase', 'out', 'Heavy, and it breaks.'], ['猫[ねこ] の ご飯[はん]', 'Cat food', 'in', 'Mike checked this one twice.']]).slice(0, 6) });
      await s.blank('Where do you all meet if the phones are down?', '家族[かぞく] は 公園[こうえん] に ＿＿ こと に しました=する 。', ['集[あつ]まる', '集[あつ]める', '集[あつ]まり'], '集[あつ]まる', "We've decided that the family will meet at the park.|集まる is people gathering. 集める is collecting things."); return 'bag';
    }
    s.place('shelter-room'); await s.say('係の人', 'こちら に 名前[なまえ] と 人数[にんずう] を 書[か]いて ください 。', 'Please write your name and how many you are.');
    await s.form({ prompt: 'Fill in the reception card.', facts: ['Two adults and a cat', 'One of you needs food without pork'], rows: [['人数[にんずう]', 'Number of people', ['一人[ひとり]', '二人[ふたり]', '三人[さんにん]'], '二人[ふたり]'], ['ペット', 'Pets', ['あり', 'なし'], 'あり'], ['食[た]べられない 物[もの]', "Food you can't eat", ['豚肉[ぶたにく]', '卵[たまご]', 'なし'], '豚肉[ぶたにく]']] });
    await s.choose('You\'ve put your blankets down. The staff are very busy.', [{ jp: '何[なに] か 手伝[てつだ]える こと は あります か 。', en: 'Is there anything I can help with?', v: 1, tone: 'good', note: 'There always is. Shelters are mostly run by the people staying in them.' }, { jp: '着替[きが]える 場所[ばしょ] は あります か 。', en: 'Is there somewhere to change?', v: 1, tone: 'good', note: 'Good question. Ask for whatever you need: a screen, a quiet corner, a toilet anyone can use, somewhere to feed a baby.' }]);
    await s.blank('You don\'t understand the notice on the wall.', 'やさしい 日本語[にほんご] で ＿＿ か 。', ['説明[せつめい] して もらえます', '説明[せつめい] して あげます', '説明[せつめい] します'], '説明[せつめい] して もらえます', 'Could you explain it in easy Japanese?|やさしい日本語 is plain Japanese, and many towns train staff to use it.'); return 'shelter';
  },
};

const bath = {
  id: 'l-bath', title: '銭湯[せんとう] へ 行[い]こう', en: 'The public bath', place: 'The bathhouse with the tall chimney', scene: 'bath', icon: '湯', level: 2,
  endings: {
    soak: ['いい湯だな', 'Up to your chin', 'love', 'Forty-two degrees and a mountain painted on the wall. Nobody has said a word for ten minutes.'],
    milk: ['風呂上がりの牛乳', 'Cold milk afterwards', 'cheer', 'One hand on your hip, one small bottle. Everybody here does it that way.'],
    cover: ['聞いてよかった', 'You asked first', 'happy', 'They said yes, and so did the steam. Everyone was looking at the mountain anyway.'],
    private: ['貸切のお風呂', 'A bath to yourselves', 'love', 'An hour, a lock on the door and a whole bath. It suits families, couples, and anyone who\'d rather not share.'],
  },
  async play(s) {
    const job = ['bath', 'ask', 'private'].includes(s.theme) ? s.theme : s.vary('life-bath', ['bath', 'ask', 'private', 'bath']);
    if (job === 'private') {
      await s.choose('You\'d like a bath to yourselves tonight.', [{ jp: '貸切[かしきり] の お風呂[ふろ] は あります か 。', en: 'Do you have a private bath?', v: 1, tone: 'good', note: '貸切 is hired for one group. Some say 家族風呂, and anyone can book those.' }, { jp: '二人[ふたり] だけ で 入[はい]れる お風呂[ふろ] は あります か 。', en: 'Is there a bath just the two of us can use?', v: 1, tone: 'good', note: 'They know what you mean. It\'s called 貸切.' }]);
      await s.say('受付', '七時[しちじ] から 一時間[いちじかん] 、 空[あ]いて います 。', "It's free for an hour from seven.");
      await s.blank('Take it.', 'では 、 七時[しちじ] ＿＿ お願[ねが]いします 。', ['から', 'まで', 'までに'], 'から', 'From seven, then, please.|They give you a key and a small basket.'); await s.signs({ prompt: 'It\'s seven. Turn the sign on the door.', signs: s.shuffle([['exit', '入浴中[にゅうよくちゅう]', 'Somebody is bathing', 'in'], ['info', '空[あ]き', 'Free', 'free']]), answer: 'in' }); return 'private';
    }
    if (job === 'ask') {
      await s.say('受付', 'いらっしゃいませ 。', 'Hello.');
      await s.blank('You have a tattoo. Ask before you pay.', 'タトゥー が あります が 、 ＿＿ 大丈夫[だいじょうぶ] です か 。', ['入[はい]って も', '入[はい]って は', '入[はい]らないで'], '入[はい]って も', 'I have a tattoo. Is it all right to go in?|The rule is different everywhere. Neighbourhood baths often say yes, while spas and pools may say no.');
      const ok = s.chance(.6); await s.say('受付', ok ? 'はい 、 大丈夫[だいじょうぶ] です よ 。 ごゆっくり 。' : '小[ちい]さい もの は 、 シール で 隠[かく]して ください 。', ok ? 'Yes, no problem. Take your time.' : 'If it\'s small, please cover it with a patch.');
      await s.choose('And the towels?', [{ jp: 'タオル を 借[か]りたい です 。', en: "I'd like to hire a towel.", v: 1, tone: 'good' }, { jp: '石鹸[せっけん] は 中[なか] に あります か 。', en: 'Is there soap inside?', v: 1, tone: 'good', note: 'At some baths there is, and at others people bring their own in a little basket.' }]); return 'cover';
    }
    await s.signs({ prompt: 'Two curtains hang over two doors. One of them is the women\'s bath. Which?', signs: s.shuffle([['exit', '女湯[おんなゆ]', "Women's bath", 'f'], ['info', '男湯[おとこゆ]', "Men's bath", 'm']]), answer: 'f' });
    await s.say('受付', '大人[おとな] 一人[ひとり] 、 600円[えん] です 。', 'One adult, 600 yen.'); await s.pay(600, { who: '受付' });
    await s.order({ prompt: 'Your first time. What do you do?', note: 'Wash before you soak. The bath is shared, so everyone gets in clean.', steps: [['服[ふく] を 脱[ぬ]ぐ', 'Undress', 'Everything comes off, in the changing room.'], ['体[からだ] を 洗[あら]う', 'Wash yourself', 'Always wash before the bath.'], ['お湯[ゆ] に 入[はい]る', 'Get into the bath', 'Now the hot water.'], ['体[からだ] を 拭[ふ]く', 'Dry yourself', 'Dry off a little before the changing room.']] });
    s.place('tub-room'); await s.sort({ prompt: 'In the bath room.', bins: [['いい', 'Fine', 'ok'], ['だめ', 'Please don\'t', 'no']], items: s.shuffle([['タオル を お湯[ゆ] に 入[い]れる', 'Putting your towel in the bath', 'no', 'Fold it on your head, or leave it on the side.'], ['長[なが]い 髪[かみ] を 結[むす]ぶ', 'Tying up long hair', 'ok', 'It keeps hair out of the water.'], ['スマホ を 使[つか]う', 'Using your phone', 'no', 'No phones or cameras, and that includes the changing room.'], ['座[すわ]って 体[からだ] を 洗[あら]う', 'Sitting down to wash', 'ok', 'It saves splashing your neighbour.'], ['泳[およ]ぐ', 'Swimming', 'no', 'Tempting. But no.']]) });
    if (s.chance(.5)) return 'soak';
    s.place('bath-room'); await s.blank('You\'re pink and very thirsty.', '冷[つめ]たい 牛乳[ぎゅうにゅう] を ＿＿ ください 。', ['一本[いっぽん]', '一枚[いちまい]', '一台[いちだい]'], '一本[いっぽん]', 'One cold milk, please.|Bottles are counted with 本. Drink something before and after: hot baths dry you out.'); return 'milk';
  },
};

const parcel = {
  id: 'l-parcel', title: '荷物[にもつ] が 届[とど]かない', en: 'While you were out', place: 'Your front door, and a slip of paper', scene: 'door', icon: '届', level: 2,
  endings: {
    evening: ['夜にもう一度', 'Back at seven', 'happy', 'Seven o\'clock, one ring, and your signature. They ran back down the stairs.'],
    box: ['宅配ボックス', 'In the locker downstairs', 'cheer', 'It had been ten steps from your door all day.'],
    window: ['窓口で受け取り', 'Collected by hand', 'proud', 'Slip, card, parcel. You walked home the long way with a box as big as Mike.'],
    back: ['差出人に戻りました', 'It went home', 'oops', 'It waited a week, then went back to your grandmother. She\'s posting it again, with more oranges.'],
  },
  async play(s) {
    const job = ['again', 'box', 'window'].includes(s.theme) ? s.theme : s.vary('life-parcel', ['again', 'box', 'window', 'again']);
    const n = s.pick([2418, 3057, 7126]); const where = job === 'box' ? ['宅配[たくはい]=:home delivery ボックス に 入[い]れました 。', 'We put it in the delivery locker.'] : ['お留守[るす] でした ので 、 持[も]ち帰[かえ]りました 。', 'You were out, so we took it back with us.'];
    await s.paper({ prompt: 'This was in your letterbox. Where is your parcel?', title: ['ご不在[ふざい]=:being out 連絡票[れんらくひょう]=:notice slip', 'Sorry we missed you'], lines: [where, job === 'box' ? ['暗証[あんしょう]=:secret (number) 番号[ばんごう] ： ' + n, 'Code: ' + n] : ['保管[ほかん]=:storage は 七日間[なのかかん] です 。', 'We keep it for seven days.']], options: [['配達[はいたつ] の 会社[かいしゃ] に あります 。', 'With the delivery company.', 'them'], ['一階[いっかい] の ボックス に あります 。', 'In the locker downstairs.', 'box'], ['隣[となり] の 家[いえ] に あります 。', 'With the neighbours.', 'next']], answer: job === 'box' ? 'box' : 'them', note: '不在 is being out. 持ち帰りました says they took it away again.' });
    if (job === 'box') { s.place('locker-room'); await s.number({ prompt: 'Open the locker. Type in the code.', line: ['アナウンス', `番号[ばんごう] は ${n} です 。`, `The code is ${n}.`], answer: n }); await s.screen({ goal: 'Take your parcel.', line: ['アナウンス', 'ボタン を 押[お]して ください 。', 'Please press a button.'], keys: [['受[う]け取[と]り', 'Collect', 'get'], ['預[あず]け入[い]れ', 'Put something in', 'put'], ['やめる', 'Cancel', 'x']], answer: 'get' }); return 'box'; }
    if (job === 'window') {
      const late = s.chance(.35); s.place('post-room', 'rabbit'); await s.blank('Hand over the slip.', 'この 荷物[にもつ] を ＿＿ に 来[き]ました=来る 。', ['受[う]け取[と]り', '受[う]け取[と]って', '受[う]け取[と]る'], '受[う]け取[と]り', "I've come to collect this parcel.|The ます stem plus に来ました says what you've come for.");
      await s.say('郵便局員', late ? '申[もう]し訳[わけ]ありません 。 七日[なのか] を 過[す]ぎた ので 、 お返[かえ]ししました 。' : '本人[ほんにん] 確認[かくにん] できる もの は あります か 。', late ? "I'm very sorry. It was past the seven days, so it was sent back." : 'Do you have any identification?');
      if (late) { await s.choose('It was from your grandmother.', [{ jp: 'わかりました=分かる 。 もう 一度[いちど] 送[おく]って もらいます=もらう 。', en: "I see. I'll ask her to send it again.", v: 1, tone: 'good' }, { jp: '次[つぎ] は 早[はや]く 来[き]ます=来る 。', en: "I'll come sooner next time.", v: 1, tone: 'good', note: 'If you\'re going away, you can ask the post office to hold your post.' }]); return 'back'; }
      await s.choose('What do you show?', [{ jp: 'はい 、 在留[ざいりゅう] カード です 。', en: 'Yes, my residence card.', v: 1, tone: 'good', note: 'Your name has to match the one on the parcel.' }, { jp: 'はい 、 ポイント カード です 。', en: 'Yes, my points card.', v: 0, tone: 'oops', note: 'They need something official with your name and address. You find the right one.' }]); return 'window';
    }
    await s.screen({ goal: 'You scan the slip. What do you want to do?', line: ['アナウンス', 'メニュー を 選[えら]んで ください 。', 'Please choose from the menu.'], keys: [['再配達[さいはいたつ]', 'Deliver again', 'again'], ['住所[じゅうしょ] 変更[へんこう]', 'Change of address', 'move'], ['問[と]い合[あ]わせ', 'Enquiries', 'ask']], answer: 'again' });
    await s.form({ prompt: 'Book a time.', facts: ['Today', 'You\'re home from half past six', 'You\'d like it at the door'], rows: [['希望日[きぼうび]', 'Day you\'d like', ['今日[きょう]', '明日[あした]', '来週[らいしゅう]'], '今日[きょう]'], ['時間帯[じかんたい]', 'Time slot', ['14時[じ] ～ 16時[じ]', '16時[じ] ～ 18時[じ]', '19時[じ] ～ 21時[じ]'], '19時[じ] ～ 21時[じ]'], ['場所[ばしょ]', 'Where', ['玄関[げんかん]', '郵便局[ゆうびんきょく]'], '玄関[げんかん]']] });
    await s.say('配達員', 'こんばんは 。 お届[とど]け物[もの] です 。', 'Good evening. A delivery for you.');
    await s.choose('Seven o\'clock, and the doorbell rings.', [{ jp: 'はい 、 今[いま] 開[あ]けます=開ける 。', en: 'Coming, one moment.', v: 1, tone: 'good' }, { jp: 'ドア の 前[まえ] に 置[お]いて ください 。', en: 'Please leave it outside the door.', v: 1, tone: 'good', note: 'This is 置き配. Lots of people choose it now.' }]); return 'evening';
  },
};

const home = {
  id: 'l-home', title: 'ボタン の 多[おお]い 部屋[へや]', en: 'A room full of buttons', place: 'Your new room, where everything beeps', scene: 'flat', icon: '押', level: 2,
  endings: {
    cool: ['ちょうどいい', 'Just right', 'happy', 'Twenty-six degrees and a quiet hum. Mike has found the best spot and won\'t be moving.'],
    warm: ['暖房でした', 'That was the heater', 'oops', 'In August. For eleven minutes. You know the kanji now.'],
    wash: ['洗濯日和', 'Washing on the line', 'proud', 'Right button, right amount, and nothing came out pink.'],
    rice: ['ふっくら', 'Perfect rice', 'love', 'It played a little song when it finished. You left the lid shut for ten more minutes.'],
    tub: ['お風呂が沸きました', 'The bath is ready', 'cheer', 'One button, and the flat told you when it was done. In a very pleased voice.'],
    flush: ['流す、を見つけた', 'You found the right one', 'happy', 'Eleven buttons and only one of them is 流す. You walked out calm and dry.'],
  },
  async play(s) {
    const job = ['air', 'washer', 'rice', 'tub', 'toilet'].includes(s.theme) ? s.theme : s.vary('life-home', ['air', 'washer', 'rice', 'tub', 'toilet']);
    if (job === 'air') {
      const hot = s.chance(.6); await s.say('ミケ', hot ? '暑[あつ]い です ね 。 エアコン を つけましょう=つける 。' : '寒[さむ]い です ね 。 エアコン を つけましょう=つける 。', hot ? "It's hot. Let's put the air conditioner on." : "It's cold. Let's put the air conditioner on.");
      const ok = await s.screen({ goal: hot ? 'It\'s August. Make the room cooler.' : 'It\'s January. Make the room warmer.', line: ['アナウンス', '運転[うんてん] を 選[えら]んで ください 。', 'Please choose a setting.'], keys: [['冷房[れいぼう]', 'Cooling', 'cool'], ['暖房[だんぼう]', 'Heating', 'heat'], ['除湿[じょしつ]', 'Drying the air', 'dry']], answer: hot ? 'cool' : 'heat' });
      await s.blank('It\'s a bit strong.', '温度[おんど] を 少[すこ]し ＿＿ 。', hot ? ['上[あ]げましょう', '上[あ]がりましょう', '開[あ]けましょう'] : ['下[さ]げましょう', '下[さ]がりましょう', '閉[し]めましょう'], hot ? '上[あ]げましょう' : '下[さ]げましょう', `Let's turn it ${hot ? 'up' : 'down'} a little.|${hot ? '上げる' : '下げる'} is something you do to it. ${hot ? '上がる' : '下がる'} is what it does by itself.`);
      await s.signs({ prompt: 'You\'re going out. Which button?', signs: s.shuffle([['exit', '停止[ていし]', 'Stop', 'stop'], ['info', '風量[ふうりょう]', 'Fan strength', 'fan'], ['info', '予約[よやく]', 'Timer', 'timer']]), answer: 'stop' }); return ok || !hot ? 'cool' : 'warm';
    }
    if (job === 'washer') {
      await s.order({ prompt: 'Your first load in the new machine.', note: 'Small flats often have the machine on the balcony or beside the bath.', steps: [['服[ふく] を 入[い]れる', 'Put the clothes in', 'Clothes first.'], ['洗剤[せんざい] を 入[い]れる', 'Add detergent', 'You need soap before it starts.'], ['水道[すいどう] の 栓[せん] を 開[あ]ける', 'Open the tap to the machine', 'No water, no wash.'], ['スタート を 押[お]す', 'Press start', 'Ready.']] });
      await s.screen({ goal: 'Wash and spin, but don\'t tumble dry.', line: ['アナウンス', 'コース を 選[えら]んで ください 。', 'Please choose a programme.'], keys: [['洗濯[せんたく]', 'Wash', 'wash'], ['洗濯[せんたく] ・ 乾燥[かんそう]', 'Wash and dry', 'both'], ['乾燥[かんそう]', 'Dry', 'dry']], answer: 'wash' });
      await s.choose('It\'s eleven at night, and the walls are thin.', [{ jp: '明日[あした] の 朝[あさ] に します=する 。', en: "I'll do it in the morning.", v: 1, tone: 'good', note: 'Many buildings ask for quiet late at night. 予約 is the timer, so it can finish as you get up.' }, { jp: '今[いま] 洗[あら]います=洗う 。', en: "I'll do it now.", v: 0, tone: 'okay', note: 'The spin sounds like a train through the wall. You set the timer for seven instead.' }]); return 'wash';
    }
    if (job === 'rice') {
      await s.order({ prompt: 'Two cups of rice.', note: 'One rice-cooker cup is 180 ml, a bit less than a cup in most recipes.', steps: [['お米[こめ] を 量[はか]る', 'Measure the rice', 'Measure first.'], ['お米[こめ] を 洗[あら]う', 'Rinse the rice', 'Rinse until the water is nearly clear.'], ['水[みず] を 2 の 線[せん] まで 入[い]れる', 'Add water up to line 2', 'The lines inside match the cups.'], ['炊飯[すいはん]=:cooking rice を 押[お]す', 'Press cook', 'Now cook it.']] });
      await s.screen({ goal: 'You want it ready at seven tomorrow morning.', line: ['アナウンス', 'メニュー を 選[えら]んで ください 。', 'Please choose from the menu.'], keys: [['炊飯[すいはん]', 'Cook now', 'now'], ['予約[よやく]', 'Timer', 'timer'], ['保温[ほおん]', 'Keep warm', 'warm']], answer: 'timer' });
      await s.blank('The lid clicks. Seven o\'clock.', 'ご飯[はん] が ＿＿ 。', ['炊[た]けました', '炊[た]きました', '焼[や]けました'], '炊[た]けました', 'The rice is ready.|炊く is to cook rice. 炊ける is the rice being done.'); return 'rice';
    }
    if (job === 'tub') {
      await s.screen({ goal: 'Fill the bath.', line: ['アナウンス', 'ボタン を 押[お]して ください 。', 'Please press a button.'], keys: [['お湯[ゆ]はり', 'Fill the bath', 'fill'], ['追[お]い焚[だ]き', 'Heat it up again', 'heat'], ['呼[よ]び出[だ]し', 'Call someone', 'call']], answer: 'fill' });
      await s.choose('Before you press it…', [{ jp: 'お風呂[ふろ] の 栓[せん] を 閉[し]めます=閉める 。', en: 'I put the plug in.', v: 1, tone: 'good', note: 'Everyone forgets it once. Only once.' }, { jp: 'すぐ 入[はい]ります=入る 。', en: "I'll get straight in.", v: 0, tone: 'okay', note: 'It takes about fifteen minutes. And the plug is still out.' }]);
      await s.say('アナウンス', 'お風呂[ふろ] が 沸[わ]きました 。', 'The bath is ready.');
      await s.blank('You live with two friends. They\'ll use the same water.', '体[からだ] を ＿＿ から 入[はい]ります=入る 。', ['洗[あら]って', '洗[あら]い', '洗[あら]う'], '洗[あら]って', "I'll wash, then get in.|てから puts two things in order. In many homes everyone shares the same bathwater, so you wash first."); return 'tub';
    }
    s.place('washroom-room'); await s.screen({ goal: 'You only want to flush.', line: ['ミケ', 'ボタン が たくさん あります=ある ね 。', 'There are a lot of buttons.'], keys: s.shuffle([['流[なが]す', 'Flush', 'flush'], ['おしり', 'Wash', 'wash'], ['止[と]める', 'Stop', 'stop'], ['音[おと]', 'Sound', 'sound']]), answer: 'flush' });
    await s.signs({ prompt: 'Water is coming up, and you\'d like it to stop.', signs: s.shuffle([['exit', '止[と]める', 'Stop', 'stop'], ['info', '強[つよ]い', 'Stronger', 'strong'], ['info', '乾燥[かんそう]', 'Dry', 'dry']]), answer: 'stop' });
    await s.signs({ prompt: 'Some toilets have another button on the wall. Which one should you only press in an emergency?', signs: s.shuffle([['exit', '呼[よ]び出[だ]し', 'Call for help', 'help'], ['info', '流[なが]す', 'Flush', 'flush'], ['info', '電気[でんき]', 'Light', 'light']]), answer: 'help' }); return 'flush';
  },
};
export const HOME_QUESTS = [drill, bath, parcel, home];
export const HOME_TRIPS = {
  'EK-13': ['l-drill', 'shake', 'Practise an earthquake, a fire and a night at a shelter.'],
  'EK-14': ['l-bath', 'bath', 'Wash, soak, and ask the right things at the desk.'],
  'EK-15': ['l-parcel', 'again', 'Read the slip and get your parcel.'],
  'EK-16': ['l-home', 'air', 'Work the air conditioner, the rice cooker and the bath.'],
};
