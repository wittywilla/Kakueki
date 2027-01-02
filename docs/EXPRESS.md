# Express challenges: the rules

Express challenges are optional timed races through lessons you've already finished. This page sets out the rules in full, for anyone who wants to know how they work, and for anyone building another version of Kakueki that has to match.

Normal lessons never have a clock. Nothing in the course waits for a challenge, no streak depends on one, and you can hide them all in **Settings > Express**.

The rules live in one file, [`client/express-rules.js`](../client/express-rules.js). Starting, finishing and saving live in [`client/express-host.js`](../client/express-host.js). The page, the server and the phone app all run the same code.

## What you can race

- **A lesson**, once you've finished it. Words added to a lesson later don't close it again.
- **A whole line**, once you've finished three of its lessons.

A lesson race has 8 to 14 questions: 1.6 for each thing in the lesson. A line race has 20. Each race is a new mix with the same share of each kind: a quarter typed or built, a fifth listening (when there's a voice), and the rest multiple choice. If you've turned typing off, those questions become choices. Speaking is never timed.

## Par

Every question has a **par**, which is how long it should take without rushing. It adds up:

| Part | Time |
|---|---|
| Thinking | 1.4 s |
| Reading Japanese | 0.12 s a character |
| Reading English | 0.035 s a letter |
| Reading the choices | the same, × 0.6 |
| Choosing | 0.5 s |
| Typing kana on a keyboard | 0.6 s, then 0.5 s a kana |
| Typing kana on a touch screen | 1.2 s, then 0.75 s a kana |
| Typing a kana's sound on a keyboard | 0.6 s, then 0.25 s a letter |
| Typing a kana's sound on a touch screen | 1.2 s, then 0.38 s a letter |
| Putting words in order | 0.9 s a word |

The par of a race is the sum of its questions' pars.

## The trains

| Train | Time allowed | Right answers | Points, once |
|---|---|---|---|
| <ruby>快速<rt>かいそく</rt></ruby> Rapid | 250% of par | 70% | 5 |
| <ruby>急行<rt>きゅうこう</rt></ruby> Express | 140% of par | 80% | 5 |
| <ruby>特急<rt>とっきゅう</rt></ruby> Limited Express | 80% of par | 90% | 10 |
| <ruby>新幹線<rt>しんかんせん</rt></ruby> Bullet Train | 40% of par | all | 15 |

Catching a fast train also counts for every slower one. Trains on a whole line are worth twice as many points.

If you choose 1.5× or 2× time, every limit is that much longer and the rewards are exactly the same.

## Your time

- **The clock stops** while a recording plays, while the page loads, while you read the answer to something you missed, when you pause, and when you leave the page or the device sleeps.
- **A miss** adds twice that question's par. Guessing is always slower than knowing.
- **Answers in a row:** from the third, each takes off a tenth of its par, but never more than a quarter of the time you spent on it.
- **A nearly right answer** gets its second chance, as in lessons. It then counts as right and adds no time, but the row starts again.
- A race that averages under 0.3 seconds a question has no time. Nobody can read that fast.

If the train you're aiming for leaves, the race carries on towards the next one. When the last has gone, you can finish without the clock. There's no failed race.

Two mixes are never quite the same length. To compare races fairly, each time is evened out as if every question had a par of five seconds: `time × questions × 5000 ÷ par`. Your best, and the leaderboard, go by that.

## Points and stamps

As well as the points for each new train, you get 3 points for finishing a race, up to three times a day, with or without the clock.

There are eight stamps: one for each train, and one each for getting everything right at the first try, beating your own best, catching a train on a whole line, and finishing without the clock.

## What it does to your reviews

Being quick isn't the same as remembering something for longer, and you've just seen everything in the lesson. So:

- **A right answer** counts as a review only if that word was due anyway. It's saved as an ordinary "good", or as "hard" if it took a second go. Speed never makes it stronger.
- **A miss** goes into your reviews as usual, once per race for each word, so you'll see it again soon.

Racing the same lesson ten times can't push its words far into the future.

## The leaderboard

On a server with several people, each lesson and line has a leaderboard for people who choose to join. It's off to begin with.

- It shows a name and a best time, and nothing else. Only people who've joined can see it.
- It lists the top ten, and your own place.
- Leaving takes you off straight away.
- Nothing leaves the server, and the app that runs without a server has no leaderboard.

A time is listed only if the whole race fits the server's own clock, with room for listening and for reading what you missed: the time used, plus 8 seconds, 1.5 seconds a question, 20 seconds a miss and 15 seconds a recording. A race with a long pause, or one finished offline, still counts for you, but isn't listed.

## What can't be checked

The server picks the questions, marks every answer itself, and works out the time, the train, the points and the stamps. But the clock runs on your device, because only the device knows when a recording was playing or the page was hidden. So someone determined could still:

- edit what their browser sends, and claim less time than they used. The leaderboard has some protection, because the race must fit the server's clock, but that leaves room for shaving off seconds
- say they were on a touch screen when they had a keyboard, for longer limits
- look up answers while the race is paused, in another window
- make up an offline race. The questions are checked against the lesson, but there's no start time to compare with. These never reach the leaderboard
- have a program answer for them.

What they'd gain is small: each train pays once for each lesson, finishing pays three times a day, and points only buy things for their own card. The leaderboard is for people who know each other. It isn't meant for prizes.

## For developers

| Request | What it does |
|---|---|
| `POST /api/express/start` | `{ scope, input, pace, hear, typing }` gives `{ id, scope, questions, input, pace, ghost }` |
| `POST /api/express/finish` | `{ id, answers, clock, day, run }` gives the result. Sending the same `id` again gives the same result and pays nothing more |
| `GET /api/express/board?scope=` | `{ joined, rows }`, with no rows unless you've joined |

- `scope` is `station/lesson`, such as `N5-02/0`, or `line:N5`. `input` is `keys` or `touch`. `pace` is 1, 1.5 or 2.
- Each answer is `{ g, ms, slip }`: what was given (`null` if skipped), the time on the clock in milliseconds, and whether it took a second go.
- `clock` is `off` for a race finished without the clock.
- `run` is `{ scope, questions, input, pace }`. It's used only if the server doesn't know the `id`, for a race begun offline or sent in more than two days late. If the lesson has changed since, the answer is 410 and nothing is saved.
