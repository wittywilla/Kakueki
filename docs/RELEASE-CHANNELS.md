# Release channels

Kakueki uses the same channels as WittyMediaServer. Work moves one way: **testing, then nightly, then alpha**.

| Branch | What it is | How changes arrive | Versions |
|---|---|---|---|
| `testing` | Where new features land first | Feature pull requests, squash-merged (one commit each) | not released |
| `nightly` | Features that worked on testing | A promotion pull request from `testing`, and nothing else | not released |
| `alpha` | Features that held up on nightly. **The default branch.** Releases are tagged here | A promotion pull request from `nightly`, and nothing else | 0.1.0-alpha, 0.1.1-alpha |
| `beta` | Reserved, blank (a README only) | nothing yet | none yet |
| `stable` | Reserved, blank (a README only) | nothing yet | none yet |

- **Feature pull requests go to `testing`**, never to `alpha`. Use a short-lived branch and delete it once it's merged.
- **Promotions** are merged with a merge commit, not squashed. Squashing rewrites the commits, so the next promotion would show the same changes again.
- The repository's rules refuse direct pushes, force-pushes and deletion on all five.
- Releases, promotions to `alpha`, and anything to `beta` or `stable` need the owner's go-ahead.

## What an app gets

The apps don't follow a channel and never update themselves. Each numbered release has its own downloads on the [releases page](https://github.com/wittywilla/Kakueki/releases), and you install the new one over the old one. Here's how on [a computer](DESKTOP.md#4-update), and on [a phone or tablet](MOBILE.md#update).

An app that's connected to a server shows that server's version of the course.

## What a server gets

The owner picks a channel on the server page, under **Updates**.

- **alpha, beta and stable** follow numbered releases. A server on alpha is offered alpha, beta and stable releases, one on beta gets beta and stable, and one on stable gets stable only.
- **nightly and testing** follow the newest commit on that branch.
- A server is never offered a version older than the one it has. After moving to a steadier channel, it waits there until that channel catches up.

Before switching, the server makes a backup, then starts the new version by itself on a copy of the database. If that fails, nothing changes. If the new version stops within its first minute, the one before it comes back.

## Making a release

1. On a feature branch, set the version in `package.json`, such as `0.1.1-alpha`, and add its section to `CHANGELOG.md`. Open a pull request to `testing`.
2. Promote `testing` to `nightly`, then `nightly` to `alpha`, waiting for the checks each time.
3. Draft a pre-release on `alpha` with the tag `v0.1.1-alpha`, and attach the downloads. Start from the [release notes template](RELEASE-NOTES.md), which has the terms of every recorded voice.
4. Look it over, then publish it. Published version tags can't be moved or deleted.
