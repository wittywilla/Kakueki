# Writing manga and anime

Every manga and anime in Kakueki is a plain text file. You can write one in any text editor. Nothing in a file is ever run as code: each name has to be on a list, each number has a range, and words are only shown as text.

## A first episode

```
# lost-hat | N5 | 帽子[ぼうし] は どこ ？ | Where's My Hat?
@ kind anime
@ cast ハル haru B Haru
@ cast ミケ mike n Mike
[park wide] A sunny park. Haru looks around.
haru L puzzled
mike R happy from=right by=walk
* mark hat
ハル> 帽子[ぼうし] が ありません=ある 。 | My hat's gone.
?> ミケ | どんな 帽子[ぼうし] です か 。 | What kind of hat? | ハル
- right | 黒[くろ]い 帽子[ぼうし] です 。 | A black hat.
- near | 黒[くろ] です 。 | It's black. | 黒[くろ]い … 何[なに] です か 。 | A black... what?
- wrong | 黒[くろ]い 猫[ねこ] です 。 | A black cat. | わたし です か ？ | Me?
&= good | 帽子[ぼうし] | The Hat | You said what you'd lost.
[park wide] Mike finds the hat.
mike C love
ミケ> ここ です ！ | Here it is!
&= oops | 猫[ねこ] | The Cat | 帽子 is a hat and 猫 is a cat.
[park wide] Mike sits on Haru's shoes.
mike C proud
ミケ> わたし が 猫[ねこ] です 。 | I'm the cat.
? 何[なに] が ありません=ある か 。 | 帽子[ぼうし] です 。 | 靴[くつ] です 。 | 猫[ねこ] です 。
= hat | Haru says 帽子がありません, "My hat's gone". | What's missing?
```

If something's wrong, you get the line number and what to change, such as `Line 7: "haruu" isn't a character we know. Did you mean "haru"?`

## Every kind of line

Blank lines are skipped, and so are lines that start with `//`. Parts of a line are separated by `|`.

| A line that starts with | What it does |
| --- | --- |
| `#` | Starts a story: `id \| level \| Japanese title \| English title`. The id uses small letters, numbers and hyphens. |
| `##` | Starts a series, in the same four parts. |
| `@` | A setting, under the title. See below. |
| `[place view]` | Starts a scene, followed by a description for people who can't see it. |
| `name place mood` | Puts somebody in the scene, or changes them. |
| `+` | Adds a thing: `+ umbrella 250 150 60`. That's across (0 to 340), down (0 to 200) and its size in percent. |
| `Name>` | Somebody speaks: `ハル> 雨[あめ] です 。 \| It's raining. \| how`. How is talk, think, shout, whisper, off, phone or write. A `write` line is shown as a note on the screen, with no voice. |
| `box>` | A caption or an announcement. |
| `!` | A sound word, drawn big: `! ザー` |
| `*` | Something happens (anime). See below. |
| `?>` and `-` | Somebody asks, and the learner answers for a character (anime). |
| `&=` | An ending, good or oops. Its scenes come after it (anime). `&= always` plays after both endings, `&= before` is a recap of the last episode, and `&= next \| Japanese title \| English title` is a preview. |
| `%` | A chapter, starting with the next scene: `% 帽子[ぼうし] \| The Hat` (anime) |
| `??` | A question for a quick break in the middle. Otherwise like `?` (anime). |
| `&?` and `&` | A choice, and each of its answers. The scenes for an answer come after it. |
| `?` | A question at the end. The right answer comes first, and they're shuffled when shown. |
| `=` | Goes under a question: `mark \| why \| the question in English` (anime). |
| `~` | A note about the language. |

### Japanese

Put a reading after every kanji: `駅[えき]`. Put spaces between words, so that each one can be tapped. When a word isn't in its dictionary form, add it after `=`: `行[い]きます=行く`.

### Settings

`@ kind anime` or `manga` · `@ series id number` · `@ cast name figure voice English name` · `@ word 傘[かさ] | umbrella` · `@ subtitles on`, `first` or `off` · `@ stamp` · `@ about` · `@ by`

