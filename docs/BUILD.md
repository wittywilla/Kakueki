# Build the apps

You don't need any of this to use Kakueki. It's for people who want to change the apps, or publish them.

- [The desktop app](#the-desktop-app)
- [The phone and tablet apps](#the-phone-and-tablet-apps)
- [Before the stores](#before-the-stores)
- [How the phone apps are made, and why](#how-the-phone-apps-are-made-and-why)

## The desktop app

> [!NOTE]
> The desktop app is moving from Electron to Rust. This part describes what's released today.

You need [Node.js](https://nodejs.org/en/download) 22.13 or later. Everything stays in the `desktop` folder. The rest of Kakueki still needs no packages.

```bash
cd desktop && npm ci && npm start
```

`npm run build` makes the apps for the computer you're on, in `desktop/dist`. On Windows and on a Mac, keep the project in a folder with a short path, or the Windows installer can't be made.

Three sets of tests:

- `npm test` checks the app's decisions: ports, permissions, links and folders.
- `npm run test:inside` runs the real app and answers its questions itself.
- `npm run smoke -- --app <program>` tries a finished app. It makes an account, saves an answer, restarts and looks for it again. It's silent and uses a pretend microphone.

The **desktop** workflow on GitHub does all of this on Mac, Windows and Linux, and keeps the finished apps with the run. It never publishes a release.

### How it works

[Electron](https://www.electronjs.org) shows the window and brings its own Node, which runs the same server as every other Kakueki, unchanged, in a process of its own. The server answers only at `127.0.0.1`. It picks a port the first time and keeps it, because browsers store things by address. The page can't reach the computer: it's isolated and sandboxed, stays on Kakueki's own address, and may ask for the microphone and nothing else. Links open in your normal browser.

### Signing the Mac app

Without a certificate, the app gets an "ad-hoc" signature, which lets it run but doesn't tell Apple who made it. With an Apple Developer ID, the first-time step goes away. Add these secrets to the GitHub repository, then start the **desktop** workflow by hand:

| Secret | What it is |
|---|---|
| `MAC_CERTIFICATE` | The Developer ID Application certificate, a `.p12` file in base64 |
| `MAC_CERTIFICATE_PASSWORD` | Its password |
| `APPLE_API_KEY_P8` | The text of an App Store Connect API key, for notarizing |
| `APPLE_API_KEY_ID` | The key's ID |
| `APPLE_API_ISSUER` | The key's issuer ID |

They're never used for pull requests. This path hasn't been tried yet, because the project has no certificate.

## The phone and tablet apps

Everything is in `mobile/`. The server and the web app don't depend on it.

**Pack the course first.** Kakueki carries it, so it can't be built without this. Run it again whenever the course or the app's pages change.

```sh
node mobile/tools/pack.mjs             # everything, with the voice
node mobile/tools/pack.mjs --no-voice  # small and quick, for testing
```

The big files are downloaded once, checked, and kept in `mobile/build/`. Kakueki Lite doesn't need any of this.

**Android** needs JDK 17 or later and the Android SDK.

```sh
cd mobile/android
./gradlew assembleFullGithubDebug      # Kakueki, for testing
./gradlew assembleLiteGithubDebug      # Kakueki Lite, for testing
./gradlew assembleFullGithubRelease assembleLiteGithubRelease   # unsigned, for signing later
./gradlew bundleLiteGoogleRelease                # Kakueki Lite for Google Play
./gradlew -PassetPack bundleFullGoogleRelease    # Kakueki for Google Play
```

`full` and `lite` are the two apps. `github` and `google` differ only in the store they name. The test files are called `app-full-github-debug.apk` and `app-lite-github-debug.apk`, and everything is under `mobile/android/app/build/outputs`.

**iPhone and iPad** need a Mac with Xcode 16 or later. The schemes are `Kakueki` and `KakuekiLite`.

```sh
cd mobile/ios
xcodebuild build -project Kakueki.xcodeproj -scheme Kakueki -destination 'generic/platform=iOS Simulator'
xcodebuild build -project Kakueki.xcodeproj -scheme KakuekiLite -destination 'generic/platform=iOS Simulator'
xcodebuild archive -project Kakueki.xcodeproj -scheme Kakueki -destination 'generic/platform=iOS' -archivePath Kakueki.xcarchive CODE_SIGNING_ALLOWED=NO
```

Run `npm test` in `mobile` for the rules both apps share. After changing the icon or Mike, run `npm run art` on a Mac to redraw the pictures. After changing an Android library, run `./gradlew --write-locks test lint assembleRelease`.

## Before the stores

Nothing is signed. These steps are for whoever publishes the apps.

**Every store**

- Decide whether to publish both apps. Each one needs its own listing. Lite's should say in its first line that it needs a server.
- Raise the version: `versionCode` and `versionName` in `mobile/android/app/build.gradle.kts`, and `CURRENT_PROJECT_VERSION` and `MARKETING_VERSION` in the Xcode project. Pack the course from that same version.
- Write a privacy page. It can say that we collect nothing. Kakueki keeps progress on the device. The device's own backup can include a copy, which goes to the person's own Google or Apple account and never to us. Say that plainly, with [how to turn it off](SECURITY.md#your-phones-own-backup). When someone connects to a server, either app talks only to the server they chose, or to kakueki.app for the demo.
- Tell the reviewers how to get in. **Kakueki** opens without a server or an account, so they can try all of it. For **Kakueki Lite**, point them to **Try the demo**, or lend them an account on a server.
- Check what Lite's **Get the full app** opens. It's our releases page for now. Stores may not like a button that leads to downloads somewhere else, so point it to Kakueki's page in the same store.
- Say that the app is free, and what any purchase is for. [Donations and app stores](DONATIONS.md#what-to-write-on-the-store-page) has wording for each store.
- Keep donation links out. The store versions already hide the buttons, and the same page says why. The app's own Help leads to [a copy of the guides without links to GitHub](DONATIONS.md#the-guides). Other links in the app, such as **Report an issue** without a server, still go there, and that page has a Sponsor button. Check them before you submit.

**App Store**

- Join the Apple Developer Program, register `app.kakueki` and `app.kakueki.client`, and choose your team in Xcode. Then use **Product > Archive** for each scheme.
- Apple can refuse apps that only show a website ([guideline 4.2](https://developer.apple.com/app-store/review/guidelines/)). Kakueki has its whole course inside, so this is mostly a risk for Lite. Lite has its own first screen, code scanner, offline copy and file sharing, which helps.
- The privacy answers start from `PrivacyInfo.xcprivacy`, which says that nothing is collected or tracked. Answer **Data Not Collected** for both apps, if that's still true.

**Google Play**

- Create an upload key and keep it somewhere safe, outside this repository. Without it, nobody can update an app that's already installed.
- Google Play wants the `google` bundles (`.aab`).
- The app itself can be 200 MB at most there, and Kakueki is bigger. `-PassetPack` puts the voice and sound-by-sound listening in an asset pack, which Google Play installs together with the app. Check [Google's current limits](https://support.google.com/googleplay/android-developer/answer/9859372) before you upload.
- In the data safety form, neither app sends us anything. Kakueki's progress can be in [Android's own backup](https://developer.android.com/identity/data/autobackup), in the person's Google account, so check how Google wants that answered. Read its definitions again for Lite too, because it sends progress to the server each person chooses.
- The apps target Android 16 (API 36). From API 37, Android asks people before an app can reach their home network. Before raising `targetSdk`, add that permission and ask for it on the connect screen.

**GitHub Releases**

- Use the `github` APKs, signed with `apksigner`. There's no 200 MB limit, so Kakueki is one file with everything inside.
- Name them `Kakueki-<version>-android-test.apk` and `Kakueki-Lite-<version>-android-test.apk` while they're test versions.

## How the phone apps are made, and why

Each app is a small native shell around a web view: Swift for Apple, Kotlin for Android. We didn't use a framework such as Capacitor. Ours have to play one big voice file from the middle, switch between what's inside and a server, and keep their own rules about http, so we'd have had to write the important parts anyway. This way the iPhone apps have no outside code at all, and the Android apps have only Google's AndroidX and a code scanner.

[EDITIONS.md](../mobile/EDITIONS.md) is the agreement between the parts: what goes inside, how it's served, and what each app says.

- **One app, built two ways.** Kakueki and Kakueki Lite share all their code. Only Kakueki carries the course.
- **No server inside.** In Kakueki, a small stand-in answers the app's questions on the device, with the same code for reviews, progress and tests that a server uses. Nothing is fetched from the network for it.
- **The connect screen** is one page in `mobile/shared`, used by both apps on every system. It can ask the app to check an address, scan a code or open a server. The server's own pages can't do any of that. All they can do is ask to go back to this screen. Only the course inside the app can also ask to save a file.
- **One place at a time.** The web view stays on the course inside the app, or on the server you chose. Other links open in your browser. Only Kakueki's own pages can use the microphone, and nothing can use the camera except the scanner.
- **Plain http** is allowed only for home and private addresses. iOS enforces part of that itself (`NSAllowsLocalNetworking`). Android has no such setting, so the app checks every address. `mobile/test/addresses.json` tests the rule in both apps and in the page.
- **Certificates** are never skipped. Android trusts the ones you've installed yourself, which https at home needs, and iOS does the same once you've turned the certificate on in Settings.
- **Offline, when you use a server.** On Android, the web app's service worker does the job, and it needs https. Apple doesn't allow service workers in apps like this one, so the iPhone apps keep their own copy of Kakueki's files.
