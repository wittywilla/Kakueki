// The year and its holidays, and gifts for happy and sad days. Same format as quests.js. Customs differ by region, family and faith, so lines say "often". docs/LIFE.md lists the sources.
const year = {
  id: 'l-year', title: '一年[いちねん] の カレンダー', en: 'A year on the calendar', place: 'The same street, from January to December', scene: 'newyear', icon: '暦', level: 2,
  endings: {
    newyear: ['あけましておめでとう', 'Happy New Year', 'cheer', 'Bells at midnight, a bowl of noodles and a very long queue. Mike wished for fish.'],
    beans: ['鬼は外', 'Out with the demon', 'happy', 'You counted out a bean for every year. You\'ll be finding them until spring.'],
    shut: ['今日は祝日', 'It was a holiday', 'oops', 'The bank was shut, the doctor was shut, and the whole town was at the park. So you went, too.'],
    summer: ['夏の夜', 'A summer night', 'love', 'A paper fan, a river of lanterns and one enormous bang. Everyone said the same word at once.'],
    moon: ['お月見', 'Looking at the moon', 'happy', 'Rice dumplings on the step, and a rabbit up there if you know where to look.'],
    yearend: ['よいお年を', 'See you next year', 'proud', 'The windows are clean, the noodles are on, and you said it to eleven people today.'],
  },
  async play(s) {
    const job = ['january', 'february', 'holiday', 'summer', 'autumn', 'december'].includes(s.theme) ? s.theme : s.vary('life-year', ['january', 'february', 'holiday', 'summer', 'autumn', 'december']);
    if (job === 'january') {
      await s.say('隣の人', 'あけまして おめでとう ございます 。', 'Happy New Year.');
      await s.blank('Say it back, and add the line that goes with it.', 'おめでとう ございます 。 今年[ことし] も ＿＿ 。', ['よろしく お願[ねが]いします', 'お疲[つか]れさま でした', 'お大事[だいじ] に'], 'よろしく お願[ねが]いします', "Happy New Year. I look forward to another year with you.|You only say あけまして once the new year has come. If the other person has lost someone in the past year, people often just say 今年もよろしく.");
      await s.order({ prompt: 'The first visit of the year to a shrine. Many people do it like this.', note: 'Some shrines have their own way. If you\'re not sure, watch the person in front. You\'re welcome whatever you believe, and you don\'t have to pray.', steps: [['手[て] を 洗[あら]う', 'Rinse your hands', 'Wash your hands on the way in.'], ['お金[かね] を 入[い]れる', 'Put in a coin', 'The coin goes in before you bow.'], ['二回[にかい] お辞儀[じぎ] する', 'Bow twice', 'Two bows first.'], ['二回[にかい] 手[て] を たたく', 'Clap twice', 'Then clap.'], ['もう 一回[いっかい] お辞儀[じぎ] する', 'Bow once more', 'One last bow.']] });
      await s.say('子供', 'お年玉[としだま] 、 ありがとう ！', 'Thank you for the New Year money!'); return 'newyear';
    }
    if (job === 'february') {
      s.place('home-room'); await s.say('子供', '今日[きょう] は 節分[せつぶん] だ よ 。 豆[まめ] を まこう ！', "It's Setsubun today. Let's throw the beans!");
      await s.blank('Someone has put on a demon mask. What do you shout?', '鬼[おに] は ＿＿ ！ 福[ふく] は 内[うち] ！', ['外[そと]', '中[なか]', '上[うえ]'], '外[そと]', 'Demons out! Good luck in!|It\'s in early February, the day before spring begins on the old calendar. Some families and temples shout something different.');
      await s.choose('The child holds out a bowl of beans.', [{ jp: '私[わたし] は 何個[なんこ] 食[た]べます=食べる か 。', en: 'How many do I eat?', v: 1, tone: 'good', note: 'Often as many as your age, or one more. Whole roasted beans aren\'t safe for very small children.' }, { jp: '豆[まめ] の アレルギー が あります=ある 。', en: "I'm allergic to beans.", v: 1, tone: 'good', note: 'Then you\'re in charge of shouting. Some families throw paper balls instead.' }]); return 'beans';
    }
    if (job === 'holiday') {
      s.place('street-room'); await s.paper({ prompt: 'You came to the bank on 23 November. What does the sign say?', title: ['お知[し]らせ', 'Notice'], lines: [['本日[ほんじつ] は 祝日[しゅくじつ] の ため 、 休業[きゅうぎょう] いたします 。', "We're closed today for a public holiday."], ['明日[あす] は 、 午前[ごぜん] 9時[じ] から 営業[えいぎょう] します 。', "We're open from 9 a.m. tomorrow."]], options: [['今日[きょう] は 休[やす]み です 。', "It's closed today.", 'shut'], ['今日[きょう] は 九時[くじ] から です 。', 'It opens at nine today.', 'nine'], ['明日[あした] も 休[やす]み です 。', "It's closed tomorrow, too.", 'both']], answer: 'shut', note: '23 November is 勤労感謝の日, a day to thank people for their work. 休業 is closed for business, and 営業 is open.' });
      await s.blank('In 2027, 21 March is a holiday, and it\'s a Sunday. What about Monday?', '月曜日[げつようび] も ＿＿ です 。', ['休[やす]み', '仕事[しごと]', '日曜日[にちようび]'], '休[やす]み', "Monday's a day off, too.|When a holiday lands on a Sunday, the next working day is off instead. It's called 振替休日.");
      await s.sort({ prompt: 'It\'s the New Year break, 29 December to 3 January. What\'s usually open?', bins: [['開[あ]いて いる', 'Usually open', 'open'], ['閉[し]まって いる', 'Often shut', 'shut']], items: s.shuffle([['コンビニ', 'Convenience store', 'open', 'Most of them, though some now close for New Year\'s Day.'], ['区役所[くやくしょ]', 'City or ward office', 'shut', 'Offices usually close from 29 December to 3 January.'], ['救急[きゅうきゅう] 病院[びょういん]', 'Emergency hospital', 'open', 'Towns also have a doctor on call over the break.'], ['銀行[ぎんこう] の 窓口[まどぐち]', 'Bank counter', 'shut', 'Get cash before the break. Some cash machines stop, too.'], ['電車[でんしゃ]', 'Trains', 'open', 'They run to a holiday timetable.']]) }); return 'shut';
    }
    if (job === 'summer') {
      s.place('park-room'); await s.say('ハル', '土曜日[どようび] 、 花火[はなび] を 見[み]に 行[い]かない ？', 'Want to go and see the fireworks on Saturday?');
      await s.choose('You\'d love to.', [{ jp: '行[い]く 、 行[い]く ！ 何時[なんじ] に 会[あ]う ？', en: 'Yes, yes! What time shall we meet?', v: 1, tone: 'good' }, { jp: 'いい ね 。 何[なに] を 持[も]って 行[い]く ？', en: 'Sounds good. What shall we bring?', v: 1, tone: 'good', note: 'A sheet to sit on, water, a fan, and a bag for your rubbish.' }, { jp: 'はい 、 参[まい]ります 。', en: 'I shall attend.', v: 0, tone: 'okay', note: 'Very formal for a friend! Haru bows back, and you both laugh.' }]);
      await s.paper({ prompt: 'It\'s raining a little on Saturday morning. Is it still on?', title: ['川辺[かわべ] 花火[はなび] 大会[たいかい]', 'Riverside fireworks'], lines: [['午後[ごご] 7時[じ] 半[はん] から', 'From 7:30 p.m.'], ['小雨[こさめ] 決行[けっこう] 、 荒天[こうてん] 中止[ちゅうし]', 'Goes ahead in light rain, cancelled in bad weather']], options: [['はい 、 少[すこ]し の 雨[あめ] なら あります 。', 'Yes, a little rain is fine.', 'on'], ['いいえ 、 雨[あめ] なら ありません 。', 'No, not if it rains.', 'off'], ['日曜日[にちようび] に なります 。', "It'll be on Sunday.", 'sun']], answer: 'on', note: '決行 is going ahead with it. 中止 is cancelled, and 延期 is moved to another day.' });
      await s.blank('The biggest one of the night.', '＿＿ ！', ['たまや', 'いただきます', 'ごめんください'], 'たまや', 'Tamaya!|たまや was a firework maker long ago, and some people still call out the name. Plenty just say わあ.');
      await s.blank('In the middle of August, trains fill up and offices go quiet. Why?', '＿＿ に 帰[かえ]る 人[ひと] が 多[おお]い から です 。', ['ふるさと', '会社[かいしゃ]', '銀行[ぎんこう]'], 'ふるさと', "Because lots of people go back to their home towns.|It's お盆, when many families remember those who have died. It isn't a public holiday, but many companies close."); return 'summer';
    }
    if (job === 'autumn') {
      s.place('home-room'); await s.say('隣の人', '今夜[こんや] は 月[つき] が きれい です よ 。', 'The moon is beautiful tonight.');
      await s.blank('You look up.', '本当[ほんとう] だ 。 とても ＿＿ です ね 。', ['明[あか]るい', '安[やす]い', '辛[から]い'], '明[あか]るい', "You're right. It's so bright.|お月見 is moon viewing, in September or early October. People put out dumplings and tall grass.");
      await s.say('子供', '月[つき] に うさぎ が いる よ 。', "There's a rabbit in the moon.");
      await s.choose('The child is pointing up.', [{ jp: '本当[ほんとう] だ 。 何[なに] を して いる の ？', en: "So there is! What's it doing?", v: 1, tone: 'good', note: 'It\'s pounding rice into mochi. People elsewhere see a face, a crab or a toad.' }, { jp: '私[わたし] の 国[くに] で は 、 顔[かお] が 見[み]えます=見える 。', en: 'In my country, we see a face.', v: 1, tone: 'good', note: 'They stare at it for a long time. Now they can see both.' }]); return 'moon';
    }
    s.place('office-room', 'bear'); await s.say('鈴木', '来週[らいしゅう] は 忘年会[ぼうねんかい]=:end-of-year party です ね 。', "It's the end-of-year party next week.");
    await s.choose('You\'d rather go home that evening.', [{ jp: 'すみません 、 その 日[ひ] は 予定[よてい] が あります=ある 。', en: "Sorry, I have plans that day.", v: 1, tone: 'good', note: 'You don\'t have to say what the plans are. A sofa counts.' }, { jp: '行[い]きます=行く 。 お酒[さけ] は 飲[の]みません=飲む が 、 いい です か 。', en: "I'll come. Is it all right if I don't drink?", v: 1, tone: 'good', note: 'Of course. Lots of people order tea.' }]);
    await s.blank('It\'s the last day of work. What do you say as you leave?', 'お先[さき] に 失礼[しつれい] します 。 ＿＿ 。', ['よい お年[とし] を', 'あけまして おめでとう', 'お帰[かえ]りなさい'], 'よい お年[とし] を', "I'm heading off. Have a good New Year.|よいお年を is for before New Year, and あけましておめでとう is for after it.");
    await s.order({ prompt: 'The thirty-first of December at home.', note: 'Long noodles for a long life. Every family has its own way, and some just watch television.', steps: [['部屋[へや] を 掃除[そうじ] する', 'Clean the flat', 'The cleaning comes first, while it\'s light.'], ['夕方[ゆうがた] 、 買[か]い物[もの] に 行[い]く', 'Do the last shopping in the late afternoon', 'You need noodles before you can cook them.'], ['夜[よる] 、 そば を 食[た]べる', 'Eat soba in the evening', 'Noodles before midnight.'], ['鐘[かね] の 音[おと] を 聞[き]く', 'Listen to the temple bell', 'Now the bell.']] }); return 'yearend';
  },
};

