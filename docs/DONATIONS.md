# Donations and app stores

> **The rule:** Kakueki is free, all of it. A purchase in any Kakueki app, in any store, may only ever be optional support for the developers. It may never unlock a lesson or a feature, remove an ad, or make anything work better. There's no paid version, and there are no ads to remove.

Donations go through [GitHub Sponsors](https://github.com/sponsors/wittywilla). Stores have their own rules about links to outside payments, so the donate buttons appear only where we're comfortable they're allowed.

| Where | Donate button in the app | On the store page | Why |
|---|---|---|---|
| Browser, self-hosted server, demo | Yes | | Not in a store |
| GitHub Releases | Yes | Yes | GitHub's own feature |
| Itch.io | Yes | Use Itch's "pay what you want" | We found no rule against links |
| Flathub | Yes | Yes, in the donation link field | Flathub has a field for it |
| Steam | No | No. Descriptions can't have links | We found no clear permission for links in the app |
| Epic Games Store | No | No | We couldn't read the rules. Check them before submitting |
| Microsoft Store | No | No | [Policy 10.8.2](https://learn.microsoft.com/en-us/windows/apps/publish/store-policies) wants donations taken through a payment API |
| Google Play | No | No | [The payments policy](https://support.google.com/googleplay/android-developer/answer/9858738) restricts links to other payment methods |
| App Store | No | No | [Guideline 3.1.1](https://developer.apple.com/app-store/review/guidelines/) restricts them outside the US |

Last checked on 31 December 2026. This is our reading, not legal advice, and rules change: check again before each submission.

## A way to give in each store

Where the GitHub Sponsors link is hidden, the plan is to offer that store's own way to give instead: a one-time payment and an optional monthly subscription, wherever the store allows them. None of these is built yet. Each one is added with that store's version of the app.

| Store | One-time | Monthly subscription | Still to check |
|---|---|---|---|
| Itch.io | Itch's own "pay what you want", with a minimum of 0 | The Sponsors link | Nothing known |
| Steam | A small optional supporter pack with nothing in it but our thanks, paid for with [Steam Wallet](https://partner.steamgames.com/doc/store/freetoplay) | Steam has [recurring billing](https://partner.steamgames.com/doc/features/microtransactions/recurring_billing) | Whether either can be a plain thank-you |
| Epic Games Store | A supporter add-on. Epic says developers can use [its payment system or another one](https://store.epicgames.com/en-US/distribution) | Not known | Whether plain donations are allowed |
| Microsoft Store | A tip through Microsoft's payment API or a secure outside one | Not known | Which one suits an individual, and its rules on subscriptions |
| Google Play | A tip through Google Play's billing | Not known | The current rules on tips and on subscriptions that unlock nothing |
| App Store | A tip through in-app purchase | Not known | Apple's wording on tipping an app's own developer, and on subscriptions that unlock nothing |

Some stores may refuse a subscription that gives nothing in return. If one does, that version offers only the one-time payment. We never lock a feature, or invent one, to get it approved.

### What the buttons must say

- It's optional, and it only helps fund the app.
- It doesn't unlock anything. No lesson or feature depends on it.
- For the subscription: the price, that it renews every month, and how to cancel.
- That the store keeps part of the payment, where the store allows us to say so.

If a store insists that a purchase contains something, we don't offer one there.

## What to write on the store page

Once an app offers any way to pay, a store may say so beside its name. Google Play shows [Offers in-app purchases](https://support.google.com/googleplay/answer/1061913), for example. People could take that to mean lessons cost money, so the description has to say what the purchases are.

**In every store, while there's nothing to buy.** This is true today:

> Kakueki is free. Actually free, all of it. Every lesson and every feature is included, with no subscription, no paid version and no ads.

**Once a store has a way to give,** add this:

> The only purchase in this app is optional support for the developers. It unlocks nothing, because nothing is locked.

If there's a monthly one too, use this instead:

> The only purchases in this app are optional support for the developers, once or monthly. They unlock nothing, because nothing is locked. You can cancel monthly support at any time.

For Kakueki Lite, start with "Kakueki Lite needs a Kakueki server, which is free to run on your own computer."

| Store | Fit the wording to its rules |
|---|---|
| App Store | Put this in the description. [Guideline 2.3.7](https://developer.apple.com/app-store/review/guidelines/) keeps prices out of the name, subtitle, screenshots and previews, so leave "free" out of those to be safe. Guideline 2.3.2 wants the description to be clear about what needs a purchase: here, nothing does. Don't mention Android |
| Google Play | Put this in the description. [The metadata policy](https://support.google.com/googleplay/android-developer/answer/9898842) bars price and promotional wording in the title, icon and developer name. Don't mention GitHub Sponsors: the listing [can't lead people to another way to pay](https://support.google.com/googleplay/android-developer/answer/9858738) |
| Microsoft Store | Policy 10.8.4 wants the types of purchase and their range of prices, so add them: "Optional support, from (lowest) to (highest)". Keep "free" out of the search terms, because policy 10.1.3 bars pricing there |
| Steam | The wording works as it is. Descriptions [can't link to other websites](https://partner.steamgames.com/doc/store/page/description), and pictures can't look like prices |
| Epic Games Store | Not known. Read its rules first |
| Itch.io | Set the price to [$0 or donate](https://itch.io/docs/creators/pricing), and say: "Kakueki is free. If you'd like to support the developers, you can choose an amount when you download it, or skip that. You get the same app either way." |
| Flathub | Use the first paragraph, and add: "Donations are optional and unlock nothing." The link goes in the donation field |
| GitHub Releases | The same as Flathub, with a link to GitHub Sponsors |

Checked on 1 January 2027. Apple's page doesn't say how it treats the word "free", and Google's doesn't say how it treats a tip that unlocks nothing. Ask each store before adding a way to pay.

## The guides

Our guides are on GitHub, on the website and on every server, and the first two can lead to a way to donate. So each set of guides is made twice:

- **`/docs/`** is the full set, with links to GitHub.
- **`/docs/app/`** is the same, without this page, and without links to GitHub or kakueki.app. Their addresses are shown as plain text.

An app from a store that hides the donate buttons only ever opens the second one. `client/help.js` chooses, with the same check as the buttons. An app that isn't using a server shows its own short answers, and no link, until the website has the guides.

## Building for a store

`client/stores.js` decides. Each app we package must add `KakuekiApp/<version> (<store>)` to its user agent, for example `KakuekiApp/1.0 (steam)`. Only `github`, `itch` and `flathub` show the buttons. A missing or unknown name hides them, and so does any web view we don't recognise.

Both [phone and tablet apps](MOBILE.md), Kakueki and Kakueki Lite, do this already, as `apple`, `google` and `github`. It works the same whether the app is using a server or not.

Before submitting to a store that hides them, also check where the app's other links lead. GitHub pages can show a Sponsor button, and kakueki.app has a donate link.
