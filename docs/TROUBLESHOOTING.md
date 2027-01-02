# Fix a problem

Find what you see, and try the first thing it says. Your progress is saved as you go, so none of these steps can lose it unless they say so.

- [Opening Kakueki for the first time](#opening-kakueki-for-the-first-time)
- [Sound and the voice](#sound-and-the-voice)
- [The microphone](#the-microphone)
- [Signing in](#signing-in)
- [My progress](#my-progress)
- [Connecting to a server](#connecting-to-a-server)
- [Starting a server](#starting-a-server)
- [Https and certificates](#https-and-certificates)
- [Running a server](#running-a-server)
- [Still stuck](#still-stuck)

## Opening Kakueki for the first time

| You see | What to do |
|---|---|
| A Mac says it can't check the app | Press **Done**. Open **System Settings > Privacy & Security**, scroll down, and press **Open Anyway**. You do this once for each version. |
| Windows says "Windows protected your PC" | Press **More info**, then **Run anyway**. Only do this if you got the file from Kakueki's own page. |
| Android asks about installing from this app | Say yes this once. It asks because the file didn't come from a store. |
| Android won't install it over the old one | The two were signed differently. [Save a copy of your progress first](MOBILE.md#keep-your-progress-safe), then delete the old app and install the new one. |
| "Move Kakueki first" | You have the portable Mac app. Drag it to the folder or USB stick where you'd like to keep it, then open it there. |
| "Kakueki can't save its data here" | The portable app needs a folder it can write to. Move it somewhere else, such as your Documents folder. |
| An iPhone app you built stopped opening | Apps built with a free Apple account stop after 7 days. Run it from Xcode again. Don't delete it, or your progress goes too. |

## Sound and the voice

**There's no sound at all.** Check that **Settings > Voice > Sound** is on, and that your device isn't on silent.

**There's a button called Get the voice.** Press it. Kakueki's voice is a separate download of 850 MB, in the desktop app and on servers. You only do it once.

**"The voice isn't on this server yet."** Only the server's owner can add it. Ask them to open the map and press **Get the voice**.

**One line has no sound.** Its words were probably changed after the voice was recorded. It can be read aloud if the server has [extra voices](INSTALL.md#9-add-natural-voices-and-speech-recognition).

**"The download stopped."** Press **Try again**. If it keeps stopping, check that there's enough free space.

## The microphone

**"The microphone is blocked."** Kakueki wasn't given permission.

- **In an app:** allow Kakueki to use the microphone in your device's privacy settings, then open it again. [Steps for each system](PERMISSIONS.md#change-your-mind)
- **In a browser:** allow it for this site in the browser's settings. On a Mac, also check that your browser is turned on in **System Settings > Privacy & Security > Microphone**.

**"Say this" never appears.** One of these is usually why:

- It's turned off in **Settings > Speaking**.
- You're connected to a server over plain `http://`. Browsers only allow the microphone over `https://`, or on the server computer itself. [Set up https](CONNECT.md)
- The server doesn't have [its voice](#sound-and-the-voice). Kakueki needs it to compare you with.
- You opened Kakueki inside another app, such as a chat app. Open it in an ordinary browser.

**"No microphone was found."** Plug one in, or skip that question. Skipping never counts against you.

**It says I'm wrong when I'm not.** It judges whole lines best. Short words, a noisy room or a strong accent can fool it. Treat it as a guide, and skip it when it isn't helping.

## Signing in

**I forgot my password.** On the sign-in page, choose **I forgot my password**. Enter your recovery code and choose a new password. Your progress is kept.

**I lost the recovery code too.**

- **On a server:** ask its owner for a reset code. They make one under **People > Help them back in**.
- **You're the owner:** run [one command on the server computer](SERVER.md#locked-out-owner).
- **In the desktop app:** there's nobody to ask, and we can't look it up. [A fresh start](DESKTOP.md#if-you-lose-your-password-and-your-code) keeps your old folder safe.

**"That name and password don't match."** Check the spelling of your name too. Kakueki doesn't say which one is wrong, so that strangers can't find out who has an account.

**"Too many tries."** Wait a minute. After many wrong tries on one account, it can take 15 minutes.

**"This server isn't taking new accounts."** The owner has to turn on **Let people create accounts**, under **People**.

**I sign in and it asks me again.** The server is set up for https, but you opened an address that starts with `http://`. Use the `https://` one. If you run the server and don't use https, turn off [`SECURE_COOKIE`](SERVER.md#settings).

## My progress

**I have hundreds of reviews.** Do twenty and stop. Nothing is lost, and tomorrow will be easier. To have fewer, open **Settings > Reviews** and choose **85%: fewer reviews**.

**My progress looks empty.** You're probably looking at a different place. Progress on your device, and progress on each server, are separate. Look in **Settings** to see where you are. [Where your progress is](GUIDE.md#where-your-progress-is)

**I got a new phone.** [Move your progress across](GUIDE.md#where-your-progress-is). It takes a minute.

**My answers aren't showing on my other device.** They're sent when the first device is next connected to the server. Open Kakueki there once while you're online.

## Connecting to a server

On an iPhone or iPad, try [these five checks](IPHONE.md#if-it-doesnt-connect) first.

| You see | What to do |
|---|---|
| "No connection", or "Kakueki can't reach its server" | Check that the server computer is on and awake, and that Kakueki is running on it. Then press **Try again**. |
| "Nothing answered" | Check that your device is on the same Wi-Fi, and not a guest network. If you use Tailscale or something like it, check that it's on. |
| "We couldn't find that address" | If the address ends in `.local`, use the one with numbers. Some phones and routers don't support names. |
| "We found that device, but Kakueki isn't answering on it" | The server is off, or it hasn't let your network in. On the server computer, open **Settings > Manage this server > Devices**. |
| "We couldn't reach your home network" | On an iPhone or iPad, open **Settings > Privacy & Security > Local Network** and turn on Kakueki. |
| "This address isn't encrypted" | The app only allows `http://` at home. Use the server's `https://` address. |
| "This device doesn't trust the server's certificate yet" | [Install the certificate and trust it](CONNECT.md#5-trust-it-on-each-device), then try again. |
| "Something answered, but it isn't Kakueki" | Check the number at the end of the address. It's usually `:4649`. |
| "This address asks for another sign-in" | The app can't show that page. Use a browser, or connect with [Tailscale](CONNECT.md#tailscale). |

**It doesn't work offline.** On an iPhone or iPad, open Kakueki Lite once while you're connected. Everywhere else, the address also has to start with `https://`.

## Starting a server

**The window closes at once.** Something stopped the server before it began. Open a terminal in the Kakueki folder and run this to see the message:

```bash
node server/index.js
```

**"Kakueki needs Node.js".** Install [Node.js](https://nodejs.org/en/download), and choose the version marked LTS. If you have it already, it may be too old. Check with `node --version`: it needs to be 22.13 or later.

**`EADDRINUSE`.** Another program is using the same port, or Kakueki is already running. Close the other one, or [choose another port](INSTALL.md#7-settings).

**Docker says it can't write to `/data`.** This happens when you swap the volume for a folder of your own. That folder has to belong to user ID 1000.

## Https and certificates

- **The page doesn't open:** check that Kakueki and Caddy are both running.
- **There's a certificate warning:** the device doesn't trust `root.crt` yet, or the address isn't on the first line of your `Caddyfile`. On an iPhone, check that it's turned on in **Certificate Trust Settings**.
- **The warning only shows in Firefox:** it keeps its own list. Import `root.crt` in Firefox's certificate settings.
- **Caddy says the address is already in use:** another program is using port 443. Close it, or stop the other web server.

## Running a server

| You see | What to do |
|---|---|
| "The course has a mistake in it" | Someone edited the files in `content`. Everyone still has the last version that worked. Run `npm run course -- check` to find the line. |
| "Set up, but not answering" beside the voices | They can take a minute to start. If it lasts, open **Log**. |
| "This copy is a Git checkout" | Update it with Git, not from the server page. |
| "This copy wasn't started with the start file" | It can't replace itself. [Update it by hand](INSTALL.md#6-update). |
| There's no **Restore** button | Kakueki can't restart itself here. Stop it, and start it again with the start file. |
| "macOS is holding back the files you added" | A browser downloaded them. Use the **Get it** buttons on the server page instead, then delete those files from the `voice` folder. |
| "GitHub is limiting requests from here" | Wait an hour, then check for updates again. |
| "The new version didn't start properly" | Nothing was changed. You still have the version you had, and the log says what went wrong. |

**In the desktop app:**

- **"Another program is using Kakueki's usual address":** your progress is safe. You may have to sign in again until you close the other program.
- **"Kakueki stopped unexpectedly":** press **Try again**. If it happens again, [tell us](https://github.com/wittywilla/Kakueki/issues), and copy the last lines it shows.

## Still stuck

Press the speech bubble at the top of the screen, **Report a problem**. Say what you did, what you expected, and what happened. You see everything before it's sent. [Where your report goes](GUIDE.md#report-a-problem)

If you can't open Kakueki at all, [ask on GitHub](https://github.com/wittywilla/Kakueki/issues). You need a free GitHub account, and what you write there is public.
