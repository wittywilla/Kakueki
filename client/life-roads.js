// Roads and bicycles. Same format as quests.js. Rules and amounts were checked on 1 January 2027; docs/LIFE.md lists the sources.
const TURNS = [['r', 'l', 's', 'r'], ['l', 'r', 's', 'r'], ['s', 'r', 'l', 's'], ['r', 'l', 'l', 'r']];
const SAY = {
  l: [['次[つぎ] の 角[かど] を 左[ひだり] に 曲[ま]がって ください 。', 'Turn left at the next corner.'], ['次[つぎ] の 信号[しんごう] を 左[ひだり] です 。', "It's left at the next traffic light."]],
  r: [['次[つぎ] の 角[かど] を 右[みぎ] に 曲[ま]がって ください 。', 'Turn right at the next corner.'], ['次[つぎ] の 信号[しんごう] を 右[みぎ] です 。', "It's right at the next traffic light."]],
  s: [['ここ は まっすぐ 行[い]って ください 。', 'Go straight on here.'], ['次[つぎ] の 信号[しんごう] も まっすぐ です 。', "It's straight on at the next light, too."]],
};
const SIGNS = { stop: 'Stop', slow: 'Go slowly', closed: 'Road closed', noentry: 'No entry', nobike: 'No bicycles', nocross: 'No crossing here', oneway: 'One way', walkers: 'People on foot only', shared: 'People on foot and bicycles', bikes: 'Bicycles only', crossing: 'Crossing for people on foot', school: 'School or nursery nearby', thirty: 'Speed limit 30', rail: 'Level crossing ahead' };
const ask = (s, prompt, answer, others, note) => s.roadsigns({ prompt, answer, note, signs: s.shuffle([answer, ...others]).map(k => [k, SIGNS[k]]) });

