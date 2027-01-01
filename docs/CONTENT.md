# Writing course content

All content is plain text in `content/`. Numbered files (`vocab-n4-2.txt`, `kanji-4.txt`, `grammar-4.txt`) load after the unnumbered ones, and entries that already exist are skipped, so add new files rather than editing old ones.

- **Vocabulary** `content/vocab-n4.txt`: a station header `# English name|日本語|romaji`, then about 18 to 24 related words as `word|kana|pos|meaning`. `pos` is one of `n vs v1 v5 vk adj-i adj-na adv exp pn num ctr conj`. `vs` words are the bare noun. Kana is hiragana, or katakana for loanwords. Meanings are short, in British spelling, and different from the meaning of any other word in the course, because they appear as quiz options.
- **Examples and notes for words** `content/examples-n4.txt`: see [Examples for words](#examples-for-words) below.
- **Kanji** `content/kanji.txt`: a level header `# N4`, then `字|オン,オン|くん,くん|meaning|strokes`. Kun readings are the kanji's own part only (食 is た). At least one on reading; at most three of each, commonest first. No kanji may repeat across files.
- **Grammar** `content/grammar.txt`: `# N4`, then `@ title|short meaning`, one paragraph of explanation, then two examples as `- sentence|English|wrong,wrong,wrong`. Sentences use spaces between tokens, `漢字[かんじ]` furigana on every kanji, and `{…}` around the tested part. The three wrong options must be clearly wrong in that sentence, not just less common. Explain nuance: formality, who says it, what it implies, and what learners confuse it with.
- **Stories** `content/journeys.txt`: the format is documented at the top of that file. A scene with no `->` runs on into the next one.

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
- `! note` is optional, and there's only one for each word. Write one only where a learner would really go wrong: politeness, nuance, pairs such as 開く and 開ける, which particle to use, or a word that looks like an English one but isn't.
- Lines starting with `#` are headings for whoever is editing. The app ignores them.

Keep sentences short, and use words and grammar from that level or below. The English should be what someone would really say, not a word-for-word translation.

A word with no entry works as before. An entry for a word that isn't in the course is ignored by the app, so renaming a word can't break anything, but the tests will point it out. To check as you write, run `node test/examples-lint.js n5`, which also lists the words that still need an example. If a line can't be read, the message gives the file and the line number.

In the app's data, a word gains `examples`, a list of `{ jp, en }`, and `note`. Each is left out when there isn't one.

## Everything else

Everything must be original writing. The JLPT publishes no official lists, so choose items commonly taught at each level. Run `npm test` to check it.
