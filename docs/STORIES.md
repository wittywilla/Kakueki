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
+ hat 215 170 60
ミケ> ここ です ！ | Here it is!
&= oops | 猫[ねこ] | The Cat | 帽子 is a hat and 猫 is a cat.
[park wide] Mike sits on Haru's shoes.
mike C proud
+ shoes 170 186 60
ミケ> わたし が 猫[ねこ] です 。 | I'm the cat.
? 何[なに] が ありません=ある か 。 | 帽子[ぼうし] です 。 | 靴[くつ] です 。 | 猫[ねこ] です 。
= hat | Haru says 帽子がありません, "My hat's gone". | What's missing?
```

If something's wrong, you get the line number and what to change, such as `Line 7: "haruu" isn't a character we know. Did you mean "haru"?`

## English that lights up with the Japanese

In an anime you can mark which part of the English goes with which Japanese word. While the line is spoken, both light up together, so it's easy to see how the sentence is built.

```
ミケ> 駅[えき] の 猫[ねこ] です から 。 | {から Because} (I) {です am} the {駅 station} {猫 cat}.
```

- Inside the curly brackets comes the Japanese word, a space, then the English. Write the word as it is in the line, without its reading or what's after `=`.
- Join words with `+` when they share one meaning: `{話しません+でした didn't say}`.
- If a word is in the line twice, `{二百円#2 two hundred yen}` is the second one.
- Mark only what really matches. Leave out words such as は and を, and anything the English says in its own way. Nothing lights up for them, and that's better than a wrong match.
- です, だ, でした and じゃない light only the verb they stand for: `(I) {です am} {ミケ Mike}.`, never `{です I'm}`. Write the verb out, so `is` and not `'s`. If the English has no verb, leave です unmarked: `{雨 Rain}.`
- Put a word that English needs but the Japanese doesn't say in parentheses, outside the curly brackets: `(I) {食べました ate} (it).` If the line works without it, leave it out.
- It works in spoken lines, questions (`?>`), answers and replies. It's optional.

## Every kind of line

Blank lines are skipped, and so are lines that start with `//`. Parts of a line are separated by `|`.

| A line that starts with | What it does |
| --- | --- |
| `#` | Starts a story: `id \| level \| Japanese title \| English title`. The id uses small letters, numbers and hyphens. |
| `##` | Starts a series, in the same four parts. |
| `@` | A setting, under the title. See below. |
| `[place view]` | Starts a scene, followed by a description for people who can't see it. |
| `name place mood` | Puts somebody in the scene, or changes them. |
| `+` | Adds a thing: `+ umbrella 250 150 60`. That's across (0 to 340), down (0 to 200) and its size in percent. A clock can be told the time: `+ clock@6:30 170 50 45 back`. Give it the time the scene says or implies. A plain `clock` says 10:10. |
| `Name>` | Somebody speaks: `ハル> 雨[あめ] です 。 \| It's raining. \| how`. How is talk, think, shout, whisper, off, phone or write. A `write` line is shown as a note on the screen, with no voice. |
| `box>` | A caption or an announcement. |
| `!` | A sound word, drawn big: `! ザー`. In a manga, `! ザー \| left` or `right` keeps it clear of a speech bubble. |
| `*` | Something happens (anime). See below. |
| `?>` and `-` | Somebody asks, and the learner answers for a character (anime). |
| `&=` | An ending, good or oops. Its scenes come after it (anime). `&= oops for=2` says which question leads to it. `&= always` plays after both endings, `&= before` is a recap of the last episode, and `&= next \| Japanese title \| English title` is a preview. |
| `%` | A chapter, starting with the next scene: `% 帽子[ぼうし] \| The Hat` (anime) |
| `??` | A question for a quick break in the middle. Otherwise like `?` (anime). |
| `&?` and `&` | A choice, and each of its answers. The scenes for an answer come after it. |
| `?` | A question at the end. The right answer comes first, and they're shuffled when shown. |
| `=` | Goes under a question: `mark \| why \| the question in English` (anime). For newcomers, add each answer in English too, in the same order as above. |
| `^` | Goes under a `=`, `&=` or `~` line, and says its note in Japanese, for people who've turned English off. Write it at the level of the story. |
| `~` | A note about the language. |

### Japanese

