# Symbols and gestures

Two lessons and five games about the marks people in Japan write (○, ×, △, ◎ and more) and what their hands and bodies are saying. They're at `#/gestures`, and the full list with its sources is at `#/gestures/guide`.

No native speaker has checked the Japanese or the customs. Each fact comes from a source that was opened and read, listed below with the date.

## The files

| File | What's in it |
| --- | --- |
| `client/gestures-list.js` | The seven lessons and games, their stamps and covers. The server reads this |
| `client/gestures.js` | The pages, and how each game is played |
| `client/gestures-facts.js` | Every fact in both languages, its picture and source, and what each picture shows in words |
| `client/gestures-signs.js`, `gestures-hands.js` | The lessons: five cards at each level |
| `client/gestures-ok.js` | "OK or not?" and the forms in "Circle or cross?" |
| `client/gestures-talk.js` | "What are they telling you?", "Count with me" and "Answer without words" |
| `client/gestures-art.js` | Marks, laundry and map symbols, and townspeople doing the gestures |
| `client/hands.js` | Close-up hands. See [HANDS.md](HANDS.md) |
| `client/gestures-words.js` | Meanings for words the course doesn't teach |
| `client/gestures-stamps.js` | One stamp for each level of each lesson and game |

## Rules for changing them

- Everything is a pair, `{ en, ja }`. Every kanji has its reading, and particles are words of their own (`手[て] を`), so each word can be tapped.
- Each level, from New to N1, has its own situations. They're never the same ones with longer sentences.
- A wrong answer is explained and stays open to try again. Nothing is timed, and nothing is lost.
- A mark never relies on its color, and a movement is always shown as numbered steps too. Each picture is also described in words.
- **The camera is never used.** People count along with their own hands, and nobody checks.
- Say "often" when age, region or the person matters. Leave out what can't be confirmed.
- ○ on an allergy table can mean "contains it". Never teach it as "safe". When the table can't settle it, "Not OK" is as right as "It depends" (`also` in `gestures-ok.js`).
- Whoever says a line is the one in the picture. The penguin is the learner, and only station staff wear a cap. Somebody on the phone has a phone.
- Every round of "What are they telling you?" asks what the person means, so guessing isn't enough.
- Gestures aren't Japanese Sign Language, which is a full language with its own grammar. Don't call signed Japanese "not real" sign language either: the Japanese Federation of the Deaf objects to that split.

`test/gestures.test.js` checks most of this.

## Sources

