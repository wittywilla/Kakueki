# Writing course content

> [!TIP]
> Just want to add a lesson to your own Kakueki? [Make one by filling in boxes](SERVER.md#make-your-own). This page is for people who write the course files themselves.

All content is plain text in `content/`. Numbered files (`vocab-n4-2.txt`, `kanji-4.txt`, `grammar-4.txt`) load after the unnumbered ones, and entries that already exist are skipped, so add new files rather than editing old ones.

- **Vocabulary** `content/vocab-n4.txt`: a station header `# English name|日本語|romaji`, then about 18 to 24 related words as `word|kana|pos|meaning`. `pos` is one of `n vs v1 v5 vk adj-i adj-na adv exp pn num ctr conj`. `vs` words are the bare noun. Kana is hiragana, or katakana for loanwords. Meanings are short, in American spelling, and different from the meaning of any other word in the course, because they appear as quiz options.
- **Examples and notes for words** `content/examples-n4.txt`: see [Examples for words](#examples-for-words) below.
- **Kanji** `content/kanji.txt`: a level header `# N4`, then `字|オン,オン|くん,くん|meaning|strokes`. Kun readings are the kanji's own part only (`食` is た). At least one on reading, unless the official list gives none (<ruby>株<rt>かぶ</rt></ruby> has only かぶ); at most three of each, commonest first. No kanji may repeat across files.
- **Grammar** `content/grammar.txt`: `# N4`, then `@ title|short meaning`, one paragraph of explanation, then two examples as `- sentence|English|wrong,wrong,wrong`. Sentences use spaces between tokens, `漢字[かんじ]` furigana on every kanji, and `{…}` around the tested part. The three wrong options must be clearly wrong in that sentence, not just less common. Explain nuance: formality, who says it, what it implies, and what learners confuse it with.
- **Daily life and Tokyo speech** `content/ekimae.txt` and `content/tokyo.txt`: a header as for vocabulary, then `phrase|kana|version|meaning|who or style|note`. The version is a plainer way to say it in `ekimae.txt`, and the textbook way in `tokyo.txt`. The fifth part is `staff say` or `you say` in the first, and a style such as `casual` in the second.
- **Pitch accent** `content/pitch.txt`: `word|kana|accent|meaning`. The accent is 0 for flat, or the number of the beat after which the voice drops.
- **Tokyo situations** `content/situations.json`: a place, a scene, a question and its options. Each option is the words, whether it's right, and why.
- **Practice tests** `content/exams/n5.json` and the others: a list of questions with an `id`, `section`, `type`, `stem`, `options`, the number of the right `answer` counting from 0, and an `explain` that says why.
- **Stories** `content/journeys.txt`: the format is documented at the top of that file. A scene with no `->` runs on into the next one.
- **Conversations** `content/talks-n5.txt` to `talks-n1.txt`, and **Ekimae Radio** `content/radio.txt`: see [below](#conversations-and-ekimae-radio).
- **The newspaper** `content/news-n5.txt` to `news-n1.txt` (any other file whose name starts with `news-n` is read too, such as `news-n1-2.txt`), and **News in brief** `content/briefs-n3.txt` to `briefs-n1.txt`: see [below](#ekimae-shimbun-the-newspaper).
- **Manga** `client/manga-long.js`, and `client/manga-n5.js` to `manga-n1.js`: see [below](#manga).

## Lessons of your own

The [lesson maker](SERVER.md#make-your-own) writes these for you. This is what's inside, in case you'd like to read or write one by hand. **Share** gives you the same text, in a file ending in `.kakueki.txt`.

```
// A line like this is a comment
== lesson
id | k3f9x2
level | N5
stop | Grandma's kitchen | おばあちゃんの台所 | obaachan no daidokoro
after | First words
by | Your name
== words
鍋|なべ|n|cooking pot
```

`after` and `by` are optional. Without `after`, the stop goes at the end of the line. The parts after `lesson` can be any of these, once each. A lesson needs at least one word or grammar point.

- `== words`: `word|kana|type|meaning`
- `== examples`: as in [Examples for words](#examples-for-words), for this lesson's words
- `== grammar`: `@ pattern|meaning`, then an explanation, then `- sentence with {gap}|English|three,wrong,answers`
- `== talk`: as in [Conversations](#conversations-and-ekimae-radio). Its id is `own-`, then the lesson's id
- `== story`: as in the other stories, with the kind `story`. Its id is made the same way

One lesson can have up to 200 words, 40 grammar points, 20 conversations and 20 stories. Kakueki checks the whole file first. If something's wrong with it, the lesson is left out and the rest of the course carries on.

## Examples for words

Each word in a vocabulary file can have example sentences and a short note. They go in a separate file for each level, `content/examples-n5.txt` to `content/examples-n1.txt`, so the word lists stay short and easy to read. Extra files such as `examples-n3-2.txt` work too.

```
# Every day
@ 着く|つく
- 九時[くじ] に 東京[とうきょう] に {着[つ]きます} 。|I get to Tokyo at nine.
! The place you reach takes に, not を.
```

- `@ word|kana` says which word it is. Copy both parts exactly from the vocabulary file. The order doesn't matter.
- `- sentence|English` is an example. One or two is plenty. Write the Japanese as in grammar examples: spaces between words and around punctuation, `漢字[かんじ]` furigana on every kanji, and one `{…}` around the word being taught, in whatever form it takes.
- `! note` is optional, and there's only one for each word. Write one only where a learner would really go wrong: politeness, nuance, pairs such as <ruby>開<rt>あ</rt></ruby>く and <ruby>開<rt>あ</rt></ruby>ける, which particle to use, or a word that looks like an English one but isn't.
- Lines starting with `#` are headings for whoever is editing. The app ignores them.

Keep sentences short, and use words and grammar from that level or below. The English should be what someone would really say, not a word-for-word translation.

A word with no entry works as before. An entry for a word that isn't in the course is ignored by the app, so renaming a word can't break anything, but the tests will point it out. To check as you write, run `node test/examples-lint.js n5`, which also lists the words that still need an example. If a line can't be read, the message gives the file and the line number.

In the app's data, a word gains `examples`, a list of `{ jp, en }`, and `note`. Each is left out when there isn't one.

## Everything else

Writing about LGBTQ+ people? Read [INCLUSION.md](INCLUSION.md) first.

Everything must be original writing. The JLPT publishes no official lists, so choose items commonly taught at each level. Run `npm test` to check it.

## Visiting and living in Japan

Each topic has three parts, and a test checks that all of them are there.

| Part | Where it lives |
|---|---|
| The topic: who it's for, its levels and what it goes with | `client/abroad-topics.js` |
| About ten phrases, as one stop | `content/visiting.txt` or `content/living.txt` |
| Scenes to practice | `client/abroad-help.js`, `abroad-visit.js`, `abroad-trip.js`, `abroad-settle.js` and `abroad-life.js`, written with the helpers in `client/abroad-kit.js`. More levels of the same topics are in the files ending in `-more.js` |
| Japanese only | `client/japanese-only.js` and the `client/abroad-ja-….js` files |
| Facts | `client/abroad-facts.js` |

- **Facts need an official source**, such as a ministry, a city or a public service, and the day you read it. Say when a rule differs by city or person. Change the date only after you've read the page again.
- **Forms are always filled in for somebody made up.** Never ask for anyone's own details.
- **Words the course doesn't teach** need a short meaning in `client/abroad-words.js`. The test lists any that are missing.
- **Names of shops, towns and companies are made up.** Public offices and public phone lines use their real names.
- **Every topic has a scene at every level**, from newcomers (`NEW`) to N1. Each is a different situation, not the same one with harder words.
- **Japanese only** replaces the English around a scene with simple Japanese. In the `abroad-ja-….js` files, each line is `English|日本語[にほんご]`, and the English must match the scene exactly. If you change a line of English, change it there too. The test lists any that are missing. Hints mustn't give the answer away.
- **From N3 up, questions come in Japanese**, and the English button shows what they mean. Getting around and these topics share this, in `client/japanese-only.js`. Japanese can sit beside the English, as `{ en, ja }`, or in the `abroad-ja-….js` files.
- **Safety facts stay readable in the person's own language**, even with Japanese only on.
- **The place must fit the scene.** A city office, a station desk and a tax office are separate drawings in `client/abroad-art.js`.
- Paths only suggest. Nothing may be hidden or locked because of one.

## Conversations and Ekimae Radio

Lines that start with `//` are comments. Japanese is written as in the grammar file: spaces between words, and `漢字[かんじ]` furigana on every kanji. Any file called `talks-something.txt` is loaded.

```
@ n5-tea | N5/At the café | カフェで | At a café | order and pay at a café | diner-room
& 店員 | Waiter
店員> お決[き]まり です か 。|Are you ready to order?
ミケ> 紅茶[こうちゃ] を お願[ねが]いします 。|A tea, please.
- 紅茶[こうちゃ] が あります 。|There is tea.|This says there is some. It doesn't order it.
? What does Mike order? | Tea | Coffee | Cake
~ A note about manners or usage.
= To a friend | 何[なに] に する ？ | What are you having?
```

| Line | What it is |
|---|---|
| `@` | id, stop (`level/English name`), Japanese title, English title, goal, picture. The goal follows "You can", so leave those words out. The picture is a room from `client/art.js`. If the stop is renamed or removed, the conversation stays in Read and only loses its link. |
| `&` | Gives someone another description in this conversation only. |
| `Name>` | A spoken line, then its English. `ミケ>` is always the learner's part. You can add how they feel as a third part, such as `surprised` or `worried`. The names are at the top of `client/react.js`. Without one it's picked from the English, and `none` stops that. |
| `-` | A wrong choice for the learner's line above, its English, and why it doesn't fit. N5 lines need two. |
| `+` | Another answer to accept when the learner types the line above. |
| `!` | `expression\|tip`. In free answers (N2 and N1), using any one of these counts. |
| `?` | A listening question, the right answer, then two wrong ones. At N1, write all of it in Japanese, and ask for something nobody says outright: a reason, a feeling or what happens next. |
| `~` | A note shown at the end. |
| `=` | Who you're talking to, the same thing said to them, and its English. |

Your part gets harder by level: choosing at N5, putting words in order at N4, typing at N3, and answering freely at N2 and N1. Each time someone finishes a conversation, it goes up one step.

**Radio** uses the same lines, without the learner's part. Its header is `@ id | level | Japanese title | English title | kind of item`. Aim for 40 to 90 seconds and two or three questions. Questions are in English for N5 and N4, and in Japanese from N3.

**People** are in `content/talk-people.txt`: `name | English | voice | face`. Everyone in one conversation needs a different voice. **Other words** are in `content/talk-words.txt`: `word as written|meaning`. Add a word there when the course doesn't teach it, so that tapping it still explains it.

`npm test` names the file and line of any mistake. New lines also need recording: see `scripts/voice-lines.js`.

## My Station

What people say when someone stops to chat is in `content/station-*.txt`, one file for each level, plus `station-first.txt` for first meetings. `station-new.txt` is for people who are new to Japanese: one short line of nine words at most, one short answer, and a first meeting for everybody. The app adds the sounds in English letters there by itself. The page's own words in Japanese are in `client/station-ja.js`. Any file called `station-something.txt` is loaded, so you can add your own without touching ours. What everybody does all day is in `client/station-life.js`.

```
@ mike5-drink | mike | N5 | time:morning
> お茶[ちゃ] と コーヒー と 、 どちら が 好[す]き です か 。|Which do you like better, tea or coffee?
- お茶[ちゃ] が 好[す]き です 。|I like tea.|tea
= いい です ね 。 お茶[ちゃ] は 温[あたた]かい です 。|Good choice. Tea is nice and warm.
- コーヒー が 好[す]き です 。|I like coffee.
= ペン田[だ]さん と 同[おな]じ です ね 。|Just like Penda.
```

| Line | What it is |
|---|---|
| `@` | id, person, level or levels with commas, and when it fits. |
| `>` | The person speaks, then the English. |
| `-` | Something the learner can say, and its English. Give two or three. They're all good answers: nobody is ever wrong here. A word at the end is remembered. |
| `=` | The reply to the answer above it. |

After a choice and its replies, more `>` lines can follow, and one more choice. Keep it to five lines in all.

**When it fits** can be left out. Otherwise use any of these, with spaces between them. All of them have to be true.

| Write | For |
|---|---|
| `first` | The very first time you talk to this person. Each person needs one for every level. |
| `came` | Only when they come over to you. |
| `again` | Only once you've met a few times. |
| `do:sit,read` | What they're doing. The list is at the top of `client/station-life.js`. |
| `time:morning` | `morning`, `day`, `evening` or `night`. |
| `season:spring` | `spring`, `summer`, `autumn` or `winter`. |
| `date:01-01..01-07` | A date, or from one date to another. |
| `knows:tea` | The learner once gave an answer with that word at the end, to anybody. |

Every person needs at least two exchanges at each level that fit any moment. Words the course doesn't teach go in `content/station-words.txt`.

## Ekimae Shimbun, the newspaper

Every article covers one of eight topics: Food, Trains, Seasons, Animals, Work, Technology, Our town or Language. All the news is made up. A blank line starts a new paragraph.

```
@ w-n5-food | N5 | Food | Living | 新[あたら]しい パン屋[や]|A new bakery | street-room | アオイ
駅[えき] の 前[まえ] に 、 パン屋[や] が できました 。|A bakery has opened in front of the station.
?1 Where is the bakery? | In front of the station | In the park | Next to the school
* どんな パン が 好[す]き です か 。|What kind of bread do you like?
+ 甘[あま]い パン が 好[す]き です 。|I like sweet bread.
+ 毎朝[まいあさ] 食[た]べます 。|I have some every morning.
```

| Line | What it is |
|---|---|
| `@` | id, level, topic, section, headline, English headline, picture, writer. The writer is someone from `content/talk-people.txt`, whose voice reads the article. |
| (no mark) | A sentence, then its English. |
| `#` | A subheading and its English. |
| `%%` | The title of a chart, its English, and the unit. |
| `%` | A row of that chart: label, English, number. |
| `?3` | A question answered by sentence 3, the right answer, then at least two wrong ones. |
| `*` | The topic to talk about at the end. |
| `+` | A sample answer. Each topic needs at least two. |
| `~` | A note shown at the end. |

**News in brief** has a few short items for every stop from N3 up. Write `@` and the stop's English name exactly as in the vocabulary file, then one sentence to a line with its English. Use as many of that stop's own words as read naturally: the app takes one out of each sentence and asks for it back. Renaming a stop means renaming it here too.

```
@ Pairs: it happens, you do it
氷[こおり] が 溶[と]ける 前[まえ] に 、 写真[しゃしん] を 撮[と]って ください 。|Please take your photo before the ice melts.
```

Words the course doesn't teach go in `content/news-words.txt` and `content/brief-words.txt`.

## Manga

Stories run from two panels to sixteen. Older four-panel ones are in `client/manga-data.js`. New ones go in `client/manga-long.js`, or in the file for their level, `client/manga-n5.js` to `manga-n1.js`, as plain text. Every level has at least thirty, and each one has a question or a choice. [STORIES.md](STORIES.md) describes the whole format, line by line, for manga and anime together. Five characters with their own shapes can star as well: `penda`, `ponkotsu`, `maimai`, `mimi` and `kumada`. This is a short one:

```
# m-l-ame | N5 | 雨[あめ] | Rain
[platform wide] Haru and Mike wait on the platform in the rain.
haru R happy; mike L happy; + table 96 180 96 back
! ザーザー
ハル> 雨[あめ] です ね 。|It's raining, isn't it?
? 天気[てんき] は どう です か 。 | 雨[あめ] です 。 | 雪[ゆき] です 。 | いい 天気[てんき] です 。
~ ザーザー is the sound of heavy rain.
```

| Line | What it is |
|---|---|
| `#` | id, level, title, English title. |
| `[ ]` | Starts a panel: its background and how close the view is, then a description for people who can't see it. |
| (no mark) | Who is there, where and in what mood, separated by `;`. The place is `L`, `C`, `R`, `C!` for a close-up, or a number. After `+` come objects, each with its position and size, and `back` if it goes behind everyone. |
| `!` | A sound drawn in the picture. |
| `Name>` | A speech bubble and its English. `box>` is a caption. Someone who isn't in the picture is heard from outside it. |
| `?` | A question, the right answer, then the wrong ones. |
| `~` | A note shown at the end. |

Japanese pages read from right to left, so whoever speaks first stands on the right. The reader flips a panel if they don't. Figures and backgrounds are in `client/manga-art.js`, objects in `client/manga-art.js` and `client/manga-props.js`, and meanings for words the course doesn't teach are in `client/manga-words.js` and `client/manga-words-more.js`.

A figure can say more after its mood: two arms, then any of these.

| Part | What it does | Examples |
|---|---|---|
| arms | What each arm is doing, left then right as you look at it. | `wave,down`, `hip,hip`, `cross,cross`, `chin,down` |
| `pose=` | Anything but standing. Side-on poses need `face=1` (right) or `face=-1` (left). | `sit`, `seiza`, `floor`, `kneel`, `crouch`, `dogeza`, `bow`, `walk`, `run`, `jump`, `ride`, `bed`. Mike: `loaf`, `curl`, `walk`, `jump`, `stretch` |
| `hold=` | An object, the hand (`l`, `r` or `both`) and its size. | `hold=phone,r,46` |
| `wear=` | Clothes over the usual ones. | `coat`, `scarf`, `apron`, `yukata`, `work`, `blanket` |
| `g=` and `k=` | Where the feet are, and the size. | `g=167 k=.9` |

In a wide view the floor is at 190, and a seat is 24 above a sitter's feet. Put a chair, a sofa or a bed under anyone who sits or lies down.

Look at every new panel before you send it in. Check that:

- each hand joins an arm, and each arm and leg bends the right way
- nobody floats, sits on air or loses the top of their head
- hands show the number of fingers the story needs
- the joke can be seen, and the description says only what is drawn.