The level is NEW (for somebody just starting), N5, N4, N3, N2 or N1. In a NEW anime, people also see how each line sounds in English letters, so keep lines to a few words.

Put a reading after every kanji: `駅[えき]`. Put spaces between words, so that each one can be tapped. When a word isn't in its dictionary form, add it after `=`: `行[い]きます=行く`.

### Settings

`@ kind anime` or `manga` · `@ series id number` · `@ person name hair=… skin=… looks=…` · `@ cast name figure voice English name` · `@ word 傘[かさ] | umbrella` · `@ subtitles on`, `first` or `off` · `@ stamp` · `@ about` · `@ by`

Each voice is a letter, listed in [Voices](VOICES.md), or `-` for nobody. Two people in an episode shouldn't share one. There are 40 ready-made people, 10 animals and a small robot to use, and `@ person` builds a new one from parts. [People for stories](PEOPLE.md) shows them all. A series also has `@ studio Japanese | English`, `@ theme name`, and `@ season number episodes | Japanese | English` for each season.

`@ watch in order` or `@ watch any order` says how the series is watched, and the library shows it. A series that says nothing is watched in order. Choose any order only if no episode leans on an earlier one: no clue, no friend already made, no joke that started before. `@ after my-first-series` is for a series that should be watched after another one. Nothing is ever locked. People who jump ahead are told once, and can carry on.

`@ stamp wavy double #0B6291 #A33A6B | 欠番 | 0:13 | train 50 52 140; cloud 74 28 44 ink=2` is the stamp people earn by finishing the episode: shape, border and two inks, then the words at the top and bottom, then up to 12 pictures with their place and size. After changing one of ours, run `node scripts/anime-stamps.js`.

### People

`haru L happy down,wave pose=walk hold=ticket,r`

Place is L, C, R or a number. `C!` is a close-up. After the mood come the arms, left then right, and then any of these: `pose=` `wear=` `hold=thing,hand,size,turn` `face=1` (right) or `-1` (left) `lean=` `tilt=` `sign=` `lcd=`.

For the people with arms and legs there's also `hat=` (sun, flat, rail, news, ears, oneear, chef, beanie, cap, kidcap, hardhat, headband, swim, police, driver, kerchief, wabou, bare or bedhair), `gloves=1` (or `l` or `r` for one hand), `feet=slippers` (wood floors) or `feet=socks` (tatami), `specs=up` (glasses pushed up on the head) or `off`, and `back=1`, which shows them from behind. Mimi's ears move with `ears=up` or `down`. `g=` is where the feet are, from 0 to 200, and `k=` is the size. `under=1` puts somebody behind the things marked `back`, such as inside a train.

In an anime, people stay until the scene ends, so you only write what changes: `haru happy`. To bring somebody in, add `from=left` or `from=right`. To send them off, write `offL` or `offR` in place of the place. `by=` is walk, run, hop or slide, `in=2` takes two seconds, and `wait=no` lets the next line start at once. `hold=none`, `pose=none` and `wear=none` take something away.

Held things keep clear of the face, shoulders and body by themselves, whatever the pose and whichever way somebody faces. With the arms down, a book or a bag hangs at the side and a cup is held out level. To show a thing to somebody, raise the arm: `down,hold hold=photo,r`. To hug it to the chest, use `both`. A new drawing that isn't held the right way can say how in its own file: `SET_HOLDS.name = 'level'` for food and drinks, `'hang'` for anything with a handle, `'flat'` for anything like a book, `'long'` for poles, and `'umbrella'` for an open umbrella. The hand goes where the drawing's grip is, so put the grip on the handle.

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
- `hat=ears` is a warm hat with a flap over each ear. `hat=oneear` is the same hat half made: one flap, always on the wearer's left.
- Somebody with a microphone (`hold=mic,r` or `n4mic`) talks into it with the arm at `hold`, and holds it out to somebody else with `out` or `point`.
- The clock, the sound words and the notes find their own place on the picture, clear of everybody's face, so you don't have to leave room. In a tight shot with no room, the clock waits out of sight, and a note is shown by itself for a moment. To keep a clock in view, show it in a wide shot.
- A camera move with `in=0` is a cut: `* camera in to=haru zoom=2.2 in=0`
- `* move lost 200 150 in=1 by=arc` moves a thing that was given `id=lost`, and `* hide lost` removes it.
- `* mark hat` names a moment, so that a question can play it again.

