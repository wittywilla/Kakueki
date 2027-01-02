# Kakueki's Linux packages

Everything that turns the built programs into packages, for Kakueki and Kakueki Lite, on ordinary (x64) and ARM computers.

**The x64 packages were built and tried on real systems on 1 January 2027**, in fresh containers on one Linux computer. The list is under "What was tried". The Snap has been built but never started, no ARM package has been built, and the `linux-packages` workflow hasn't run on GitHub yet.

## What you get

| File | For | Needs |
|---|---|---|
| `.deb` | Ubuntu, Debian, Linux Mint, Pop!_OS | see below |
| `.rpm` | Fedora, openSUSE, and RHEL 10 and its relatives with EPEL | see below |
| `.pkg.tar.zst` | Arch, Manjaro, EndeavourOS | an up-to-date system |
| `-portable.AppImage` | nearly all of the above, without installing | nothing extra |
| `.flatpak` | any system with Flatpak | about 1 GB of GNOME's shared parts, once |
| `.snap` | Ubuntu, and any system with Snap | about 500 MB of GNOME's shared parts, once |

Names look like `Kakueki-0.1.1-alpha-linux-x64.deb`. ARM files say `arm64`, and Lite's start with `Kakueki-Lite-`.

### Which versions, and why

The app shows its pages with WebKitGTK 4.1, and it's built on Ubuntu 22.04. So a system needs WebKitGTK 4.1 and version 2.35 or newer of the C library (glibc). These have both, and were still looked after on 1 January 2027:

| System | Oldest | Newest | Notes |
|---|---|---|---|
| Ubuntu | 22.04 | 26.10 | 22.04 ends in June 2027. 20.04 has no WebKitGTK 4.1 |
| Debian | 12 | 13 | 11 has no WebKitGTK 4.1 |
| Linux Mint | 21 | 27 | 21 ends in April 2027. Mint is for x64 only |
| Pop!_OS | 22.04 | 26.04 | 22.04 ends in April 2027 |
| Fedora | 44 | 45 | each version lasts about 13 months |
| openSUSE | Leap 16.0 | Leap 16.1, Tumbleweed | Leap 15.6 has ended |
| RHEL, AlmaLinux, Rocky | 10, with EPEL | 10 | 9 has no WebKitGTK 4.1 that we could find |
| Arch and relatives | | always the newest | Arch itself is for x64 only. Arch Linux ARM is a separate project |

`test/names.mjs` asks each system's package list if everything the packages need is there. Run it before a release: it's the quickest way to hear that something was renamed or a system has ended.

**Coming up:** WebKitGTK 4.1 goes with GTK 3, and GNOME is moving away from both. GNOME 51's shared parts have it. The plans for GNOME 52, due in March 2027, don't seem to. The Flatpak can stay on 51 for about a year after it came out. After that, Tauri has to move to GTK 4, or the Flatpak has to carry WebKitGTK itself.

## Where progress is kept

| Package | Kakueki | When you remove the app |
|---|---|---|
| `.deb`, `.rpm`, Arch | `~/.local/share/app.kakueki.desktop` | stays |
| AppImage | `Kakueki Data`, beside the file | stays until you delete the folder |
| Flatpak | `~/.var/app/app.kakueki.Kakueki/data/app.kakueki.desktop` | stays, unless you add `--delete-data` |
| Snap | `~/snap/kakueki/common/data/app.kakueki.desktop` | **goes.** Snap keeps a copy for 31 days: `snap saved`, then `snap restore` and the number. With `--purge` there's no copy |

Lite keeps only its server's address and your sign-in, because progress is on the server. Its folders are `app.kakueki.client` in the same places, `Kakueki Lite Data` beside the AppImage, `~/.var/app/app.kakueki.Lite` and `~/snap/kakueki-lite`.

### Moving from one kind to another

