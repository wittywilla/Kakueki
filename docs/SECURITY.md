# Accounts and security

**If you use a server:** the server never receives your password. It stores nothing that can be turned back into one, and nobody can look yours up. If you forget it, you choose a new one with a code, and keep your progress.

**If you don't use one,** most of this page isn't about you. Your progress stays on your own device.

## Without a server

| App | Account | Where your progress is | Who can see it |
|---|---|---|---|
| **Kakueki for iPhone, iPad and Android** | None | In the app, on your device, and in [its own backup](#your-phones-own-backup) if that's on | Anyone who can unlock your device and open the app |
| **Kakueki for Mac, Windows and Linux** | A name and password, kept on your computer | In [a folder on your computer](DESKTOP.md#3-where-your-progress-is) | Anyone who can open your files. The password doesn't encrypt them |

Neither app sends your progress or your voice to us. The phone and tablet app never needs the internet. The desktop app contacts GitHub when you look for an update or get the voice, and downloads sound-by-sound listening from Hugging Face and jsDelivr if you add it.

The file that **Export my data** makes isn't encrypted. Keep it somewhere private.

### Your phone's own backup

Phones and tablets can back up their apps. If yours does, the copy includes your progress in Kakueki and your study settings. It doesn't include recordings, sign-ins, or anything that's on a server. **The people who make Kakueki never receive it.** Kakueki Lite has no progress of its own to back up.

**On Android,** the copy goes to your own Google account. Google's documentation says:

- It's kept in a private folder in your Google Drive. It doesn't count towards your Drive storage, and other apps can't read it.
- It's [always encrypted](https://developer.android.com/privacy-and-security/risks/backup-best-practices) on its way to Google and while it's stored there.
- On Android 9 and later, it's [end-to-end encrypted](https://developer.android.com/identity/data/autobackup) with your PIN, pattern or password. Without one of those, or on Android 8, don't count on that: it's protected by your Google account.

To turn it off, open your phone's **Settings**, then **Google**, **All services** and **Backup**, and switch off **Backup by Google One**. That covers your whole phone, not only Kakueki. Menus differ between phones, so see [Google's guide](https://support.google.com/android/answer/2819582) if yours doesn't match. It also says where to manage the backups you already have.

**On an iPhone or iPad,** it's part of the backup you make to iCloud or your computer. You can turn that off in Apple's settings.

If you move straight from one phone to another, the copy can go across directly.

If you connect either app to a server, the rest of this page applies while you're using it. What's on your device stays there.

## Signing in

This is how it works on a server, and in the desktop app. Your device turns your password into a **key**, and sends only the key.

```mermaid
sequenceDiagram
    participant You
    participant Device as Your device
    participant Server
    You->>Device: Name and password
    Device->>Server: Name
    Server-->>Device: Salt (random, not secret)
    Note over Device: Password + salt, mixed<br/>600,000 times, makes a key
    Device->>Server: Name and key
    Note over Server: Hashes the key again and<br/>compares it with what's stored
    Server-->>Device: Signed in
```

| Step | How |
|---|---|
| On your device | PBKDF2 with SHA-256, 600,000 rounds, and a random 16-byte salt for each password |
| On the server | scrypt (N=32768, r=8, p=3) with its own random salt. Only this result is stored |
| If someone steals the database | They'd have to guess each password through both steps. The stored value can't be used to sign in |

The server refuses any request that contains a password. New passwords need at least 10 characters, and very common ones are turned down on your device.

## Getting back in

| Code | Who makes it | How long it works |
|---|---|---|
| **Recovery code** | Your device, when you create your account | Until you use it or replace it |
| **Reset code** | The server, when its owner chooses **Help them back in** | Once, within 24 hours |

Both have about 99 random bits, far too many to guess. The server stores only a hash of each.

Using either one lets you choose a new password on your device. It also signs out all your other devices and gives you a new recovery code. Your old password works until then, so asking for a code doesn't lock you out.

## Guessing is slowed down

- 10 wrong tries a minute from one address.
- 20 wrong tries in 15 minutes for one account, wherever they come from.
- Resetting your progress or deleting your account asks for your password again. Wrong tries there count towards the same limits.
- A wrong name and a wrong password get the same answer, so sign-in doesn't reveal who has an account.

**Parental controls** have a PIN of their own. It's kept like a password: only a slow, salted hash, never the PIN. After four wrong ones, each costs a longer wait. A short PIN can still be worked out by someone who can read the server's or computer's files. [For parents](PARENTS.md).

## What the server can see

Kakueki isn't end-to-end encrypted. The server reads your progress to plan your reviews and work out your statistics, so **whoever runs the server can see it**. That means:

- your name, your settings, and when you joined,
- your answers, writing progress, stories, test results and points,
- any problem reports you send to its owner, with your name. [What's in one](GUIDE.md#report-a-problem).

It doesn't store recordings of your voice.

You can [reset your progress or delete your account](GUIDE.md#start-again-or-delete-your-account) in Settings, unless the owner has turned that off. What you erase is taken out of the database file itself, not just hidden. Backups made earlier still have it, until they're replaced or the owner deletes them.

## What this can't protect against

- **A dishonest server.** In a browser, in Kakueki Lite, or whenever you connect to a server, the pages come from that server. Someone who runs one and changes its code could make it send your password. Use a server run by someone you trust, and a password you don't use anywhere else.
- **An owner who uses a reset code themselves.** They could get into your account that way. You'd notice, because your password would stop working.
- **Plain http.** Only the server computer can connect until the owner lets others in. Without https, someone on the same network could watch or change what's sent. They wouldn't see your password, but they could copy your key and sign in with it. [Set up https](CONNECT.md) for anything beyond your own computer.
- **A device someone else controls.** Anything that can watch you type can see your password.

## For server owners

- Use https for every device other than the server computer.
- Keep downloaded backups private. They hold everyone's study history.
- Turn off **Let people create accounts** when everyone has joined.
- Changing anything on the server page asks for your password again, then remembers for 15 minutes.
- Kakueki has no other packages to keep up to date. Do keep Node.js or your Docker image current.

## What leaves the server

Kakueki has no tracking, analytics or ads. It contacts GitHub only when the owner checks for an update, installs one, or downloads the voice. A problem report leaves the server only if the owner sends it on, or has turned on **Pass technical reports on by themselves**. It then becomes public, without the person's name. If the owner adds sound-by-sound listening, that comes from Hugging Face and jsDelivr. The optional extra voices run on the server, or wherever the owner points them.

## Found a security problem?

**Never put it in a public issue, and don't use the Report button for it.** Reports can become public. [Open an issue](https://github.com/wittywilla/Kakueki/issues/new) that says only that you've found a security problem, and we'll arrange a private way to talk.

The code is in [`client/secret.js`](../client/secret.js), [`client/account.js`](../client/account.js) and [`server/accounts.js`](../server/accounts.js). Its tests are in [`test/accounts.test.js`](../test/accounts.test.js).
