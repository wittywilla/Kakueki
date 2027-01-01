# Writing course content

All content is plain text in `content/`. Numbered files (`vocab-n4-2.txt`, `kanji-4.txt`, `grammar-4.txt`) load after the unnumbered ones, and entries that already exist are skipped, so add new files rather than editing old ones.

- **Vocabulary** `content/vocab-n4.txt`: a station header `# English name|日本語|romaji`, then about 18 to 24 related words as `word|kana|pos|meaning`. `pos` is one of `n vs v1 v5 vk adj-i adj-na adv exp pn num ctr conj`. `vs` words are the bare noun. Kana is hiragana, or katakana for loanwords. Meanings are short, in British spelling, and different from the meaning of any other word in the course, because they appear as quiz options.
- **Kanji** `content/kanji.txt`: a level header `# N4`, then `字|オン,オン|くん,くん|meaning|strokes`. Kun readings are the kanji's own part only (食 is た). At least one on reading; at most three of each, commonest first. No kanji may repeat across files.
- **Grammar** `content/grammar.txt`: `# N4`, then `@ title|short meaning`, one paragraph of explanation, then two examples as `- sentence|English|wrong,wrong,wrong`. Sentences use spaces between tokens, `漢字[かんじ]` furigana on every kanji, and `{…}` around the tested part. The three wrong options must be clearly wrong in that sentence, not just less common. Explain nuance: formality, who says it, what it implies, and what learners confuse it with.
- **Stories** `content/journeys.txt`: the format is documented at the top of that file. A scene with no `->` runs on into the next one.
- **Conversations** `content/talks-n5.txt` to `talks-n1.txt`, and **Ekimae Radio** `content/radio.txt`: see [below](#conversations-and-ekimae-radio).

Everything must be original writing. The JLPT publishes no official lists, so choose items commonly taught at each level. Run `npm test` to check it.

## Conversations and Ekimae Radio

Lines that start with `//` are comments. Japanese is written as in the grammar file: spaces between words, and `漢字[かんじ]` furigana on every kanji. Any file called `talks-something.txt` is loaded.

```
@ n5-cafe | N5/At the café | カフェで | At a café | order and pay at a café | diner-room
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
| `Name>` | A spoken line, then its English. `ミケ>` is always the learner's part. |
| `-` | A wrong choice for the learner's line above, its English, and why it doesn't fit. N5 lines need two. |
| `+` | Another answer to accept when the learner types the line above. |
| `!` | `expression\|tip`. In free answers (N2 and N1), using any one of these counts. |
| `?` | A listening question, the right answer, then two wrong ones. |
| `~` | A note shown at the end. |
| `=` | Who you're talking to, the same thing said to them, and its English. |

Your part gets harder by level: choosing at N5, putting words in order at N4, typing at N3, and answering freely at N2 and N1. Each time someone finishes a conversation, it goes up one step.

**Radio** uses the same lines, without the learner's part. Its header is `@ id | level | Japanese title | English title | kind of item`. Aim for 40 to 90 seconds and two or three questions. Questions are in English for N5 and N4, and in Japanese from N3.

**People** are in `content/talk-people.txt`: `name | English | voice | face`. Everyone in one conversation needs a different voice. **Other words** are in `content/talk-words.txt`: `word as written|meaning`. Add a word there when the course doesn't teach it, so that tapping it still explains it.

`npm test` names the file and line of any mistake. New lines also need recording: see `scripts/voice-lines.js`.