| Fact | Source | Checked |
| --- | --- | --- |
| Circle: yes, right, fine | [コトバンク「丸」](https://kotobank.jp/word/%E4%B8%B8-137471) | 2027-01-01 |
| Cross: no, wrong | [コトバンク「ばつ」](https://kotobank.jp/word/%E3%81%B0%E3%81%A4-602173) | 2027-01-01 |
| Double circle: even better | [コトバンク「二重丸」](https://kotobank.jp/word/%E4%BA%8C%E9%87%8D%E4%B8%B8-591818) | 2027-01-01 |
| Triangle: somewhere in between | [小田原市 予約カレンダーの見方](https://www.city.odawara.kanagawa.jp/global-image/units/484011/1-20210517133645.pdf) | 2027-01-01 |
| A check mark can mean wrong | [Nippon.com](https://www.nippon.com/en/articles/-/14010) | 2027-01-01 |
| Flower circle: wonderful work | [コトバンク「花丸」](https://kotobank.jp/word/%E8%8A%B1%E4%B8%B8-603737) | 2027-01-01 |
| Always find the key | [三木市 公共施設予約](https://www.city.miki.lg.jp/uploaded/attachment/36382.pdf) | 2027-01-01 |
| Circle your answer | [岡山市 申請書の記入案内](https://www.city.okayama.jp/schoolnavi/cmsfiles/contents/0000083/83500/02.pdf) | 2027-01-01 |
| A check mark in a box: chosen | [武蔵野市 申込書](https://www.city.musashino.lg.jp/_res/projects/default_project/_page_/001/006/344/moushikomirei.pdf) | 2027-01-01 |
| ※ Here comes a note | [コトバンク「米印」](https://kotobank.jp/word/%E7%B1%B3%E5%8D%B0-504742) | 2027-01-01 |
| 〒 Zip code | [国立国会図書館 レファレンス協同データベース](https://crd.ndl.go.jp/reference/entry/index.php?id=1000001215&page=ref_view) | 2027-01-01 |
| 々 Same again | [コトバンク「々」](https://kotobank.jp/word/%E3%80%85-597338) | 2027-01-01 |
| 〃 The same as above | [コトバンク「踊り字」](https://kotobank.jp/word/%E8%B8%8A%E3%82%8A%E5%AD%97-453553) | 2027-01-01 |
| 〆 Sealed, or closed | [コトバンク「締め」](https://kotobank.jp/word/%E7%B7%A0%E3%82%81-523972) | 2027-01-01 |
| ¥ or 円, not both | [弥生 請求書の円マーク](https://www.yayoi-kk.co.jp/seikyusho/oyakudachi/invoice-enmark) | 2027-01-01 |
| Allergy tables: ○ can mean "contains it" | [安楽亭 アレルギー情報](https://anrakutei.jp/allergy/) | 2027-01-01 |
| 空車: good news | [コトバンク「空車」](https://kotobank.jp/word/%E7%A9%BA%E8%BB%8A-467323) | 2027-01-01 |
| The faucet lever: lift it | [TOTOリモデルサービス](https://trs.jp.toto.com/blog/68/post_1548-kitchen-faucet-replacement) | 2027-01-01 |
| Laundry labels: five shapes | [消費者庁 洗濯表示](https://www.caa.go.jp/policies/policy/representation/household_goods/guide/wash_01.html) | 2027-01-01 |
| Laundry labels changed again in 2024 | [消費者庁 洗濯表示（令和6年8月20日以降）](https://www.caa.go.jp/policies/policy/representation/household_goods/guide/wash_02.html) | 2027-01-01 |
| Game pads: ○ and × swapped | [PlayStation公式サポート](https://www.playstation.com/ja-jp/support/hardware/ps5-button-functions/) | 2027-01-01 |
| Evacuation signs: ○ for this danger, × for that one | [内閣府 防災担当](https://www.bousai.go.jp/kyoiku/zukigo/pdf/symbol_03.pdf) | 2027-01-01 |
| Signs on maps | [国土地理院 地図記号一覧](https://www.gsi.go.jp/kohokocho/map-sign-tizukigou-2022-itiran.html) | 2027-01-01 |
| Arms in a circle: yes! Arms crossed: no! | [Nippon.com](https://www.nippon.com/en/articles/-/14010) | 2027-01-01 |
| Finger ring: OK | [日本大百科全書「 指 」](https://kotobank.jp/word/%E6%8C%87-455111) | 2027-01-01 |
| Pointing at your nose: me? | [広島大学『比較日本文化学研究』14](https://hiroshima.repo.nii.ac.jp/records/2025763) | 2027-01-01 |
| Palm down, fingers waving: come here | [Nippon.com](https://www.nippon.com/en/articles/-/19847) | 2027-01-01 |
| Palms together before a meal | [Jタウンネット調査（at home VOX）](https://www.athome.co.jp/vox/jtown/town/31667/) | 2027-01-01 |
| Hand waving in front of the face: no, thanks | [JALT Journal 26(2)](https://jalt-publications.org/sites/default/files/pdf-article/jj-26.2-art1.pdf) | 2027-01-01 |
| A small bow: hello, excuse me | [山形大学 マナー資料](https://www.yamagata-u.ac.jp/jp/files/7216/1711/6891/2021___.pdf) | 2027-01-01 |
| How deep? About 15, 30 and 45 degrees | [岐阜県 接遇研修資料](https://www.pref.gifu.lg.jp/uploaded/attachment/77968.pdf) | 2027-01-01 |
| Hand up in class | [埼玉県教育委員会 彩と武蔵の学習帳](https://www.pref.saitama.lg.jp/documents/148395/ayatomusashi-nichi-4.pdf) | 2027-01-01 |
| Peace sign: say cheese | [デジタル大辞泉「 ピースサイン 」](https://kotobank.jp/word/%E3%81%B4%E3%83%BC%E3%81%99%E3%81%95%E3%81%84%E3%82%93-3216700) | 2027-01-01 |
| Finger on the lips: quiet | [デジタル大辞泉「 指を唇に当てる 」](https://kotobank.jp/word/%E6%8C%87%E3%82%92%E5%94%87%E3%81%AB%E5%BD%93%E3%81%A6%E3%82%8B-652163) | 2027-01-01 |
| Cutting through: excuse me | [LIVE JAPAN](https://livejapan.com/en/in-tokyo/in-pref-tokyo/in-tokyo_train_station/article-a0001481/) | 2027-01-01 |
| Taking a card with both hands | [金沢工業大学 ビジネスマナー研修](https://www.kanazawa-it.ac.jp/gstation/pdf/manners_text.pdf) | 2027-01-01 |
| Little fingers hooked: I promise | [コトバンク「指切り」](https://kotobank.jp/word/%E6%8C%87%E5%88%87%E3%82%8A-510388) | 2027-01-01 |
| Nodding along: I'm listening | [コトバンク「相槌」](https://kotobank.jp/word/%E7%9B%B8%E6%A7%8C-421558) | 2027-01-01 |
| A nod isn't always a yes | [H. M. Taylor, ERIC ED119489](https://files.eric.ed.gov/fulltext/ED119489.pdf) | 2027-01-01 |
| Counting by folding fingers in | [西山豊（大阪経済大学）「指で数える」](https://yutaka-nishiyama.sakura.ne.jp/math2010j/finger_j.pdf) | 2027-01-01 |
| Showing a number: index finger first | [西山豊（大阪経済大学）「指で数える」](https://yutaka-nishiyama.sakura.ne.jp/math2010j/finger_j.pdf) | 2027-01-01 |
| Keeping score with 正 | [Unicode L2/16-046（K. Lunde・三浦大介）](https://www.unicode.org/L2/L2016/16046-ideo-tally-marks.pdf) | 2027-01-01 |
| The ring turned up: money | [国際交流基金 アジアセンター](https://asiawa.jpf.go.jp/partners/voice/blog/2019-11-29/) | 2027-01-01 |
| Palms together: thanks, please or sorry | [デジタル大辞泉「 手を合わせる 」](https://kotobank.jp/word/%E6%89%8B%E3%82%92%E5%90%88%E3%82%8F%E3%81%9B%E3%82%8B-573164) | 2027-01-01 |
| Janken: rock, paper, scissors | [コトバンク「じゃんけん」](https://kotobank.jp/word/%E3%81%98%E3%82%84%E3%82%93%E3%81%91%E3%82%93-3155562) | 2027-01-01 |
| A bow speaks with time as well | [『心理学研究』85(6)](https://www.jstage.jst.go.jp/article/jjpsy/85/6/85_85.14005/_article/-char/ja) | 2027-01-01 |
| V with the back of the hand | [Cambridge Dictionary](https://dictionary.cambridge.org/dictionary/english/v-sign) | 2027-01-01 |
| Hand on the chest: me | [広島大学『比較日本文化学研究』14](https://hiroshima.repo.nii.ac.jp/records/2025763) | 2027-01-01 |
| The experts don't agree on bows | [Nippon.com「由来からひもとく礼儀作法」](https://www.nippon.com/ja/guide-to-japan/gu020001/) | 2027-01-01 |
| Guts pose: I did it! | [コトバンク「ガッツポーズ」](https://kotobank.jp/word/%E3%81%8C%E3%81%A4%E3%81%A4%E3%81%BD%E3%83%BC%E3%81%9A-3209304) | 2027-01-01 |
| Thumb or little finger alone | [日本大百科全書「 指 」](https://kotobank.jp/word/%E6%8C%87-455111) | 2027-01-01 |
| Three cuts on the sumo ring | [レファレンス協同データベース（千葉県立中央図書館）](https://crd.ndl.go.jp/reference/entry/index.php?id=1000083453&page=ref_view) | 2027-01-01 |
| This isn't sign language | [全日本ろうあ連盟 手話言語に関する見解](https://www.jfd.or.jp/2018/06/19/pid17838) | 2027-01-01 |

"Sorry" for palms together comes from [LIVE JAPAN](https://livejapan.com/en/in-tokyo/in-pref-tokyo/in-tokyo_train_station/article-a0001481/), checked 2027-01-01. The dictionary only gives thanks and pleading. Opening the little finger first at six comes from a [Kiryu Medical Association column](http://kiryu.gunma.med.or.jp/2372/), checked 2027-01-01, where the writer says most adults do it.

## Weaker sources

These rest on one source, or on one that isn't a reference work. They're worded with care, and a better source would be welcome.

- The hand held out when passing in front of people: a travel site. Dictionaries use 手刀を切る only for the sumo gesture.
- Money as the ring turned palm up: a personal account on a Japan Foundation site. Dictionaries confirm that the ring can mean money, but not which way up.
- Palms together before a meal, and how it differs by region: a web poll of 1,039 votes from 2015.
- "Rude in some places" for the OK ring: a university handout without a reference, so no country is named.
- 〒 coming from テ: the library reference says so, but other accounts exist, so the app calls it the usual explanation. Japan Post's own history page only gives the year, 1887.
- A deep bow for seeing customers off: [山形大学 マナー資料](https://www.yamagata-u.ac.jp/jp/files/7216/1711/6891/2021___.pdf), checked 2027-01-01. Other training may teach something else, so the app says "some".
- The 2021 Hiroshima study (nose and chest for "I"): its site didn't answer on 2027-01-01, so it was not read again that day.

## Left out, and why

- **The map mark for a temple.** A manji has to face left (卍). The mirrored form is the Nazi symbol, and a drawing slip would be serious. Any picture that needs one should use the character 卍 itself and explain it.
- **Tipping an imaginary sake cup.** It's real, but it shows drinking, which could raise the app's age rating.
- **Crossed index fingers for the bill**, and that it comes from 〆: only a student paper and blogs. Say お会計お願いします.
- **Grinding sesame for flattery, horns for an angry boss, a fist on the nose for boasting:** the phrases are in dictionaries, but no good source describes the movements, and all of them make fun of somebody.
- **Showing six to ten to somebody else:** no reliable source. The games only show one to five, and count to ten for yourself.
- **Where the pinky promise comes from:** not suitable for children.
- **Palm-up beckoning being rude in Japan:** often repeated, but the page that said so is gone.
- **Raising a hand for a waiter:** only calling out and the call button are confirmed.
- **The colors of hot and cold faucets, and the post office mark on maps:** not confirmed.
- **The toilet panel, road signs and exit signs:** other lessons teach these.
