// More N3 manga in plain text. docs/CONTENT.md explains the format. All original.
export const N3 = `
# m-n3-serufu | N3 | セルフレジ と の 戦[たたか]い | Haru versus the self-checkout
[shop wide] Haru strides up to a self-checkout with a rice ball, looking sure of themself.
haru 105 proud hip,hold hold=onigiri,r face=1; + checkout 240 114 100 back
レジ> 袋[ふくろ] は ご利用[りよう] に なります=なる か 。|Would you like a bag?
ハル> いいえ 。 こんな の 、 簡単[かんたん] だ 。|No. This is easy.
[shock mid] The machine complains. Haru holds the rice ball up to its screen, confused.
haru 85 sweat down,reach hold=onigiri,r face=1; + checkout 262 175 136 back
レジ> 商品[しょうひん] を 袋[ふくろ] に 入[い]れて=入れる ください 。|Please place the item in the bag.
ハル> だから 、 袋[ふくろ] は いらない=:don't need って 言[い]った=言う じゃ ない か 。|I just told you I don't need a bag!
[shop mid] Haru holds up both hands to stop the machine calling for help.
haru 85 angry stop,stop face=1; + checkout 262 175 136 back
レジ> 係員[かかりいん] が 参[まい]ります=参る 。 しばらく お待[ま]ち ください 。|An attendant is on the way. Please wait.
ハル> 呼[よ]ばないで=呼ぶ 。 まだ 戦[たたか]える 。|Don't call anyone. I can still fight.
[shop mid] An attendant in a kitchen kerchief arrives and presses one button. Haru scratches their head.
attendant 190 happy down,point face=-1 hat=kerchief; haru 62 sweat head,down face=1; + checkout 300 175 136 back
店員> お会計[かいけい] は 、 もう 済[す]んで=済む います=いる よ 。|You've already paid, actually.
ハル> え ？ いつ の 間[ま] に ？|What? When did that happen?
[shop wide] Haru trudges away in tears. Coins wait in the machine's tray.
haru 95 cry pose=walk face=-1; + checkout 240 114 100 back; coin 249 160 18
レジ> おつり を お忘[わす]れ なく 。|Don't forget your change.
? レジ は なぜ 係員[かかりいん] を 呼[よ]びました=呼ぶ か 。 | ハル が 商品[しょうひん] を 袋[ふくろ] に 入[い]れなかった=入れる から 。 | ハル が 手伝[てつだ]い=手伝う を 頼[たの]んだ=頼む から 。 | お金[かね] が 足[た]りなかった=足りる から 。
? 店員[てんいん] は 何[なに] を 教[おし]えました=教える か 。 | 会計[かいけい] は もう 済[す]んで=済む いた=いる こと 。 | おつり を 忘[わす]れて=忘れる いる こと 。 | 機械[きかい] が 壊[こわ]れて=壊れる いた=いる こと 。
~ ご利用になる is the respectful form of 利用する, and 参る the humble form of 来る. Machines in Japan are politer than most people.

# m-n3-pasuwado | N3 | パスワード を 忘[わす]れました=忘れる | Forgotten password
[room wide] Haru sits at a table and stares at a laptop, chin in hand. Mike dozes on the floor.
haru 120 puzzled chin,down pose=sit face=1; mike 290 sleepy pose=loaf; + chair 116 167 42 back; table 185 150 55; laptop 172 138 40
! カタカタ
ハル> パスワード 、 何[なん] だった っけ 。|What was my password again?
[focus mid] Haru types one guess after another over the top of the laptop.
haru C sweat type,type; + laptop 170 186 120
ハル> 誕生日[たんじょうび] … 違[ちが]う 。 電話番号[でんわばんごう] … 違[ちが]う 。|My birthday… no. My phone number… no.
[shock close] A question appears on the screen. Haru stares at it.
haru C! shock
ハル> 「 一番[いちばん] 大切[たいせつ] な 人[ひと] の 名前[なまえ] は ？ 」|"Who matters to you most?"
[room mid] Mei, arms folded, and Mike both watch Haru and wait.
mei R smug cross,cross; mike L smug
メイ> もちろん 、 わたし だ よ ね ？|It's me, of course. Isn't it?
ミケ> 「 ミ 」 で 始[はじ]まります=始まる 。 間違[まちが]いない 。|It starts with "Mi". No doubt about it.
[tone mid] Haru hunches over the laptop, one hand up to shield the screen, and types in secret.
haru 215 sweat stop,type lean=-8; + laptop 225 186 120
ハル> … 両方[りょうほう] 違[ちが]った=違う 。|…It wasn't either of them.
[flash mid] Haru remembers and hugs a pudding, blushing. Mei is not pleased.
haru R love hold,cheek hold=pudding,l; mei L angry hip,hip
ハル> 「 プリン 」 だった 。|It was "pudding".
メイ> 人[ひと] じゃ ない じゃ ない ！|That isn't even a person!
? 画面[がめん] の 質問[しつもん] は 何[なん] でした か 。 | 一番[いちばん] 大切[たいせつ] な 人[ひと] の 名前[なまえ] 。 | 一番[いちばん] 好[す]き な 食[た]べ物[もの] 。 | 生[う]まれた=生まれる 場所[ばしょ] 。
? メイ は なぜ 怒[おこ]りました=怒る か 。 | 答[こた]え=答える が 人[ひと] で さえ なかった=ない から 。 | 答[こた]え=答える が ミケ の 名前[なまえ] だった から 。 | プリン を 食[た]べられた=食べる から 。
~ 〜っけ is for something you once knew: 何だったっけ, what was it again? You say it to yourself as much as to anyone else.

# m-n3-jimu | N3 | 三日[みっか]坊主[ぼうず] | The three-day gym
[street wide] Haru strides along the street with a new sports bag. Ken waves.
haru 235 proud hip,down hold=bag,r face=-1; ken 100 happy down,wave
ハル> 一年分[いちねんぶん] 、 払[はら]って=払う きた 。 これ で 続[つづ]く はず だ 。|I've paid for a whole year. That should keep me going.
ケン> おお 、 本気[ほんき] だ ね 。|Wow, you mean it.
[speed mid] Day one. Haru strains to lift a heavy dumbbell with both hands.
haru C angry up,up hold=dumbbell,both
! ダダダ
box> 一日目[いちにちめ] 。 二時間[にじかん] 運動[うんどう] した=する 。|Day one: two hours of exercise.
[room mid] Day two. Haru's hand shakes so much that the spoon won't reach the bowl.
haru C dizzy low,hold hold=spoon,r; + table 170 182 90; soup 118 149 63
! ガタガタ
box> 二日目[ふつかめ] 。 筋肉痛[きんにくつう] で 動[うご]けない=動く 。|Day two: too sore to move.
[rainy mid] Day three. Rain streams down the window. Haru sips tea with relief beside Mike.
haru R smug hold,down hold=tea,l; mike L smug
box> 三日目[みっかめ] 。 雨[あめ] な ので 、 やむを得[え]ず=:having no choice 休[やす]んだ=休む 。|Day three: rain. Had no choice but to rest.
[street mid] A month later, Ken asks. Haru looks away and scratches their head.
ken R happy hip,down; haru L sweat head,down face=-1
ケン> ジム 、 どう ？ 続[つづ]いてる=続く ？|How's the gym? Still going?
ハル> 会員[かいいん] カード は 、 ちゃんと 持[も]って=持つ いる よ 。|I've still got my membership card.
[flash mid] Mike trots along a treadmill at the gym.
mike 180 proud pose=walk k=1.6 g=177; + treadmill 195 127 145 back
! ワクワク
ミケ> もったいない ので 、 代[か]わりに 通[かよ]って=通う います=いる 。|It seemed a waste, so I'm going instead.
? ハル は なぜ 一年分[いちねんぶん] 払[はら]いました=払う か 。 | 続[つづ]けられる=続ける と 思[おも]った=思う から 。 | 安[やす]く=安い なって いた=いる から 。 | ケン に 本気[ほんき] だ と 見[み]せたかった=見せる から 。
? 三日目[みっかめ] に 休[やす]んだ=休む 理由[りゆう] は 何[なん] です か 。 | 雨[あめ] です 。 | 筋肉痛[きんにくつう] です 。 | 仕事[しごと] です 。
~ 三日坊主 is someone who gives up quickly: a monk for three days. 〜はず is what should be true by your reasoning, which isn't always what happens.

# m-n3-uranai | N3 | ラッキーアイテム | The lucky item
[room wide] Haru, dressed for work, kneels in front of the television and prays to the horoscope.
haru 100 love pray,pray pose=seiza face=1 wear=work; + tv 245 140 100 back
アナウンス> 今日[きょう] の ラッキーアイテム は 、 大根[だいこん] です 。|Today's lucky item is a daikon radish.
ハル> よし 、 持[も]って=持つ 行[い]こう=行く 。|Right, I'll take one.
[carriage wide] On a crowded train, Haru hugs a giant daikon radish. The other passengers stare.
gran 70 puzzled pose=sit g=152 face=1; haru 165 sweat front,front hold=radish,both wear=work; ken 250 puzzled up,down face=-1; kid 305 shock face=-1
! シーン
ハル> 見[み]られて=見る いる 気[き] が する … 。|I feel as if I'm being watched…
[office mid] At an important meeting, the boss folds their arms and glares at the daikon in Haru's arm.
boss R angry cross,cross; haru L sweat down,out hold=radish,r wear=work
部長> … その 大根[だいこん] は 、 何[なん] の つもり か ね 。|…And what is the meaning of that daikon?
[office mid] The client's eyes turn to hearts at the sight of the daikon. Haru is astonished.
jii 262 love cheek,cheek; haru L shock down,out hold=radish,r wear=work
! パアア
おじいさん> その 大根[だいこん] 、 うち の 畑[はたけ] の もの じゃ ない か ！|Why, that daikon is from my own field!
[flash mid] The boss holds the daikon up like a trophy. Haru holds the signed contract.
boss 228 laugh hip,wave hold=radish,r; haru L happy hold,down hold=paper,l wear=work
部長> 明日[あした] の ラッキーアイテム も 、 調[しら]べて=調べる おいて くれ 。|Look up tomorrow's lucky item as well, would you?
? 部長[ぶちょう] は 、 はじめ 大根[だいこん] を どう 思[おも]いました=思う か 。 | 会議[かいぎ] に ふさわしくない と 思[おも]った=思う 。 | お客[きゃく]さん へ の お土産[みやげ] だ と 思[おも]った=思う 。 | 本物[ほんもの] か どう か 疑[うたが]った=疑う 。
? おじいさん は なぜ 喜[よろこ]びました=喜ぶ か 。 | 自分[じぶん] の 畑[はたけ] の 大根[だいこん] だった から 。 | 大根[だいこん] が 好物[こうぶつ] だった から 。 | 占[うらな]い が 当[あ]たった から 。
~ 何のつもりか asks what someone thinks they're doing, and it's never friendly. 〜ておいてくれ is a blunt request from someone above you.

# m-n3-saifu | N3 | 落[お]とし物[もの] | Lost and found
[street wide] Haru crouches over a fat wallet lying on the sidewalk. Mike watches.
haru 215 shock pose=crouch face=-1; mike 60 plain; + wallet 176 181 37
! ドキドキ
ハル> うわ 、 十万円[じゅうまんえん] も 入[はい]って いる … 。|Wow, there's a hundred thousand yen in here…
[tone mid] Haru clutches the wallet and frets. Mike leans in with a sly look.
mike 235 smug; haru 95 sweat hold,head hold=wallet,l face=1
ミケ> だれ も 見[み]て=見る いません=いる よ 。|Nobody's looking, you know.
ハル> だめ だ 。 落[お]とした=落とす 人[ひと] は 、 困[こま]って=困る いる に 違[ちが]いない 。|No. Whoever dropped it must be in trouble.
[koban mid] At the police box, Haru holds the wallet out across the desk. The officer offers a form.
clerk 255 happy hold,down hold=paper,l wear=police hat=police; haru 85 proud down,hold hold=wallet,r; + table 170 186 100
お巡りさん> 届[とど]けて=届ける くださって=くださる 、 ありがとう ございます 。 ここ に お名前[なまえ] を 。|Thank you for turning it in. Your name here, please.
[koban mid] The officer holds up a card from the open wallet and looks from it to Haru.
clerk 250 puzzled hold,hold hold=wallet,l;card,r wear=police hat=police; haru 85 puzzled
お巡りさん> … あの 、 これ は ご自分[じぶん] の お財布[さいふ] で は ？|…Excuse me, isn't this your own wallet?
[flash mid] Haru pats every pocket. Mike laughs.
haru R shock belly,hip; mike L laugh
! ガーン
ハル> 本当[ほんとう] だ ！ 朝[あさ] 、 家賃[やちん] を 下[お]ろした ん だった 。|It is! I took out the rent this morning!
? ハル は なぜ 財布[さいふ] を 届[とど]けました=届ける か 。 | 持[も]ち主[ぬし] が 困[こま]って=困る いる と 思[おも]った=思う から 。 | お礼[れい] が ほしかった から 。 | ミケ に すすめられた から 。
? 財布[さいふ] の お金[かね] は 何[なん] の ため の もの でした か 。 | 家賃[やちん] です 。 | 貯金[ちょきん] です 。 | 税金[ぜいきん] です 。
~ 〜に違いない means it must be so: a strong guess from the evidence. Lost money turned in to a 交番 really does come back remarkably often.

# m-n3-onaka | N3 | 静[しず]か な 図書館[としょかん] | The quiet library
[library wide] Haru and an old woman read at a library table. An old man stands reading by the shelves.
haru 135 happy hold,hold pose=sit face=1 hold=book,r; gran 290 plain pose=sit face=-1; jii 40 plain hold,down hold=book,l face=1 g=180 k=0.95; + chair 131 167 42 back; chair 294 167 42 back; table 210 150 100
! シーン
box> 図書館[としょかん] で は 、 ページ を めくる 音[おと] しか しない=する 。|In the library, the only sound is of turning pages.
[shock mid] Haru's stomach gives a mighty rumble. Haru clutches it.
haru C shock belly,belly
! グー
ハル> えっ ！|Oh no!
[library mid] Haru coughs loudly into a fist to cover it up. The old woman gives Haru a look.
haru R sweat mouth,belly; gran L puzzled
ハル> ごほん 、 ごほん 。 いやあ 、 風邪[かぜ] か な 。|Ahem. My, I wonder if I've caught a cold.
[library mid] The librarian leans down to the seated Haru and whispers behind a hand.
mei 235 happy mouth,down wear=apron lean=10; haru 95 sweat g=306
司書> 一階[いっかい] に 食堂[しょくどう] が ございます よ 。|There's a cafeteria on the first floor, if you need it.
[focus mid] An old man peeps out from behind a bookshelf, holding his stomach. Haru points at him.
jii 228 sweat belly,belly; haru 62 puzzled down,point face=1; + bookshelf 300 175 136
! グー
ハル> … 今[いま] の は 、 わたし じゃ ない です 。|…That one wasn't me.
[cafe mid] Five minutes later, Haru, the old woman and the old man eat together in the cafeteria. The old man raises his tea.
jii 285 happy down,up hold=tea,r; gran 170 happy down,hold hold=tea,r; haru 62 eat down,hold hold=onigiri,r face=1; + table 170 186 120
おじいさん> 勇気[ゆうき] ある 一人目[ひとりめ] に 、 乾杯[かんぱい] 。|To the one brave enough to go first.
? ハル は なぜ せき を しました=する か 。 | おなか の 音[おと] を ごまかす ため 。 | 風邪[かぜ] を 引[ひ]いた=引く ため 。 | 司書[ししょ] を 呼[よ]ぶ ため 。
? 司書[ししょ] は 何[なに] を 伝[つた]えました=伝える か 。 | 食堂[しょくどう] が ある こと 。 | 静[しず]か に して ほしい こと 。 | 閉館[へいかん] の 時間[じかん] 。
~ 〜しかしない with 音 means no other sound can be heard. The librarian never mentions the stomach: telling someone something useful is kinder.

# m-n3-yamabiko | N3 | 山[やま]びこ の 返事[へんじ] | The echo answers
[mountain wide] Haru stands on a mountain top with Mike, cups both hands and shouts across the valley.
haru 225 laugh mouth,mouth face=-1; mike 295 happy
ハル> ヤッホー ！|Yoo-hoo!
声> ヤッホー 。|Yoo-hoo.
[mountain wide] Haru throws up an arm and shouts something longer.
haru 225 laugh up,mouth face=-1; mike 295 happy
ハル> 今日[きょう] は いい 天気[てんき] だ ！|Beautiful weather today!
声> そう です ね 。 午後[ごご] は 崩[くず]れる らしい です よ 。|Isn't it? They say it'll turn bad this afternoon, though.
[shock mid] Haru goes rigid, hands on cheeks. Mike tilts their head.
haru R shock cheek,cheek; mike L puzzled
! ビクッ
ハル> 山[やま]びこ が 、 返事[へんじ] を した=する ！|The echo answered me!
[mountain wide] Haru bows and calls once more, very politely.
haru 225 sweat mouth,down pose=bow face=-1; mike 295 puzzled
ハル> あの 、 どちら様[さま] です か ！|Um, who am I speaking to?
声> 向[む]かい の 山[やま] の 者[もの] です ！|I'm on the mountain opposite!
[mountain wide] On the peak opposite, an old man waves. He has a flask of tea in his other hand.
jii 105 laugh hold,wave hold=tea,l face=1; + cloud 250 34 80 back
おじいさん> 毎日[まいにち] 返事[へんじ] を する の も 、 大変[たいへん] な ん です 。|It's hard work, answering everyone every day.
? 声[こえ] は 、 午後[ごご] の 天気[てんき] に ついて 何[なん] と 言[い]いました=言う か 。 | 悪[わる]く=悪い なる らしい 。 | ずっと 晴[は]れる らしい 。 | 雪[ゆき] が 降[ふ]る らしい 。
? 返事[へんじ] を して いた=いる の は だれ です か 。 | 向[む]かい の 山[やま] の おじいさん 。 | 本物[ほんもの] の 山[やま]びこ 。 | ミケ 。
~ 山びこ is an echo, once thought to be a mountain spirit. 〜らしい passes on what you've heard. どちら様ですか is the polite "who is it?"

# m-n3-supika | N3 | 聞[き]き間違[まちが]い | Misheard
[room mid] Haru speaks to a small robot standing on a table.
haru R happy down,hip; + table 55 182 90 back; robot 80 125 120
ハル> ねえ 、 電気[でんき] を 消[け]して=消す 。|Could you turn the lights off?
ロボット> 「 電気[でんき] に 、 恋[こい] して 」 を 再生[さいせい] します=する 。|Playing "In Love with the Light".
[flash mid] Loud music blares from the robot. Haru covers both ears.
haru R shock ear,ear; + table 55 182 90 back; robot 80 125 120
! ガタガタ
ハル> 違[ちが]う ！ 止[と]めて=止める ！|No! Stop it!
ロボット> 「 泊[と]めて=泊める 」 。 近[ちか]く=近い の ホテル を 探[さが]します=探す 。|"Put me up for the night." Searching for hotels nearby.
[room mid] Haru gives up with a tired shrug.
haru R tired shrug,shrug; + table 55 182 90 back; robot 80 125 120
ハル> もう いい 。 自分[じぶん] で やる 。|Never mind. I'll do it myself.
ロボット> すみません 。 よく わかりません でした 。|I'm sorry. I didn't quite catch that.
[nightroom mid] The light is off. Mike, curled up on a cushion, mutters to the robot.
mike 245 sleepy; + table 55 182 90 back; robot 80 125 120; cushion 245 186 110 back
ミケ> 明日[あした] 、 七時[しちじ] に 起[お]こして=起こす 。|Wake me at seven tomorrow.
ロボット> かしこまりました 。 おやすみ なさい=なさる 、 ミケ さま 。|Certainly. Good night, Mike.
[shock close] In the dark, Haru glares.
haru C! angry
ハル> なんで ミケ の 言[い]う こと だけ 聞[き]く ん だ 。|Why does it only listen to Mike?
? ハル は はじめ に 何[なに] を 頼[たの]みました=頼む か 。 | 電気[でんき] を 消[け]す こと 。 | 音楽[おんがく] を かける こと 。 | 朝[あさ] 起[お]こす こと 。
? ロボット は だれ の 言葉[ことば] を 正[ただ]しく=正しい 理解[りかい] しました=する か 。 | ミケ の 言葉[ことば] 。 | ハル の 言葉[ことば] 。 | だれ の 言葉[ことば] も 理解[りかい] しなかった 。
~ 消して (keshite) and 恋して (koishite) really are easy to mix up if you swallow the vowels, and 止めて, "stop it", sounds just like 泊めて, "let me stay the night". かしこまりました is the politest "certainly".

# m-n3-soba | N3 | 引[ひ]っ越[こ]し=引っ越す の あいさつ | Meeting the neighbors
[room wide] Ken's new room is full of boxes. Haru gives some advice, and Ken wonders.
haru 240 happy point,down face=-1; ken 105 puzzled chin,down face=1; + box 40 172 60 back; box 44 138 50 back; box 305 174 55 back
ハル> 隣[となり] の 人[ひと] に は 、 あいさつ して おいた ほう が いい よ 。|You'd better say hello to the neighbors.
ケン> 何[なに] を 持[も]って=持つ いけば いい ん だろう 。|What should I take them?
[tone mid] Ken knocks at a door with a small package in the other hand. Nobody answers.
ken 215 plain pat,hold hold=gift,r face=-1; + door 80 94 136 back
! シーン
ケン> 留守[るす] か 。 もう 五回目[ごかいめ] だ 。|Out again. That's the fifth time.
[nightroom mid] That night, Ken presses an ear to the wall.
ken 78 shock ear,down lean=-10 face=-1
! ガタガタ
ケン> だれ か いる … 。 でも 、 会[あ]った=会う こと が ない 。|Someone's in there… But we've never met.
[tone mid] Ken opens the front door in the morning and finds a small package hanging on the handle.
ken 235 puzzled down,chin face=-1; + door 80 94 136 back; gift 128 122 45
ケン> 手紙[てがみ] が ついて いる 。|There's a letter with it.
[focus mid] Ken reads the letter that came with it, and smiles.
ken C happy hold,down hold=letter,l
ケン> 「 五回[ごかい] とも 、 恥[は]ずかしくて=恥ずかしい 出[で]られません=出る でした 。 隣[となり] の 者[もの] です 。 」|"I was too shy to come to the door, all five times. From your neighbor."
[flash mid] Ken sticks a reply on the neighbor's door, smiling.
ken 215 happy pat,down face=-1; + door 80 94 136 back; letter 112 112 45
ケン> 「 これ から 、 手紙[てがみ] で よろしく お願[ねが]いします 。 」|"Then let's be neighbors by letter."
? 隣[となり] の 人[ひと] は なぜ 出[で]て=出る こなかった の です か 。 | 恥[は]ずかしかった=恥ずかしい から 。 | 留守[るす] だった から 。 | 怒[おこ]って=怒る いた=いる から 。
? 二人[ふたり] は これ から どう やって=やる 付[つ]き合[あ]います=付き合う か 。 | 手紙[てがみ] で 。 | 電話[でんわ] で 。 | 直接[ちょくせつ] 会[あ]って=会う 。
~ When you move, it's usual to take the neighbors a small gift such as a towel or sweets, though in big-city apartments many people now skip it. 五回とも means all five times.

# m-n3-tekiryo | N3 | 「 適量[てきりょう] 」 と は | How much is "the right amount"?
[kitchen mid] Haru, in an apron, checks a recipe beside a steaming pot.
haru R proud hold,down hold=paper,l wear=apron; + pot 100 160 80
ハル> 水[みず] 二百[にひゃく]ミリ 。 しょうゆ 大[おお]さじ 二[に] 。 ここ まで は 完璧[かんぺき] だ 。|Water, 200 milliliters. Soy sauce, two tablespoons. Perfect so far.
[shock close] Haru reads the next line and freezes.
haru C! shock wear=apron
! ガーン
ハル> 「 塩[しお] 、 適量[てきりょう] 」 … って 、 どのくらい ？|"Salt, the right amount"… How much is that?
[kitchen mid] Haru calls an expert.
haru R sweat ear,down hold=phone,l wear=apron; + pot 100 160 80
ハル> おばあちゃん 、 適量[てきりょう] って どのくらい ？|Grandma, how much is the right amount?
[room wide] Grandma kneels at her low table with the phone to her ear and laughs.
gran 150 laugh down,ear g=216 hold=phone,r,46; + kotatsu 150 172 108
おばあさん> ちょうど いい くらい だ よ 。|Just enough, dear.
[kitchen mid] Haru shakes salt into the pot with one hand and tastes with a spoon in the other.
haru 235 dizzy hold,bite hold=salt,l;spoon,r wear=apron; + pot 150 168 80
ハル> 説明[せつめい] に なって いない=いる ！|That doesn't explain anything!
[flash mid] Mei tastes a spoonful from a bowl, and their eyes turn to hearts. Haru looks worn out.
mei R love hold,bite hold=soup,l;spoon,r; haru L tired wear=apron
メイ> おいしい ！ 塩[しお] 、 どのくらい 入[い]れた=入れる の ？|It's delicious! How much salt did you put in?
ハル> … ちょうど いい くらい 。|…Just enough.
? ハル は 何[なに] が わかりません でした か 。 | 塩[しお] の 量[りょう] 。 | 水[みず] の 量[りょう] 。 | 料理[りょうり] の 時間[じかん] 。
? 最後[さいご] の ハル の 答[こた]え=答える は 、 だれ の 言葉[ことば] と 同[おな]じ です か 。 | おばあさん の 言葉[ことば] 。 | メイ の 言葉[ことば] 。 | レシピ の 言葉[ことば] 。
~ Recipes say 適量 for "as much as suits you" and 少々 for a small pinch. 説明になっていない means that what you said doesn't count as an explanation.

# m-n3-taimu | N3 | 十年後[じゅうねんご] の 自分[じぶん] へ | To myself in ten years
[park wide] Haru crouches under a tree and lifts an old tin out of the ground. Mei watches.
haru 240 happy pose=crouch face=-1; mei 305 happy face=-1; + tree 80 85 100 back; box 196 178 40
! ワクワク
ハル> あった ！ 十年前[じゅうねんまえ] に 埋[う]めた=埋める タイムカプセル だ 。|Here it is! The time capsule I buried ten years ago.
[park mid] Haru holds the letter from the tin. Mei leans in to look.
mei R happy lean=-8; haru L love down,hold hold=letter,r
メイ> 何[なん] て 書[か]いて=書く ある の ？|What does it say?
ハル> 「 十年後[じゅうねんご] の わたし へ 」 。|"To me, ten years from now."
[focus close] Haru reads the letter aloud, beaming.
haru C! happy
ハル> 「 もう 有名[ゆうめい] な 歌手[かしゅ] に なって いる と 思[おも]います=思う 。 」|"I expect you're a famous singer by now."
[tone mid] An awkward silence. Haru scratches their head, and Mei keeps both hands behind their back.
mei R plain back,back face=1; haru L sweat head,hold hold=letter,r
! シーン
メイ> … カラオケ は 、 上手[じょうず] に なった=なる よ ね 。|…Well, you've gotten better at karaoke.
[focus mid] Haru holds the letter in both hands, reads the last line, and cries.
haru C cry hold,hold hold=letter,both
ハル> 「 もし なって いなくて=いる も 、 毎日[まいにち] 笑[わら]って=笑う いれば=いる いい です 。 」|"But if you aren't, it's fine, as long as you laugh every day."
[flash mid] Haru writes a new letter at a table. Mei smiles.
mei R happy; haru L happy down,hold hold=pen,r; + table 170 186 110; letter 158 162 51
ハル> 「 十年前[じゅうねんまえ] の わたし へ 。 笑[わら]って=笑う います=いる よ 。 」|"To me, ten years ago. I do."
? 十年前[じゅうねんまえ] の ハル は 、 何[なに] に なりたかった=なる の です か 。 | 有名[ゆうめい]な=有名 歌手[かしゅ] 。 | 有名[ゆうめい]な=有名 作家[さっか] 。 | カラオケ の 店[みせ] の 店長[てんちょう] 。
? 手紙[てがみ] の 最後[さいご] で 、 一番[いちばん] 大切[たいせつ] だ と して いる こと は 何[なん] です か 。 | 毎日[まいにち] 笑[わら]う こと 。 | 有名[ゆうめい] に なる こと 。 | 練習[れんしゅう] を 続[つづ]ける こと 。
~ 書いてある describes the state of something written: what does it say? もし〜ても means "even if". The tone shift in the last line is what makes Haru cry.

# m-n3-takushi | N3 | 前[まえ] の 車[くるま] を 追[お]って ください | Follow that car
[street wide] Haru runs up to a waiting taxi, pointing down the road. The driver stands beside it.
haru 275 angry point,down pose=run face=-1; clerk 60 happy face=1 wear=suit hat=driver gloves=1; + taxi 150 132 110 back
ハル> 運転手[うんてんしゅ] さん 、 前[まえ] の 車[くるま] を 追[お]って ください ！|Driver, follow that car!
運転手> … 一度[いちど] 、 言[い]われて=言う みたかった ん です 。|…I've always wanted someone to say that.
[speed wide] The taxi races after a white van.
+ taxi 75 137 100; van 272 133 100
! ビュン
運転手> しっかり つかまって いて=いる ください ！|Hold on tight!
[focus mid] The driver's eyes shine in the rear-view mirror. Haru sweats on the back seat.
haru 75 sweat g=322; + rearmirror 222 52 100
運転手> で 、 犯人[はんにん] は 何[なに] を した=する ん です か 。|So, what has the criminal done?
ハル> 犯人[はんにん] ？ いえ 、 そう いう わけ で は … 。|Criminal? No, it's not like that…
[street wide] The van has stopped. It's a bakery van, and Haru throws up both arms in delight.
haru 255 love up,up face=-1; + van 100 127 110 back
! キラキラ
ハル> あの パン屋[や] さん 、 週[しゅう] に 一度[いちど] しか 来[こ]ない=来る ん です ！|That bakery van only comes once a week!
[street wide] The driver and Haru lean against the taxi and eat melon bread.
clerk 225 happy down,hold hold=bread,r wear=suit hat=driver gloves=1; haru 120 eat hold,down hold=bread,l; + taxi 170 132 110 back
! モグモグ
運転手> … 追[お]った かい が ありました=ある ね 。|…It was worth the chase.
? 運転手[うんてんしゅ] は なぜ うれしかった の です か 。 | 一度[いちど] 言[い]われて=言う みたかった 言葉[ことば] だった から 。 | 料金[りょうきん] が 高[たか]く=高い なる から 。 | パン が 好[す]き だった から 。
? 前[まえ] の 車[くるま] は 何[なん] の 車[くるま] でした か 。 | パン屋[や] の 車[くるま] 。 | 犯人[はんにん] の 車[くるま] 。 | 友達[ともだち] の 車[くるま] 。
~ そういうわけでは… leaves off ありません: "that isn't quite it". 〜かいがある means the effort was worth it.

# m-n3-hinan | N3 | 避難[ひなん]訓練[くんれん] | The fire drill
[office mid] An alarm rings. The boss reads from a sheet of paper. Haru yawns.
boss R proud hold,down hold=paper,l; haru L sleepy wear=work
部長> これ は 訓練[くんれん] です 。 落[お]ち着[つ]いて=落ち着く 外[そと] へ 出[で]ましょう=出る 。|This is a drill. Let's all go outside calmly.
[office wide] Ken and Haru stroll away from the stairs, chatting.
ken 215 happy pose=walk face=-1; haru 105 happy pose=walk face=-1 wear=work; + stairs 300 147 100 back
ケン> お昼[ひる] 、 何[なに] に する ？|What should we have for lunch?
ハル> 訓練[くんれん] の 後[あと] だ と 、 混[こ]む だろう ね 。|It'll be packed after the drill.
[street mid] Outside, the boss holds up a stopwatch and looks grim.
boss R angry hold,hip hold=stopwatch,l; haru L sweat wear=work
部長> 十五分[じゅうごふん] も かかりました 。 本当[ほんとう] の 火事[かじ] だったら 、 どう します=する か 。|That took fifteen minutes. What if it had been a real fire?
[focus mid] Mike raises a paw. The boss looks puzzled.
mike R proud up-l; boss L puzzled
ミケ> いい 考[かんが]え が あります=ある 。|I have an idea.
[speed wide] The next drill. Haru, Ken and the boss race out, laughing.
haru 250 laugh pose=run wear=work face=1; ken 160 laugh pose=run face=1; boss 70 laugh pose=run face=1
! ダダダ
アナウンス> 外[そと] で 、 無料[むりょう] の 弁当[べんとう] を 配[くば]って おります 。|Free lunches are being handed out outside.
[flash mid] The boss stares at the stopwatch. Mike eats a boxed lunch.
boss R shock hold,down hold=stopwatch,l; mike L cream; + bento 100 172 60
部長> … 四十秒[よんじゅうびょう] だ 。|…Forty seconds.
? 一回目[いっかいめ] の 訓練[くんれん] の 問題[もんだい] は 何[なん] でした か 。 | 時間[じかん] が かかりすぎた こと 。 | みんな が 走[はし]って=走る しまった こと 。 | けが人[にん] が 出[で]た=出る こと 。
? 二回目[にかいめ] は なぜ 速[はや]かった=速い の です か 。 | 無料[むりょう] の 弁当[べんとう] が あった から 。 | 本当[ほんとう] の 火事[かじ] だった から 。 | 部長[ぶちょう] が 怒[おこ]った=怒る から 。
~ 〜だったら、どうしますか asks about something that hasn't happened. Every school and office in Japan holds these drills, for fires and earthquakes.

# m-n3-chikoku | N3 | 遅刻[ちこく] の 言[い]い訳[わけ] | Excuses, excuses
[office wide] Haru arrives late and bows deeply to the boss, who sits at a desk with folded arms.
haru 255 sweat pose=bow face=-1 wear=work; boss 75 angry cross,cross pose=sit face=1; + chair 71 167 42 back; table 140 150 55; clock@9:40 158 30 32 back
ハル> すみません 、 電車[でんしゃ] が 遅[おく]れて=遅れる … 。|I'm sorry, the train was late…
部長> 昨日[きのう] も 同[おな]じ こと を 言[い]って いた=いる ね 。|You said the same thing yesterday.
[office mid] The next day, Haru scratches their head and tries something new.
haru R sweat down,head wear=work; boss L angry cross,cross
ハル> おばあさん を 助[たす]けて=助ける いた=いる もの です から 。|You see, I was helping an old lady.
部長> それ は 先週[せんしゅう] 聞[き]いた=聞く 。|I heard that one last week.
[street wide] On the third day, Haru really does carry an old lady's bags for her.
gran 105 happy; haru 225 tired down,down hold=bag,l;suitcase,r face=-1 wear=work
おばあさん> 助[たす]かった よ 。 急[いそ]いで=急ぐ いた=いる ん じゃ ない の ？|You've been a great help. Weren't you in a hurry?
[office mid] Haru staggers in, an hour late. The boss waits with hands on hips.
boss R angry hip,hip; haru L dizzy belly,down wear=work
部長> さて 、 今日[きょう] の 言[い]い訳[わけ] は ？|Well then, what's today's excuse?
ハル> … 信[しん]じて=信じる もらえない=もらう と 思[おも]います=思う 。|…I don't think you'll believe me.
[flash wide] The old lady walks in behind Haru and waves. The boss jumps.
gran 275 happy wave,down face=-1; haru 170 shock wear=work; boss 65 shock pose=jump face=1 k=0.95 g=196
! ビクッ
おばあさん> あら 、 うちの 子[こ] が お世話[せわ] に なって います=いる 。|Oh, thank you for looking after my child.
部長> か 、 母[かあ]さん ！|M-Mom!
? ハル の 二[ふた]つ目[め]=:second の 言[い]い訳[わけ] は 何[なん] でした か 。 | おばあさん を 助[たす]けて=助ける いた=いる 。 | 電車[でんしゃ] が 遅[おく]れた=遅れる 。 | 寝坊[ねぼう] した=する 。
? 助[たす]けた=助ける おばあさん は だれ でした か 。 | 部長[ぶちょう] の お母[かあ]さん 。 | ハル の おばあさん 。 | 近所[きんじょ] の 人[ひと] 。
~ 〜ものですから gives a reason apologetically. Haru's boss calls their mother 母さん at home, but would say 母 to a client.

# m-n3-yume | N3 | 夢[ゆめ] の 中[なか] で | In my dream
[night wide] Haru flies high over the town, arms stretched out in front.
haru 170 love pose=fly k=0.9 g=116 face=1
ハル> 飛[と]んでる=飛ぶ ！ 本当[ほんとう] に 飛[と]んでる=飛ぶ ！|I'm flying! I'm really flying!
[night wide] Mike flies alongside and looks at Haru.
mike 262 plain pose=jump g=110; haru 120 puzzled pose=fly k=0.9 g=116 face=1
ミケ> 夢[ゆめ] です よ 、 これ 。|This is a dream, you know.
ハル> 知[し]ってる=知る 。 だから 、 起[お]こさないで=起こす 。|I know. So don't wake me up.
[nightroom wide] Haru lies awake under the quilt in the dark.
haru 160 sad pose=bed face=-1 g=188; + futon 175 188 100
! シーン
ハル> … もう 少[すこ]し 飛[と]んで=飛ぶ いたかった=いる のに 。|…I wanted to fly a little longer.
[room mid] At breakfast, Haru spreads both arms and tells Mei about it.
mei R happy; haru L happy out,out; + table 170 186 110; rice 215 141 66; soup 150 148 63
ハル> 空[そら] を 飛[と]ぶ 夢[ゆめ] を 見[み]た=見る ん だ 。 ミケ も いた=いる よ 。|I dreamed I was flying. Mike was there, too.
[shock mid] Mike speaks without looking up from a bowl.
mike 190 smug; + ramen 118 172 60
! ギクッ
ミケ> ゆうべ は 、 風[かぜ] が 強[つよ]かった=強い です ね 。|It was windy last night, wasn't it?
? ハル は なぜ 「 起[お]こさないで=起こす 」 と 言[い]いました=言う か 。 | 夢[ゆめ] を 続[つづ]けたかった=続ける から 。 | まだ 朝[あさ] で は なかった=ない から 。 | 疲[つか]れて=疲れる いた=いる から 。
? ミケ の 最後[さいご] の 言葉[ことば] から 、 何[なに] が わかります か 。 | ミケ も 同[おな]じ 夢[ゆめ] に いた=いる らしい 。 | ミケ は 天気[てんき] に 興味[きょうみ] が ある 。 | ミケ は よく 眠[ねむ]れなかった=眠る 。
~ You see a dream in Japanese: 夢を見る. 〜ていたかったのに is a sigh over something you wanted to go on doing.

# m-n3-kaidan | N3 | 怖[こわ]い 話[はなし] | A scary story
[nightroom wide] On a summer night, Mei and Haru kneel on either side of a lantern. Mei tells a ghost story, and Haru hides behind both hands.
mei 240 smug pose=seiza face=-1; haru 100 sweat cheek,cheek pose=seiza face=1; + lantern 170 149 100
メイ> 夜中[よなか] に 、 だれ も いない=いる はず の 台所[だいどころ] から … 。|In the middle of the night, from a kitchen that should be empty…
[shock close] Haru can hardly bear to listen.
haru C! shock
! ドキドキ
ハル> 台所[だいどころ] から 、 何[なに] ？|From the kitchen, what?
[nightroom mid] A noise comes from the kitchen. Mei and Haru both turn toward it, wide-eyed.
mei R shock cheek,down face=-1; haru L shock down,cheek face=-1
! ガタガタ
メイ> … 今[いま] の 音[おと] 、 わたし じゃ ない よ 。|…That noise wasn't me.
[nightroom wide] The two creep along with the lantern, Haru keeping behind Mei.
haru 225 cry down,down hold=lantern,r pose=walk face=-1; mei 130 sweat pose=walk face=-1
ハル> 先[さき] に 行[い]って よ 。|You go first.
メイ> 見[み]=見る に 行[い]こう=行く って 言[い]った=言う の は ハル でしょ 。|You're the one who wanted to check.
[flash mid] In the kitchen, Mike freezes in front of the open fridge.
mike 210 shock; + fridgeopen 90 118 190 back
! ギクッ
ミケ> … うらめし や … 。|…I have come to haunt you…
? 台所[だいどころ] の 音[おと] の 正体[しょうたい] は 何[なん] でした か 。 | 冷蔵庫[れいぞうこ] を 開[あ]けた=開ける ミケ 。 | 本物[ほんもの] の お化[ば]け 。 | 風[かぜ] の 音[おと] 。
? メイ の 話[はなし] の 台所[だいどころ] に は 、 だれ が いる はず でした か 。 | だれ も いない=いる はず でした 。 | ミケ が いる はず でした 。 | ハル が いる はず でした 。
~ だれもいないはずの makes a description out of 〜はず: a kitchen where nobody should be. うらめしや is what ghosts say in old tales. Mike is improvising.

# m-n3-toumin | N3 | 冬眠[とうみん] する つもり だった=だ のに | I was supposed to hibernate
[nightroom wide] Kumada the bear sits up in bed behind a thick quilt, eyes already closed. Snow falls outside the window.
kumada 190 sleepy pose=seiza g=172; + futon 170 186 120
くまだ> よし 。 春[はる] まで 起[お]きない=起きる ぞ 。|Right. I'm not getting up till spring.
[room mid] Haru stands in the doorway with a package. Kumada sits up, half asleep.
haru R happy hold,hold hold=box,both; kumada L tired
ハル> くまだ さん 、 荷物[にもつ] が 届[とど]きました=届く よ 。|Kumada, a package came for you.
くまだ> … 今[いま] 、 寝[ね]た=寝る ところ な ん だ けど 。|...I'd only just fallen asleep.
[focus close] Kumada stares at the package with wide eyes.
kumada C! shock hold=box,both
くまだ> これ 、 去年[きょねん] の 冬[ふゆ] に 頼[たの]んだ=頼む 枕[まくら] だ 。|This is the pillow I ordered last winter.
[room wide] Kumada is wide awake, with hearts in his eyes. Haru looks worried.
kumada R love up,up; haru L sweat
くまだ> うれしくて=うれしい 、 眠[ねむ]れなく なった=なる 。|I'm so happy that now I can't sleep.
ハル> え 、 春[はる] まで … ？|What, until spring...?
[street wide] The next morning. Kumada, in an apron and with dark circles under his eyes, serves coffee from a street stall with a short split curtain.
kumada 226 tired wear=apron g=216; haru 66 laugh face=1; + coffeestall 226 184 110 back; coffeefront 226 184 110
くまだ> 眠[ねむ]れない 人[ひと] の ため の コーヒー 、 始[はじ]めました=始める 。|Now serving: coffee for people who can't sleep.
ハル> それ 、 逆[ぎゃく] じゃない です か 。|Isn't that backwards?
? くまだ は 、 どうして 眠[ねむ]れなく なりました=なる か 。 | 枕[まくら] が 届[とど]いて=届く 、 うれしかった=うれしい から です 。 | コーヒー を 飲[の]んだ=飲む から です 。 | 外[そと] が 寒[さむ]かった=寒い から です 。
? 枕[まくら] を 頼[たの]んだ=頼む の は 、 いつ です か 。 | 去年[きょねん] の 冬[ふゆ] です 。 | 昨日[きのう] です 。 | 春[はる] です 。
~ 〜たところ means something has only just happened: 寝たところ, "I'd just fallen asleep". 眠れなくなる is to become unable to sleep.
`;