const road = {
  id: 'l-road', title: '道[みち] を 歩[ある]く', en: 'Out on the road', place: 'A walk across town to see Haru', scene: 'crossing', icon: '道', level: 2,
  endings: {
    there: ['着いた！', 'Every turn right', 'cheer', 'Haru was waiting at the door with tea. You didn\'t look at a map once.'],
    detour: ['遠回り', 'The long way round', 'happy', 'A wrong turn or two, and a very good bakery on the way. Haru says everyone finds it like that.'],
    signs: ['標識が読めた', 'You can read the road', 'proud', 'Red says no, blue says yes, yellow says look out. Now the whole town is talking to you.'],
    address: ['三丁目の家', 'Block by block', 'love', 'Town, block, building. Most streets have no name, and you found the door anyway.'],
    waited: ['次の青で', 'The next green', 'happy', 'You waited, and it was only a minute. The light sang you across.'],
    rail: ['踏切の前で', 'At the level crossing', 'surprised', 'Two trains, not one. Good thing you waited for both.'],
    drive: ['左側通行', 'Keeping left', 'happy', 'Tea with dinner, both hands on the wheel, and you only turned on the wipers by mistake twice.'],
    helped: ['110番', 'You called it in', 'proud', 'Nobody was badly hurt, and you said the two things they needed: what happened, and where.'],
  },
  async play(s) {
    const job = ['route', 'signs', 'address', 'cross', 'rail', 'crash', 'drive'].includes(s.theme) ? s.theme : s.vary('life-road', ['route', 'signs', 'address', 'cross', 'rail', 'crash', 'drive', 'route']);
    if (job === 'route') {
      await s.say('ハル', 'もしもし 。 今[いま] 、 駅[えき] の 前[まえ] です か 。', 'Hello? Are you outside the station now?');
      const turns = s.pick(TURNS), wrong = await s.walk({ prompt: 'Haru is giving you directions on the phone. Which way do you go?', who: 'ハル', turns, lines: turns.map(t => s.pick(SAY[t])) });
      await s.say('ハル', 'あ 、 見[み]えました=見える 。 白[しろ]い 建物[たてもの] です 。', 'Ah, I can see you! It\'s the white building.'); return wrong > 1 ? 'detour' : 'there';
    }
    if (job === 'signs') {
      await s.say('ミケ', '標識[ひょうしき]=:road sign を 読[よ]みましょう=読む 。 赤[あか] は 「 だめ 」 です 。', "Let's read the road signs. Red means no.");
      await ask(s, 'Everyone on wheels has to stop completely here. Which sign?', 'stop', ['slow', 'noentry', 'closed'], '止まれ means stop. Bicycles have to stop, too. 徐行 only asks you to go slowly.');
      await ask(s, 'You\'re walking. Where can you walk without cars or bicycles?', 'walkers', ['bikes', 'nocross', 'thirty'], 'Blue circles say who the road is for.');
      const [k, q, others, note] = s.pick([['nocross', 'Which sign says you can\'t cross the road here?', ['crossing', 'walkers', 'nobike'], '横断禁止 is "no crossing". Look for a crossing or a footbridge.'], ['oneway', 'Cars only go one way down this street. Which sign?', ['noentry', 'slow', 'closed'], 'The arrow is 一方通行, one way. Some say 自転車を除く, except bicycles.'], ['school', 'There\'s a nursery round the corner. Which sign warns drivers?', ['crossing', 'rail', 'walkers'], 'Yellow diamonds warn you about what\'s ahead.']]); await ask(s, q, k, others, note);
      await s.blank('Haru points at the red triangle.', 'ここ で 必[かなら]ず ＿＿ ください 。', ['止[と]まって', '走[はし]って', '曲[ま]がって'], '止[と]まって', 'Always stop here.|止まれ on the sign is the short, strong way to say 止まってください.'); return 'signs';
    }
    if (job === 'drive') {
      await s.say('ハル', '日本[にほん] で 運転[うんてん] する の は 初[はじ]めて です か 。', 'Is this your first time driving in Japan?');
      await s.blank('Which side do you drive on?', '車[くるま] は 道[みち] の ＿＿ を 走[はし]ります=走る 。', ['左側[ひだりがわ]', '右側[みぎがわ]', '真[ま]ん中[なか]'], '左側[ひだりがわ]', 'Cars keep to the left.|Bicycles do, too. Only people on foot walk on the right.');
      await ask(s, 'You can\'t drive into this road. Which sign?', 'noentry', ['stop', 'oneway', 'thirty'], '車両進入禁止: nothing on wheels goes in here. It\'s often the far end of a one-way street.');
      await s.order({ prompt: 'A level crossing. The barriers are up.', note: 'Every car stops here, every time, even when nothing is coming.', steps: [['線路[せんろ] の 前[まえ] で 止[と]まる', 'Stop before the track', 'Always stop first.'], ['窓[まど] を 開[あ]けて 、 音[おと] を 聞[き]く', 'Open the window and listen', 'Listen and look before you move.'], ['向[む]こう に 場所[ばしょ] が ある か 見[み]る', 'Check there\'s room on the far side', 'Never follow a car on unless there\'s space for you.'], ['ゆっくり 渡[わた]る', 'Drive across slowly', 'Now go.']] });
      await s.choose('Dinner afterwards, and someone offers you a beer.', [{ jp: '車[くるま] な ので 、 お茶[ちゃ] を お願[ねが]いします 。', en: "I'm driving, so tea, please.", v: 1, tone: 'good', note: 'Nobody will offer twice. Even one drink is too many, and people in the car can be in trouble, too.' }, { jp: '一杯[いっぱい] だけ 飲[の]みます=飲む 。', en: 'Just the one.', v: 0, tone: 'oops', note: 'Not if you\'re driving. Haru moves the glass away and orders you tea.' }]);
      await s.blank('You have a licence from another country. What do you ask at the licence centre?', '外国[がいこく] の 免許[めんきょ] を 日本[にほん] の 免許[めんきょ] に ＿＿ です 。', ['切[き]り替[か]えたい', '着替[きが]えたい', '乗[の]り換[か]えたい'], '切[き]り替[か]えたい', "I'd like to change my foreign licence to a Japanese one.|The rules depend on your country, and they became stricter in October 2025. Check with your prefecture's police before you go."); return 'drive';
    }
    if (job === 'address') {
      await s.say('ハル', '新[あたら]しい 住所[じゅうしょ] を 送[おく]ります=送る ね 。', "I'll send you my new address.");
      await s.paper({ prompt: 'Which part is the number of the building?', title: ['ハル の 住所[じゅうしょ]', "Haru's address"], lines: [['桜町[さくらちょう] 三丁目[さんちょうめ] 5番[ばん] 8号[ごう]', 'Sakura-chō, area 3, block 5, building 8']], options: [['三丁目[さんちょうめ]', 'Area 3', 'a'], ['5番[ばん]', 'Block 5', 'b'], ['8号[ごう]', 'Building 8', 'c']], answer: 'c', note: 'An address goes from big to small. People often write it as 3-5-8.' });
      await s.signs({ prompt: 'Small signs on the walls and poles show where you are. Which one is Haru\'s area?', signs: s.shuffle([['info', '桜町[さくらちょう] 三丁目[さんちょうめ]', 'Sakura-chō, area 3', 'ok'], ['info', '桜町[さくらちょう] 二丁目[にちょうめ]', 'Sakura-chō, area 2', 'two'], ['info', '緑町[みどりちょう] 三丁目[さんちょうめ]', 'Midori-chō, area 3', 'mid']]), answer: 'ok' });
      await s.choose('You\'re in block 5, but the numbers don\'t go in order. A neighbour is watering the plants.', [{ jp: 'すみません 、 5 の 8 は どこ です か 。', en: 'Excuse me, where is 5-8?', v: 1, tone: 'good' }, { jp: 'すみません 、 この 住所[じゅうしょ] を 探[さが]して います 。', en: "Excuse me, I'm looking for this address.", v: 1, tone: 'good', note: 'Show the address as you say it. Numbers can follow the order the houses were built in, so even locals check.' }, { jp: 'すみません 、 あなた は だれ です か 。', en: 'Excuse me, who are you?', v: 0, tone: 'oops', note: 'They might wonder the same about you. Ask about the address.' }]);
      await s.say('隣の人', 'ああ 、 あの 青[あお]い ドア の 家[いえ] です よ 。', "Ah, it's the house with the blue door.");
      await s.blank('Say you\'ve found it.', 'あ 、 ＿＿ 。 ありがとうございます 。', ['ありました', 'ありません', 'ありますか'], 'ありました', "Ah, there it is. Thank you.|あった and ありました are what you say when you find something."); return 'address';
    }
    if (job === 'cross') {
      await s.say('ミケ', 'この 道[みち] は 歩道[ほどう]=:pavement, sidewalk が ありません=ある ね 。', "This road doesn't have a pavement.");
      await s.blank('There\'s no pavement and no white line. Where do people on foot usually walk?', '道[みち] の ＿＿ を 歩[ある]きます=歩く 。', ['右側[みぎがわ]', '左側[ひだりがわ]', '真[ま]ん中[なか]'], '右側[みぎがわ]', 'You walk on the right-hand side.|Cars keep left, so on the right you can see them coming. If that side isn\'t safe, use the other.');
      s.place('crossing-red-room'); await s.signs({ prompt: 'The light is red, and nothing is changing. What do you press?', signs: s.shuffle([['exit', '押[お]し ボタン', 'Push button', 'push'], ['info', '非常口[ひじょうぐち]', 'Emergency exit', 'exit'], ['info', '案内[あんない]', 'Information', 'info']]), answer: 'push' });
      s.place('crossing-room'); await s.say('アナウンス', '信号[しんごう] が 青[あお] に なりました 。', 'The light has turned green.');
      await s.choose('You\'re about to step out, and the green light starts flashing.', [{ jp: '次[つぎ] の 青[あお] まで 待[ま]ちます=待つ 。', en: "I'll wait for the next green.", v: 1, tone: 'good', note: 'Flashing means don\'t start. If you\'re already on the crossing, finish quickly or go back.' }, { jp: '走[はし]って 渡[わた]ります=渡る 。', en: "I'll run across.", v: 0, tone: 'oops', note: 'Once it\'s flashing, you can\'t start to cross. Mike holds your sleeve, and you wait together.' }]);
      await s.blank('The light is called green in English. In Japanese?', '信号[しんごう] が ＿＿ に なりました 。 渡[わた]りましょう=渡る 。', ['青[あお]', '緑[みどり]', '黒[くろ]'], '青[あお]', "The light is green. Let's cross.|青 is blue, but traffic lights and young leaves are 青, too. Many crossings also play a sound, so you can hear when it's safe."); return 'waited';
    }
    if (job === 'rail') {
      s.place('rail-room'); await s.say('ミケ', '踏切[ふみきり]=:level crossing です 。 ここ は 電車[でんしゃ] が 通[とお]ります=通る 。', 'A level crossing. Trains come through here.');
      await s.choose('The bell starts to ring and the bar begins to come down.', [{ jp: '電車[でんしゃ] が 通[とお]る=通る まで 待[ま]ちます=待つ 。', en: "I'll wait until the train has gone.", v: 1, tone: 'good' }, { jp: '急[いそ]いで 渡[わた]ります=渡る 。', en: "I'll hurry across.", v: 0, tone: 'oops', note: 'Never go in once the bell is ringing, even if the bar is still up. You step back.' }]);
      await s.say('ミケ', '電車[でんしゃ] が 来[き]ました=来る 。 あれ 、 まだ 鳴[な]って います 。', "Here's the train. Oh, it's still ringing.");
      await s.signs({ prompt: 'One train has passed, but the bar stays down. Which arrow is still lit?', signs: s.shuffle([['exit', '→ 電車[でんしゃ] が 来[き]ます', 'A train is coming from the other side', 'two'], ['info', '電車[でんしゃ] は 来[き]ません', 'No train is coming', 'none']]), answer: 'two' });
      await s.blank('A car has broken down on the tracks. What\'s the red button for?', '危[あぶ]ない 時[とき] は 、 この ボタン を ＿＿ ください 。', ['押[お]して', '引[ひ]いて', '見[み]て'], '押[お]して', 'In danger, press this button.|非常ボタン is the emergency button. It tells trains to stop. Press it straight away if someone or something is stuck, and don\'t go onto the tracks.'); return 'rail';
    }
    await s.say('ミケ', 'あっ 、 自転車[じてんしゃ] と 車[くるま] が ぶつかりました=ぶつかる 。', 'Oh! A bicycle and a car have hit each other.');
    await s.order({ prompt: 'The rider is sitting at the side of the road. What do you do?', note: 'Even a small accident has to be reported to the police. Nobody leaves before they come.', steps: [['安全[あんぜん] な 場所[ばしょ] へ 行[い]く', 'Get to a safe place', 'Make sure you\'re safe first.'], ['「 大丈夫[だいじょうぶ] です か 」 と 聞[き]く', 'Ask if they\'re all right', 'Find out if anyone is hurt first.'], ['けが人[にん] が いる 時[とき] は 119番[ばん] に 電話[でんわ] する', 'If anyone is hurt, call 119', 'An ambulance comes before the police report.'], ['110番[ばん] に 電話[でんわ] する', 'Call 110', 'The police need to know.'], ['警察[けいさつ] を 待[ま]つ', 'Wait for the police', 'Now wait.']] });
    await s.say('電話', '110番[ばん] です 。 事件[じけん] です か 、 事故[じこ] です か 。', 'Police. Is it a crime or an accident?');
    await s.blank('Which is it?', '＿＿ です 。 自転車[じてんしゃ] と 車[くるま] です 。', ['事故[じこ]', '事件[じけん]', '火事[かじ]'], '事故[じこ]', "It's an accident, a bicycle and a car.|This is usually the first thing they ask. 事件 is a crime.");
    await s.say('電話', '場所[ばしょ] は どこ です か 。', 'Where are you?');
    await s.choose('There\'s a sign on the traffic light and a shop across the road.', [{ jp: '桜通[さくらどお]り の 交差点[こうさてん] です 。', en: "At the crossroads on Sakura-dōri.", v: 1, tone: 'good', note: 'The name is often on the traffic light. Drinks machines often have the address on them, too.' }, { jp: 'わかりません=分かる 。 近[ちか]く に 郵便局[ゆうびんきょく] が あります 。', en: "I don't know. There's a post office nearby.", v: 1, tone: 'good', note: 'A landmark is a good answer. They can find you from it.' }, { jp: '日本[にほん] です 。', en: "I'm in Japan.", v: 0, tone: 'oops', note: 'True! They ask again, slowly, and you read the sign on the light.' }]); return 'helped';
  },
};

