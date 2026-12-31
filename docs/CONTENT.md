# Writing course content

All content is plain text in `content/`. Numbered files (`vocab-n4-2.txt`, `kanji-4.txt`, `grammar-4.txt`) load after the unnumbered ones, and entries that already exist are skipped, so add new files rather than editing old ones.

- **Vocabulary** `content/vocab-n4.txt`: a station header `# English name|日本語|romaji`, then about 18 to 24 related words as `word|kana|pos|meaning`. `pos` is one of `n vs v1 v5 vk adj-i adj-na adv exp pn num ctr conj`. `vs` words are the bare noun. Kana is hiragana, or katakana for loanwords. Meanings are short, in British spelling, and different from the meaning of any other word in the course, because they appear as quiz options.
- **Kanji** `content/kanji.txt`: a level header `# N4`, then `字|オン,オン|くん,くん|meaning|strokes`. Kun readings are the kanji's own part only (食 is た). At least one on reading; at most three of each, commonest first. No kanji may repeat across files.
- **Grammar** `content/grammar.txt`: `# N4`, then `@ title|short meaning`, one paragraph of explanation, then two examples as `- sentence|English|wrong,wrong,wrong`. Sentences use spaces between tokens, `漢字[かんじ]` furigana on every kanji, and `{…}` around the tested part. The three wrong options must be clearly wrong in that sentence, not just less common. Explain nuance: formality, who says it, what it implies, and what learners confuse it with.
- **Stories** `content/journeys.txt`: the format is documented at the top of that file. A scene with no `->` runs on into the next one.

Everything must be original writing. The JLPT publishes no official lists, so choose items commonly taught at each level. Run `npm test` to check it.