1. Open the old one and choose **Open the folder with my progress** in its menu. Then close Kakueki.
2. Install the new one. Open it once and close it, so that its folder is there.
3. Replace everything inside the new folder with a copy of everything inside the old one.
4. Open the new one. If it asks, sign in with the same name and password.
5. Remove the old one when you've seen that your progress is there.

### From the Electron app (0.1.1-alpha)

Close the old app first. It's only ever read, never changed.

| You're moving to | What happens |
|---|---|
| `.deb`, `.rpm`, Arch, Flatpak | the first start copies your progress from `~/.config/Kakueki` |
| AppImage | it only looks beside itself. Put it where the old portable version was, next to `Kakueki Data`. Progress from an installed version doesn't come over by itself |
| Snap | it can't see the old folder. Download a backup from the old app, and open the new one once. Copy the backup into `~/snap/kakueki/common/data/app.kakueki.desktop/data/backups`, then choose Restore on the owner's page. **Untested** |

## What each package may do

The `.deb`, `.rpm`, Arch package and AppImage run as you, like any ordinary program. Flatpak and Snap shut the app in, and open only these doors:

| Door | Flatpak | Snap | Why |
|---|---|---|---|
| Network | `--share=network` | `network`, `network-bind` | the voice download, a server at home, and the app's own pages, which it serves to itself at `127.0.0.1`. Lite serves nothing, so its snap leaves `network-bind` out |
| Window | `--socket=wayland`, `--socket=fallback-x11`, `--share=ipc` | added by the GNOME extension | to be seen. X11 is only for systems without Wayland, and needs `ipc` to draw at a normal speed |
| Graphics | `--device=dri` | added by the GNOME extension | smooth animations |
| Sound and microphone | `--socket=pulseaudio` | `audio-playback`, `audio-record` | the voice, and speaking practice. Flatpak has no way to ask for one without the other |
| One window at a time | `--own-name=app.kakueki.desktop.SingleInstance` | not asked for | opening it again shows the open window. In a snap the store would have to approve that name, so a lock file is used, and a second start does nothing |
| Old progress, to read only | `--filesystem=xdg-config/Kakueki:ro`, not in Lite | not asked for | to bring over progress from the Electron app. It's that one folder. In a snap the store would have to approve it |
| Notifications | `--talk-name=org.freedesktop.Notifications`, only in an app that has reminders | part of `desktop`, which the GNOME extension adds | lesson reminders |

Apart from that, neither asks for your files. To save one, the app must open the system's own "Save" box, and the system then lets it write only the file you chose.

The apps know they're shut in from `KAKUEKI_PACKAGE`, which these packages set. **Each app has to ask there, and not write to Downloads, or the file is lost.** `test/chooser.mjs` presses Save in the real box, and the workflow fails for an app that doesn't ask. Don't release the Flatpak or Snap of an app that fails it.

Snap doesn't connect the microphone by itself. People who want speaking practice have to type this once:

```bash
sudo snap connect kakueki:audio-record
```

WebKitGTK's own extra sandbox isn't turned on by Tauri, so Ubuntu's rule against unprivileged user namespaces shouldn't matter to any of these.

## The AppImage

Tauri's own was 130 MB, because it takes in every sound plugin the building computer has. `appimage.mjs` takes only the ones Kakueki uses, leaves out what every desktop has, and packs harder. It prints what each part weighs.

- It brings its own opener, so it doesn't need the old `libfuse2`. With no FUSE at all, start it with `APPIMAGE_EXTRACT_AND_RUN=1`.
- It keeps its data beside itself, so it can live on a USB stick.
- It uses the system's list of trusted certificates, in the places where Debian, Fedora and openSUSE keep it.
- It has the parts for typing Japanese with IBus and Fcitx 5.
- It doesn't work on Alpine or NixOS, which don't have the usual C library in the usual place.

## Recording for "Say this"

