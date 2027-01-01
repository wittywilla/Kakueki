# Connecting your devices

**This is for people who run a [Kakueki server](INSTALL.md).** If you only want to study on your phone, tablet or computer, get [the app with everything inside](INSTALL.md#do-you-need-a-server). It doesn't need any of this.

A server starts out private: only the computer it runs on can open it. This guide shows how to use it on your phone, tablet and other computers, at home and away.

**The server page can fill in your addresses for you.** Open **Settings > Manage this server > Connect** on the server computer.

## The quickest way: scan a code

1. On the server computer, open **Settings > Manage this server > Connect**.
2. Choose **Let my home network in**. Kakueki asks for your password, then restarts.
3. Point your phone's camera at the code that appears, or choose **Scan the code** in [Kakueki or Kakueki Lite](MOBILE.md#connect-to-a-server). The phone must be on the same Wi-Fi.

Devices at home can also use the name `kakueki.local`, at `http://kakueki.local:4649`. Some Android phones and routers don't support names like this, so the code uses the numbered address.

This way isn't encrypted, so only use it on Wi-Fi you trust. **Stop letting my home network in** turns it off again. The switch isn't available in Docker or with `SECURE_COOKIE=1`. Once you've set up https with one of the guides below, open Kakueki at its https address and the page shows a code for that instead.

## Which one should I choose?

| Choose | Works away from home | Https | On the public internet | Good for |
|---|---|---|---|---|
| **[Tailscale](#tailscale)** | Yes | Included | No | Almost everyone. It's the least work. |
| **[Https at home](#https-at-home)** | No | Yes, once each device trusts it | No | Keeping everything on your own network |
| **[NetBird](#netbird)** | Yes | Add it with Caddy | No | An open source private network you can host yourself |
| **[ZeroTier](#zerotier)** | Yes | Add it with Caddy | No | People who already use it |
| **[WireGuard](#wireguard)** | Yes | Add it with Caddy | Only the WireGuard port | Running everything yourself |
| **[Cloudflare Tunnel](#cloudflare-tunnel)** | Yes | Included | Yes, behind a sign-in | People with a domain on Cloudflare |
| **[Your own domain](#your-own-domain)** | Yes | Included | Yes | People happy to run a public server |

With https you can study offline, record your voice, and install the full app on Android. [Plain http](INSTALL.md#plain-http-at-home) is quicker to set up, but it has none of those.

Create your account before you connect anything else, because the first account owns the server.

Other companies' menus change. If something here doesn't match what you see, follow the link to their own guide.

## Tailscale

[Tailscale](https://tailscale.com/download) makes a private network between your own devices, wherever they are. The free plan is enough for a household.

1. **Install it.** Put Tailscale on the server computer and on each phone, tablet and computer. Sign in to the same account on all of them.
2. **Turn on https.** Open [DNS in the Tailscale admin console](https://console.tailscale.com/admin/dns). Turn on **MagicDNS** if it's off. Then, under **HTTPS Certificates**, choose **Enable HTTPS**. Your computer's name can end up on a public list of certificates, so rename the computer first if its name is private.
3. **Start Kakueki** with [`SECURE_COOKIE=1`](INSTALL.md#7-settings).
4. **Share it with your devices.** On the server computer, run:

   ```bash
   tailscale serve --bg 4649
   ```

5. **Open the address it prints** on each device. It looks like `https://my-computer.tail1234.ts.net`.

It carries on after a restart, as long as Kakueki is running too. To see the address again, run `tailscale serve status`. To stop sharing, run `tailscale serve reset`, which turns off everything Serve is sharing.

**For family:** on the [Machines page](https://console.tailscale.com/admin/machines), open the menu beside the server computer and choose **Share**. They need their own Tailscale account, and can only reach that one computer.

Don't use `tailscale funnel`. It puts the server on the public internet.

## Https at home

[Caddy](https://caddyserver.com) is a small free program that adds https in front of Kakueki. Nothing leaves your network. You'll set it up once, then tell each device to trust it.

### 1. Find your computer's name and address

| | Name | Address |
|---|---|---|
| **macOS** | `scutil --get LocalHostName`, then add `.local` | `ipconfig getifaddr en0` |
| **Windows** | `hostname`, then add `.local` | `ipconfig`, beside **IPv4 Address** |
| **Linux** | `hostname`, then add `.local` | `hostname -I`, the first one |

The address can change when your router restarts. If your router lets you reserve an address for a device, reserve this one.

### 2. Write the settings file

Make a new folder called `kakueki-https`. In it, save a file named exactly `Caddyfile`, with no `.txt` on the end. Keep `kakueki.local`, and put your own name and address after it:

```
kakueki.local, my-computer.local, 192.168.1.20 {
	tls internal
	reverse_proxy 127.0.0.1:4649
}
```

In Notepad, type `"Caddyfile"` with the quotes when you save, so Windows doesn't add `.txt`.

### 3. Start Caddy

Start Kakueki with [`SECURE_COOKIE=1`](INSTALL.md#7-settings), then:

**macOS,** with [Homebrew](https://brew.sh). In Terminal, go to your `kakueki-https` folder and run:

```bash
brew install caddy
caddy run
```

It may ask for your Mac password, so that this Mac trusts the certificate. Keep the window open.

**Windows:** [download Caddy](https://caddyserver.com/download), rename the file to `caddy.exe` and put it in your `kakueki-https` folder. Open that folder in a terminal and run:

```bash
.\caddy.exe run
```

If Windows Firewall asks, allow private networks only. Keep the window open. Caddy's guide shows how to [start it with Windows](https://caddyserver.com/docs/running#windows-service).

**Debian and Ubuntu:** [install Caddy](https://caddyserver.com/docs/install#debian-ubuntu-raspbian), copy your settings over its own, and reload it. It starts with the computer from then on.

```bash
sudo cp Caddyfile /etc/caddy/Caddyfile
sudo systemctl reload caddy
sudo caddy trust
```

**Docker:** you don't need the settings file. Put your computer's name in `.env`, on its own, because the numbered address doesn't work with this setup:

```
KAKUEKI_DOMAIN=my-computer.local
```

Then start both services:

```bash
docker compose -f compose.yaml -f compose.https.yaml up -d --build
```

### 4. Copy the certificate

Caddy made a certificate called `root.crt`. Copy it somewhere easy to find:

- **macOS:**

  ```bash
  cp ~/Library/Application\ Support/Caddy/pki/authorities/local/root.crt ~/Desktop/
  ```

- **Windows:** press Windows and R, paste `%AppData%\Caddy\pki\authorities\local`, and copy `root.crt` from the folder that opens.
- **Debian and Ubuntu:**

  ```bash
  sudo install -m 644 /var/lib/caddy/.local/share/caddy/pki/authorities/local/root.crt ~/root.crt
  ```

- **Docker:**

  ```bash
  docker compose -f compose.yaml -f compose.https.yaml cp caddy:/data/caddy/pki/authorities/local/root.crt ./root.crt
  ```

Only ever share `root.crt`. The `root.key` beside it must stay on the server computer.

### 5. Trust it on each device

Send `root.crt` to each device by AirDrop, USB or email to yourself. Then:

- **iPhone and iPad:** open the file and allow the profile. In **Settings > General > VPN & Device Management**, choose it and install it. Then go to **Settings > General > About > Certificate Trust Settings** and turn it on.
- **Android:** search Settings for "CA certificate", choose **Install anyway**, and pick the file. The menu differs between phones.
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

Firefox and some other browsers keep their own list. If you still see a warning, import `root.crt` in the browser's certificate settings.

A device that trusts this certificate will trust anything signed by your Caddy, so only install it on your own devices.

### 6. Open Kakueki

On each device, open `https://kakueki.local`, or `https://` followed by the address. With Docker, use your computer's name instead. There should be no warning. Then [install the app](INSTALL.md#4-install-the-app-on-each-device), or enter the same address in [Kakueki or Kakueki Lite](MOBILE.md#connect-to-a-server).

## NetBird

[NetBird](https://netbird.io) is an open source private network. Use their free hosted plan, or [host it yourself](https://docs.netbird.io/about-netbird/self-hosted-vs-cloud).

1. **[Install NetBird](https://docs.netbird.io/get-started/install)** on the server computer and on each device. Choose **Connect** and sign in with the same account. On a computer you can use the command instead:

   ```bash
   netbird up
   ```

2. **Find the server computer's NetBird address.** Run `netbird status` there. The address starts with `100.`
3. **Add https.** Follow [Https at home](#https-at-home), and put the NetBird address on the first line of the `Caddyfile` too:

   ```
   kakueki.local, my-computer.local, 192.168.1.20, 100.74.76.17 {
   	tls internal
   	reverse_proxy 127.0.0.1:4649
   }
   ```

4. **Open it** on each device, at `https://` followed by the NetBird address.

A new NetBird network lets all of your devices reach each other. You can narrow that in its [access rules](https://docs.netbird.io/manage/access-control/manage-network-access).

**NetBird's Reverse Proxy is different.** It gives you an https address without Caddy, but it puts your server on the public internet, and it's still in beta. If you use it, set a password or sign-in under **Authentication**. The [Reverse Proxy guide](https://docs.netbird.io/manage/reverse-proxy) has the steps.

## ZeroTier

[ZeroTier](https://www.zerotier.com) is another private network. The free plan is for personal use, with one network and 10 devices.

1. **[Create a network](https://docs.zerotier.com/start/)** in ZeroTier Central and copy its Network ID.
2. **[Install ZeroTier](https://www.zerotier.com/download/)** on the server computer and each device, and join with that ID.
3. **Let them in.** In Central, open the network's **Member Devices** and authorize each one. Check that you recognise it first.
4. **Add https.** Follow [Https at home](#https-at-home), and add the server computer's ZeroTier address to the first line of the `Caddyfile`.
5. **Open it** on each device, at `https://` followed by the ZeroTier address.

## WireGuard

[WireGuard](https://www.wireguard.com) is the private tunnel many of these are built on. Running it yourself takes more work, but no other company is involved. You'll need a router you can change, and a public IP address or a domain that points to your home.

1. **Set up WireGuard.** If your router has WireGuard built in, use that. Otherwise, [WireGuard Easy](https://wg-easy.github.io/wg-easy/latest/examples/tutorials/basic-installation/) runs in Docker and gives you a page to manage it. Keep that page off the internet.
2. **Forward one port** on your router to the WireGuard computer: UDP 51820, unless you changed it. Don't forward Kakueki's port.
3. **Add each device.** Install the [WireGuard app](https://www.wireguard.com/install/) and scan the QR code you're given.
4. **Add https.** Follow [Https at home](#https-at-home).
5. **Open it.** With WireGuard on, use `https://` followed by the server computer's home address, such as `https://192.168.1.20`. Names ending in `.local` usually don't work through the tunnel.

## Cloudflare Tunnel

[Cloudflare Tunnel](https://developers.cloudflare.com/cloudflare-one/networks/connectors/cloudflare-tunnel/get-started/create-remote-tunnel/) gives your server a public address without opening a port on your router. You need a domain that's already on Cloudflare.

Two things to know first. Cloudflare's servers decrypt your traffic and encrypt it again on the way through, so it could be read there. And the address is public, so **set up the sign-in in step 1 before the tunnel**.

1. **Protect the address.** In the Cloudflare dashboard, go to **Zero Trust > Access controls > Applications**. Create a **Self-hosted and private** application for the address you'll use, such as `kakueki.example.com`. Add a policy that allows only your email addresses. For a code by email, add **One-time PIN** under **Integrations > Identity providers**.
2. **Create the tunnel.** Go to **Networking > Tunnels**, choose **Create a tunnel**, and run the command it shows on the server computer.
3. **Point it at Kakueki.** On the tunnel's **Routes** tab, add a **Published application** with the same address. For **Service URL**, enter `http://localhost:4649`.
4. **Start Kakueki** with [`SECURE_COOKIE=1`](INSTALL.md#7-settings), and open your address. If Kakueki runs in Docker, the tunnel must run on that same computer, outside Docker.

The extra sign-in can get in the way of installing the app and studying offline. If that matters to you, choose Tailscale.

## Your own domain

Caddy gets and renews the certificate for you. These steps use Docker.

1. Create your account first, as in [the install guide](INSTALL.md#2-create-your-account).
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

## If it doesn't work

- **The page doesn't open:** check that Kakueki and Caddy are both running and the server computer is awake. At home, check that both devices are on the same Wi-Fi, and not a guest network.
- **The name isn't found:** use the address with numbers. Some phones and networks don't support `.local` names.
- **There's a certificate warning:** the device doesn't trust `root.crt` yet, or the address isn't on the first line of your `Caddyfile`. On an iPhone, check that you turned it on in **Certificate Trust Settings**.
- **You sign in and it asks again:** `SECURE_COOKIE=1` is on, but you opened an `http://` address. Use the `https://` one.
- **Caddy says the address is already in use:** another program is using port 443. Close it, or stop the other web server.
