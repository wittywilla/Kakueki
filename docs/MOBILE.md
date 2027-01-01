# The phone and tablet apps

Kakueki has its own app for iPhone, iPad and Android. It connects to your Kakueki server, so you'll need [one of those](INSTALL.md) first. You can also try the demo from the app's first screen.

The apps are new and aren't in any store yet. Your browser still works just as well: see [Connecting your devices](CONNECT.md).

- [Connect to your server](#connect-to-your-server)
- [Install a test version](#install-a-test-version)
- [What works where](#what-works-where)
- [Build the apps](#build-the-apps)
- [Before the stores](#before-the-stores)
- [How they're made, and why](#how-theyre-made-and-why)

## Connect to your server

1. On the server computer, open **Settings > Manage this server > Connect**.
2. In the app, scan the code on that page or type the address below it. At home it looks like `192.168.1.20:4649`.
3. Sign in as usual.

The app remembers your server. To use another one, open **Settings > Change server**. You can also press and hold the app's icon and choose **Change server**, which works even when the server doesn't.

**An address that starts with http** works at home and over Tailscale, NetBird, ZeroTier or WireGuard. For anything on the open internet, the app insists on https. You'll also need https to record your voice: see [Https at home](CONNECT.md#https-at-home).

**If you use Cloudflare Access**, the app can't show its sign-in page. Use your browser, or connect with Tailscale instead.

## Install a test version

### Android

You need Android 8 or later.

1. Get the file ending in `android-test.apk` from the [releases page](https://github.com/wittywilla/Kakueki/releases). If you build it yourself, it's called `app-github-debug.apk`.
2. Open it on your phone. Android asks whether to allow installs from that app, so say yes this once.

A later signed version won't install over a test one. Uninstall the test one first. Your progress is on your server, so you won't lose it.

### iPhone and iPad

You need iOS 17 or later, and a Mac with Xcode, because Apple doesn't let people pass apps around as files.

1. Open `mobile/ios/Kakueki.xcodeproj`.
2. Choose the **Kakueki** target, then **Signing & Capabilities**, and pick your own team. A free Apple account is enough, but the app stops opening after 7 days.
3. Connect your device, choose it at the top, and press Run.

The first time you connect to a server at home, iOS asks whether Kakueki can find devices on your local network. It can't reach your server without that.

## What works where

| | iPhone and iPad | Android |
|---|---|---|
| Lessons, stories, manga and games | Yes | Yes |
| Recording your voice | With https | With https |
| Studying when the server is off | Yes | With https |
| Exporting your data and saving backups | Yes | Yes |
| Donate buttons | Hidden | Shown in the GitHub version, hidden in the Google Play one |

Open Kakueki once while you're connected, and it keeps what it needs to work offline. Your answers go to the server the next time you connect.

## Build the apps

Everything is in `mobile/`. The server and the web app don't depend on it.

```sh
cd mobile
npm test                     # the address rules both apps share

cd android                   # needs JDK 17 or later and the Android SDK
./gradlew assembleDebug      # for testing
./gradlew assembleRelease bundleRelease   # unsigned, for signing later

cd ../ios                    # needs a Mac with Xcode 16 or later
xcodebuild build -project Kakueki.xcodeproj -scheme Kakueki -destination 'generic/platform=iOS Simulator'
xcodebuild archive -project Kakueki.xcodeproj -scheme Kakueki -destination 'generic/platform=iOS' -archivePath Kakueki.xcarchive CODE_SIGNING_ALLOWED=NO
```

Android comes in two versions that differ only in the store they name: `github` and `google`. After changing the icon or Mike, run `npm run art` on a Mac to redraw the pictures. After changing a library, run `./gradlew --write-locks test lint assembleRelease`.

## Before the stores

Nothing is signed. These steps are for whoever publishes the apps.

**Both**

- Raise the version: `versionCode` and `versionName` in `mobile/android/app/build.gradle.kts`, and `CURRENT_PROJECT_VERSION` and `MARKETING_VERSION` in the Xcode project.
- Write a privacy page. The apps send nothing to us. They talk only to the server each person chooses, or to kakueki.app for the demo.
- Tell the reviewers how to get in. They won't have a server, so point them to **Try the demo** or lend them an account on one.
- Keep donations out. Both store versions already hide the buttons, and [Donations and app stores](DONATIONS.md) says why. The links to our guides on GitHub can still lead to a page with a Sponsor button. Check that before you submit, and move those guides to kakueki.app if it's a problem.

**App Store**

- Join the Apple Developer Program, register `app.kakueki.client`, and choose your team in Xcode. Then use **Product > Archive**.
- Apple can refuse apps that only show a website ([guideline 4.2](https://developer.apple.com/app-store/review/guidelines/)). Ours has its own first screen, code scanner, offline copy and file sharing, which helps, but it's still a risk.
- The privacy answers start from `PrivacyInfo.xcprivacy`, which says that nothing is collected or tracked.

**Google Play and GitHub**

- Create an upload key and keep it somewhere safe, outside this repository. Without it, nobody can update an app that's already installed.
- Google Play wants the `google` bundle (`.aab`). GitHub Releases should have the `github` APK, signed with `apksigner`.
- The app targets Android 16 (API 36). From API 37, Android asks people before an app can reach their home network. Before raising `targetSdk`, add that permission and ask for it on the first screen.

## How they're made, and why

Each app is a small native shell around a web view: Swift for Apple, Kotlin for Android. We didn't use a framework such as Capacitor. Those expect the web app to be packed inside, while ours comes from your server, so we'd have had to write the important parts anyway. This way the iPhone app has no outside code at all, and the Android app has only Google's AndroidX and a code scanner.

- **The first screen** is one page in `mobile/shared`, used by both apps. It can ask the app to check an address, scan a code or open a server. The server's own pages can't do any of that. All they can do is ask to go back to this screen.
- **Your server only.** The web view never leaves the server you chose. Other links open in your browser. Only your server can use the microphone, and nothing can use the camera except the scanner.
- **Plain http** is allowed only for home and private addresses. iOS enforces part of that itself (`NSAllowsLocalNetworking`). Android has no such setting, so the app checks every address. `mobile/test/addresses.json` tests the rule in both apps and in the page.
- **Certificates** are never skipped. Android trusts the ones you've installed yourself, which https at home needs, and iOS does the same once you've turned the certificate on in Settings.
- **Offline.** On Android, the web app's service worker does the job, and it needs https. Apple doesn't allow service workers in apps like this one, so the iPhone app keeps its own copy of Kakueki's files.