WebKitGTK's own recorder needs a GStreamer plugin called `transcode`, and ones that make AAC and MP4. Most systems keep `transcode` in the "bad" set, but openSUSE has it in a package of its own, so the `.rpm` asks for each part by what it does. GNOME's parts for Snap don't have it, so the snap carries the two plugins it needs, and so does the AppImage.

Opening a recording again is a separate matter. Ubuntu's basic AAC decoder, `faad`, opens some of these recordings and refuses others, always the same ones. So the `.deb` also asks for `gstreamer1.0-libav`, which opens them. The AppImage has no AAC decoder at all, because the ones in Ubuntu 22.04 come under the GPL. Its "Say this" uses the plain sound, so playing it back and comparing still work. Only the "It heard" line is missing there, on computers where a listening model is set up, because that needs the recording itself.

GNOME's parts for Flatpak can't make MP4, and the recorder fails there unless it's asked for WebM. `client/speak.js` does that when the normal way fails. If neither works, "Say this" keeps the plain sound, so it can still be played back and compared.

## Japanese letters

No package asks for a Japanese font. Kakueki's pages bring Noto Sans JP and use it where the system has none, and the boxes drawn by the system are in English.

## Making them by hand

You need both built programs, on Linux, and the course (`npm run course` in `rust/`). From the top folder:

```bash
node rust/packaging/linux/tree.mjs --app kakueki --program rust/target/release/kakueki --out trees/kakueki
```

```bash
node rust/packaging/linux/pack.mjs --app kakueki --arch x64 --kind deb --tree trees/kakueki --out packages
```

`--kind` can also be `rpm`, `arch`, `flatpak` or `snap`. `appimage.mjs` takes the same options without `--kind`. Add `--prepare` to `pack.mjs` to see a recipe without making anything.

| File | What it does |
|---|---|
| `apps.json` | the names, ids and texts of both apps. It's the only place for them, and a build stops if the app's own settings differ |
| `tree.mjs` | lays out the files that every package shares |
| `pack.mjs`, `appimage.mjs`, `AppRun` | make the packages |
| `aur.mjs` | writes the AUR recipe from a release |
| `test/system.sh`, `test/sandbox.sh` | install, try and remove a package on a clean system |
| `test/released.mjs`, `test/lesson.mjs`, `test/close.mjs`, `test/chooser.mjs`, `test/carried.mjs` | work the window |
| `test/recorder.mjs` | says what the web engine can record, and presses "Say this" with the pretend microphone |
| `test/local.sh` | does all of this on one Linux computer with rootless Podman, and keeps everything in one folder |
| `test/names.mjs` | asks every system if it has what the packages need |

## What the tests cover

For each package the workflow installs the real one, sees its window open, makes an account and saves an answer through the app's own server, restarts it, and removes it. Then it does the same with a test build, which also goes through a whole lesson, plays an MP3, records from a pretend microphone and saves a file. Both apps are installed together while this happens, except for AppImage, Flatpak and Snap.

### What was tried

On 1 January 2027, both apps, x64 only. "All" means that the real package installed, opened its first page, kept its data through a restart and was removed cleanly, and that a test build then passed every window test.

| Package | All | Only installing, libraries and removal |
|---|---|---|
| `.deb` | Ubuntu 22.04, 24.04, 26.04, 26.10, Debian 12, 13, Mint 22 | |
| `.rpm` | Fedora 44, 45, openSUSE Leap 16.0, 16.1, Tumbleweed | AlmaLinux 10, which has no virtual screen |
| `.pkg.tar.zst` | Arch | |
| AppImage | Ubuntu 22.04, 26.10, Debian 12, Fedora 45, openSUSE Tumbleweed, Arch | |
| `.flatpak` | Ubuntu 26.04 | |
| `.snap` | none | It was built, and every library it needs is in it or in the shared snaps |

- Mint was its `mint22-amd64` container, which calls itself Ubuntu 24.04.
- On a very busy computer a test sometimes fails once and then passes. Twice, in an AppImage, a short sound never said it had ended.

