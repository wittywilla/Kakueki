# Installing Kakueki

Kakueki has two parts. The **server** runs on one computer and keeps your progress. The **app** is the server's web page, which you install from the browser on each device.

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

| Choose | When |
|---|---|
| [Tailscale](#tailscale) | You want the easiest https, at home and away. Recommended. |
| [Caddy with your own domain](#caddy-with-your-own-domain) | You have a domain and want a normal web address. |
| [Caddy with a home name](#caddy-with-a-home-name) | You want everything to stay on your home network. |
| [Plain http](#plain-http-at-home) | You only need to study while connected at home. |

### Tailscale

[Tailscale](https://tailscale.com/download) is a private network between your own devices. Kakueki stays off the public internet.

1. Install Tailscale on the server computer and on each device, and sign in to the same account.
2. In the Tailscale admin console, open [DNS](https://console.tailscale.com/admin/dns). Turn on MagicDNS if it is off, then choose **Enable HTTPS** under HTTPS Certificates. This puts your computer's name in a public certificate list, so rename the computer first if its name is private.
3. Start Kakueki with `SECURE_COOKIE=1` and leave `HOST` alone. [Settings](#7-settings) shows how on each system.
4. On the server computer, run:

```bash
tailscale serve --bg 4649
```

It prints an address like `https://my-computer.tail1234.ts.net`. Open that on every device. It keeps working after a restart, as long as Kakueki is running too.

`tailscale serve status` shows the address, and `tailscale serve reset` turns off everything Serve is sharing. Don't use `tailscale funnel`, which puts the server on the public internet.

### Caddy with your own domain

Caddy gets and renews the certificate for you. These steps use Docker.

1. Create your account first, as in [step 2](#2-create-your-account).
2. Point your domain's DNS record at your public IP address.
3. Forward ports 80 and 443 from your router to the server computer.
4. Put your domain in `.env`:

   ```
   KAKUEKI_DOMAIN=kakueki.example.com
   ```

5. Start both services:

```bash
docker compose -f compose.yaml -f compose.https.yaml up -d --build
```

Anyone on the internet can now reach your sign-in page, so use a long password and leave `ALLOW_SIGNUP` off.

Use both `-f` options in every later `docker compose` command. To avoid typing them, add this line to `.env` (on Windows, use `;` instead of `:`):

```
COMPOSE_FILE=compose.yaml:compose.https.yaml
```

Without Docker, [install Caddy](https://caddyserver.com/docs/install), start Kakueki with `SECURE_COOKIE=1`, and use this Caddyfile:

```
kakueki.example.com {
	reverse_proxy 127.0.0.1:4649
}
```

### Caddy with a home name

Follow the Docker steps above, but skip the DNS and router steps. For the name, use one your devices can already find, such as the server computer's `.local` name:

```
KAKUEKI_DOMAIN=my-computer.local
```

Check that `https://my-computer.local` reaches the server from each device. A certificate warning is expected at this point. If the name isn't found, add a name ending in `.home.arpa` to your router's DNS and use that.

Caddy makes the certificate itself, so every device must be told to trust it. Copy Caddy's root certificate out of the container:

```bash
docker compose -f compose.yaml -f compose.https.yaml cp caddy:/data/caddy/pki/authorities/local/root.crt ./root.crt
```

Send `root.crt` to each device, then:

- **iPhone and iPad:** open the file and install the profile in Settings. Then go to Settings > General > About > Certificate Trust Settings and turn on full trust for it.
- **Android:** search Settings for "CA certificate" and install the file. The menu differs between phones.
- **macOS:**

  ```bash
  sudo security add-trusted-cert -d -r trustRoot -k /Library/Keychains/System.keychain root.crt
  ```

- **Windows,** in a Command Prompt opened as administrator:

  ```bash
  certutil -addstore -f "ROOT" root.crt
  ```

- **Debian and Ubuntu:**

  ```bash
  sudo cp root.crt /usr/local/share/ca-certificates/kakueki.crt && sudo update-ca-certificates
  ```

Some browsers, Firefox among them, keep their own list and need `root.crt` imported in their certificate settings.

A device that trusts this certificate will trust anything signed by your Caddy. Only install it on your own devices, and never share the rest of Caddy's data volume.

### Plain http at home

Nothing is encrypted on your network this way. Your password isn't sent, but someone watching could copy your sign-in or see your progress, so use it only on a network you trust. Never forward this port on your router. Leave `SECURE_COOKIE` off, or sign-in won't work.

- **macOS and Linux:** `HOST=0.0.0.0 ./start.sh`
- **Windows:** in Command Prompt, run `set HOST=0.0.0.0`, then `start.bat`. If Windows Firewall asks, allow private networks only.
- **systemd:** change `HOST` to `0.0.0.0` in the service file, then run `sudo systemctl daemon-reload && sudo systemctl restart kakueki`.
- **Docker:** add `KAKUEKI_BIND=0.0.0.0` to `.env`, then run `docker compose up -d`.

Find the server computer's address with `ipconfig getifaddr en0` (macOS), `ipconfig` (Windows) or `hostname -I` (Linux). On the other device, open `http://` followed by that address and `:4649`.

## 4. Install the app on each device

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

The owner can make, download and restore backups of accounts and progress under **Settings > Manage this server > Backups**. Kakueki also makes one a day and keeps the last seven. The steps below copy everything, including lesson changes.

Your accounts, progress, lesson changes and imported lists are all in one data folder:

| Server | Data |
|---|---|
| Start scripts | `data` in the Kakueki folder |
| systemd | `/var/lib/kakueki` |
| Docker | the `kakueki-data` volume |

**Stop the server, then copy the whole folder.** Files ending in `-wal` and `-shm` belong to the database, so never copy `kakueki.db` without them. Keep backups private: they hold everyone's study history and hashed sign-in details.

To restore, stop the server, replace the whole data folder with your copy, and start the server.

**Export my data** in the app's settings saves one person's progress as a file to keep. The app can't load that file back in, so it doesn't replace a backup.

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

Both are optional. Without them, Kakueki uses the Japanese voice built into each device, and you can still record yourself and compare by ear. They run on the server computer, and every device connected to it can use them. These steps don't cover Docker, which needs the engines run separately, as the [server guide](SERVER.md#natural-voices-and-speech-recognition) explains.

From the [releases page](https://github.com/wittywilla/Kakueki/releases), download the **voices** file for the server computer's system and the **speech** file, which is the same for every system. The voices take about 2.1 GB once unpacked, and speech recognition about 0.6 GB.

1. Unpack both files. On Windows, the voices file may need [7-Zip](https://www.7-zip.org). On Linux, use `7z x` and `unzip`.
2. Put the two folders you get in the `voice` folder inside the Kakueki folder. If there isn't one, make it. It should look like this, though the name of the voices folder depends on your system:

   ```
   Kakueki/
     voice/
       macos-arm64/
       whisper/
   ```

3. Start Kakueki again. After a minute, its window says "Natural voice (VOICEVOX) is ready" and "Speech recognition (whisper.cpp) is ready".

**On a Mac,** macOS blocks programs from the internet that Apple hasn't checked, and these haven't been. If you trust the files, allow just this folder: open Terminal in the Kakueki folder and run the command below, then start Kakueki again.

```bash
xattr -dr com.apple.quarantine voice
```

**On Windows,** speech recognition needs Microsoft's [Visual C++ Redistributable](https://learn.microsoft.com/cpp/windows/latest-supported-vc-redist). Many computers already have it.
