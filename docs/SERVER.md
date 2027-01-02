# Server guide

The server keeps everyone's progress and sends the app to their devices. You only need one to edit lessons, share Kakueki with family, or see the same progress on all your devices. Otherwise, [an app with everything inside](INSTALL.md#do-you-need-a-server) is simpler.

**Every Kakueki app can connect to a server. Only Kakueki Lite and the browser need one.** Here's how to connect [Kakueki on a computer](DESKTOP.md#5-connect-to-a-kakueki-server), [Kakueki or Kakueki Lite on a phone or tablet](MOBILE.md#connect-to-a-server), and [a browser](INSTALL.md#4-install-the-app-on-each-device).

This guide covers what a server can do once it's running. To set it up, see the [install guide](INSTALL.md). The desktop app has most of these pages too, under **Settings > Manage Kakueki**.

[What you get](#what-you-get) · [Server page](#the-server-page) · [Lessons](#lessons) · [Updates](#updates) · [People](#people) · [Backups](#backups) · [Reports](#reports) · [Help](#help) · [Log](#log) · [Voices](#natural-voices-and-speech-recognition) · [Settings](#settings) · [Files](#where-things-are-kept) · [Commands](#commands) · [Troubleshooting](#troubleshooting)

## What you get

| Feature | What it means |
|---|---|
| **One small program** | It needs Node.js 22.13 or later, or Docker. There's no separate database and nothing else to install. |
| **Any computer** | macOS, Windows, Linux or Docker, on Intel, AMD or 64-bit ARM. |
| **Any device** | People open it in a browser, in [Kakueki Lite](MOBILE.md), or in Kakueki itself. |
| **Several people** | Everyone has their own account, progress and settings. |
| **Offline study** | Devices keep the lessons, and send their answers when they're back. |
| **Live lesson edits** | Change the course while people use it, without losing anyone's progress. |
| **Safe updates** | Each one is tried out first, and you can go back. |
| **Natural voices** | Optional Japanese speech and speech recognition, both on your own computer. |

At first, only the server computer can reach it. [Connect your other devices](CONNECT.md) when you're ready.

## The server page

<img src="images/server-overview.webp" width="820" alt="The server page on Status. The menu is a line map with a signal beside each page, and the page lists what needs attention and how each part is doing">

The first account made on a server is its **owner**. Only they can open this page, from **Settings > Manage this server**. It has an address of its own, `/server.html`, so you can bookmark it. Old links still work.

Looking around is free. Before you change anything, Kakueki asks for your password, then remembers for 15 minutes on that device.

| Page | What it's for |
|---|---|
| **Status** | What needs attention, and how each part is doing |
| **People** | [Add people, help them back in, or remove them](#people) |
| **Devices** | [Get Kakueki onto phones, tablets and other computers](CONNECT.md) |
| **Problems** | [Reports from people](#reports), and the [log](#log) |
| **Backups** | [Copies of everyone's progress](#backups) |
| **Updates** | [New versions](#updates) |
| **Lessons** | [Change what the course teaches](#lessons) |
| **Settings** | [The voice](#natural-voices-and-speech-recognition), and [choices for this server](#settings) |

**The menu shows how each part is doing,** so you can tell from any page whether everything's all right. Each signal has words beside it, such as "All working". On a phone, press the button at the bottom left to open the menu. It has the name of the page you're on.

**Start with Status.** It lists anything that needs attention, with a button that takes you to it. On a new server it also has a few steps: make the first backup, get the voice, connect a phone and add your family. You can skip any of them. **Restart** is here too, if you use the start file, Docker or systemd. Anyone studying is disconnected for a few seconds, and their answers are kept. **Technical details** says which system and version of Node your server runs on, which helps if you report a problem.

**To find something,** press **Search**, or use Command K on a Mac, Ctrl K elsewhere, or `/`. Type what you're after, such as "phone" or "password".

### Choose how it looks

There are two looks. Everything works the same in both.

- **Station office** is what you start with. It has Mike, his office and the line outside, in bright colours.
- **Tidy desk** is calm and compact, with more on the screen at once.

<img src="images/server-looks.webp" width="620" alt="The How these pages look part of Settings, with a small picture of each look: Station office, which is chosen, and Tidy desk">

To switch, open **Settings** on the server page and find **How these pages look**. Your choice is kept with your account, so it's the same on all your devices, and only you see it. Light or dark follows your choice in the learning app.

## Lessons

You can make lessons of your own, and change the ones that come with Kakueki.

### Make your own

Each lesson becomes a stop on the map. You don't need to write any code.

1. Open **Lessons** and press **Make a lesson**.
2. Pick a kind: a word list, a short conversation, a grammar point or a little story. You can mix them later. If you're not sure, start with an example and change it.
3. Fill in the boxes. Five to ten words make a good lesson.
4. Check the readings. A `?` on a word means that Kakueki guessed how it's read, so confirm each one.
5. Press **Try it** to play the lesson just as learners will. None of your own progress changes.
6. Choose where it goes, and press **Put it on the map**.

- **Nobody sees it until then.** A draft stays in the browser you're using, on that device. Carry on there, or save it as a file.
- **Learners keep what they've learned,** even if you change the lesson later, go back to an earlier version, or choose **Take off the map**. Anyone already past that point gets it as their next stop.
- **Updates never touch your lessons.**
- **To give a lesson to someone else,** press **Share**. You get one file, ending in `.kakueki.txt`. They choose **Add one from a file**, and it starts as a draft.
- **New lines have no recording.** Learners read them instead. To hear them, add the free [extra voices](#natural-voices-and-speech-recognition). Kakueki never uses a robot voice.

Your lessons are in the server's [backups](#backups). Drafts aren't, because they're still in your browser.

### Change a lesson we made

<img src="images/server-editor.webp" width="820" alt="The lesson editor, with the N5 words open and a note on how lines are written">

1. Choose a file, such as **N5 words**.
2. Find a word and edit its line. **How lines are written** shows the format.
3. Choose **Check and publish**.

Kakueki checks the whole course before anything changes. If there's a mistake, it tells you what and where, and learners keep the version that works. If you rename or remove a word that people have studied, it shows where their progress will go and asks you first.

- **Go back to the version before** goes back a step. The last 20 versions of each file are kept.
- **Use the original** takes out your changes to that file.
- Updates never overwrite your changes. If the original has improved since, Kakueki shows both, and you choose **Keep this one** or **Use the other one**.

You can edit words, kanji, grammar, daily life, Tokyo speech, pitch accent and stories. Practice tests, manga and games can't be edited here yet.

[Writing lessons](CONTENT.md) describes every format. [Changing the course](COURSE-UPDATES.md) covers bigger changes.

## Your own stamps

**Stamps** on the server page is where you make stamps for the people on your server.

1. Choose **Make a stamp**, and give it a name.
2. Pick a picture or two, a shape and an ink. **Surprise me** makes one for you to start from. Drag a picture to move it, or open **Adjust** for its size, place and angle.
3. Choose how people get it: for a lesson stop, a story, a conversation, a number of study days, or a date. Or give it by hand, with **Give** beside the stamp.
4. Save it. It's now in everyone's stamp book, in a part named after your server.

**A picture of your own** can be a PNG or JPEG. Your browser makes it small, then the server draws a fresh copy and keeps only that. Anything else in the file, such as where a photo was taken, is left behind. SVG files aren't accepted.

- If you change a stamp, everyone who has it sees the new look.
- If you delete one, nobody new can get it, and everyone who has it keeps it.
- People keep your stamps if they move to another server.
- Your stamps and their pictures are in your [backups](#backups).

[How stamps work](STAMPS.md) has the details, for developers.

## Updates

<img src="images/server-updates.webp" width="820" alt="The Updates page, with a button to check for updates and a choice of five channels">

Choose where updates come from:

| Channel | What you get |
|---|---|
| **Stable** | Versions for everyday use. *None yet* |
| **Beta** | Nearly finished versions. *None yet* |
| **Alpha** | Numbered early versions. **The usual choice for now** |
| **Nightly** | New features that worked on Testing |
| **Testing** | The newest changes. Expect things to break |

Then choose **Check for updates** and **Install and restart**. Kakueki:

1. downloads the version from GitHub,
2. starts it by itself on a copy of the database, to see that it works,
3. backs up everyone's progress,
4. switches over and restarts.

If the test fails, nothing changes. If the new version stops within its first minute, the old one comes back by itself. **Go back to the last version** undoes an update later, and keeps progress made since.

Kakueki never checks by itself. It contacts GitHub only when you press a button here.

This works when you use the start file. With Docker, systemd or a Git checkout, [update by hand](INSTALL.md#6-update).

## People

<img src="images/server-people.webp" width="820" alt="The People page. Sam's Manage menu is open, with buttons to put progress back, help them back in or remove them">

**To add someone,** choose **Add a person**. Turn on **Let people create accounts**, send them the address it shows, and turn it off once they've joined. While it's on, anyone who can reach the server can join.

**For anything else,** press **Manage** beside their name.

**If someone's locked out,** choose **Help them back in**. You get a code that works once, for 24 hours. Give it to them yourself, in person or in a message you trust. On the sign-in page they choose **I forgot my password** and pick a new one. You never see it, and their progress is kept.

**For a child,** choose **Make this a child's account** and pick a PIN. They can learn as before, and anything that could lose progress needs the PIN. You can change what's locked, set a new PIN or turn it off in the same place. [More for parents](PARENTS.md).

**To remove someone,** choose **Remove**, then type their name to show that you mean it. This deletes their account and progress. Kakueki makes a backup first, so you can [bring them back](#bring-one-person-back).

**When people want to start again or leave,** they can do it in their own Settings. You choose how, separately for resetting progress and for deleting an account:

| Choice | What happens |
|---|---|
| **They do it themselves** | They confirm with their password, and it's done. *The usual choice* |
| **They ask you first** | Their request appears on the server page, with what would be erased. You approve or decline it. |
| **Off** | They see the option, greyed out, and are told to ask you. |

- Approving a request erases everything at once, and Kakueki doesn't make a backup first. That's different from **Remove**, which does.
- Your older backups still have what was erased, and restoring one, or bringing that person back from it, brings it back. If someone wants to be gone completely, delete the backups that have them.
- The log says what was done, but never who.
- Your own account can't be deleted, because a server needs an owner. To close the server and erase everyone's data, stop Kakueki and delete [its data folder](#where-things-are-kept). You can always reset your own progress.
- **If people create accounts from an app they got in a store,** leave deleting on, or answer requests within a few days. Apple and Google expect everyone who can create an account in an app to be able to delete it. Privacy laws may ask the same of you.

### Locked-out owner

If you're locked out yourself, use your recovery code. If you've lost that too, run this in the Kakueki folder on the server computer, with your own account name:

```bash
npm run reset-code -- "Your name"
```

With Docker, use `docker compose exec kakueki node scripts/reset-code.js "Your name"`. With systemd:

```bash
sudo -u kakueki env DATA_DIR=/var/lib/kakueki node /opt/kakueki/scripts/reset-code.js "Your name"
```

### Leaderboards

[Express challenges](GUIDE.md#express-challenges) have a leaderboard for each lesson and line. It only shows people who choose to join, and only to each other. It has a name and a best time, and nothing else. Nothing leaves your server.

## Backups

<img src="images/server-backups.webp" width="820" alt="The Backups page, with the saved backups, a Manage button beside each one, and a switch for daily backups">

Each backup holds every account, everyone's progress, and the lessons you've made or changed, with their recordings. Kakueki makes one a day and keeps the last seven. It also makes one before each update, before restoring, and before removing someone or bringing them back. Press **Manage** beside a backup to use it.

- **Download** one now and then, and keep it on another device. The backups are on the same disk as the server, so they won't help if that disk fails.
- **Restore** takes everyone back to that moment. Your lessons go back too, unless the backup was made by version 0.1.1-alpha or earlier. Those don't have lessons in them. It saves how things are now first, then restarts.

Backups made before Kakueki kept lessons in them leave your lessons as they are when you restore one. 

### Bring one person back

Did someone lose progress, or did you remove them by mistake? You can bring back just that person. Everyone else stays exactly as they are. Nothing restarts, so it works with Docker too.

1. Open **Backups**, and press **Manage** beside one from before it went wrong.
2. Choose **Choose a person**, then pick them.
3. Read what will change, and confirm.

If they still have an account, you can also start from **People**: press **Manage** beside their name, then **Put it back**, and choose the backup. If you removed them, press **Bring back someone who was removed**, at the bottom of that page.

- **If they're still here,** their progress and settings go back to that backup. Anything they've studied since is undone. Their name and password stay as they are now.
- **If they were removed,** their account comes back with the password they had then. If someone else has taken their name, they get a number after it, such as "Robin 2".

Kakueki makes a backup first, so you can undo this as well.

### Copy everything

Backups leave out a few things, such as the voice and the server's own choices. To copy the lot, [copy the data folder](INSTALL.md#5-back-up-and-restore).

## Reports

<img src="images/server-reports.webp" width="820" alt="The Problems page, with two reports to read beside the server log">

Reports from the app sends reports to **Problems**. Nobody else sees them. The same problem in the same place is one entry, with a count.

- **Read all of it** shows exactly where the person was, what was on screen, and their device.
- **Reply** sends an answer to everyone who reported it. They also see when it's been read or done.
- **Send to GitHub** passes it on to the people who make Kakueki. **That makes it public.** You see everything that's posted first, and can change the words. Names and pictures are never included.

Until [Kakueki's relay](../relay/README.md) is set up, **Send to GitHub** opens GitHub with everything filled in, and nothing is public until you press the button there. You can also add warnings from your server around that time.

**Pass technical reports on by themselves** is off to begin with. It needs the relay. When it's on, reports about broken things, sound, pictures and accessibility go to GitHub straight away. People are told before they send. Accounts with parental controls are never included.

Kakueki hides network addresses, email addresses, keys and home folder names, but it can't recognize everything, so do check.

## Help

Every server has these guides, at `/docs/`. They match the version you're running, they work without the internet, and anyone who can open the server can read them. In the app, open **Settings > Find an answer** and choose **Open the full guides**.

## Log

Find it under **Problems**. It has the last few hundred things the server has said since it started, with private details hidden. It's in memory only, and is gone after a restart.

## Natural voices and speech recognition

Kakueki has its own recorded voice for the whole course. The owner adds it with one press of **Get the voice**, on the map or in the server page's **Settings**. The server downloads it once from GitHub, checks that it's the right file, and keeps it in `recordings` in the data folder. When an update comes with a newer recording, the same place offers it. The recordings belong to the makers of each voice, and anybody who gets the file has to follow [their terms](VOICES.md#what-the-voices-terms-say).

**Sound-by-sound listening** lets **Say this** show people which sound to fix. The owner adds it in the server page's **Settings** too. The server downloads 138 MB once, from Hugging Face and jsDelivr, checks every byte, and keeps it in `listening` in the data folder. After that, each person can add it to their own device from your server. The listening happens on their device, so nobody's voice is sent anywhere. It runs fastest over `https://` or on `localhost`.

Two more extras are optional, and run on your server.

| | What it adds | Made with |
|---|---|---|
| **Voices** | A choice of voices, and speech for lessons you've written or changed | [VOICEVOX](https://voicevox.hiroshiba.jp) |
| **Speech** | Gives **Say this** a second opinion on what people say | [Kotoba-Whisper](https://huggingface.co/kotoba-tech/kotoba-whisper-v2.0-ggml) on [whisper.cpp](https://github.com/ggml-org/whisper.cpp) |

The easy way is the two downloads on [Kakueki's downloads](DOWNLOAD.md). [Unpack them into the `voice` folder](INSTALL.md#9-add-natural-voices-and-speech-recognition), and Kakueki starts and stops them for you.

You can also run them yourself, on this computer or another one, and set `TTS_URL` and `STT_URL`:

```bash
docker run --rm -p 127.0.0.1:50021:50021 voicevox/voicevox_engine:cpu-latest
```

```bash
whisper-server -m ggml-kotoba-whisper-v2.0-q5_0.bin -l ja --port 8090
```

Set `VOICE_ENGINES=0` to leave both extras off. The recorded voice still works.

**Credits and terms.** VOICEVOX asks for a visible credit, which Settings shows. Each voice also has its own rules for the audio it makes. Kakueki leaves out the seven voices that ask for permission first for company use, commercial use or games. [CREDITS.md](../CREDITS.md) has the details.

**Privacy.** With the **Speech** extra, recordings go to your server, are checked, and aren't stored. Speech that's been made is kept in the data folder, so it plays at once next time.

## Settings

The server page's **Settings** has the voice, and shows the choices below so you can look them up. You can't change those there, because Kakueki reads them as it starts. [How to set one](INSTALL.md#7-settings) on each system.

| Name | Default | What it does |
|---|---|---|
| `PORT` | `4649` | The port. 4649 can be read *yo-ro-shi-ku*. |
| `HOST` | `127.0.0.1` | `0.0.0.0` lets other devices connect directly. |
| `DATA_DIR` | `data` | Where everything is saved. |
| `ALLOW_SIGNUP` | off | `1` always lets people create accounts, whatever the server page says. |
| `SECURE_COOKIE` | off | `1` when you use https. |
| `CONTENT_DIR` | `content` | A different course folder, for trying out changes. |
| `TTS_URL` | none | A VOICEVOX engine, such as `http://127.0.0.1:50021`. |
| `STT_URL` | none | A whisper.cpp server, such as `http://127.0.0.1:8090`. |
| `VOICE_ENGINES` | on | `0` stops Kakueki starting the voices itself. |

Docker uses `KAKUEKI_PORT` and `KAKUEKI_BIND` in place of the first two. With `compose.https.yaml`, `KAKUEKI_DOMAIN` is the address.

## Where things are kept

Everything personal is in the **data folder**:

| File or folder | What's in it |
|---|---|
| `kakueki.db` | Accounts, progress and reports. Its `-wal` and `-shm` files belong with it |
| `backups/` | Backups |
| `lessons/` | Your changes to our lessons |
| `lessons-own/` | The lessons you've made |
| `lessons-history/` | Earlier versions of them, for Undo |
| `server.json` | Your channel, sign-ups, daily backups, and who can reset or delete |

In the Kakueki folder, `content` is the built-in course, `voice` holds the optional voices, and `.update` keeps the version before the last update. [Files and data](FILES.md) lists everything.

## Commands

Run these in the Kakueki folder.

| Command | What it does |
|---|---|
| `npm start` | Starts the server |
| `npm run reset-code -- "Name"` | Makes a one-time code for someone who's locked out |
| `npm run course -- check` | Checks the lessons for mistakes and lost progress |
| `npm run course -- release "Name" "What's new"` | Records a new version of the course |
| `npm run import -- vocab N4 words.csv` | Adds a word list |
| `npm run import -- kanji kanji.json` | Adds kanji |
| `npm run import -- strokes path/to/kanji` | Adds stroke order from [KanjiVG](https://github.com/KanjiVG/kanjivg/releases), for kanji you've added |
| `node scripts/docs.mjs --preview` | Shows these guides, for people [working on them](CONTRIBUTING.md#write-a-guide) |
| `npm test` | Runs the tests |

## Troubleshooting

Look for what you see in [Fix a problem](TROUBLESHOOTING.md#running-a-server).