const COLOURS = [['青[あお]', 'blue'], ['赤[あか]', 'red'], ['白[しろ]', 'white'], ['黒[くろ]', 'black']];
const bike = {
  id: 'l-bike', title: '自転車[じてんしゃ] の ある 生活[せいかつ]', en: 'A bicycle of your own', place: 'The bike shop, the garage and everywhere between', scene: 'bikeshop', icon: '輪', level: 3,
  endings: {
    mine: ['私の自転車', 'It\'s officially yours', 'love', 'A number on the frame, a sticker to match, and a lock. Mike has asked about the basket.'],
    safe: ['安全運転', 'A careful rider', 'proud', 'Lights on, left side, both ears free. You made it home without a single ticket.'],
    parked: ['地下の駐輪場', 'Parked underground', 'happy', 'Lane, number, ticket. You even remembered which floor.'],
    pass: ['定期利用', 'A space every day', 'cheer', 'The sticker goes where the attendant can see it. Your bicycle has a home near the station.'],
    waiting: ['空き待ち', 'On the waiting list', 'happy', 'It\'s full until spring, like half the town. They\'ll ring you, and day parking works until then.'],
    back: ['おかえり、自転車', 'Welcome back, bicycle', 'oops', 'It spent two nights in the depot with a hundred others. It was pleased to see you.'],
    shared: ['借りて返す', 'Borrowed and returned', 'happy', 'Ten minutes, one hill, and a proper parking space at the other end.'],
  },
  async play(s) {
    const job = ['buy', 'rules', 'park', 'pass', 'towed', 'shared'].includes(s.theme) ? s.theme : s.vary('life-bike', ['buy', 'rules', 'park', 'pass', 'towed', 'shared', 'park']);
    if (job === 'buy') {
      const [c, en] = s.pick(COLOURS); await s.say('店員', 'いらっしゃいませ 。 何[なに] に 使[つか]います=使う か 。', 'Hello. What will you use it for?');
      await s.choose('You want a bicycle for the station and the shops.', [{ jp: '駅[えき] まで 乗[の]りたい です 。', en: 'I want to ride it to the station.', v: 1, tone: 'good' }, { jp: '買[か]い物[もの] に 使[つか]いたい です 。', en: 'I want to use it for shopping.', v: 1, tone: 'good', note: 'They walk you straight to the ones with a big basket. People call them ママチャリ, though anyone rides them.' }, { jp: '自転車[じてんしゃ] は 食[た]べません=食べる 。', en: "I don't eat bicycles.", v: 0, tone: 'okay', note: 'Good to know. They laugh, and show you the ones with baskets.' }]);
      await s.say('店員', '防犯[ぼうはん]=:crime prevention 登録[とうろく]=:registration も しましょう=する 。', "Let's register it against theft as well.");
      await s.form({ prompt: 'Fill in the registration form.', facts: [`The bicycle is ${en}`, 'It\'s new, and it belongs to you'], rows: [['色[いろ]', 'Colour', s.shuffle([c, ...s.shuffle(COLOURS.filter(x => x[0] !== c)).slice(0, 2).map(x => x[0])]), c], ['種類[しゅるい]', 'Kind', ['新車[しんしゃ]', '中古車[ちゅうこしゃ]'], '新車[しんしゃ]'], ['持[も]ち主[ぬし]', 'Owner', ['本人[ほんにん]', '家族[かぞく]', '会社[かいしゃ]'], '本人[ほんにん]']] });
      await s.number({ prompt: 'They tell you the fee. Type it in.', line: ['店員', '登録[とうろく]=:registration は 660円[えん] です 。', "Registration is 660 yen."], answer: 660 });
      await s.blank('You want a second lock.', '鍵[かぎ] を もう ＿＿ ください 。', ['一[ひと]つ', '一人[ひとり]', '一回[いっかい]'], '一[ひと]つ', 'One more lock, please.|The fee differs by prefecture. If someone gives you their old bicycle, it has to be registered again in your name.'); return 'mine';
    }
    if (job === 'rules') {
      s.place('crossing-room'); await s.say('ミケ', '自転車[じてんしゃ] は 車[くるま] の 仲間[なかま] です 。', 'A bicycle counts as a vehicle.');
      await s.blank('Where do you ride?', '車道[しゃどう]=:roadway の ＿＿ を 走[はし]ります=走る 。', ['左側[ひだりがわ]', '右側[みぎがわ]', '真[ま]ん中[なか]'], '左側[ひだりがわ]', 'You ride on the left of the road.|Bicycles go with the cars, on the left.');
      await s.roadsigns({ prompt: 'Which sign lets you ride on the pavement?', answer: 'shared', signs: s.shuffle(['shared', 'walkers', 'nobike', 'stop']).map(k => [k, SIGNS[k]]), note: 'Ride slowly, on the side nearest the road, and stop for anyone on foot. Children under 13, people of 70 and over and some disabled people can use the pavement without the sign.' });
      await s.sort({ prompt: 'You\'re about to set off. Which of these are fine?', bins: [['いい', 'Fine', 'ok'], ['だめ', 'Not allowed', 'no']], items: s.shuffle([['ライト を つける', 'Lights on at night', 'ok', 'You need lights after dark and in tunnels.'], ['スマホ を 見[み]る', 'Looking at your phone', 'no', 'It can mean a 12,000-yen penalty. Stop first, then look.'], ['傘[かさ] を さす', 'Holding an umbrella', 'no', 'A raincoat is fine. An umbrella isn\'t.'], ['ヘルメット を かぶる', 'Wearing a helmet', 'ok', 'Everyone is asked to wear one. You aren\'t fined if you don\'t.'], ['二人[ふたり] で 乗[の]る', 'Two people on one bicycle', 'no', 'Small children in a proper child seat are different.'], ['止[と]まれ で 止[と]まる', 'Stopping at a stop sign', 'ok', 'A full stop, with a foot down.']]).slice(0, 5) });
      await s.say('お巡りさん', 'こんばんは 。 ライト が 消[き]えて います よ 。', 'Good evening. Your light is off.');
      await s.choose('It\'s getting dark.', [{ jp: 'すみません 、 今[いま] つけます=つける 。', en: "Sorry, I'll turn it on now.", v: 1, tone: 'good' }, { jp: '電池[でんち]=:battery が ない ので 、 押[お]して 歩[ある]きます=歩く 。', en: "The battery's dead, so I'll push it home.", v: 1, tone: 'good', note: 'While you\'re pushing it, you count as someone on foot.' }, { jp: '私[わたし] は 見[み]えます=見える 。', en: 'I can see fine.', v: 0, tone: 'okay', note: 'The light is so that other people can see you. They wait while you switch it on.' }]); return 'safe';
    }
    if (job === 'park') {
      s.place('garage-room'); await s.say('係の人', 'おはようございます 。 定期[ていき] です か 、 一時[いちじ] です か 。', 'Good morning. Monthly or just for today?');
      await s.blank('You\'re only here today.', '＿＿ 利用[りよう] です 。', ['一時[いちじ]', '定期[ていき]', '無料[むりょう]'], '一時[いちじ]', "Just for today.|一時利用 is paid by the day or by the hour. 定期利用 is a monthly pass.");
      const up = s.chance(.5); await s.spaces({ prompt: 'Which space can you use?', line: ['係の人', up ? '下[した] は いっぱい です 。 上[うえ] の 段[だん] に お願[ねが]いします 。' : '地下[ちか] 二階[にかい] の 一時[いちじ] 利用[りよう] へ どうぞ 。', up ? 'The bottom is full. The upper rack, please.' : 'The day spaces on the second basement floor, please.'], answer: up ? 'ok-up' : 'ok', spots: s.shuffle(up ? [['ok', 'Day use, upper rack', true], ['full', 'Full'], ['month', 'Monthly passes only'], ['moto', 'Motorcycles only']] : [['ok', 'Day use'], ['full', 'Full'], ['month', 'Monthly passes only'], ['no', 'No parking']]), note: up ? 'Pull the rail down, roll the bicycle on and push it back up. Ask if you need help, or if you can\'t lift: many garages keep low spaces.' : 'Some garages also keep wider 思いやり spaces for child seats and for people who need them.' });
      await s.order({ prompt: 'Park it.', note: 'The number matters. A few hundred silver bicycles all look the same at night.', steps: [['自転車[じてんしゃ] を 入[い]れる', 'Put the bicycle in', 'The bicycle goes in first.'], ['鍵[かぎ] を かける', 'Lock it', 'Lock it before you walk away.'], ['番号[ばんごう] を 覚[おぼ]える', 'Remember the number', 'You need the number for the machine.'], ['機械[きかい] で お金[かね] を 払[はら]う', 'Pay at the machine', 'Now pay.']] });
      const n = s.pick([27, 46, 138]); await s.number({ prompt: 'The machine asks for your space. Type in the number you hear.', line: ['アナウンス', `駐輪[ちゅうりん]=:bicycle parking 番号[ばんごう] ${n}番[ばん] です 。`, `Space number ${n}.`], answer: n }); await s.pay(s.pick([100, 150]), { who: '係の人' }); return 'parked';
    }
    if (job === 'pass') {
      s.place('garage-room'); await s.choose('You park here every day. What do you say?', [{ jp: '定期[ていき] 利用[りよう] を 申[もう]し込[こ]みたい です 。', en: "I'd like to apply for a monthly space.", v: 1, tone: 'good' }, { jp: '毎日[まいにち] 使[つか]いたい です 。', en: "I'd like to use it every day.", v: 1, tone: 'good' }, { jp: '毎日[まいにち] ここ に 住[す]みます=住む 。', en: "I'll live here every day.", v: 0, tone: 'oops', note: '住む is to live somewhere. They check that you mean the bicycle.' }]);
      const full = s.chance(.5); await s.say('係の人', full ? '今[いま] いっぱい な ので 、 空[あ]き を 待[ま]つ こと に なります 。' : 'はい 、 二階[にかい] に 空[あ]き が あります 。', full ? "We're full now, so you'd be waiting for a space." : "Yes, there's space on the second floor.");
      await s.form({ prompt: 'Fill in the application.', facts: ['A bicycle, not a motorcycle', 'You want three months', "You're a student"], rows: [['車種[しゃしゅ]', 'Type of vehicle', ['自転車[じてんしゃ]', 'バイク'], '自転車[じてんしゃ]'], ['期間[きかん]', 'Period', ['一[いっ]か月[げつ]', '三[さん]か月[げつ]', '六[ろっ]か月[げつ]'], '三[さん]か月[げつ]'], ['区分[くぶん]', 'Category', ['一般[いっぱん]', '学生[がくせい]'], '学生[がくせい]']] });
      if (full) { await s.blank('Ask how long it takes.', 'どのくらい ＿＿ か 。', ['待[ま]ちます', '持[も]ちます', '立[た]ちます'], '待[ま]ちます', 'How long will I wait?|In busy places you may wait months. Some garages hold a draw each year instead.'); await s.say('係の人', '春[はる] に 空[あ]く と 思[おも]います=思う 。 電話[でんわ] します=する ね 。', 'I think one will come free in spring. We\'ll phone you.'); return 'waiting'; }
      await s.paper({ prompt: 'They give you a sticker. Where does it go?', title: ['定期[ていき] 利用[りよう] の 方[かた] へ', 'To monthly users'], lines: [['シール は 、 後[うし]ろ の 泥[どろ]よけ=:mudguard に 貼[は]って ください 。', 'Please put the sticker on the rear mudguard.'], ['期限[きげん] の 前[まえ] に 、 更新[こうしん]=:renewal を して ください 。', 'Please renew before it runs out.']], options: [['自転車[じてんしゃ] の 後[うし]ろ', 'The back of the bicycle', 'back'], ['かばん の 中[なか]', 'In your bag', 'bag'], ['ヘルメット の 上[うえ]', 'On your helmet', 'hat']], answer: 'back', note: 'Without the sticker where they can see it, it may be taken for someone else\'s.' }); return 'pass';
    }
    if (job === 'towed') {
      s.place('crossing-room'); await s.say('ミケ', 'あれ ？ 自転車[じてんしゃ] が ありません=ある 。', "Oh? The bicycle isn't here.");
      await s.paper({ prompt: 'There\'s a notice on the pole. What happened to it?', title: ['放置[ほうち]=:abandoned 自転車[じてんしゃ] は 撤去[てっきょ]=:removal しました', 'Bicycles left here have been removed'], lines: [['ここ は 駐輪[ちゅうりん]=:bicycle parking 禁止[きんし] です 。', 'No bicycle parking here.'], ['保管[ほかん]=:storage 場所[ばしょ] ： 南町[みなみちょう] 自転車[じてんしゃ] 保管所[ほかんじょ]=:storage depot', 'Kept at: Minami-chō bicycle depot']], options: [['町[まち] の 人[ひと] が 運[はこ]んだ 。', 'The town took it away.', 'town'], ['だれか が 盗[ぬす]んだ 。', 'Somebody stole it.', 'theft'], ['だれか が 買[か]った 。', 'Somebody bought it.', 'sold']], answer: 'town', note: '撤去 is taking something away. In many places a tag goes on first. Near stations it can go the same day.' });
      await s.choose('What do you take to the depot?', [{ jp: '鍵[かぎ] と 在留[ざいりゅう] カード を 持[も]って 行[い]きます=行く 。', en: "I'll take the key and my residence card.", v: 1, tone: 'good', note: 'The key shows it\'s yours. You need something with your name, and the fee, often in cash.' }, { jp: '鍵[かぎ] だけ 持[も]って 行[い]きます=行く 。', en: "I'll just take the key.", v: 0, tone: 'okay', note: 'They need to see who you are, too. You go back for your card.' }]);
      s.place('garage-room'); await s.say('係の人', '自転車[じてんしゃ] の 色[いろ] と 番号[ばんごう] を 教[おし]えて ください 。', 'Please tell me the colour and the number of the bicycle.'); const [c, en] = s.pick(COLOURS);
      await s.blank(`It's ${en}.`, '＿＿ 自転車[じてんしゃ] です 。', s.shuffle([c, ...COLOURS.filter(x => x[0] !== c).slice(0, 2).map(x => x[0])]).map(x => x + 'い'), c + 'い', `It's a ${en} bicycle.|The number is on the registration sticker. Take a photo of it on the day you buy the bicycle.`);
      await s.pay(3000, { who: '係の人', only: 'cash' }); await s.say('係の人', '次[つぎ] は 駐輪場[ちゅうりんじょう]=:bicycle park を 使[つか]って ください ね 。', 'Next time, please use the bicycle park.'); return 'back';
    }
    s.place('share-room'); await s.say('ミケ', '今日[きょう] は 自転車[じてんしゃ] を 借[か]りましょう=借りる 。', "Let's borrow a bicycle today.");
    await s.screen({ goal: 'You want to borrow one now.', line: ['アナウンス', 'メニュー を 選[えら]んで ください 。', 'Please choose from the menu.'], keys: [['借[か]りる', 'Borrow', 'out'], ['返[かえ]す', 'Return', 'in'], ['予約[よやく]', 'Book ahead', 'book']], answer: 'out' });
    await s.order({ prompt: 'Before you ride off.', note: 'Brakes, tyres, seat. It takes ten seconds.', steps: [['ブレーキ を 見[み]る', 'Check the brakes', 'Check that it stops before anything else.'], ['タイヤ を 触[さわ]る', 'Feel the tyres', 'Then the tyres.'], ['椅子[いす] の 高[たか]さ を 変[か]える', 'Change the height of the seat', 'Now make it fit.'], ['ゆっくり 走[はし]り始[はじ]める', 'Set off slowly', 'Ready to go.']] });
    await s.spaces({ prompt: 'You\'ve arrived. Where can you leave it?', line: ['ミケ', '決[き]まった 場所[ばしょ] に 返[かえ]しましょう=返す 。', "Let's return it in the proper place."], answer: 'ok', spots: s.shuffle([['ok', 'Free space'], ['full', 'Full'], ['no', 'No parking'], ['moto', 'Motorcycles only']]), note: 'Shared bicycles go back to a marked place. If it\'s full, the app shows the next one.' });
    await s.screen({ goal: 'Finish your ride.', line: ['アナウンス', 'メニュー を 選[えら]んで ください 。', 'Please choose from the menu.'], keys: [['借[か]りる', 'Borrow', 'out'], ['返[かえ]す', 'Return', 'in'], ['予約[よやく]', 'Book ahead', 'book']], answer: 'in' }); return 'shared';
  },
};
export const ROAD_QUESTS = [road, bike];
export const ROAD_TRIPS = {
  'EK-08': ['l-road', 'route', 'Follow spoken directions, read the signs and cross safely.'],
  'EK-09': ['l-bike', 'park', 'Buy a bicycle, register it, park it and get it back.'],
};
