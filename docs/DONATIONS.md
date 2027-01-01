# Donations and app stores

Kakueki is free. Donations go through [GitHub Sponsors](https://github.com/sponsors/wittywilla) and unlock nothing in the app. Stores have their own rules about links to outside payments, so the donate buttons appear only where we're comfortable they're allowed.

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
| Steam | A small optional supporter pack, paid for with [Steam Wallet](https://partner.steamgames.com/doc/store/freetoplay) | Steam has [recurring billing](https://partner.steamgames.com/doc/features/microtransactions/recurring_billing) | Whether either can be a plain thank-you |
| Epic Games Store | A supporter add-on. Epic says developers can use [its payment system or another one](https://store.epicgames.com/en-US/distribution) | Not known | Whether plain donations are allowed |
| Microsoft Store | A tip through Microsoft's payment API or a secure outside one | Not known | Which one suits an individual, and its rules on subscriptions |
| Google Play | A tip through Google Play's billing | Not known | The current rules on tips and on subscriptions that unlock nothing |
| App Store | A tip through in-app purchase | Not known | Apple's wording on tipping an app's own developer, and on subscriptions that unlock nothing |

Some stores may refuse a subscription that gives nothing in return. If one does, that version offers only the one-time payment. We don't invent a locked feature to get it approved.

### What the buttons must say

- It's optional, and it only helps fund the app.
- It doesn't unlock anything. No lesson or feature depends on it.
- For the subscription: the price, that it renews every month, and how to cancel.
- That the store keeps part of the payment, where the store allows us to say so.

If a store insists that a purchase contains something, it should be a small cosmetic thank-you.

## Building for a store

`client/stores.js` decides. Each app we package must add `KakuekiApp/<version> (<store>)` to its user agent, for example `KakuekiApp/1.0 (steam)`. Only `github`, `itch` and `flathub` show the buttons. A missing or unknown name hides them, and so does any web view we don't recognise.

Both [phone and tablet apps](MOBILE.md), Kakueki and Kakueki Lite, do this already, as `apple`, `google` and `github`. It works the same whether the app is using a server or not.

Before submitting to a store that hides them, also check where the app's other links lead. GitHub pages can show a Sponsor button, and kakueki.app has a donate link.
