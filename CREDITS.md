# Licenses and credits

Copyright the Kakueki contributors.

## Code: MPL 2.0

All the code is under the Mozilla Public License 2.0. The full text is in [LICENSE](LICENSE). This notice applies to every source file in this project, except the content listed below:

> This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0. If a copy of the MPL was not distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/.

## Lessons, stories and artwork: CC BY-SA 4.0

These are under [Creative Commons Attribution-ShareAlike 4.0](https://creativecommons.org/licenses/by-sa/4.0/). The full text is in [LICENSE-CONTENT](LICENSE-CONTENT).

- Everything in `content/`: lessons, stories, phrases and practice questions.
- The stories and dialogue in `client/quests.js` and `client/manga-data.js`.
- The pictures drawn by `client/art.js`, `client/manga-art.js` and `client/mascot.js`. The code that draws them is MPL 2.0.
- The app icons: `client/icon.svg`, `client/favicon.svg` and `client/icons/`.

To credit this work, write "Kakueki contributors, CC BY-SA 4.0", link to the project and the license, and say what you changed.

## Made with AI

AI wrote most of the code, lessons, stories and documentation, and drew most of the pictures. The work listed under "Work by other people" isn't ours.

## Name and logo

These licenses don't cover trademark rights in the Kakueki (各駅) name, its logo, or Mike as the face of the app. If you publish your own version, please give it a different name and icon, and don't suggest that it's the official one.

## Work by other people

The train recording, the map of Japan, the KanjiVG stroke data, the Noto Sans JP font and `client/ort.js` are included. The others aren't in this repository, but may be offered as separate downloads with a release. Each one keeps its own license.

| What | Used for | License |
|---|---|---|
| [Train on the Chūō line](https://commons.wikimedia.org/wiki/File:Sound_of_a_MoHa_201_series_electric_multiple_unit_train_on_the_Ch%C5%AB%C5%8D_Main_Line_(Ochanomizu%E2%80%93Yotsuya),_Tokyo,_Japan_-_20101010.ogg), recorded by Toshinori baba in 2010 | The sound of a moving train, in `client/sounds/`. Three short parts, with no announcements or melodies. | Public domain. Where that isn't possible, the author allows any use, with no conditions. |
| 国土数値情報（行政区域データ）, 2026 edition, by the Ministry of Land, Infrastructure, Transport and Tourism of Japan ([page](https://nlftp.mlit.go.jp/ksj/gml/datalist/KsjTmplt-N03-2026.html)) | The outlines on the map of Japan, in `client/japan-map.js`. We simplified them and moved some islands closer. | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| 地球地図日本 (Global Map Japan), version 2, inland water, by the Geospatial Information Authority of Japan ([page](https://www.gsi.go.jp/kankyochiri/gm_jpn.html)) | The rivers and lakes on the map of Japan, in `client/japan-water.js`. We picked 18 rivers and 14 lakes, joined their pieces and simplified them. | The Authority's [content terms](https://www.gsi.go.jp/kikakuchousei/kikakuchousei40182.html) (PDL 1.0), which allow use under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| [Wiktionary](https://en.wiktionary.org/) contributors | Pitch accents of place names, in `content/places-pitch.txt`. Each names the dictionary that Wiktionary cites. | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) |
| [KanjiVG](https://kanjivg.tagaini.net), © Ulrich Apel | Stroke order in writing practice. Kakueki uses the stroke paths extracted from its files. | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/) |
| [Noto Sans JP](https://fonts.google.com/noto/specimen/Noto+Sans+JP), © 2014-2021 Adobe | Japanese letters on computers that have none. Kakueki includes a smaller copy with the characters it needs, in `client/fonts/`, with its license. | [SIL OFL 1.1](https://openfontlicense.org) |
| [VOICEVOX Engine](https://github.com/VOICEVOX/voicevox_engine) | Made Kakueki's recorded voice (VOICEVOX:四国めたん, VOICEVOX:玄野武宏, VOICEVOX:春日部つむぎ, VOICEVOX:雀松朱司, VOICEVOX:麒ヶ島宗麟, VOICEVOX:東北イタコ and VOICEVOX:九州そら). Also runs the extra voices (optional). | LGPL v3, or a separate license from its author. Each voice also has its own terms, which ask for a credit such as "VOICEVOX:ずんだもん". See the [engine and voice terms](https://github.com/VOICEVOX/voicevox_vvm/blob/main/TERMS.txt). |
| [japanese-hubert-base-phoneme-ctc](https://huggingface.co/prj-beatrice/japanese-hubert-base-phoneme-ctc) by prj-beatrice, built on [rinna's Japanese HuBERT](https://huggingface.co/rinna/japanese-hubert-base) and converted by [charsiu-js](https://huggingface.co/mnaoizyyy/charsiu-js-models) | Hears each sound you make in "Say this" (optional download). Its license is in `third_party/hubert/`. | Apache 2.0 |
| [ONNX Runtime Web](https://github.com/microsoft/onnxruntime) 1.31.1, © Microsoft Corporation | Runs that model on your device. Part of it is included as `client/ort.js`. Its license is in `third_party/onnxruntime/`. | MIT |
| [ZXing](https://github.com/zxing/zxing) 3.6.0 and [ZXing Android Embedded](https://github.com/journeyapps/zxing-android-embedded) 4.3.0 | Scan your server's code in the Android app | Apache 2.0 |
| [AndroidX](https://developer.android.com/jetpack/androidx) and the [Kotlin](https://kotlinlang.org) libraries | Parts of the Android app | Apache 2.0 |
| [Gradle Wrapper](https://gradle.org) | Builds the Android app. Included in `mobile/android/gradle/`. | Apache 2.0 |
| [Kotoba-Whisper v2.0](https://huggingface.co/kotoba-tech/kotoba-whisper-v2.0-ggml) | Speech recognition (optional) | Apache 2.0 |
| [whisper.cpp](https://github.com/ggml-org/whisper.cpp) | Runs Kotoba-Whisper (optional) | MIT |

### In the desktop app

The desktop app is built with these. They're downloaded when it's built, and aren't in this repository.

| What | Used for | License |
|---|---|---|
| [Electron](https://github.com/electron/electron) 45.8.3, © Electron contributors and GitHub Inc. | The window, and the Node that runs the server. It's inside the app. | MIT |
| [Chromium](https://www.chromium.org), [Node.js](https://nodejs.org) and the other parts of Electron | Inside Electron. FFmpeg, one of them, is a separate library under LGPL 2.1. | BSD, MIT and others. The full list is in the app, as `LICENSES.chromium.html`. |
| [electron-builder](https://github.com/electron-userland/electron-builder) 26.18.1 | Makes the installers. Only used while building. | MIT |
| [NSIS](https://nsis.sourceforge.io) and the [AppImage runtime](https://github.com/AppImage/type2-runtime) | Start the Windows versions and the AppImage | zlib and MIT |

These licenses all work alongside MPL 2.0. The building tools' own packages use MIT, ISC, BSD, Apache 2.0, BlueOak 1.0.0, 0BSD, Python 2.0, WTFPL or CC0 licenses, and none of them are in the app.

Review times use the FSRS-5 memory model by [Open Spaced Repetition](https://github.com/open-spaced-repetition).

The practice questions are not official JLPT material, and Kakueki isn't connected with the organizations that run the JLPT.

## Contributing

By contributing, you agree to share your code under MPL 2.0 and your content under CC BY-SA 4.0. Only send work you have the right to share, and name the source of anything you didn't make.
