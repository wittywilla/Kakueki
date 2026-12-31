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

## Building for a store

`client/stores.js` decides. Each app we package must add `KakuekiApp/<version> (<store>)` to its user agent, for example `KakuekiApp/1.0 (steam)`. Only `github`, `itch` and `flathub` show the buttons. A missing or unknown name hides them, and so does any web view we don't recognise.

Before submitting to a store that hides them, also check where the app's other links lead. GitHub pages can show a Sponsor button, and kakueki.app has a donate link.