Voices are n, B, T, U, C, G and P, or `-` for nobody. Two people in an episode shouldn't share one. A series also has `@ studio Japanese | English`, `@ theme name`, and `@ season number episodes | Japanese | English` for each season.

`@ stamp round rails #B3352B #0B6291 | 公園前 | KOENMAE | mike 50 47 92 mood=love; rails 50 84 90 ink=2` is the stamp people earn by finishing the episode: shape, border and two inks, then the words at the top and bottom, then up to 12 pictures with their place and size. After changing one of ours, run `node scripts/anime-stamps.js`.

### People

`haru L happy down,wave pose=walk hold=ticket,r`

Place is L, C, R or a number. `C!` is a close-up. After the mood come the arms, left then right, and then any of these: `pose=` `wear=` `hold=thing,hand,size,turn` `face=1` (right) or `-1` (left) `lean=` `tilt=` `sign=` `lcd=`.

In an anime, people stay until the scene ends, so you only write what changes: `haru happy`. To bring somebody in, add `from=left` or `from=right`. To send them off, write `offL` or `offR` in place of the place. `by=` is walk, run, hop or slide, `in=2` takes two seconds, and `wait=no` lets the next line start at once. `hold=none`, `pose=none` and `wear=none` take something away.

### Scenes (anime)

After the view: `time=` day, dawn, evening or night · `weather=` none, rain, snow, petals or wind · `cut=` cut, fade, wipe or iris · `missed=1` shows the scene only if the first `?>` question was left wrong, and `got=1` only if it wasn't.

### Things that happen (anime)

- `* wait 1`
- `* sound doors` plays a sound once. `* noise train` plays in the background until `* noise none`.
- `* camera in to=haru zoom=1.5 in=2`, and also out, left, right, up, down, home and shake.
- `* light evening` and `* weather rain`
- `* react haru surprised`. The reactions are the same as in the rest of the app.
- `* titles` plays the opening titles here. Without it, they come first.
- `* clock 23:55` shows a clock on the screen, until `* clock none`.
- A camera move with `in=0` is a cut: `* camera in to=haru zoom=2.2 in=0`
- `* move lost 200 150 in=1 by=arc` moves a thing that was given `id=lost`, and `* hide lost` removes it.
- `* mark hat` names a moment, so that a question can play it again.

### Answers and endings

Add `| write` after who answers if they write it instead of saying it.

A `?>` question has exactly one `right` answer. After a `near` answer, the other person checks what was meant, and the learner tries again. After a `wrong` one, the learner can take it back or go with it. If any answer is left wrong, the story ends with `oops`. Keep that ending kind and funny, never a punishment. Anything that later episodes rely on goes in `&= always`.

## Sounds

Use sounds by name: `* sound page-turn` once, or `* noise rain` in the background. The full list is in `client/story-names.js`. A name whose sound isn't in the app yet stays silent.

For how our own series fit together, see [ANIME.md](ANIME.md).

## Theme songs

Save a song as `client/anime/themes/<name>.mp3`, using the name after `@ theme`. The title sequence lasts as long as the song, up to 90 seconds, and can be skipped. Without a file, a short title plays instead. Only use music you have the right to share.

## Names you can use

Characters, moods, poses, arms, places, things, sounds and limits are all listed in [client/story-names.js](../client/story-names.js).

## For anyone building an editor or another reader

- `parseStories(text)` in [client/story-text.js](../client/story-text.js) returns `{ stories, series, problems }`. Each problem is `{ line, message }`. It uses nothing from the browser or Node.
- A file that comes from somebody else must be read again on the server, and turned away if `problems` isn't empty.
- An editor needs to keep comments and the order of lines, show problems beside the line, and offer the lists above as pictures. It also needs the figure drawings in `manga-art.js` and `anime-art.js` for a live preview.
- Another reader, such as one in Rust, is right when it gives the same result as this one for every file in `client/anime/` and every manga, and the same problems for the examples in `test/story-text.test.js`.
