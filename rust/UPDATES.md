# Updates that can't be swapped for a fake

Today the Node server downloads whatever GitHub gives it for the newest version, and runs it. Anyone who got into the GitHub account could give every copy of Kakueki a program of their own. The Rust program runs as one file, so it needs something better before it may replace itself.

## The design

1. Each release carries `release.json`: the version, and the name, size and SHA-256 of every file. Beside it is `release.json.minisig`, a signature over that exact file, made with [minisign](https://jedisct1.github.io/minisign/).
2. Kakueki has the public key inside it. It downloads the two small files, checks the signature, and only then reads the list.
3. It refuses a list for another app, or a version that isn't newer. So an old release with a known hole can't be brought back.
4. It downloads the one file it needs, and compares its size and SHA-256 with the list.
5. It makes a backup, and runs the new program on a copy of the progress. If that doesn't answer, nothing is changed.
6. It moves itself aside, puts the new program in its place and starts it. If the new one doesn't answer within a minute, the old one comes back.

Steps 2 to 4 are written and tested, in `program/src/update.rs`. Steps 1, 5 and 6 aren't. **No key exists yet, and until one does, every update is refused** and the app points to the download page instead.

The desktop app keeps doing what it does now: it says when there's a new version, and you download it. Stores do their own updates. The same check could be used there later.

## Who holds the key

A signature is worth as much as the key's hiding place. Only the person who owns Kakueki can make this choice, and only they should make the key.

| | How it works | If someone gets into the GitHub account | Work for each release |
|---|---|---|---|
| **A. A key on your own computer (recommended)** | You make it once, with a password, and keep a copy on a USB stick. Each release, you run one command and type the password. | They can't sign, so nobody's copy takes their update. | About a minute, by hand |
| B. A key kept in GitHub's secrets | The release workflow signs by itself. | They can sign too. It only helps against a file changed somewhere else. | None |
| C. No key: GitHub's own proof of where a file was built | GitHub signs for the workflow. Checking it takes much more code in Kakueki, and a connection to keep its trust list fresh. | They can change the workflow and get a real proof. | None |
| D. No automatic updates | People download each version themselves. | The download page itself could be changed. | None |

With A, make **two** keys, and keep the spare somewhere else. Both public keys go in the app. If the first is lost or stolen, the spare signs a version that no longer believes it. With one key and no spare, losing it means everyone has to download the next version by hand.

A lost password can't be recovered, and nobody else can make the key for you: don't send it to anyone, or paste it into a chat. Only the public half, which is one short line, goes into the project.

Apple's and Microsoft's certificates are a separate matter. They're what stops the warning the first time the app is opened. They don't protect updates.
