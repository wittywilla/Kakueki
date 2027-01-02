# Start here

Pick what you want to do. Each one takes a few short steps, and you can change your mind later.

- [Study on this computer](#study-on-this-computer)
- [Study on my phone or tablet](#study-on-my-phone-or-tablet)
- [Share it with my family](#share-it-with-my-family)
- [Make a lesson](#make-a-lesson)

Kakueki is completely free. There's no paid version, no adverts and no online account.

> [!NOTE]
> This is an early test version. AI wrote the lessons, and no native speaker has checked them yet. They're still good practice. From N2 up, work with a tutor as well.

## Study on this computer

For Mac, Windows and Linux. You need about 1 GB of free space.

1. **Get the app.** [Download the file for your computer](DOWNLOAD.md).
2. **Open it.** Your computer will ask whether you trust it, because Kakueki doesn't have a paid certificate yet. [Here's what to press](DESKTOP.md#2-open-it-the-first-time).
3. **Choose a name and a password.** They stay on this computer.
4. **Keep the recovery code it shows you.** It's the only way back in if you forget your password.
5. **Press Get the voice** on the map. It's an 850 MB download. After that, you don't need the internet.

Now follow [your first lesson](GUIDE.md#4-do-your-first-lesson).

## Study on my phone or tablet

### Android

For Android 8 or later. Get the app called **Kakueki**. Everything is inside it, so you don't need an account or the internet once it's installed.

1. On your phone, open [Kakueki's downloads](DOWNLOAD.md#android).
2. Get the file that starts with `Kakueki-` and ends with `-android-test.apk`. Leave the one with `Lite` in its name. It's about 520 MB, so use Wi-Fi.
3. Open the file. Android asks whether to allow this. Say yes this once.

If you don't see that file yet, the newest release came before this app was ready. [What to do until then](MOBILE.md#android).

**Keep your progress safe.** It's saved on your device, so deleting the app deletes it. [Two ways to keep a copy](MOBILE.md#keep-your-progress-safe).

### iPhone and iPad

We plan to release Kakueki officially on iPhone and iPad later. There's no date yet. For now, the best way is your own Kakueki server, opened in your web browser.

It takes about 20 minutes to set up, and then it opens from your home screen like an app. [Follow the steps](IPHONE.md)

## Share it with my family

For this, one computer at home runs a **server**. That's just Kakueki, left running, with an account for each person. Everyone uses it from their own phone, tablet or computer. Nobody sees anyone else's answers in the app, but [whoever looks after the server could](SECURITY.md#what-the-server-can-see).

This takes about 20 minutes, and some of it is a little technical.

1. **Choose a computer** that can stay on while people study.
2. **Install [Node.js](https://nodejs.org/en/download)** on it. Pick the version marked LTS. Kakueki needs it to run.
3. **[Download the server](DOWNLOAD.md#a-server)** and unzip it.
4. **Open the start file:** `start.command` on a Mac, or `start.bat` on Windows. On Linux, run `./start.sh`. Leave its window open. [If your computer stops it](INSTALL.md#1-start-the-server)
5. **Open <http://localhost:4649>** in a browser on that computer, and create your account. The first account looks after the server, so make yours before anyone else does.
6. **Let the others in.** Go to **Settings > Manage this server > Devices** and choose **Let my home network in**. Only do this on Wi-Fi you trust.
7. **Scan the code** that appears with each phone's camera. The phone has to be on the same Wi-Fi.
8. **Let them make accounts.** Under **People**, turn on **Let people create accounts**. Turn it off once everyone has joined.

That's enough to study together at home. Two things to do later:

- **Set up https**, so people can study offline and use the microphone. It also lets you connect safely from outside. [Tailscale](CONNECT.md#tailscale) is the least work.
- **Keep a backup** somewhere else. [How backups work](SERVER.md#backups)

## Make a lesson

You can make a lesson of your own, or fix a word in one of ours, without writing any code. You need [the desktop app](#study-on-this-computer) or [a server](#share-it-with-my-family). The phone and tablet apps can't do this by themselves.

1. Open **Settings > Manage Kakueki** in the desktop app, or **Settings > Manage this server** on a server.
2. Choose **Lessons**, then **Make a lesson**, and fill in the boxes. Kakueki helps all the way. [Every step](SERVER.md#make-your-own)

**To change one of ours,**

1. Choose **Lessons**, then a file, such as **N5 words**.
2. Find the line you want, or add one. A word looks like this:

   ```
   猫|ねこ|n|cat
   ```

   That's the word, how to say it, what kind of word it is, and what it means. Keep the `|` marks.
3. Choose **Check and publish**. If there's a mistake, Kakueki says where it is, and nothing changes until you fix it.

Your change shows up the next time someone opens Kakueki. **Go back to the version before** takes it back.

When you want to do more, [Write lessons](CONTENT.md) explains grammar, stories, conversations and manga.

## What to read next

- [App guide](GUIDE.md), for everything in the app
- [Fix a problem](TROUBLESHOOTING.md), if something isn't working
- [What the words mean](GLOSSARY.md), if a word here was new to you
