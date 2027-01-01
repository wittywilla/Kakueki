# Reaching a Kakueki server from away (a trial)

This is a trial. Nothing else in Kakueki uses it, and no app or server turns it on. It shows that a device can reach a Kakueki server from anywhere, straight from device to device, with the app's pages, sign-in, saved answers and voice unchanged.

```
the app's web view ── away ══ encrypted, by the shortest way there is ══ home ── the Kakueki server
                         └────── meeting point (helps them find each other) ──────┘
```

- **home** runs beside the server. It has its own key and a list of approved devices, and answers nobody else.
- **away** runs in the app. It gives the app an address on the device itself, `http://127.0.0.1:…`, and passes the requests on.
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

## What a real one still needs

- **Sign-in limits for each device.** The server counts wrong passwords by address, and through this every device has the same one. So one device's wrong guesses slow down everyone. The server should count by rule 6's name instead.
- **A mark on requests that came this way.** To the server they look local, so it must not take the address as proof that someone is at home.
- **Opening the port for the owner**, if they ask for it. iroh can (`portmapper`), but it's off here because nothing here could test it.
- **Notices when it can't work.** The server notes when each device last connected from away (`away` in the list), so an owner can be told that it never has.
- **Keys in the Keychain and Android's Keystore**, not in a file.
- **`https` on the meeting point**, with its UDP port 7842 on, or direct connections will often fail.
- **The app telling the page when the server is back**, with an `online` event. The phone itself was never offline, so the page can't know.

The full plan, with the stores' rules, the costs and the risks, is in the notes as `remote-access.md`.
