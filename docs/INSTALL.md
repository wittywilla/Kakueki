# Installing Kakueki

## Do you need a server?

**Probably not.** Every app called **Kakueki** has everything inside. Get it from the [releases page](https://github.com/wittywilla/Kakueki/releases), and you don't need the rest of this page.

**It's all free,** whichever you choose, and nothing is locked. Running your own server costs nothing either, apart from a computer and its electricity. The only thing you could ever pay for is optional support for the developers, and it unlocks nothing.

**Every Kakueki app can connect to a server. Only Kakueki Lite and the browser need one.**

| | Needs a server? | Can connect to one? | Works offline? | Good for |
|---|---|---|---|---|
| **[Kakueki for computers](DESKTOP.md)** | No | Yes | Yes | Mac, Windows and Linux |
| **[Kakueki for phones and tablets](MOBILE.md)** | No | Yes | Yes | iPhone, iPad and Android |
| **[Kakueki Lite](MOBILE.md)** | **Yes** | Yes | After connecting once | A small app for any device, if you have a server |
| **[Your browser](INSTALL.md#4-install-the-app-on-each-device)** | **Yes** | Yes | After connecting once | Any device, with nothing to download |

To study offline with a server, its address needs https. The iPhone and iPad apps don't need that.

Set up a server if you want to:

- edit the lessons,
- share Kakueki with family, each with their own progress, or
- see the same progress on all your devices.

You can start without one and connect later. Progress in an app and progress on a server are separate, though, and connecting doesn't copy it across.

The rest of this page is about the server. It runs on one computer and keeps everyone's progress. Other devices reach it with Kakueki, Kakueki Lite or a browser.

1. [Start the server](#1-start-the-server)
2. [Create your account](#2-create-your-account)
3. [Connect your other devices](#3-connect-your-other-devices)
4. [Install the app on each device](#4-install-the-app-on-each-device)
5. [Back up and restore](#5-back-up-and-restore)
6. [Update](#6-update)
7. [Settings](#7-settings)
8. [If something goes wrong](#8-if-something-goes-wrong)
9. [Add natural voices and speech recognition](#9-add-natural-voices-and-speech-recognition)

## 1. Start the server

macOS, Windows and Linux need [Node.js](https://nodejs.org/en/download) 22.13 or later. Choose the version marked LTS. Docker needs nothing else installed. There are no other packages to install.

Keep the server computer awake while other devices use it.

### macOS

Double-click `start.command`. A Terminal window opens and shows the server's address. Keep it open, and press Control-C to stop.

The first time, macOS may say it can't check the file, because Kakueki isn't signed with Apple yet. Close the message, open **System Settings > Privacy & Security**, scroll down and choose **Open Anyway**. You only do this once for each version you download.

To skip that step, download and start Kakueki from Terminal instead. Put the version you want in the first line:

```bash
V=0.2.0-alpha
curl -fLO "https://github.com/wittywilla/Kakueki/releases/download/v$V/kakueki-$V.zip"
unzip -q "kakueki-$V.zip"
"./Kakueki-$V/start.command"
```

If macOS won't open the file, open Terminal, type `sh ` with a space after it, drag `start.sh` into the window and press Return.

To install Node, use the installer from nodejs.org, or Homebrew:

```bash
brew install node
```

### Windows

Double-click `start.bat`. Keep the window open, and press Ctrl+C to stop.

To install Node, use the installer from nodejs.org, or winget:

```bash
winget install --id OpenJS.NodeJS.LTS -e
```

### Linux

```bash
./start.sh
```

Your distribution's own Node package may be too old. Check with `node --version`.

**To run it all the time with systemd,** run these from the Kakueki folder. They create a user for the server, copy the app to `/opt/kakueki` and start the service.

```bash
sudo useradd --system --home-dir /var/lib/kakueki --shell /usr/sbin/nologin kakueki
```

```bash
sudo mkdir -p /opt/kakueki && sudo cp -R package.json start.mjs LICENSE LICENSE-CONTENT CREDITS.md server client content scripts third_party /opt/kakueki/ && sudo chmod -R a+rX /opt/kakueki
```

```bash
sudo cp deploy/kakueki.service /etc/systemd/system/
```

Run `command -v node`. If it doesn't print `/usr/bin/node`, change `ExecStart` in `/etc/systemd/system/kakueki.service` to the path it does print. A Node inside `/home`, such as one from nvm, won't work with this service. Then:

```bash
sudo systemctl daemon-reload && sudo systemctl enable --now kakueki
```

Read its log with `journalctl -u kakueki`. Progress is saved in `/var/lib/kakueki`.

### Docker

This works on any computer with Docker and Docker Compose, with an Intel, AMD or 64-bit ARM processor.

```bash
docker compose up -d --build
```

It restarts with Docker. Progress is saved in a volume named `kakueki-data`. Read the log with `docker compose logs kakueki`, and stop it with `docker compose down`. Don't add `-v` to that command, because it deletes your progress.

Settings go in a file named `.env` beside `compose.yaml`, one per line. Run `docker compose up -d` after changing it.

## 2. Create your account

**Do this before you connect other devices.** The first account created becomes the owner, so anyone who can reach a new server could take it.

On the server computer, open <http://localhost:4649> and create your account. Save the recovery code it shows you: it's how you get back in if you forget your password. After that, nobody else can sign up unless you allow it.

To add someone, open **Settings > Manage this server > People**, turn on **Let people create accounts**, and turn it off again once they've joined. Only the owner sees that page. The [server guide](SERVER.md) covers the rest of it.

## 3. Connect your other devices

At first, only the server computer can open Kakueki. Phones and tablets work best over https, because browsers allow some features only on a secure address:

| | `http://192.168.…` | `https://…` | `http://localhost` |
|---|---|---|---|
| Study while connected | Yes | Yes | Yes |
| Study offline | No | Yes | Yes |
| Use the microphone to record | No | Yes | Yes |
| Install as a full app on Android | No | Yes | – |

`localhost` always means "this device", so it only helps on the server computer.

**[Connecting your devices](CONNECT.md)** has a step-by-step guide for each way to do it:

- [Tailscale](CONNECT.md#tailscale), the easiest, at home and away
- [Https at home](CONNECT.md#https-at-home), with nothing leaving your network
- [NetBird](CONNECT.md#netbird), [ZeroTier](CONNECT.md#zerotier), [WireGuard](CONNECT.md#wireguard), [Cloudflare Tunnel](CONNECT.md#cloudflare-tunnel) and [your own domain](CONNECT.md#your-own-domain)

The server page has these too, under **Settings > Manage this server > Connect**, with your own addresses filled in.

### Plain http at home

The easy way is **Let my home network in** on the server page, under **Connect**. It gives you [a code to scan](CONNECT.md#the-quickest-way-scan-a-code). The steps below do the same by hand.

Nothing is encrypted on your network this way. Your password isn't sent, but someone watching could copy your sign-in or see your progress, so use it only on a network you trust. Never forward this port on your router. Leave `SECURE_COOKIE` off, or sign-in won't work.

- **macOS and Linux:** `HOST=0.0.0.0 ./start.sh`
- **Windows:** in Command Prompt, run `set HOST=0.0.0.0`, then `start.bat`. If Windows Firewall asks, allow private networks only.
- **systemd:** change `HOST` to `0.0.0.0` in the service file, then run `sudo systemctl daemon-reload && sudo systemctl restart kakueki`.
- **Docker:** add `KAKUEKI_BIND=0.0.0.0` to `.env`, then run `docker compose up -d`.

Find the server computer's address with `ipconfig getifaddr en0` (macOS), `ipconfig` (Windows) or `hostname -I` (Linux). On the other device, open `http://` followed by that address and `:4649`.

## 4. Install the app on each device

You can use any of these with your server:

- **Kakueki on a computer:** [connect it from the menu](DESKTOP.md#5-connect-to-a-kakueki-server).
- **Kakueki Lite on a computer:** open it and type your server's address.
- **Kakueki or Kakueki Lite on a phone or tablet:** [connect it with a code or an address](MOBILE.md#connect-to-a-server).
- **A browser:** follow the steps below to install the server's own web page as an app.

Open your Kakueki address in the browser named below. Use the https address if you set one up, because each address installs as a separate app with its own offline copy.

After installing, open the app once while connected and sign in. That saves the lessons for offline use. Menu names can change a little between versions.

| Device | Browser | Steps |
|---|---|---|
| **iPhone** | Safari | Tap the Page Menu button, then Share. (If your tab layout is Bottom or Top, tap the Share button.) Choose **Add to Home Screen**, turn on **Open as Web App**, tap **Add**. |
| **iPad** | Safari | Tap Share, then View More if you see it. Choose **Add to Home Screen**, turn on **Open as Web App**, tap **Add**. |
| **Android** | Chrome | Tap ⋮, then **Install and create shortcut**, then **Install**. |
| **macOS** | Safari, macOS 14 or later | Choose **File > Add to Dock**, then **Add**. |
| **macOS, Windows, Linux** | Chrome | Click the install icon in the address bar, or ⋮ > **Cast, save, and share** > **Install page as app**. |
| **Windows, macOS, Linux** | Edge | Click … > **More tools** > **Apps** > **Install this site as an app**. |

Firefox can add web apps on Windows from version 143, but not on macOS or Linux. Kakueki still works there in a normal tab.

On iPhone and iPad, the installed app keeps its data apart from Safari, so you sign in again inside it. Install it even if you like using Safari: Safari can clear a website's offline copy after 7 days without a visit, and installed apps are exempt.

## 5. Back up and restore

The owner can make, download and restore backups of accounts, progress and lesson changes under **Settings > Manage this server > Backups**. Kakueki also makes one a day and keeps the last seven. The steps below copy everything, including the server's settings.

Your accounts, progress, lesson changes and imported lists are all in one data folder:

| Server | Data |
|---|---|
| Start scripts | `data` in the Kakueki folder |
| systemd | `/var/lib/kakueki` |
| Docker | the `kakueki-data` volume |

**Stop the server, then copy the whole folder.** Files ending in `-wal` and `-shm` belong to the database, so never copy `kakueki.db` without them. Keep backups private: they hold everyone's study history and hashed sign-in details.

To restore, stop the server, replace the whole data folder with your copy, and start the server.

**Export my data** in the app's settings saves one person's progress as a file to keep. **Load progress** can add what they learned to an account again, but not their points, stamps or test results, so it doesn't replace a backup. The [phone and tablet app](MOBILE.md#keep-your-progress-safe) with everything inside is different: there, **Restore my data** brings it back.

### systemd

```bash
sudo systemctl stop kakueki && sudo tar czf kakueki-backup.tgz -C /var/lib/kakueki . ; sudo systemctl start kakueki
```

To restore, this **deletes the current data** and replaces it with the backup:

```bash
sudo systemctl stop kakueki && sudo tar tzf kakueki-backup.tgz >/dev/null && sudo find /var/lib/kakueki -mindepth 1 -delete && sudo tar xzf kakueki-backup.tgz -C /var/lib/kakueki && sudo chown -R kakueki: /var/lib/kakueki && sudo systemctl start kakueki
```

### Docker

These work in macOS and Linux terminals and in PowerShell. Run them one at a time.

```bash
docker compose stop kakueki
```

```bash
docker run --rm -v kakueki-data:/data:ro -v "${PWD}:/backup" node:24-alpine tar czf /backup/kakueki-backup.tgz -C /data .
```

```bash
docker compose start kakueki
```

To restore, stop Kakueki as above, then run this. It **deletes the current data** and replaces it with the backup. Then start Kakueki.

```bash
docker run --rm -v kakueki-data:/data -v "${PWD}:/backup:ro" node:24-alpine sh -c "tar tzf /backup/kakueki-backup.tgz >/dev/null && find /data -mindepth 1 -delete && tar xzf /backup/kakueki-backup.tgz -C /data"
```

On a new computer, run `docker compose up -d --build` once first, so the volume exists.

## 6. Update

This is for servers. To update an app, see [the desktop app](DESKTOP.md#4-update) or [the phone and tablet apps](MOBILE.md#update).

If you use the start file, open **Settings > Manage this server > Updates**, choose **Check for updates**, then **Install and restart**. Kakueki makes a backup, tries the new version by itself first, and can go back afterwards. [Release channels](RELEASE-CHANNELS.md) explains the choices.

With Docker or systemd, or to do it by hand:

1. Make a backup.
2. Stop the server.
3. Replace the `server`, `client`, `content`, `scripts` and `third_party` folders and the files beside them with the new version. Delete the old folders rather than copying over them. **Leave `data`, `voice` and `.env` alone.**
4. Start the server. Installed apps pick up the new version the next time they open while connected.

- **systemd:** in step 3, replace the copies in `/opt/kakueki`, then run the `chmod` part of the setup again.
- **Docker:** in step 4, build the new version. This also fetches Node security updates:

```bash
docker compose build --pull
```

```bash
docker compose up -d
```

If you use Caddy, `docker compose pull caddy` before the last command updates it too, with both `-f` options.

Install Node updates as they come out if you run Kakueki without Docker.

## 7. Settings

| Name | Default | Use |
|---|---|---|
| `PORT` | `4649` | The port the server uses. |
| `HOST` | `127.0.0.1` | `0.0.0.0` lets other devices connect directly. Not needed with Tailscale or Caddy. |
| `DATA_DIR` | `data` in the Kakueki folder | Where progress is saved. |
| `ALLOW_SIGNUP` | off | `1` lets anyone who can reach the server create an account, whatever the server page says. |
| `SECURE_COOKIE` | off | `1` when you use https. Sign in at the https address from then on, since plain http may no longer work. |

How to set one:

- **macOS and Linux:** put it before the command: `SECURE_COOKIE=1 ./start.sh`
- **Windows Command Prompt:** `set SECURE_COOKIE=1`, then `start.bat`
- **Windows PowerShell:** `$env:SECURE_COOKIE = "1"`, then `.\start.bat`
- **systemd:** an `Environment=` line in the service file, then `sudo systemctl daemon-reload && sudo systemctl restart kakueki`
- **Docker:** a line in `.env`. Use `ALLOW_SIGNUP` and `SECURE_COOKIE` as above, `KAKUEKI_PORT` for the port and `KAKUEKI_BIND` for the address. `compose.https.yaml` turns `SECURE_COOKIE` on for you.

## 8. If something goes wrong

- **`EADDRINUSE`:** another program, or a second copy of Kakueki, is using the port. Close it, or set a different `PORT`.
- **The start window closes at once, with no address shown:** open a terminal in the Kakueki folder and run `node server/index.js` to see the message.
- **Another device can't connect:** check that the server is running and the computer is awake. For plain http, also check `HOST`, the firewall, and that both devices are on the same network.
- **You sign in and it asks again:** `SECURE_COOKIE=1` is set but the address is plain http. Use the https address, or turn the setting off.
- **It doesn't work offline:** check that the address starts with `https://`, then open the app once while connected.
- **"Too many tries" when signing in:** wait a minute, or up to 15 minutes after many wrong tries on one account. Behind Tailscale or Caddy, all devices share the one-minute limit.
- **Docker says it can't write to `/data`:** this happens if you swap the volume for a folder of your own. That folder must belong to user ID 1000.

## 9. Add natural voices and speech recognition

**Kakueki's own voice** reads the whole course aloud and sounds the same on every device. The phone and tablet app with everything inside already has it. On a server, the first time the owner opens the map, there's a **Get the voice** button. Press it once, and the server downloads the recording from GitHub, checks it, and keeps it in the data folder. It's also in **Settings > Voice** and on the server page. This works in Docker too.

If the server can't reach the internet, download the `kakueki-voice` file from the [releases page](https://github.com/wittywilla/Kakueki/releases) on another computer. Put it in the `voice` folder inside the Kakueki folder without renaming it, then restart Kakueki. The recordings belong to the makers of each voice, and anybody who gets the file has to follow [their terms](VOICES.md#what-the-voices-terms-say).

**Sound-by-sound listening** shows people which sound to fix when they speak. The owner adds it in **Settings > Speaking**, and the server downloads it once (138 MB). If the server can't reach the internet, get the two files listed in `server/listening.json` on another computer. Name them `sounds.onnx` and `runtime.wasm`, and put them in a folder called `listening` inside the `voice` folder.

**Extra voices and speech recognition** are optional. Extra voices let you choose who's speaking, and can say lines you've added to the lessons yourself. Speech recognition gives **Say this** a second opinion. Without it, you're still graded, and can still record yourself and compare by ear. They run on the server computer, and every device connected to it can use them. These steps don't cover Docker, which needs the engines run separately, as the [server guide](SERVER.md#natural-voices-and-speech-recognition) explains.

**On a Mac,** go to **Settings > Manage this server**, and press **Get it** beside each one. The server downloads it, checks it and unpacks it. Then press **Restart Kakueki**. Do it this way rather than in a browser: macOS marks files that a browser downloads, and would stop every program inside them one at a time.

**On Windows and Linux,** from the [releases page](https://github.com/wittywilla/Kakueki/releases), download the **voices** file for the server computer's system and the **speech** file, which is the same for every system. The voices take about 2.1 GB once unpacked, and speech recognition about 0.6 GB.

1. Unpack both files. On Windows, the voices file may need [7-Zip](https://www.7-zip.org). On Linux, use `7z x` and `unzip`.
2. Put the two folders you get in the `voice` folder inside the Kakueki folder. If there isn't one, make it. It should look like this, though the name of the voices folder depends on your system:

   ```
   Kakueki/
     voice/
       macos-arm64/
       whisper/
   ```

3. Start Kakueki again. After a minute, its window says "Natural voice (VOICEVOX) is ready" and "Speech recognition (whisper.cpp) is ready".

If you've already added the files on a Mac with a browser, Kakueki leaves them alone, so you don't get a row of warnings. Use the buttons above instead, and then delete the old folders from `voice`.

**On Windows,** speech recognition needs Microsoft's [Visual C++ Redistributable](https://learn.microsoft.com/cpp/windows/latest-supported-vc-redist). Many computers already have it.
