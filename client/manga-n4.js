// More N4 manga in plain text. docs/CONTENT.md explains the format. All original.
export const N4 = `
# m-n4-megane | N4 | 眼鏡[めがね] を 探[さが]して=探す います=いる | Looking for my glasses
[office mid] The boss, who is wearing glasses, pats every pocket. Haru looks around.
boss R sweat belly,hip; haru L puzzled wear=work
部長> 眼鏡[めがね] が ない ん だ 。 一緒[いっしょ]に 探[さが]して=探す くれない=くれる か 。|My glasses are gone. Would you help me look?
ハル> はい 。 どこ に 置[お]きました=置く か 。|Of course. Where did you put them?
[office wide] Haru crouches to look under a desk. The boss looks in the trash can.
boss 262 puzzled lean=14 face=-1; haru 150 puzzled pose=crouch wear=work face=-1; + desk 66 126 50 back; trash 218 165 100
部長> 眼鏡[めがね] が ない と 、 何[なに] も 見[み]えない=見える ん だ よ 。|I can't see a thing without my glasses.
[focus close] Haru looks up, and notices something.
haru C! shock wear=work
! ギクッ
ハル> … あの 、 部長[ぶちょう] 。|…Um, boss.
[flash mid] The boss is wearing the glasses. Haru points at them, not sure how to say so.
haru R sweat point,down wear=work; boss L puzzled
ハル> 今[いま] 、 よく 見[み]えて=見える います=いる か 。|Can you see well right now?
部長> うん 、 よく 見[み]える よ 。 … あ 。|Yes, perfectly. …Oh.
? 部長[ぶちょう] は 何[なに] を 探[さが]して=探す います=いる か 。 | 眼鏡[めがね] です 。 | かばん です 。 | 書類[しょるい] です 。
? 眼鏡[めがね] は どこ に ありました=ある か 。 | 部長[ぶちょう] が かけて いました=いる 。 | 机[つくえ] の 下[した] に ありました=ある 。 | ハル が 持[も]って=持つ いました=いる 。
~ Haru doesn't say "you're wearing them". A question lets the boss find out alone, which is kinder. Glasses go with かける: 眼鏡をかけている.

# m-n4-amaotoko | N4 | 傘[かさ] を 持[も]って=持つ いく=行く と | If I take an umbrella
[street wide] Haru walks along under a clear sky with a large umbrella up. Ken looks at it.
haru 100 proud hold,down hold=umbrella,l face=1 k=.8; ken 250 puzzled down,chin face=-1 k=.8
ケン> こんな に 晴[は]れて=晴れる いる のに 、 傘[かさ] を 持[も]って=持つ いる の ？|You've got an umbrella, in this sunshine?
ハル> 持[も]って=持つ いく=行く と 、 雨[あめ] が 降[ふ]らない=降る から 。|If I take one, it doesn't rain.
[rain wide] Haru remembers last week, soaked to the skin with no umbrella.
haru 170 cry; + drips 170 90 100
! ザーザー
ハル> 忘[わす]れる と 、 必[かなら]ず 降[ふ]る ん だ 。|If I forget it, it always does.
[street wide] Ken laughs. Haru, still under the umbrella, is completely serious.
ken 240 laugh k=.85; haru 105 plain hold,down hold=umbrella,l k=.85
ケン> それ は 偶然[ぐうぜん] だ よ 。 傘[かさ] を 置[お]いて=置く いったら=行く どう ？|That's just chance. Why not leave it behind?
[rain wide] The two of them stand in the rain without an umbrella. Haru looks at Ken without a word.
ken 105 sweat down,head face=1; haru 240 smug face=-1; + drips 105 90 100; drips 240 90 100
! ザーザー
ケン> … ごめん 。|…Sorry.
[street wide] The next day, sunshine. Both of them carry umbrellas.
ken 98 happy hold,down hold=umbrella,l face=1 k=.8; haru 240 happy down,hold hold=umbrella,r face=-1 k=.8
ケン> 今日[きょう] は 、 いい 天気[てんき] に なる ね 。|It's going to be a nice day today.
? ハル は どうして 傘[かさ] を 持[も]って=持つ いました=いる か 。 | 持[も]って=持つ いく=行く と 、 雨[あめ] が 降[ふ]らない=降る から です 。 | 雨[あめ] が 降[ふ]って=降る いた=いる から です 。 | ケン に 借[か]りた=借りる から です 。
? ケン は 、 はじめ 何[なん] と 言[い]いました=言う か 。 | 偶然[ぐうぜん] だ と 言[い]いました=言う 。 | 本当[ほんとう] だ と 言[い]いました=言う 。 | 傘[かさ] を 買[か]う と 言[い]いました=言う 。
~ 〜と means "whenever": 持っていくと降らない. It states what always follows, so it suits superstitions very well.

# m-n4-kami | N4 | 短[みじか]く=短い して ください | Just a little shorter
@ person stylist hair=ponytail,dark skin=2 looks=feminine top=turtleneck,white legs=pants,charcoal
@ cast 美容師 stylist P The hairdresser
[room wide] Haru sits in a hairdresser's chair in front of a mirror. The hairdresser, who has a ponytail and a comb in their apron pocket, raises a pair of scissors.
stylist 250 happy up,down hold=scissors,l wear=apron face=-1; haru 150 happy pose=sit face=-1; + mirror 56 129 100 back; chair 154 167 42 back; comb 250 117 90
美容師> 今日[きょう] は 、 どう します=する か 。|What are we doing today?
ハル> 少[すこ]し だけ 短[みじか]く=短い して ください 。|Just a little shorter, please.
[focus mid] Haru falls asleep in the chair. The hairdresser gets to work.
stylist R proud hold,hold hold=scissors,l wear=apron; haru L sleepy; + zzz 26 40 60; comb 248 176 130
美容師> わかりました 。 短[みじか]く=短い します=する ね 。|All right. I'll make it short.
[tone close] Haru wakes up and sees the mirror.
haru C! shock
! ガーン
ハル> あ … 短[みじか]すぎる=短い … 。|Oh… It's too short…
[room mid] Haru smiles very politely at the hairdresser.
stylist R happy hip,down wear=apron; haru L sweat; + comb 248 176 130
美容師> いかが です か 。|How does it look?
ハル> と 、 とても いい です 。|I-it's very nice.
[room mid] At home, Haru holds their head. Mei can't see any difference at all.
haru R cry down,head; mei L puzzled chin,down
ハル> 髪[かみ] を 切[き]りすぎた=切る ん だ 。|They cut off far too much.
メイ> え ？ いつ 切[き]った=切る の ？|Huh? You had it cut?
? ハル は 何[なん] と 頼[たの]みました=頼む か 。 | 少[すこ]し 短[みじか]く=短い して ください 。 | とても 短[みじか]く=短い して ください 。 | 長[なが]く=長い して ください 。
? メイ は 、 ハル の 髪[かみ] を 見[み]て=見る どう でした か 。 | 気[き]がつきません=気がつく でした 。 | とても 驚[おどろ]きました=驚く 。 | 笑[わら]いました=笑う 。
~ 〜すぎる means too much: 短すぎる, 切りすぎる. To be safe at a salon, say how much: 2センチくらい切ってください.

# m-n4-ueki | N4 | 植物[しょくぶつ] に 話[はな]しかける | Talking to plants
[room wide] A small plant droops in its pot. Haru kneels beside it.
haru 236 sad pose=kneel face=-1; + wilt 130 164 80
ハル> 元気[げんき] が ない ね 。 どう した=する の ？|You don't look well. What's wrong?
[room mid] Mei looks in at the door and gives some advice.
mei R happy point,down; haru L puzzled; + door 306 94 136 back
メイ> 植物[しょくぶつ] は 、 話[はな]しかける と 元気[げんき] に なる そう だ よ 。|I hear plants perk up if you talk to them.
[room wide] Haru talks to the plant, day after day.
haru 236 happy pose=kneel face=-1; + calendar 70 70 60 back; plant 130 156 70
ハル> 今日[きょう] 、 部長[ぶちょう] に 怒[おこ]られた=怒る ん だ 。|My boss chewed me out today.
[nightroom wide] Late at night, Haru sits on the floor, still talking. The plant is a little bigger.
haru 236 cry pose=floor face=-1; + plant 120 147 90
ハル> それ から 、 電車[でんしゃ] でも 座[すわ]れなくて=座る … 。|And then I couldn't get a seat on the train…
[flash wide] The plant is now huge and green. Haru looks happier too.
haru 270 love up,up face=-1; + plant 125 90 210
! パアア
ハル> こんな に 大[おお]きく=大きい なった=なる ！|Look how big you've grown!
[room wide] Mike whispers to the plant.
mike 262 smug; + plant 125 90 210
ミケ> 毎晩[まいばん] 聞[き]いて=聞く くれて=くれる 、 ありがとう 。|Thank you for listening every night.
? メイ は 何[なに] を 教[おし]えました=教える か 。 | 話[はな]しかける と 元気[げんき] に なる 。 | 水[みず] を たくさん やる と いい 。 | 外[そと] に 出[だ]す と いい 。
? ハル は 植物[しょくぶつ] に 何[なに] を 話[はな]しました=話す か 。 | 大変[たいへん] だった こと です 。 | 料理[りょうり] の こと です 。 | 旅行[りょこう] の こと です 。
~ 〜そうだ after a plain sentence means "I hear that": 元気になるそうだ. 怒られた is the passive: the boss did it, and Haru felt it.

# m-n4-kushami | N4 | だれ か が うわさ を して いる | Someone's talking about me
[office mid] Haru sneezes hugely at their desk.
haru 215 dizzy mouth,down wear=work; + desk 150 180 136; laptop 110 164 70
! ビュー
ハル> はっくしょん ！|Achoo!
[office mid] A colleague, Ken, grins.
ken R smug wear=work; haru L puzzled wear=work
ケン> だれ か が 、 ハル の うわさ を して いる ね 。|Someone's talking about you, Haru.
ハル> いい うわさ か な 。|Something nice, I wonder?
[room wide] At home, Mike is on the sofa, on the phone to a friend.
mike 170 smug up-l hold=phone,l g=166; + sofa 170 158 100 back
ミケ> そう 、 ハル は 料理[りょうり] が 下手[へた] な ん です よ 。|That's right, Haru's a terrible cook.
[office mid] Haru sneezes twice more. Ken laughs.
haru R dizzy mouth,mouth wear=work; ken L laugh wear=work
! ビュー
ハル> はっくしょん ！ はっくしょん ！|Achoo! Achoo!
ケン> 二回[にかい] は 、 悪[わる]い うわさ だ 。|Two means it's something bad.
[flash mid] Haru comes home. Mike sneezes.
haru R smug hip,hip wear=work; mike L yawn
ハル> 今日[きょう] は 、 ミケ の うわさ を たくさん した=する よ 。|I did plenty of talking about you today.
ミケ> くしゅん ！|Atchoo!
? ミケ は 電話[でんわ] で 何[なに] を 話[はな]しました=話す か 。 | ハル は 料理[りょうり] が 下手[へた] だ 。 | ハル は 仕事[しごと] が 好[す]き だ 。 | ハル は 歌[うた] が 上手[じょうず] だ 。
? 二回[にかい] の くしゃみ は 、 どんな 意味[いみ] です か 。 | 悪[わる]い うわさ です 。 | いい うわさ です 。 | 風邪[かぜ] です 。
~ In Japan, a sneeze means someone is talking about you. One for praise, two for gossip, three for love, they say, and four for a cold.

# m-n4-mezamashi | N4 | 目覚[めざ]まし時計[どけい] を 三[みっ]つ | Three alarm clocks
[nightroom wide] Haru kneels and sets three alarm clocks in a row.
haru 250 proud pose=kneel point,hip face=-1; + alarm 70 176 38; alarm 112 176 38; alarm 154 176 38
ハル> 明日[あした] は 早[はや]い から 、 三[みっ]つ 置[お]いて=置く おこう 。|I'm up early tomorrow, so I'll set three.
[nightroom mid] Mike looks at the clocks, then at Haru.
mike R puzzled; haru L happy
ミケ> 私[わたし] も 起[お]こして=起こす あげましょう=あげる か 。|Should I wake you up, too?
ハル> ううん 、 これ で 大丈夫[だいじょうぶ] 。|No, these'll do.
[room wide] Morning. All three clocks ring by the bed. Haru sleeps on.
haru 100 sleepy pose=bed face=-1 g=188; + futon 115 188 100; alarmring 246 174 36; alarmring 282 174 36; alarmring 317 174 36; zzz 60 110 90
! プルルル
box> 六時[ろくじ] 。 六時[ろくじ] 十分[じゅっぷん] 。 六時[ろくじ] 二十分[にじゅっぷん] 。|Six. Ten past six. Twenty past six.
[focus close] Mike sits down and opens a can, very quietly.
mike C! smug hold=tin,r up-r
ミケ> では 、 朝[あさ]ご飯[はん] を 食[た]べて=食べる しまいます よ 。|Then I'll eat all the breakfast.
[flash wide] Haru leaps up at once.
haru 190 shock pose=jump g=196 k=.95; mike 60 smug; + futon 190 190 110
! ビュン
ハル> 起[お]きた=起きる ！ 起[お]きて=起きる いる よ ！|I'm up! I'm awake!
? ハル は どうして 時計[とけい] を 三[みっ]つ 置[お]きました=置く か 。 | 明日[あした] 、 早[はや]く 起[お]きる から です 。 | 時計[とけい] が 好[す]き だ から です 。 | 時計[とけい] が 壊[こわ]れて=壊れる いた=いる から です 。
? ハル は 何[なに] を 聞[き]いて=聞く 起[お]きました=起きる か 。 | ミケ の 言葉[ことば] です 。 | 時計[とけい] の 音[おと] です 。 | 雨[あめ] の 音[おと] です 。
~ 〜ておく means doing something now to be ready: 置いておく. 〜てしまう can mean finishing something off: 食べてしまう, eat it all up.

# m-n4-taiju | N4 | 増[ふ]えた=増える 理由[りゆう] | Why it went up
[room wide] Haru stands on the bathroom scales and screams.
haru 200 shock cheek,cheek g=171 k=1; + scales 200 179 100 back
! ガーン
ハル> 五[ご]キロ も 増[ふ]えて=増える いる ！|I've gained five kilos!
[room mid] Mei thinks about it.
mei R puzzled down,chin; haru L cry
メイ> 最近[さいきん] 、 食[た]べすぎた=食べる ん じゃ ない ？|Maybe you've been eating too much?
ハル> 昨日[きのう] は 野菜[やさい] しか 食[た]べて=食べる いない=いる よ 。|I had nothing but vegetables yesterday.
[focus wide] The camera moves down. Mike is sitting on the scales behind Haru's feet.
mike 128 plain k=2 g=162; haru 205 shock k=2 g=162; + scales 170 180 210 back
! ジー
box> その 時[とき] 、 後[うし]ろ に は …|And all that time, just behind…
[room mid] Haru looks around slowly. Mike smiles.
haru R angry hip,hip; mike L happy
ハル> … ミケ 、 いつ から そこ に いた=いる の ？|…Mike, how long have you been there?
ミケ> 最初[さいしょ] から です 。|From the start.
[flash wide] Mike sits on the scales alone. Now it's Mike who is shocked. Haru laughs.
mike 240 shock g=170; haru 90 laugh mouth,down face=1; + scales 240 179 100 back
ミケ> 五[ご]キロ も ある … 。|Five whole kilos…
ハル> 今日[きょう] は 魚[さかな] を やめて おこう か 。|Maybe we should skip the fish today?
? ハル は 昨日[きのう] 、 何[なに] を 食[た]べました=食べる か 。 | 野菜[やさい] だけ です 。 | 魚[さかな] だけ です 。 | ケーキ だけ です 。
? どうして 五[ご]キロ 増[ふ]えました=増える か 。 | ミケ が 乗[の]って=乗る いた=いる から です 。 | ハル が 食[た]べすぎた=食べる から です 。 | 機械[きかい] が 壊[こわ]れて=壊れる いた=いる から です 。
~ 五キロも means "as much as five kilos": も shows the number feels large. 〜しか goes with a negative: 野菜しか食べていない, nothing but vegetables.

# m-n4-omiyage | N4 | お土産[みやげ] を どうぞ | I brought you something
[office mid] Haru returns from a trip with a box of cakes.
haru R happy hold,down hold=gift,l wear=work; boss L happy
ハル> 京都[きょうと] へ 行[い]って きました 。 これ 、 お土産[みやげ] です 。|I've been to Kyoto. I brought you these.
部長> おお 、 ありがとう 。|Oh, thank you.
[office mid] Ken holds out a box that looks the same.
ken R happy hold,down hold=gift,l wear=work; haru L puzzled wear=work
ケン> ぼく も 京都[きょうと] へ 行[い]って きた ん だ 。|I've just been to Kyoto, too.
[shock mid] The boss holds out the same box as well.
boss R sweat hold,down hold=gift,l; haru L shock wear=work
部長> … 実[じつ] は 、 私[わたし] も な ん だ 。|…As a matter of fact, so have I.
[office wide] Three identical boxes sit on the table. Everyone looks at them.
boss 56 plain face=1; haru 170 plain wear=work; ken 286 plain wear=work face=-1; + table 170 150 100; gift 130 130 51; gift 170 130 51; gift 210 130 51
! シーン
ハル> 京都[きょうと] で は 、 会[あ]いません=会う でした ね 。|And we never ran into each other.
[flash mid] Mike has opened all three boxes and is eating the cakes.
mike 170 cream; + cakebox 62 160 80; cakebox 280 160 80; cakebox 170 190 80
! モグモグ
ミケ> 三[みっ]つ とも 、 同[おな]じ 味[あじ] です 。 おいしい です 。|All three taste the same. Delicious.
? 三人[さんにん] は どこ へ 行[い]きました=行く か 。 | 京都[きょうと] です 。 | 東京[とうきょう] です 。 | 北海道[ほっかいどう] です 。
? お土産[みやげ] は どう なりました=なる か 。 | ミケ が 食[た]べました=食べる 。 | 部長[ぶちょう] が 捨[す]てました=捨てる 。 | 駅[えき] に 忘[わす]れました=忘れる 。
~ After a trip, it's usual to bring small sweets for everyone at work. 行ってきました means you went and have come back.

# m-n4-omikuji | N4 | 大凶[だいきょう] | The worst luck
[shrine mid] Haru and Mei open their paper fortunes.
mei R happy hold,down hold=paper,l; haru L happy hold,down hold=paper,l
メイ> 大吉[だいきち] だ ！ いちばん いい やつ だ よ 。|Great luck! That's the best one.
ハル> 私[わたし] は … 。|And mine is…
[shock close] Haru goes pale, fortune in hand.
haru C! shock down,hold hold=paper,r
! ガーン
ハル> 「 大凶[だいきょう] 。 旅行[りょこう] は やめた=やめる ほう が いい 。 」|"The worst luck. Better not to travel."
[shrine mid] Mei comforts Haru with a hand on their shoulder.
mei 238 happy pat,down; haru 104 cry
メイ> 大丈夫[だいじょうぶ] 。 これ から 、 よく なる だけ だ よ 。|Don't worry. From here, it can only get better.
[shrine wide] Haru trips and falls flat on the path. Mei gasps.
haru 180 dizzy pose=fall face=-1 g=184; mei 300 shock cheek,down face=-1
! ドスン
ハル> … 本当[ほんとう] に ？|…Are you sure?
[focus wide] Still on the ground, Haru finds a coin.
haru 200 happy pose=fall face=-1 g=184; + coin 52 180 48; spark 52 150 70
! キラキラ
ハル> あ 、 百円[ひゃくえん] 。|Oh, a hundred yen.
[flash mid] Haru buys another fortune with it. It's the worst luck again. Mei turns away, laughing.
mei R laugh mouth,down face=1; haru L tired down,hold hold=paper,r
ハル> … また 大凶[だいきょう] だ 。|…Worst luck again.
? 大凶[だいきょう] の 紙[かみ] に 、 何[なん] と 書[か]いて=書く ありました=ある か 。 | 旅行[りょこう] は やめた=やめる ほう が いい 。 | 仕事[しごと] は やめた=やめる ほう が いい 。 | お酒[さけ] は やめた=やめる ほう が いい 。
? ハル は 百円[ひゃくえん] で 何[なに] を しました=する か 。 | もう 一度[いちど] おみくじ を 引[ひ]きました=引く 。 | 飲[の]み物[もの] を 買[か]いました=買う 。 | メイ に あげました=あげる 。
~ 〜たほうがいい gives advice: it would be better to. Fortunes run from 大吉 to 大凶. Many people tie a bad one up at the shrine and leave it there.

# m-n4-seki | N4 | どうぞ 、 座[すわ]って=座る ください | Please, have my seat
[carriage wide] Haru, sitting on a train, sees an old man get on and offers the seat.
haru 240 happy pose=sit out,down face=-1 g=152 k=.9; jii 100 plain pose=walk face=1
ハル> どうぞ 、 座[すわ]って=座る ください 。|Please, have my seat.
おじいさん> いや いや 、 次[つぎ] で 降[お]ります から 。|No, no, I'm getting off at the next stop.
[carriage mid] Haru sits down again. The next station comes, but the old man doesn't get off.
haru R puzzled pose=sit g=278 face=-1; jii L happy down,up face=0
! プシュー
ハル> … 降[お]りない=降りる ん です か 。|…Aren't you getting off?
[carriage mid] The old man holds the strap and looks straight ahead.
haru R sweat pose=sit g=278 face=-1; jii L proud down,up face=0
おじいさん> 立[た]って=立つ いる ほう が 、 体[からだ] に いい ん です 。|Standing is better for you.
[carriage wide] The train shakes. Haru nearly falls off the seat, and the old man doesn't move at all.
haru 240 shock pose=sit out,out lean=-18 g=152 face=-1 k=.9; jii 100 proud hip,hip face=0
! ガタガタ
ハル> わっ ！|Whoa!
[flash mid] The old man offers Haru a hand.
haru R sweat pose=sit g=278 face=-1; jii L laugh down,out
おじいさん> 若[わか]い 人[ひと] は 、 座[すわ]って=座る いた=いる ほう が いい です よ 。|Young people had better stay sitting down.
? おじいさん は 、 はじめ 何[なん] と 言[い]いました=言う か 。 | 次[つぎ] で 降[お]ります 。 | ありがとう ございます 。 | 足[あし] が 痛[いた]い です 。
? おじいさん は どうして 座[すわ]りません=座る でした か 。 | 立[た]って=立つ いる ほう が 体[からだ] に いい から です 。 | すぐ に 降[お]りた=降りる から です 。 | 席[せき] が なかった=ない から です 。
~ 次で降りますから is the polite way to turn down a seat, true or not. Don't insist. 〜から at the end gives a soft reason.

# m-n4-shakkuri | N4 | 止[と]まらない=止まる | They won't stop
[room mid] Haru hiccups. Mei looks up from a book.
haru R dizzy down,mouth; mei L puzzled down,front hold=book,r,70
! ビクッ
ハル> ひっく 。 しゃっくり が 止[と]まらない=止まる 。|Hic. I can't stop hiccuping.
メイ> 水[みず] を 飲[の]んで=飲む みたら ？|Why not try drinking some water?
[room mid] Haru bends over and drinks a glass of water upside down. It goes everywhere.
haru C sweat bite,down hold=glass,l lean=20; + drips 190 110 100
ハル> … ひっく 。|…Hic.
[room mid] Mike suggests something else.
mike R proud; haru L tired
ミケ> びっくり する と 、 止[と]まります=止まる よ 。|They stop if you get a surprise.
ハル> じゃあ 、 びっくり させて=する 。 ひっく 。|Surprise me, then. Hic.
[tone close] Mike thinks for a moment, then speaks very calmly.
mike C! plain
ミケ> 昨日[きのう] 、 ハル の パソコン に お茶[ちゃ] を こぼしました=こぼす 。|I spilled tea on your computer yesterday.
[shock mid] Haru freezes. The hiccups have gone.
mike R happy; haru L shock cheek,cheek
! ガーン
ミケ> 止[と]まりました=止まる ね 。|They've stopped.
ハル> … うそ だ よ ね ？|…You made that up, didn't you?
? メイ は 何[なに] を すすめました か 。 | 水[みず] を 飲[の]む こと です 。 | 寝[ね]る こと です 。 | 走[はし]る こと です 。
? しゃっくり は どうして 止[と]まりました=止まる か 。 | ハル が びっくり した=する から です 。 | 水[みず] を 飲[の]んだ=飲む から です 。 | 薬[くすり] を 飲[の]んだ=飲む から です 。
~ 〜てみたら？ is a friendly suggestion: why not try it? びっくりさせる is to make someone surprised. Mike never answers the last question.

# m-n4-saihaitatsu | N4 | 荷物[にもつ] が 受[う]け取[と]れない=受け取る | The package that never comes
[room wide] Haru comes home and finds a slip of paper on the door.
haru 180 sad hold,down hold=slip,l face=-1; + door 66 73 100 back
ハル> 荷物[にもつ] が 来[き]た=来る のに 、 家[いえ] に いなかった=いる 。|A package came, and I wasn't home.
[room wide] The next day, Haru sits facing the door, arms folded, without moving.
haru 210 plain pose=seiza cross,cross face=-1; mike 128 puzzled; + door 50 73 100 back; clock 165 45 40 back
ハル> 今日[きょう] は 、 一日中[いちにちじゅう] 家[いえ] に いる よ 。|Today I'm staying in all day.
ミケ> トイレ は ？|What about the bathroom?
[focus mid] Haru holds out as long as possible, squirming.
haru C sweat belly,belly tilt=8
! ガタガタ
ハル> … 一分[いっぷん] だけ 。|…Just one minute.
[shock wide] Haru comes back. There's another slip on the door.
haru 210 shock cheek,cheek face=-1; + door 80 73 100 back; slip 80 80 40
! ガーン
ハル> 今[いま] 、 来[き]た=来る の ？ 今[いま] ？|They came now? Just now?
[flash wide] Mike is sitting on the package.
mike 170 smug g=140; + box 170 164 110
ミケ> 私[わたし] が 受[う]け取[と]って=受け取る おきました 。|I took it in for you.
[room mid] Haru, delighted, holds up the slip. Mike points at it.
haru R love hold,down hold=slip,l; mike L proud point
ハル> ありがとう ！ じゃあ 、 この 紙[かみ] は ？|Thank you! Then what's this slip?
ミケ> サイン の お礼[れい] です 。 魚[さかな] を 一匹[いっぴき] 。|My fee for signing. One fish.
? ハル は いつ 荷物[にもつ] を 受[う]け取[と]れません=受け取る でした か 。 | 家[いえ] に いなかった=いる 時[とき] です 。 | 寝[ね]て=寝る いた=いる 時[とき] です 。 | 料理[りょうり] を して いた=いる 時[とき] です 。
? だれ が 荷物[にもつ] を 受[う]け取[と]りました=受け取る か 。 | ミケ です 。 | メイ です 。 | 隣[となり] の 人[ひと] です 。
~ If you miss a delivery, you get a slip called 不在票 and ask for 再配達, another try. 〜のに shows disappointment: it came, and yet.

# m-n4-gitaa | N4 | 隣[となり] の 音[おと] | The noise next door
[room mid] Haru practices the guitar, badly.
haru C happy low,hold hold=guitar,r
! ガタガタ
ハル> 少[すこ]し うまく なった=なる 気[き] が する 。|I feel like I'm getting a little better.
[room mid] There's a knock. An old woman stands at the door.
gran R plain; haru L sweat; + door 306 94 136 back
おばあさん> あの 、 ギター の 音[おと] の こと です が … 。|Um, it's about the guitar…
ハル> す 、 すみません ！ うるさかった=うるさい です か 。|I-I'm sorry! Was it too loud?
[tone close] The old woman shakes her head slowly.
gran C! sad
おばあさん> 昨日[きのう] の 曲[きょく] は 、 途中[とちゅう] で 終[お]わりました=終わる ね 。|Yesterday's song stopped halfway through.
[focus mid] She leans forward, hands together.
gran R puzzled pray,pray lean=8; haru L puzzled
おばあさん> 続[つづ]き が 気[き] に なって 、 眠[ねむ]れない=眠る ん です 。|I can't sleep for wondering how it ends.
[flash mid] Haru plays. The old woman listens with her eyes shut, perfectly happy.
gran R happy cheek,cheek; haru L happy low,hold hold=guitar,r
! キラキラ
おばあさん> ああ 、 これ で よく 眠[ねむ]れ=眠る そう です 。|Ah, now I think I'll sleep well.
? おばあさん は どうして 来[き]ました=来る か 。 | 曲[きょく] の 続[つづ]き が 気[き] に なった=なる から です 。 | 音[おと] が うるさかった=うるさい から です 。 | ギター を 習[なら]いたかった=習う から です 。
? 昨日[きのう] の 曲[きょく] は どう でした か 。 | 途中[とちゅう] で 終[お]わりました=終わる 。 | とても 長[なが]かった=長い です 。 | とても 上手[じょうず] でした 。
~ 〜のことですが… raises a subject and then stops. It often leads to a complaint, which is why Haru says sorry at once.

# m-n4-bijutsukan | N4 | 触[さわ]らないで=触る ください | Please don't touch
[museum wide] In a museum, a guard in a uniform vest stands beside a statue. Haru puts both hands behind their back.
clerk 276 plain wear=station hat=rail face=-1; haru 52 happy back,back face=1; + statue 170 109 110 back
係の人> 作品[さくひん] に は 、 触[さわ]らない=触る よう に して ください 。|Please be careful not to touch the artwork.
ハル> はい 、 気[き] を つけます=つける 。|Yes, I'll be careful.
[focus close] Haru's nose begins to tickle.
haru C! sweat
ハル> は … は … 。|Ah… ah…
[flash mid] Haru sneezes, and catches their balance without touching anything.
haru R dizzy out,out; + statue 90 167 150
! ビュー
ハル> はっくしょん ！|Achoo!
[focus mid] Haru and the guard both stare at the statue, which is rocking.
clerk R shock up,up wear=station hat=rail; haru L shock cheek,cheek; + statue 170 167 150 back
! グラグラ
係の人> う 、 動[うご]いて=動く いる … 。|I-it's moving…
[shock mid] The statue has stepped down from its pedestal and holds its nose.
+ statuenose 125 62 200
! シーン
石像> 風邪[かぜ] を うつさないで=うつす ください 。|Please don't give me your cold.
? 係[かかり] の 人[ひと] は 何[なに] を 頼[たの]みました=頼む か 。 | 作品[さくひん] に 触[さわ]らない=触る こと です 。 | 写真[しゃしん] を 撮[と]らない=撮る こと です 。 | 静[しず]か に 話[はな]す こと です 。
? 最後[さいご] に 話[はな]した=話す の は 、 だれ です か 。 | 石像[せきぞう] です 。 | 係[かかり] の 人[ひと] です 。 | ハル です 。
~ 〜ないようにしてください asks you to take care not to do something. It's softer than 〜ないでください, and common on signs and announcements.

# m-n4-chizu | N4 | 道[みち] を 教[おし]える | Giving directions
@ person traveler hair=curly,brown skin=4 looks=masculine top=tee,orange legs=shorts,beige shoes=brown
@ cast 旅行者 traveler U The traveler
[street wide] A traveler in a sun hat, with a backpack and a camera, holds out a map and stops Haru.
traveler 236 puzzled hold,down hold=map,l hat=sun face=-1; haru 90 happy face=1; + daypack 236 190 110 back; neckcam 236 112 110
旅行者> すみません 、 この お寺[てら] へ は 、 どう 行[い]けば=行く いい です か 。|Excuse me, how do I get to this temple?
[street mid] Haru points, full of confidence.
haru R proud point,hip; traveler L happy down,hold hold=map,r hat=sun; + daypack 92 278 150 back; neckcam 92 170 150
ハル> まっすぐ 行[い]って 、 二[ふた]つ 目[め] の 角[かど] を 左[ひだり] に 曲[ま]がって=曲がる ください 。|Go straight on and take the second left.
[street wide] The traveler walks off happily with the backpack on. Haru waves.
traveler 90 happy pose=walk hat=sun face=-1; haru 270 happy wave,down face=-1; + daypack 112 190 100 back
旅行者> ありがとう ございます ！|Thank you very much!
[tone close] Haru stops waving and goes stiff.
haru C! shock
! ギクッ
ハル> … 左[ひだり] じゃ なくて=ない 、 右[みぎ] だった 。|…It wasn't left. It was right.
[speed wide] Haru runs after the traveler at full speed.
haru 170 sweat pose=run face=-1
! ダダダ
ハル> 待[ま]って=待つ ください ！|Please wait!
[cafe mid] The traveler sits at a little restaurant with fish, rice and tea on the table. Haru arrives out of breath.
traveler 262 love wave,down hat=sun; haru 62 dizzy belly,down; + neckcam 262 148 130; table 250 188 100; fish 225 172 46; rice 278 170 36; tea 190 166 52
旅行者> 左[ひだり] に 曲[ま]がったら=曲がる 、 いい 店[みせ] が ありました=ある よ 。 一緒[いっしょ]に どう です か 。|I turned left and found a wonderful place. Will you join me?
? お寺[てら] へ 行[い]く に は 、 二[ふた]つ 目[め] の 角[かど] を どちら に 曲[ま]がります=曲がる か 。 | 右[みぎ] です 。 | 左[ひだり] です 。 | 曲[ま]がりません=曲がる 。
? 旅行者[りょこうしゃ] は 、 左[ひだり] に 曲[ま]がって=曲がる 何[なに] を 見[み]つけました=見つける か 。 | いい 店[みせ] です 。 | お寺[てら] です 。 | 駅[えき] です 。
~ どう行けばいいですか asks how to get somewhere. 二つ目 is the second: add 目 to a counter to make it "first", "second", "third".
`;