### The same troupe

The same troupe plays in every manga, as in the anime, so Haru in one strip isn't Haru in another. Mei can be a housemate in one and a coworker in the next, and the old woman is somebody's grandmother only where the strip says so. Inside one strip, one serial or one story with several parts, everything has to agree: who people are, what they're wearing, how many there are, the time, the prices and the sums.

### What the description says

Everything a scene's description names has to be in its picture. `test/anime-scenes.test.js` checks this for our own episodes. Somebody who talks while they're out of the picture needs `| off` after the line.

### The order in the library

The library lists series in the order of `ANIME-SERIES.md`. After you add a series there, change a title or a step, or change an `@ watch` or `@ after` line, run `node scripts/anime-order.js`. A series' title must be the same in both places, or a test fails.

### Answers and endings

Add `| write` after who answers if they write it instead of saying it.

A `?>` question has exactly one `right` answer. After a `near` answer, the other person checks what was meant, and the learner tries again. After a `wrong` one, the learner can take it back or go with it. Keep the `oops` ending kind and funny, never a punishment. Anything that later episodes rely on goes in `&= always`.

**One question decides the ending, and the script says which.** Write its number after `oops`, counting the `?>` questions from 1:

```
&= good | 次[つぎ] の 駅[えき] | The Next Stop | You said 降ります, so Haru got off.
&= oops for=2 | 海[うみ] の 駅[えき] | The Stop by the Sea | 乗ります is getting on, so Haru rode all the way to the sea.
```

Here only a wrong answer to the second question leads to the sea. A wrong answer to the first is still a wrong answer, with its own reply, but the story goes on and can end well. So:

- The scenes and the note of each ending may only mention the question that decides it. Somebody can arrive there with any answer to the others.
- The line right after a question has to fit every answer that can be left standing. If it doesn't, change the line, or give each answer its own scene with `missed=1` and `got=1`.
- The buttons that show the other ending go back to the question that decides it.
- Without `for=`, any answer left wrong leads to `oops`. That's right when only one question has a `wrong` answer, or when the ending has its own scenes for each, with `missed=1` and `missed=2`. If two or more questions can go wrong and the ending does neither, the checker gives a warning.

## Sounds

In an anime, much of the sound takes care of itself:

- Footsteps play when somebody walks or runs, and fit the floor and the character.
- Every place has a quiet background of its own. `* noise` chooses another one, which lasts until the next `* noise` or until the story moves to a different kind of place. `* noise none` is for a silence that means something.
- `* react`, and picking up, putting down, sitting, jumping or changing clothes, each have a small, soft sound. If you put a `* sound` right next to one of these, yours plays instead.

So write `* sound` for what only your scene has: a door, a stamp, a cup, a train coming in. Everything gets quieter by itself while somebody speaks. How loud footsteps, backgrounds, reactions and handled things are is set once for every episode, in `LEVELS` in `client/anime-sound.js`.

Use sounds by name: `* sound page-turn` once, or `* noise rain` in the background. The full list is in `client/story-names.js`. A name whose sound isn't in the app yet stays silent.

For how our own series fit together, see [ANIME.md](ANIME.md).

## Theme songs

Save a song as `client/anime/themes/<name>.mp3`, using the name after `@ theme`. The title sequence lasts as long as the song, up to 90 seconds, and can be skipped. Without a file, a short title plays instead. Only use music you have the right to share.

## Names you can use

Characters, moods, poses, arms, places, things, sounds and limits are all listed in [client/story-names.js](../client/story-names.js).

## For anyone building an editor or another reader

- `parseStories(text)` in [client/story-text.js](../client/story-text.js) returns `{ stories, series, problems, warnings }`. Each problem and each warning is `{ line, message }`. A story with a problem can't be used. A warning is something that plays, but probably isn't what you meant. It uses nothing from the browser or Node.
- A file that comes from somebody else must be read again on the server, and turned away if `problems` isn't empty.
- An editor needs to keep comments and the order of lines, show problems beside the line, and offer the lists above as pictures. It also needs the figure drawings in `manga-art.js` and `anime-art.js` for a live preview.
- Another reader, such as one in Rust, is right when it gives the same result as this one for every file in `client/anime/` and every manga, and the same problems for the examples in `test/story-text.test.js`.
