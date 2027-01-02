# How are you, really?

Lessons and stories about mental health: what it can be like, the silence around it in Japan and elsewhere, and how to talk about it. This teaches language. It isn't medical advice, and no mental health professional or native speaker has reviewed it yet.

## What's here

| Where | What |
| --- | --- |
| `#/heart` | Seven lessons, each written separately for six levels: how you feel, saying you're not okay, asking and listening, what not to say, telling a boss or teacher, a first appointment, and reading a stress check form. |
| `#/heart/talk` | **If you need to talk**: who to call in Japan, including in other languages, and how to find a line elsewhere. It works offline. |
| Manga | "I'm Fine" (N5), After Lunch (N4), Behind the Curtain (N3). |
| Anime | Half a Beat Late (N4) and Paper Jam (N2), in the small series One Stop at a Time. |

## The files

- `client/talk-lines.js` is the only list of support lines in the app. Import it, never copy a number out of it. Each line has its source and the day it was read in `on`. Read every source again before a release.
- `client/heart-tales-a.js` and `heart-tales-b.js` hold the lessons, in the same steps as the karaoke place and the drugstore. `client/heart-rules.js` holds the facts, each with its source.
- `client/heart-heads.js` holds the gentle heads-up shown before a heavier piece. To add one to a story, add its id and one sentence. The reader and the anime player show it by themselves, with the support page one press away.
- `client/manga-heart.js` and `client/anime/heart-*.txt` are the stories, in the usual [script format](STORIES.md).

## Rules for writers

1. It's never the joke, the twist, or the reason somebody is dangerous. Nobody is fixed by love, effort or a pep talk.
2. Nothing shows, describes or hints at self-harm or suicide. None of the lessons or stories mention it.
3. People have whole lives. Friends get it a little wrong, and learn. Help helps, slowly, with good and bad days.
4. Give the heads-up, with two equal choices. Skipping costs nothing and isn't saved.
5. Nothing scores, tests or diagnoses the learner. The stress check form is our own made-up one, is about somebody in the story, and gives no result.
6. Never write a made-up clinic or medicine that could be mistaken for a real one.
7. Nothing here is saved as health information. A finished lesson is saved exactly like any side quest.
8. Parental controls and problem reports must never stand between anyone and `#/heart/talk`, or record that it was opened.

`test/heart.test.js` checks the levels, readings, sources, phone numbers and the offline list.
