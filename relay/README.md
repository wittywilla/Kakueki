# The relay

The relay turns a problem report from Kakueki into an issue on GitHub, so people don't need a GitHub account. It's a small program that runs on its own, and it's the only place that holds a key.

**It's off.** Until someone sets it up, Kakueki opens GitHub's own page with the report filled in, and the person posts it from their account.

## What it does with a report

1. Checks that it's a report from Kakueki, and nothing else.
2. Checks the words again. Rude words and personal details are sent back to be changed.
3. Looks for an open issue about the same thing in the same place. If there is one, it raises the count and adds the new words as a comment. If not, it makes an issue.

It never receives a name or a picture. It writes no log, and keeps nothing on a disk.

## Who sees what

| | What they see |
|---|---|
| **Everyone** | The issue: where the problem is, the kind of problem, the person's words, and what device they use |
| **You** | The same. Not who sent it |
| **Cloudflare** | The report passing through, and the sender's internet address, as with any website. Its log is turned off in `wrangler.toml` |
| **GitHub** | The issue, sent by the relay. Not the sender's address |

The relay uses the sender's address to stop floods. It keeps it only in memory, scrambled, for up to an hour.

## Set it up with Cloudflare (about 20 minutes)

Use your own accounts for this. Nobody else should see the key.

**1. Make a GitHub App.** It posts as a bot, so you get a notification for each new issue.

1. On GitHub, open **Settings > Developer settings > GitHub Apps > New GitHub App**.
2. Choose a name, such as `Kakueki reports`. For the homepage, use the repository's address.
3. Turn off **Webhook > Active**.
4. Under **Repository permissions**, set **Issues** to **Read and write**. Leave everything else alone.
5. Choose **Only on this account**, then create it. Write down the **App ID**.
6. Press **Generate a private key**. A `.pem` file downloads. Keep it private.
7. Press **Install App**, and choose **Only select repositories > Kakueki**. The address of the page you land on ends in a number. That's the **installation ID**.

**2. Put the relay online.**

1. Make a free account at [Cloudflare](https://dash.cloudflare.com/sign-up).
2. In `relay/wrangler.toml`, fill in `GITHUB_APP` and `GITHUB_INSTALL`. These two aren't secret.
3. In a terminal, in the `relay` folder, run `npx wrangler login`, then `npx wrangler deploy`. It shows an address ending in `workers.dev`.
4. Run `npx wrangler secret put GITHUB_KEY < your-key.pem`. Then delete the file, or keep it somewhere safe.

**3. Add the labels** below to the repository. The relay finds earlier reports by the label `from the app`.

**4. Turn it on.** Put the address in [`client/relay.js`](../client/relay.js), and release a new version. That's the only place it goes.

To turn it off again, empty that line. To stop it straight away, delete the worker. Reports then wait on people's devices.

## On another host

`node relay/node.js` runs it anywhere with Node 20 or newer. Copy the `relay` and `client` folders, and set `GITHUB_APP`, `GITHUB_INSTALL`, `GITHUB_KEY`, `HOST` and `PORT`. If a proxy of yours stands in front, set `BEHIND=1`. It needs https.

kakueki.app's host, Hostinger, says it can run Node on its web plans, but some of its pages say that needs Business or Cloud. It also keeps visitors' addresses in an access log for up to seven days, and there's no switch for that. Cloudflare is the better choice.

## What it costs

Nothing at this size. Cloudflare's free plan allows 100,000 requests a day, and GitHub Apps are free.

## What can go wrong

| | What happens |
|---|---|
| **Someone floods it** | 8 reports an hour from one address, and 60 new issues a day in total (`PER_DAY`). Anything over that waits on people's devices. Someone determined could still use up a day |
| **Someone sends nonsense or spam** | It can only become an issue with fixed titles and labels. Their words sit in a grey box where links, pictures and mentions don't work. You can close or delete it |
| **The word check misses something** | It will, sometimes. You can hide or delete it on GitHub |
| **The key gets out** | Someone could write issues in this one repository, and nothing else. Delete the key on the GitHub App's page, make a new one, and repeat step 2.4 |
| **Cloudflare or GitHub is down** | Reports wait and go later |
| **The free plan's time limit** | Each request gets 10 ms of processor time. Signing in to GitHub, about once an hour, uses the most. This hasn't been measured on Cloudflare itself. If you see error 1102, use the $5 plan or another host |

## Labels

- `from the app`
- `report: accuracy`
- `report: clarity`
- `report: glitch`
- `report: sound`
- `report: picture`
- `report: accessibility`
- `report: english`
- `report: respect`
- `report: idea`
- `report: other`
- `area: app`
- `area: lessons`
- `area: games`
- `area: tests`
- `area: stories`