const gift = {
  id: 'l-gift', title: '贈[おく]り物[もの] の 気持[きも]ち', en: 'Gifts for every kind of day', place: 'The stationery shop, and where the envelopes go', scene: 'stationer', icon: '贈', level: 3,
  endings: {
    wedding: ['末永くお幸せに', 'Happy ever after', 'love', 'Mei and Aya both cried. So did the person who came to fix the microphone.'],
    funeral: ['静かなお別れ', 'A quiet goodbye', 'cry', 'You didn\'t need many words. You were there, and the family saw you.'],
    sick: ['早くよくなってね', 'Get well soon', 'happy', 'Twenty minutes, a good book and no long speeches. Just right.'],
    omiyage: ['お土産は個包装で', 'One for everyone', 'cheer', 'Fourteen people, sixteen biscuits. You ate the last two on the stairs with Suzuki.'],
    thanks: ['お返しの季節', 'And one in return', 'happy', 'They gave you towels, you gave them tea, and now they\'re bringing you oranges. It may never end.'],
  },
  async play(s) {
    const job = ['wedding', 'funeral', 'sick', 'omiyage', 'thanks'].includes(s.theme) ? s.theme : s.vary('life-gift', ['wedding', 'funeral', 'sick', 'omiyage', 'thanks']);
    if (job === 'wedding') {
      await s.say('ハル', 'メイ と アヤ さん の 結婚式[けっこんしき] 、 来月[らいげつ] だ ね 。', "Mei and Aya's wedding is next month, isn't it?");
      await s.signs({ prompt: 'Money is often given at a wedding, in a special envelope. Which one?', signs: s.shuffle([['info', '寿[ことぶき]', 'Long life and happiness', 'joy'], ['info', '御香典[おこうでん]', 'For a funeral', 'sad'], ['info', 'お見舞[みま]い', 'For someone ill', 'ill']]), answer: 'joy' });
      await s.paper({ prompt: 'The shop has a small guide. Which notes do you use?', title: ['ご祝儀[しゅうぎ]=:wedding gift money の 準備[じゅんび]', 'Preparing a wedding gift'], lines: [['お札[さつ] は 新[あたら]しい もの を 使[つか]います 。', 'Use new notes.'], ['名前[なまえ] は 濃[こ]い 墨[すみ] で 書[か]きます 。', 'Write your name in dark ink.']], options: [['新[あたら]しい お札[さつ]', 'New notes', 'new'], ['古[ふる]い お札[さつ]', 'Old notes', 'old'], ['小銭[こぜに] だけ', 'Only coins', 'coins']], answer: 'new', note: 'Friends often give 30,000 yen, but it depends on who you are to each other. Many people avoid even numbers, which divide in two. If the invitation says 会費制, you pay a set fee instead.' });
      await s.choose('You reach the desk at the wedding.', [{ jp: '本日[ほんじつ] は おめでとう ございます 。', en: 'Congratulations on this happy day.', v: 1, tone: 'good', note: 'Unwrap the envelope from its cloth, turn it to face them, and hold it out with both hands.' }, { jp: 'ご愁傷[しゅうしょう]さま です 。', en: "I'm sorry for your loss.", v: 0, tone: 'oops', note: 'That\'s for funerals. There\'s a very long second, then you both start laughing. おめでとうございます.' }]); return 'wedding';
    }
    if (job === 'funeral') {
      s.place('home-room'); await s.say('大家さん', '昨日[きのう] 、 隣[となり] の おじいさん が 亡[な]くなりました=亡くなる 。', 'The old man next door passed away yesterday.');
      await s.choose('You liked him very much. What do you say?', [{ jp: 'そう です か 。 とても 残念[ざんねん] です 。', en: "I see. I'm so sorry.", v: 1, tone: 'good' }, { jp: 'いつも 親切[しんせつ] に して もらいました=もらう 。', en: 'He was always so kind to me.', v: 1, tone: 'good', note: 'A small true memory is worth more than a perfect phrase.' }, { jp: '死[し]にました=死ぬ か 。', en: 'So he died?', v: 0, tone: 'oops', note: '死ぬ is very blunt for a person. People say 亡くなる, to pass away. The landlord knows you meant well.' }]);
      await s.sort({ prompt: 'You\'re going to the wake. What\'s usual?', bins: [['いい', 'Usual', 'ok'], ['避[さ]ける', 'Better not', 'no']], items: s.shuffle([['黒[くろ]い 服[ふく]', 'Black clothes', 'ok', 'Plain and dark. Any style, for anyone.'], ['派手[はで] な 時計[とけい]', 'A flashy watch', 'no', 'A wedding ring or a string of pearls is fine.'], ['御香典[おこうでん]', 'Money in a funeral envelope', 'ok', 'Unless the family says they\'re not accepting it: 辞退.'], ['ぴかぴか の 新[あたら]しい お札[さつ]', 'Crisp new notes', 'no', 'They can look as if you\'d been getting ready for it. Fold one once.'], ['静[しず]か な お辞儀[じぎ]', 'A quiet bow', 'ok', 'If you don\'t know what to do, a bow is enough.']]) });
      await s.blank('You meet his family at the door.', 'この 度[たび] は 、 ＿＿ 。', ['ご愁傷[しゅうしょう]さま です', 'おめでとう ございます', 'お世話[せわ] に なります'], 'ご愁傷[しゅうしょう]さま です', "I'm so sorry for your loss.|Say it softly and let it trail off. Some faiths use other words, and a quiet bow suits them all."); return 'funeral';
    }
    if (job === 'sick') {
      await s.sort({ prompt: 'Suzuki is in hospital with a broken leg. What could you take?', bins: [['持[も]って 行[い]く', 'Take it', 'ok'], ['やめて おく', 'Leave it', 'no']], items: s.shuffle([['本[ほん] や 雑誌[ざっし]', 'Books or magazines', 'ok', 'The days are long in there.'], ['鉢植[はちう]え の 花[はな]', 'A plant in a pot', 'no', 'It has roots, and 根付く sounds like 寝付く, staying ill in bed. Many people avoid it.'], ['スマホ の 充電器[じゅうでんき]', 'A phone charger', 'ok', 'The best present of all.'], ['匂[にお]い の 強[つよ]い 花[はな]', 'Flowers with a strong smell', 'no', 'Other people share the room. Some hospitals don\'t allow flowers at all.']]) });
      s.place('clinic-room'); await s.blank('Ask at the desk.', '鈴木[すずき] さん の お見舞[みま]い に ＿＿ 。', ['来[き]ました', '来[き]て ください', '来[き]ません'], '来[き]ました', "I've come to see Suzuki.|Check the visiting hours, 面会時間, before you set off.");
      await s.choose('Suzuki looks tired, and pleased.', [{ jp: 'ゆっくり 休[やす]んで ください ね 。', en: 'Take your time and rest.', v: 1, tone: 'good', note: 'Keep it short. Twenty minutes is plenty.' }, { jp: '仕事[しごと] は 心配[しんぱい] しないで ください 。', en: "Don't worry about work.", v: 1, tone: 'good', note: 'Exactly what they were lying there thinking about.' }, { jp: 'いつ 仕事[しごと] に 来[き]ます=来る か 。', en: 'When are you coming back to work?', v: 0, tone: 'okay', note: 'It can sound like you\'re in a hurry. You add 無理しないでね, and it\'s fine.' }]); return 'sick';
    }
    if (job === 'omiyage') {
      await s.say('店員', 'お土産[みやげ] です か 。 何人[なんにん] に 配[くば]ります か 。', 'A souvenir? How many people is it for?');
      await s.paper({ prompt: 'There are 14 people in your office. Which box is easiest?', title: ['人気[にんき] の お菓子[かし]', 'Popular sweets'], lines: [['みかん クッキー ： 16枚[まい] 、 個包装[こほうそう]=:individually wrapped', 'Orange biscuits: 16, individually wrapped'], ['りんご ケーキ ： 一[ひと]つ 、 要冷蔵[ようれいぞう]=:keep in the fridge', 'Apple cake: one, keep in the fridge'], ['梅[うめ] ゼリー ： 8個[こ] 入[い]り', 'Plum jellies: box of 8']], options: [['みかん クッキー', 'Orange biscuits', 'bis'], ['りんご ケーキ', 'Apple cake', 'cake'], ['梅[うめ] ゼリー', 'Plum jellies', 'jel']], answer: 'bis', note: '個包装 means each one has its own wrapper, so you can leave them on a desk. Check 賞味期限, the best-before date, too.' });
      s.place('office-room', 'bear'); await s.blank('Hand one to Suzuki.', 'これ 、 京都[きょうと] の お土産[みやげ] です 。 ＿＿ どうぞ 。', ['よかったら', 'よくても', 'よければは'], 'よかったら', 'This is from Kyoto. Please have one if you\'d like.|よかったら leaves it up to them. The old phrase つまらないものですが is still around, but fewer people use it now.'); return 'omiyage';
    }
    await s.say('隣の人', 'これ 、 田舎[いなか] から 届[とど]いた みかん です 。 どうぞ 。', 'These oranges came from my family in the country. Please have some.');
    await s.choose('It\'s a very large bag.', [{ jp: 'こんな に たくさん 、 ありがとうございます 。', en: 'So many! Thank you.', v: 1, tone: 'good' }, { jp: 'いい ん です か 。 うれしい です 。', en: 'Are you sure? How lovely.', v: 1, tone: 'good', note: 'いいんですか is a warm way to take something without grabbing it.' }, { jp: 'いくら です か 。', en: 'How much is it?', v: 0, tone: 'oops', note: 'It\'s a present! They wave both hands. A small thank-you later is welcome, money isn\'t.' }]);
    await s.blank('The next time you meet, what do you say first?', '＿＿ は 、 ありがとうございました 。', ['先日[せんじつ]', '明日[あした]', '毎日[まいにち]'], '先日[せんじつ]', 'Thank you for the other day.|Thanking someone a second time, the next time you meet, makes people very happy.');
    await s.signs({ prompt: 'You take some tea next door in return. Which paper goes on the box?', signs: s.shuffle([['info', '御礼[おれい]', 'With thanks', 'thx'], ['info', '御祝[おいわい]', 'Congratulations', 'joy'], ['info', '御見舞[おみまい]', 'Get well', 'ill']]), answer: 'thx' }); return 'thanks';
  },
};
export const YEAR_QUESTS = [year, gift];
export const YEAR_TRIPS = {
  'EK-17': ['l-year', 'january', 'Spend a year on one street: greetings, holidays and fireworks.'],
  'EK-18': ['l-gift', 'omiyage', 'Choose the right envelope, the right words and the right box of biscuits.'],
};
