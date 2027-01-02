# Reaching a Kakueki server from away

Ordinary servers and apps don't have this yet, and never mention it. It still needs a test with real routers and phones (`ROUTER-TEST.md`). It shows that a device can reach a Kakueki server from anywhere, straight from device to device, with the app's pages, sign-in, saved answers and voice unchanged.

```
the app's web view ── away ══ encrypted, by the shortest way there is ══ home ── the Kakueki server
                         └────── meeting point (helps them find each other) ──────┘
```

- **home** runs beside the server. It has its own key and a list of approved devices, and answers nobody else.
- **away** runs in the app. In the full app it opens nothing on the device: the app hands it each request (`src/talk.rs`). In the first trial it gave the app an address on the device itself, `http://127.0.0.1:…`, and a web view of the server's own pages, such as Kakueki Lite, would still need that.
- **meet** is a meeting point on this computer, for the tests. A real one would be [iroh](https://github.com/n0-computer/iroh)'s own relay program, with https.

**For now the plan is to have no meeting point.** The server's owner opens one port on their router, and says where that is with `--out name:port`. Devices learn it at home and connect straight to it when they're away. The meeting point stays in the trial because a public one may come later.

iroh does all the connecting and encrypting, with QUIC and TLS 1.3. Nothing here invents any encryption.

## Try it

You need Rust 1.95 and Node 24. From this folder:

```bash
cargo build --features meet
```

```bash
test/each.sh
```

```bash
node --test test/remote.test.mjs
```

```bash
node test/page.mjs
```

The last one opens the real app in a hidden, muted Chrome. Give it the path of a voice file to check the real voice too. `test/phones.sh` builds the app's side for iPhone and Android and measures it. It doesn't run it there.

The tests use this computer only: every socket is at `127.0.0.1`, the only name looked up is `localhost`, and there are no public relays.

## The rules it keeps

1. **Through the meeting point, only approved devices are heard.** Others get no answer at all, not even a refusal.
2. **Nobody is heard straight from the internet, unless the owner opened a port.** Then callers first prove their own address, only approved keys get past the handshake, and they're counted apart from people at home. Without an open port, an approved device starts through the meeting point and finds the direct path from there. A handshake could tell a stranger this home's addresses, so they don't get one.
3. **Joining works on the home network only,** with or without an open port. A code works once, for ten minutes, and five wrong tries end it.
4. **Removing a device ends its connection at once.**
5. **Another app on the same phone can't use the address.** It needs a key that only Kakueki's own web view has.
6. **The server side says which device is asking** (`x-kakueki-device`), and drops anything that arrived claiming to.
7. **Downloads over 20 MB wait for a direct path**, such as the full voice. This goes by the size the server announces. Uploads aren't limited, because someone's whole progress can be 40 MB, so the meeting point needs a speed limit that allows for that.

## In the server and the apps

- **The server** starts `kakueki-remote serve` if `KAKUEKI_REMOTE` has the path of this program (`server/remote.js`). Without it there's no setting, no route and no `remote` in any answer. With it, it's still off until the owner turns it on, with their password.
- **The router** is asked to open a port only if the owner asks for that, with UPnP (`src/router.rs`). It's always the same port, because devices that are away couldn't find a new one. It's closed again when the owner turns this off, and runs out by itself two hours after the computer stops. Routers that only know NAT-PMP or PCP aren't asked.
- **Requests that came this way** carry a secret that only this program and the server know. They may only do what syncing needs, not open pages or manage the server. Wrong passwords are counted for each device.
- **Phones** get it with `mobile/tools/remote.sh ios` or `mobile/tools/remote.sh android`, before building as usual. The key is in the Keychain, or locked with Android's Keystore, and never in a backup. The connection lasts only while the app is on the screen.
- **The desktop app** uses `kakueki-remote talk` beside it (`createAway` in `server/remote.js`). Its key is in a file that only that user can read.
- **The pages** are `client/away.js` (the choice) and `client/away-link.js` (everything after it). `server/JOINING.md` has the agreement between them.

`test/server.test.mjs` tests the server with this program, a pretend router and a desktop app.

## What's still missing

- The test with real routers and phones.
- **Kakueki Lite.** It shows the server's own pages, so it needs the address on the device, and a way to keep its sign-in and offline copy when the address changes.
- **The Rust server.** It can't sync with the full app yet, so there's nothing to reach. This comes after that.
- **32-bit Android phones** need `rustup target add armv7-linux-androideabi` before a release is built. An app with this for only some kinds of phone can't be installed on the others.
- A public meeting point, if there ever is one, needs `https` and its UDP port 7842.

The full plan, with the stores' rules, the costs and the risks, is in the notes as `remote-access.md`.