**These aren't covered, even when the workflow passes:**

- Mint 21 and 27, Pop!_OS, Manjaro, EndeavourOS, RHEL and Rocky themselves. Their close relatives are, and so is Mint 22.
- The window on AlmaLinux 10, which has no virtual screen to test with. Only installing and removing.
- Real loudspeakers and microphones, real graphics cards, Wayland, and typing with IBus or Fcitx.
- Lesson reminders: whether they appear, and with the right icon.
- Lite's "Find it on my Wi-Fi" from inside a Flatpak or Snap. It looks for `kakueki.local`, and a sandbox may not know such names. Typing the address doesn't need that.
- The software centres' own pages, and updating from one version to the next.
- The AUR recipe, which needs a release to download.

## The stores

Nobody has sent anything to a store. Each of these needs an account and a decision, so only the person who owns Kakueki can do them.

### Flathub: not possible the way Kakueki is made

[Flathub's rules](https://docs.flathub.org/docs/for-app-authors/requirements) say that the manifest, which is the recipe it builds from, **must not contain anything made with AI, and that saying so doesn't help**. AI tools may not open or write the request either. Other parts made with AI have to be declared, and the reviewers may turn the app down for it. Hiding it can get an author banned for good.

Kakueki's code and lessons were made with AI, so there are two things to settle first:

1. Ask Flathub, before doing any work, if they'd take an app like this. Be open about the code, the lessons and the packaging.
2. If they would, a person has to write the manifest themselves, from Flathub's guide. It has to build from source without the internet, on both kinds of processor. Don't copy the one that `pack.mjs` writes.

That person then opens a pull request against the `new-pr` branch of `flathub/flathub`, answers the reviewers, and proves that kakueki.app is ours by putting a file that Flathub gives them at `https://kakueki.app/.well-known/org.flathub.VerifiedApps.txt`. The id `app.kakueki.Kakueki` fits Flathub's rules.

Until then, the `.flatpak` on Kakueki's own page works without Flathub's approval. It still gets GNOME's shared parts from there. It doesn't update itself.

### Snap Store

1. Make an Ubuntu One account at [snapcraft.io](https://snapcraft.io) and accept the terms.
2. Claim both names: `snapcraft login`, then `snapcraft register kakueki` and `snapcraft register kakueki-lite`.
3. Upload each `.snap`: `snapcraft upload --release=edge Kakueki-0.1.1-alpha-linux-x64.snap`. Early versions are marked as not stable, so the store keeps them to `edge` and `beta`.
4. Ask on the [Snapcraft forum](https://forum.snapcraft.io) for `audio-record` to connect by itself, and explain speaking practice. Without that, people have to type the command above.
5. Fill in the page, with the same honest words as in `apps.json`.

We found no rule there about AI, which doesn't prove there's none. Read the terms first.

### AUR

1. Make an account at [aur.archlinux.org](https://aur.archlinux.org) and add an SSH key to it.
2. Read the [submission guidelines](https://wiki.archlinux.org/title/AUR_submission_guidelines). That page couldn't be read automatically, so **its rules haven't been checked here**, including any about AI.
3. After a release is up, put both `.deb` files for an app in a folder and run `node rust/packaging/linux/aur.mjs --app kakueki --debs <folder> --out aur`.
4. On Arch: `makepkg -si` to try it, then `makepkg --printsrcinfo > .SRCINFO`.
5. Push `PKGBUILD` and `.SRCINFO` to `ssh://aur@aur.archlinux.org/kakueki-bin.git`. Do the same for `kakueki-lite-bin`.

It's called `-bin` because it unpacks a finished program instead of building one.

### The .deb, .rpm and Arch files

They don't update themselves, and aren't signed. Updates through `apt` or `dnf` would need a package repository and a signing key that only the owner should make.
