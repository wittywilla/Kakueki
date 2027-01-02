# Kakueki on iPhone and iPad

**We plan to release Kakueki officially on iPhone and iPad later. There's no date yet. For now, the best way is your own Kakueki server, opened in your web browser.**

A server is just Kakueki, left running on a computer at home. Your iPhone or iPad opens it in Safari, and you can put it on your home screen, where it opens like an app. It's completely free.

You need a Mac, Windows or Linux computer that can stay on while you study. The first five steps take about 20 minutes.

| Step | Do you need it? |
|---|---|
| [1. Start the server](#1-start-the-server) | Yes |
| [2. Let your home network in](#2-let-your-home-network-in) | Yes, unless you go straight to step 6 or 7 |
| [3. Scan the code](#3-scan-the-code) | Yes |
| [4. Sign in](#4-sign-in) | Yes |
| [5. Add it to your home screen](#5-add-it-to-your-home-screen) | Optional, but nicer |
| [6. Turn on https](#6-turn-on-https) | Optional. For **Say this**, and for studying offline |
| [7. Use it away from home](#7-use-it-away-from-home) | Optional |

> [!TIP]
> Does someone else already run a server for you? Ask them for its address and an account, then start at [step 4](#4-sign-in).

## 1. Start the server

Do this on the computer.

1. Install [Node.js](https://nodejs.org/en/download). Pick the version marked LTS.
2. [Download the server](DOWNLOAD.md#a-server) and unzip it.
3. Open `start.command` on a Mac, or `start.bat` on Windows. On Linux, run `./start.sh`. Leave its window open.
4. Open <http://localhost:4649> in a browser on that computer, and create your account. The first account looks after the server, so make yours before anyone else does.
5. Save the recovery code it shows you.
6. Press **Get the voice** on the map, so that Kakueki can read aloud.

Did your computer stop the start file? [The install guide](INSTALL.md#1-start-the-server) says what to press. It also covers Docker.

## 2. Let your home network in

Still on the computer:

1. Open **Settings > Manage this server > Devices**.
2. Choose **Let my home network in**. Kakueki asks for your password, then restarts.

A code appears. This way isn't encrypted, so only use it on Wi-Fi you trust.

**Want to use Kakueki away from home too?** You can skip this and set up [Tailscale](CONNECT.md#tailscale) now. It gives you https and works everywhere, so you only add Kakueki to your home screen once.

## 3. Scan the code

1. Put your iPhone or iPad on the same Wi-Fi as the computer.
2. Open the Camera and point it at the code.
3. Tap the link that appears. Kakueki opens in your browser.

No camera handy? Type the address shown below the code into Safari.

## 4. Sign in

Use the name and password you made on the computer. Your progress is kept on the server, so it's the same on every device you sign in to.

**For someone else,** turn on **Let people create accounts** under **People** on the server page, and let them make their own. Turn it off once everyone has joined.

## 5. Add it to your home screen

Kakueki then opens full screen, with an icon of its own. Do this in Safari:

1. Open Kakueki.
2. **On an iPhone,** tap the Page Menu button, then Share. If your tabs are set to Bottom or Top, tap the Share button. **On an iPad,** tap Share, then View More if you see it.
3. Choose **Add to Home Screen**.
4. Turn on **Open as Web App**, and tap **Add**. Older versions don't ask about this, and that's fine.
5. Open Kakueki from your home screen and sign in again. It keeps its data apart from Safari.

If you change to an https address later, remove this icon and add the new address. Before you do, open the old one while you're connected, so that it can send any answers it's still holding. Everything else is on the server.

## 6. Turn on https

Kakueki works without this. But browsers only allow two things at an address that starts with `https://`:

- **Say this**, which listens to you speak
- **studying offline**

There are two good ways:

- **[Tailscale](CONNECT.md#tailscale)** is the least work, and works away from home too. Your iPhone or iPad needs the free Tailscale app.
- **[Https at home](CONNECT.md#https-at-home)** keeps everything on your own network. You tell each device to [trust a certificate](CONNECT.md#5-trust-it-on-each-device).

Use the new address from then on, and [add it to your home screen](#5-add-it-to-your-home-screen). Open it once while you're connected, and Kakueki keeps your lessons for when you're offline.

## 7. Use it away from home

Your server stays at home, and your iPhone or iPad reaches it over a private connection. Pick one:

- [Tailscale](CONNECT.md#tailscale), if you're not sure
- [NetBird](CONNECT.md#netbird), [ZeroTier](CONNECT.md#zerotier) or [WireGuard](CONNECT.md#wireguard), if you already use one
- [Cloudflare Tunnel](CONNECT.md#cloudflare-tunnel) or [your own domain](CONNECT.md#your-own-domain), if you know your way around those

[Compare them all](CONNECT.md#which-one-should-i-choose). Don't open Kakueki's port on your router. That would put it on the internet without any encryption.

## If it doesn't connect

Try these in order:

1. **Is the computer awake?** Kakueki stops answering when it sleeps.
2. **Is Kakueki still running?** Its window has to stay open. Open <http://localhost:4649> on the computer to check.
3. **Is your device on the same Wi-Fi?** Guest networks often keep devices apart. Away from home, check that Tailscale, or whatever you use, is on.
4. **Is the address right?** It starts with `http://` unless you set up https, and usually ends in `:4649`. It can change when your router restarts, so scan the code again.
5. **Is a firewall in the way?** Allow Kakueki, or Node.js, on private networks.

| You see | What to do |
|---|---|
| A certificate warning | [Trust the certificate](CONNECT.md#5-trust-it-on-each-device), and check that it's turned on in **Certificate Trust Settings** |
| It asks you to sign in again and again | You're at an `http://` address, but the server is set up for https. Use the `https://` one |
| There's no **Say this** | [Turn on https](#6-turn-on-https), and allow the microphone when you're asked |
| It won't open offline | [Turn on https](#6-turn-on-https), then open it once while you're connected |

There's more in [Fix a problem](TROUBLESHOOTING.md#connecting-to-a-server).

## If you'd rather have an app now

**[AltStore](ALTSTORE.md)** will be the way to install Kakueki as an app before the official release. It isn't ready yet, but you can see what it takes. You'd need a computer, and with a free Apple Account the app has to be refreshed every 7 days.

If you have a Mac with Xcode, you can [build the app yourself](MOBILE.md#iphone-and-ipad) today.

## When the official app comes out

You won't have to start again. The iPhone and iPad app we have now, as an early test, already does both of these:

- **Keep using your server.** Connect the app to the same address and sign in. Your progress is already there.
- **Move your progress onto your device.** Open your server in Safari, choose **Export my data** in Settings, and save the file. In the app, choose **Restore my data** and pick it. Your points are worked out again from what you studied. Things you bought in the shop don't come along.

Your server keeps its own copy either way.
