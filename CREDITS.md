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

The train recording, the sounds, the map of Japan, the KanjiVG stroke data, the Noto Sans JP font and `client/ort.js` are included. The others aren't in this repository, but may be offered as separate downloads with a release. Each one keeps its own license.

| What | Used for | License |
|---|---|---|
| [Train on the Chūō line](https://commons.wikimedia.org/wiki/File:Sound_of_a_MoHa_201_series_electric_multiple_unit_train_on_the_Ch%C5%AB%C5%8D_Main_Line_(Ochanomizu%E2%80%93Yotsuya),_Tokyo,_Japan_-_20101010.ogg), recorded by Toshinori baba in 2010 | The sound of a moving train, in `client/sounds/`. Three short parts, with no announcements or melodies. | Public domain. Where that isn't possible, the author allows any use, with no conditions. |
| 国土数値情報（行政区域データ）, 2026 edition, by the Ministry of Land, Infrastructure, Transport and Tourism of Japan ([page](https://nlftp.mlit.go.jp/ksj/gml/datalist/KsjTmplt-N03-2026.html)) | The outlines on the map of Japan, in `client/japan-map.js`. We simplified them and moved some islands closer. | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| 地球地図日本 (Global Map Japan), version 2, inland water, by the Geospatial Information Authority of Japan ([page](https://www.gsi.go.jp/kankyochiri/gm_jpn.html)) | The rivers and lakes on the map of Japan, in `client/japan-water.js`. We picked 18 rivers and 14 lakes, joined their pieces and simplified them. | The Authority's [content terms](https://www.gsi.go.jp/kikakuchousei/kikakuchousei40182.html) (PDL 1.0), which allow use under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| [Wiktionary](https://en.wiktionary.org/) contributors | Pitch accents of place names, in `content/places-pitch.txt`. Each names the dictionary that Wiktionary cites. | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) |
| [KanjiVG](https://kanjivg.tagaini.net), © Ulrich Apel | Stroke order in writing practice. Kakueki uses the stroke paths extracted from its files. | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/) |
| [Noto Sans JP](https://fonts.google.com/noto/specimen/Noto+Sans+JP), © 2014-2021 Adobe | Japanese letters on computers that have none. Kakueki includes a smaller copy with the characters it needs, in `client/fonts/`, with its license. | [SIL OFL 1.1](https://openfontlicense.org) |
| [VOICEVOX Engine](https://github.com/VOICEVOX/voicevox_engine) | Made Kakueki's recorded voice (VOICEVOX:四国めたん, VOICEVOX:玄野武宏, VOICEVOX:春日部つむぎ, VOICEVOX:雀松朱司, VOICEVOX:麒ヶ島宗麟, VOICEVOX:東北イタコ, VOICEVOX:九州そら, VOICEVOX:離途, VOICEVOX:剣崎雌雄, VOICEVOX:黒沢冴白, VOICEVOX:白上虎太郎, VOICEVOX:ちび式じい, VOICEVOX:満別花丸, VOICEVOX:中部つるぎ, VOICEVOX:櫻歌ミコ, VOICEVOX:中国うさぎ, VOICEVOX:東北きりたん, VOICEVOX:冥鳴ひまり, VOICEVOX:波音リツ, VOICEVOX:WhiteCUL, VOICEVOX:小夜/SAYO, VOICEVOX:ブイブイ・コバコ, VOICEVOX:東北ずん子 and VOICEVOX:雨晴はう). Also runs the extra voices (optional). | LGPL v3, or a separate license from its author. Each voice also has its own terms, which ask for a credit such as "VOICEVOX:ずんだもん". **The recorded clips stay under each voice's own terms, not CC BY-SA.** [Voices](docs/VOICES.md) lists every voice, its page and what it says. See the [engine and voice terms](https://github.com/VOICEVOX/voicevox_vvm/blob/main/TERMS.txt). |
| [japanese-hubert-base-phoneme-ctc](https://huggingface.co/prj-beatrice/japanese-hubert-base-phoneme-ctc) by prj-beatrice, built on [rinna's Japanese HuBERT](https://huggingface.co/rinna/japanese-hubert-base) and converted by [charsiu-js](https://huggingface.co/mnaoizyyy/charsiu-js-models) | Hears each sound you make in "Say this" (optional download). Its license is in `third_party/hubert/`. | Apache 2.0 |
| [ONNX Runtime Web](https://github.com/microsoft/onnxruntime) 1.31.1, © Microsoft Corporation | Runs that model on your device. Part of it is included as `client/ort.js`. Its license is in `third_party/onnxruntime/`. | MIT |
| [ZXing](https://github.com/zxing/zxing) 3.6.0 and [ZXing Android Embedded](https://github.com/journeyapps/zxing-android-embedded) 4.3.0 | Scan your server's code in the Android app | Apache 2.0 |
| [AndroidX](https://developer.android.com/jetpack/androidx) and the [Kotlin](https://kotlinlang.org) libraries | Parts of the Android app | Apache 2.0 |
| [Gradle Wrapper](https://gradle.org) | Builds the Android app. Included in `mobile/android/gradle/`. | Apache 2.0 |
| [Kotoba-Whisper v2.0](https://huggingface.co/kotoba-tech/kotoba-whisper-v2.0-ggml) | Speech recognition (optional) | Apache 2.0 |
| [whisper.cpp](https://github.com/ggml-org/whisper.cpp) | Runs Kotoba-Whisper (optional) | MIT |

### The recorded voice

The recorded clips aren't under this project's own licenses, and never CC BY-SA. Each one stays under the terms of its voice, and VOICEVOX's. [LICENSE-VOICES.md](LICENSE-VOICES.md) says what to do if you share or reuse them.

<!-- terms: made by scripts/people-docs.js -->
The recordings belong to the makers of each voice. Anybody who gets the file has to follow their terms.

<span lang="ja">録音は、それぞれの声を作った人たちのものです。ファイルをもらった人は、その規約を守らなければなりません。</span>

| Letter | Voice | Page | Read on | What it says |
| --- | --- | --- | --- | --- |
| `H` `S` `B` `U` `C` | VOICEVOX:白上虎太郎, VOICEVOX:黒沢冴白, VOICEVOX:玄野武宏, VOICEVOX:雀松朱司, VOICEVOX:麒ヶ島宗麟 | [Terms](https://virvoxproject.com/guideline/voicevox) | January 1, 2027 | Any use, with a credit. You can share the sound as material if the people who get it have to follow the same terms. No training AI on it. You need permission to sell recordings for other people to broadcast or post. |
| `W` | VOICEVOX:WhiteCUL | [Terms](https://www.whitecul.net/guideline/) | January 1, 2027 | Any use, with a credit. You can share the sound as material if the people who get it have to follow the same terms. No training AI on it. You need permission to sell recordings for other people to broadcast or post. |
| `O` | VOICEVOX:小夜/SAYO | [Terms 1](https://316soramegu.wixsite.com/sayo-official/guideline), [Terms 2](https://316soramegu.wixsite.com/sayo-official/question) | January 1, 2027 | Any use, with a credit. You can share the sound as material if the people who get it have to follow the same terms. |
| `V` | VOICEVOX:ブイブイ・コバコ | [Terms](https://vv-cobaco.com/terms) | January 1, 2027 | Any use, with a credit. You can share the sound as material if the people who get it have to follow the same terms. |
| `M` `D` | VOICEVOX:櫻歌ミコ | [Terms](https://voicevox35miko.studio.site/rule) | January 1, 2027 | Any use, with a credit. You can publish, share or sell works that contain the voice. It doesn't mention a file of nothing but clips. |
| `L` | VOICEVOX:波音リツ | [Terms](https://www.canon-voice.com/terms/) | January 1, 2027 | Any use, and the voice can be passed on. VOICEVOX's terms come first, and they ask for a credit. |
| `n` `G` `P` `A` `Q` `E` `Z` | VOICEVOX:四国めたん, VOICEVOX:東北イタコ, VOICEVOX:九州そら, VOICEVOX:中部つるぎ, VOICEVOX:中国うさぎ, VOICEVOX:東北きりたん, VOICEVOX:東北ずん子 | [Terms 1](https://zunko.jp/con_ongen_kiyaku.html), [Terms 2](https://zunko.jp/guideline.html), [Terms 3](https://zunko.jp/guideline_qa.html) | January 1, 2027 | Any use, with a credit. In an app, the credit can go on a page about the app. Selling the voice by itself isn't allowed. It doesn't say whether recorded clips can be shared as a separate file. |
| `Y` | VOICEVOX:満別花丸 | [Terms](https://100hanamaru.wixsite.com/manbetsu-hanamaru/rule) | January 1, 2027 | Any use, with a credit. Original characters are fine. It doesn't say whether recorded clips can be shared as a separate file. |
| `I` | VOICEVOX:冥鳴ひまり | [Terms](https://www.meimeihimari.com/terms-of-use) | January 1, 2027 | Any use, with a credit. It doesn't say whether recorded clips can be shared as a separate file. |
| `F` | VOICEVOX:雨晴はう | [Terms](https://amehau.com/rules/amehare-hau-rule) | January 1, 2027 | Any use, with a credit. Nothing for adults only. No voice-changer models made from it. It doesn't say whether recorded clips can be shared as a separate file. |
| `K` | VOICEVOX:剣崎雌雄 | [Terms](https://frontier.creatia.cc/fanclubs/413/posts/4507) | January 1, 2027 | Any use, with a credit. It doesn't say whether recorded clips can be shared as a separate file. |
| `J` | VOICEVOX:ちび式じい | [Terms](https://docs.google.com/presentation/d/1AcD8zXkfzKFf2ertHwWRwJuQXjNnijMxhz7AJzEkaI4) | January 1, 2027 | Any use, with a credit. Nothing for adults only. Ask first before training AI on it. It doesn't say whether recorded clips can be shared as a separate file. |
| `R` | VOICEVOX:離途 | [Terms](https://litmus9.com/voicebank/) | January 1, 2027 | Any use, with a credit. No training AI on it. Copies of the site's own content can't be passed on. It doesn't say whether recorded clips can be shared as a separate file. |
| `T` | VOICEVOX:春日部つむぎ | [Terms 1](https://tsumugi-official.studio.site/rule), [Terms 2](https://tsumugi-official.studio.site/rule2) | January 1, 2027 | Any use, with a credit. Apps and games are fine. Passing copies on isn't allowed, and it doesn't say whether that covers recorded clips. |
| All | VOICEVOX | [Terms](https://voicevox.hiroshiba.jp/term/) | January 1, 2027 | Any use, with a credit. If you let other people use the sound, they have to follow the same terms, and the terms of each voice. |
<!-- end terms -->

<!-- sounds: made by scripts/sound-credits.js -->
### Sounds

The sounds in `client/sounds/library/`, checked on the date shown. Each recording was cut to a short part, made softer and brought to the same loudness.

| Sound | Recording | By | License | Checked |
|---|---|---|---|---|
| `page-turn` | [Turning a page](https://commons.wikimedia.org/wiki/File:Turning_a_page.ogg) | planish | [Public domain](https://creativecommons.org/publicdomain/mark/1.0/) | 2027-01-01 |
| `paper` | [Book paper pages assorted](https://commons.wikimedia.org/wiki/File:Book_paper_pages_assorted.ogg) | stephan | [Public domain](https://creativecommons.org/publicdomain/mark/1.0/) | 2027-01-01 |
| `write` | [Pencil scratchings](https://commons.wikimedia.org/wiki/File:Pencil_scratchings.ogg) | gypsygirl | [Public domain](https://creativecommons.org/publicdomain/mark/1.0/) | 2027-01-01 |
| `keyboard` | [Laptop keyboard](https://commons.wikimedia.org/wiki/File:Laptop_keyboard.ogg) | russiandoll | [Public domain](https://creativecommons.org/publicdomain/mark/1.0/) | 2027-01-01 |
| `receipt` | [Atm printer prints statement of account](https://commons.wikimedia.org/wiki/File:Atm_printer_prints_statement_of_account.ogg) | stephan | [Public domain](https://creativecommons.org/publicdomain/mark/1.0/) | 2027-01-01 |
| `plastic-bag` | [Plastic bag](https://commons.wikimedia.org/wiki/File:Plastic_bag.ogg) | soerena | [Public domain](https://creativecommons.org/publicdomain/mark/1.0/) | 2027-01-01 |
| `coin-drop` | [Coin dropped on wooden floor](https://commons.wikimedia.org/wiki/File:Coin_dropped_on_wooden_floor.ogg) | ezwa | [Public domain](https://creativecommons.org/publicdomain/mark/1.0/) | 2027-01-01 |
| `coffee-machine` | [Espresso machine](https://commons.wikimedia.org/wiki/File:Espresso_machine.ogg) | hugh | [Public domain](https://creativecommons.org/publicdomain/mark/1.0/) | 2027-01-01 |
| `printer` | [Inkjet printer on and off](https://commons.wikimedia.org/wiki/File:Inkjet_printer_on_and_off.ogg) | stephan | [Public domain](https://creativecommons.org/publicdomain/mark/1.0/) | 2027-01-01 |
| `washing-machine` | [Washing machine mid program](https://commons.wikimedia.org/wiki/File:Washing_machine_mid_program.ogg) | ezwa | [Public domain](https://creativecommons.org/publicdomain/mark/1.0/) | 2027-01-01 |
| `kitchen-chop` | [Chopping leeks](https://commons.wikimedia.org/wiki/File:Chopping_leeks.ogg) | hugh | [Public domain](https://creativecommons.org/publicdomain/mark/1.0/) | 2027-01-01 |
| `fry` | [Frying fries going in and out of oil](https://commons.wikimedia.org/wiki/File:Frying_fries_going_in_and_out_of_oil.ogg) | ezwa | [Public domain](https://creativecommons.org/publicdomain/mark/1.0/) | 2027-01-01 |
| `pour` | [Pouring iced tea](https://commons.wikimedia.org/wiki/File:Pouring_iced_tea.ogg) | chocoholic | [Public domain](https://creativecommons.org/publicdomain/mark/1.0/) | 2027-01-01 |
| `dishes` | [Cutlery on table](https://commons.wikimedia.org/wiki/File:Cutlery_on_table.ogg) | thore | [Public domain](https://creativecommons.org/publicdomain/mark/1.0/) | 2027-01-01 |
| `water-tap` | [Faucet water into sink](https://commons.wikimedia.org/wiki/File:Faucet_water_into_sink.ogg) | stephan | [Public domain](https://creativecommons.org/publicdomain/mark/1.0/) | 2027-01-01 |
| `splash` | [Bathtub water splashes](https://commons.wikimedia.org/wiki/File:Bathtub_water_splashes.ogg) | gradha | [Public domain](https://creativecommons.org/publicdomain/mark/1.0/) | 2027-01-01 |
| `munch` | [Eating something crunchy 4 (Gravity Sound)](https://commons.wikimedia.org/wiki/File:Eating_something_crunchy_4_%28Gravity_Sound%29.wav) | Gravity Sound | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | 2027-01-01 |
| `knock` | [Knocking on wood or door](https://commons.wikimedia.org/wiki/File:Knocking_on_wood_or_door.ogg) | stephan | [Public domain](https://creativecommons.org/publicdomain/mark/1.0/) | 2027-01-01 |
| `door-slide` | [Sliding door of veranda opening](https://commons.wikimedia.org/wiki/File:Sliding_door_of_veranda_opening.ogg) | ezwa | [Public domain](https://creativecommons.org/publicdomain/mark/1.0/) | 2027-01-01 |
| `door-open` | [Open closet door (Gravity Sound)](https://commons.wikimedia.org/wiki/File:Open_closet_door_%28Gravity_Sound%29.wav) | Gravity Sound | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | 2027-01-01 |
| `door-close` | [Close door (Gravity Sound)](https://commons.wikimedia.org/wiki/File:Close_door_%28Gravity_Sound%29.wav) | Gravity Sound | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | 2027-01-01 |
| `keys` | [Keys shaking (Gravity Sound)](https://commons.wikimedia.org/wiki/File:Keys_shaking_%28Gravity_Sound%29.wav) | Gravity Sound | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | 2027-01-01 |
| `clock-tick` | [Clock ticking](https://commons.wikimedia.org/wiki/File:Clock_ticking.ogg) | natalie | [Public domain](https://creativecommons.org/publicdomain/mark/1.0/) | 2027-01-01 |
| `cloth` | [Hanging laundry](https://commons.wikimedia.org/wiki/File:Hanging_laundry.ogg) | ezwa | [Public domain](https://creativecommons.org/publicdomain/mark/1.0/) | 2027-01-01 |
| `footsteps` | [Walking on small wooden bridge (Gravity Sound)](https://commons.wikimedia.org/wiki/File:Walking_on_small_wooden_bridge_%28Gravity_Sound%29.wav) | Gravity Sound | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | 2027-01-01 |
| `running` | [Run on Gravel (Gravity Sound)](https://commons.wikimedia.org/wiki/File:Run_on_Gravel_%28Gravity_Sound%29.mp3) | Gravity Sound | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | 2027-01-01 |
| `offering` | [Coins dropped in wooden moneybox](https://commons.wikimedia.org/wiki/File:Coins_dropped_in_wooden_moneybox.ogg) | ezwa | [Public domain](https://creativecommons.org/publicdomain/mark/1.0/) | 2027-01-01 |
| `fireworks` | [Fireworks in distance 1](https://commons.wikimedia.org/wiki/File:Fireworks_in_distance_1.ogg) | ezwa | [Public domain](https://creativecommons.org/publicdomain/mark/1.0/) | 2027-01-01 |
| `thunder` | [Storm thunderbolts](https://commons.wikimedia.org/wiki/File:Storm_thunderbolts.ogg) | stephan | [Public domain](https://creativecommons.org/publicdomain/mark/1.0/) | 2027-01-01 |
| `train-pass` | [Train on the Chūō line](https://commons.wikimedia.org/wiki/File:Sound_of_a_MoHa_201_series_electric_multiple_unit_train_on_the_Ch%C5%AB%C5%8D_Main_Line_%28Ochanomizu%E2%80%93Yotsuya%29,_Tokyo,_Japan_-_20101010.ogg) | Toshinori baba | [Public domain](https://creativecommons.org/publicdomain/mark/1.0/) | 2027-01-01 |
| `train-brake` | [Train on the Chūō line](https://commons.wikimedia.org/wiki/File:Sound_of_a_MoHa_201_series_electric_multiple_unit_train_on_the_Ch%C5%AB%C5%8D_Main_Line_%28Ochanomizu%E2%80%93Yotsuya%29,_Tokyo,_Japan_-_20101010.ogg) | Toshinori baba | [Public domain](https://creativecommons.org/publicdomain/mark/1.0/) | 2027-01-01 |
| `purr` | [Purring cat bertie](https://commons.wikimedia.org/wiki/File:Purring_cat_bertie.ogg) | jim_mowatt | [Public domain](https://creativecommons.org/publicdomain/mark/1.0/) | 2027-01-01 |
| `laugh` | [Laughter](https://commons.wikimedia.org/wiki/File:Laughter.ogg) | ezwa | [Public domain](https://creativecommons.org/publicdomain/mark/1.0/) | 2027-01-01 |
| `applause` | [Applause i](https://commons.wikimedia.org/wiki/File:Applause_i.ogg) | thore | [Public domain](https://creativecommons.org/publicdomain/mark/1.0/) | 2027-01-01 |
| `trash-burn` | [Leaf crunch (Gravity Sound)](https://commons.wikimedia.org/wiki/File:Leaf_crunch_%28Gravity_Sound%29.wav) | Gravity Sound | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | 2027-01-01 |
| `trash-can` | [Can hits 2 (Gravity Sound)](https://commons.wikimedia.org/wiki/File:Can_hits_2_%28Gravity_Sound%29.wav) | Gravity Sound | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | 2027-01-01 |
| `trash-bottle` | [Placing glass object on tile (Gravity Sound)](https://commons.wikimedia.org/wiki/File:Placing_glass_object_on_tile_%28Gravity_Sound%29.wav) | Gravity Sound | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | 2027-01-01 |
| `trash-plastic` | [Plastic object clattering](https://commons.wikimedia.org/wiki/File:Plastic_object_clattering.ogg) | natalie | [Public domain](https://creativecommons.org/publicdomain/mark/1.0/) | 2027-01-01 |
| `trash-paper` | [Food wrapper crumpling](https://commons.wikimedia.org/wiki/File:Food_wrapper_crumpling.ogg) | stilgar | [Public domain](https://creativecommons.org/publicdomain/mark/1.0/) | 2027-01-01 |
| `trash-bag` | [Plastic bag](https://commons.wikimedia.org/wiki/File:Plastic_bag.ogg) | soerena | [Public domain](https://creativecommons.org/publicdomain/mark/1.0/) | 2027-01-01 |
| `trash-lid` | [Knock on bin (Gravity Sound)](https://commons.wikimedia.org/wiki/File:Knock_on_bin_%28Gravity_Sound%29.wav) | Gravity Sound | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | 2027-01-01 |
| `rinse` | [Washing hands in sink](https://commons.wikimedia.org/wiki/File:Washing_hands_in_sink.ogg) | jim_mowatt | [Public domain](https://creativecommons.org/publicdomain/mark/1.0/) | 2027-01-01 |
| `crush` | [Crunch (Gravity Sound)](https://commons.wikimedia.org/wiki/File:Crunch_%28Gravity_Sound%29.wav) | Gravity Sound | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | 2027-01-01 |
| `label-peel` | [Sticky tape](https://commons.wikimedia.org/wiki/File:Sticky_tape.ogg) | stephan | [Public domain](https://creativecommons.org/publicdomain/mark/1.0/) | 2027-01-01 |
| `box` | [Opening a box of chocolates](https://commons.wikimedia.org/wiki/File:Opening_a_box_of_chocolates.ogg) | ezwa | [Public domain](https://creativecommons.org/publicdomain/mark/1.0/) | 2027-01-01 |
| `thump` | [Dull thud](https://commons.wikimedia.org/wiki/File:Dull_thud.ogg) | gregoryweir | [Public domain](https://creativecommons.org/publicdomain/mark/1.0/) | 2027-01-01 |
| `crash` | [Pots and pans hits 1 (Gravity Sound)](https://commons.wikimedia.org/wiki/File:Pots_and_pans_hits_1_%28Gravity_Sound%29.wav) | Gravity Sound | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | 2027-01-01 |
| `squeak` | [Rubber squeaking](https://commons.wikimedia.org/wiki/File:Rubber_squeaking.ogg) | stephan | [Public domain](https://creativecommons.org/publicdomain/mark/1.0/) | 2027-01-01 |
| `rattle` | [Babys rattle](https://commons.wikimedia.org/wiki/File:Babys_rattle.ogg) | ezwa | [Public domain](https://creativecommons.org/publicdomain/mark/1.0/) | 2027-01-01 |
| `clack` | [Hollow stick hit (Gravity Sound)](https://commons.wikimedia.org/wiki/File:Hollow_stick_hit_%28Gravity_Sound%29.wav) | Gravity Sound | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | 2027-01-01 |
| `wood-tap` | [Hollow log (Gravity Sound)](https://commons.wikimedia.org/wiki/File:Hollow_log_%28Gravity_Sound%29.wav) | Gravity Sound | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | 2027-01-01 |
| `gong` | [Gong or bell vibrant (short)](https://commons.wikimedia.org/wiki/File:Gong_or_bell_vibrant_%28short%29.ogg) | stephan | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) | 2027-01-01 |
| `rain` | [Rain (1)](https://commons.wikimedia.org/wiki/File:Rain_%281%29.ogg) | ezwa | [Public domain](https://creativecommons.org/publicdomain/mark/1.0/) | 2027-01-01 |
| `heavy-rain` | [Rain against the window](https://commons.wikimedia.org/wiki/File:Rain_against_the_window.ogg) | cori | [Public domain](https://creativecommons.org/publicdomain/mark/1.0/) | 2027-01-01 |
| `birds` | [Birds singing in garden](https://commons.wikimedia.org/wiki/File:Birds_singing_in_garden.ogg) | ezwa | [Public domain](https://creativecommons.org/publicdomain/mark/1.0/) | 2027-01-01 |
| `wind` | [Wind in forest (Gravity Sound)](https://commons.wikimedia.org/wiki/File:Wind_in_forest_%28Gravity_Sound%29.wav) | Gravity Sound | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | 2027-01-01 |
| `waves` | [On a pebble beach](https://commons.wikimedia.org/wiki/File:On_a_pebble_beach.ogg) | earthcalling | [Public domain](https://creativecommons.org/publicdomain/mark/1.0/) | 2027-01-01 |
| `stream` | [Shallow small river with stony riverbed](https://commons.wikimedia.org/wiki/File:Shallow_small_river_with_stony_riverbed.ogg) | stephan | [Public domain](https://creativecommons.org/publicdomain/mark/1.0/) | 2027-01-01 |
| `crickets` | [Country night noise](https://commons.wikimedia.org/wiki/File:Country_night_noise.ogg) | hc | [Public domain](https://creativecommons.org/publicdomain/mark/1.0/) | 2027-01-01 |
| `cicadas` | [Cicada 20200619](https://commons.wikimedia.org/wiki/File:Cicada_20200619.wav) | Shyamal | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) | 2027-01-01 |
| `crowd` | [Shopping mall less crowded](https://commons.wikimedia.org/wiki/File:Shopping_mall_less_crowded.ogg) | natalie | [Public domain](https://creativecommons.org/publicdomain/mark/1.0/) | 2027-01-01 |
| `office` | [Typing medium speed](https://commons.wikimedia.org/wiki/File:Typing_medium_speed.ogg) | teto_yasha | [Public domain](https://creativecommons.org/publicdomain/mark/1.0/) | 2027-01-01 |
| `cafe` | [Restaurant ambience](https://commons.wikimedia.org/wiki/File:Restaurant_ambience.ogg) | stephan | [Public domain](https://creativecommons.org/publicdomain/mark/1.0/) | 2027-01-01 |
| `kitchen` | [Frying fries going in and out of oil](https://commons.wikimedia.org/wiki/File:Frying_fries_going_in_and_out_of_oil.ogg) | ezwa | [Public domain](https://creativecommons.org/publicdomain/mark/1.0/) | 2027-01-01 |
| `festival` | [Shopping mall less crowded](https://commons.wikimedia.org/wiki/File:Shopping_mall_less_crowded.ogg) | natalie | [Public domain](https://creativecommons.org/publicdomain/mark/1.0/) | 2027-01-01 |
| `bus-ride` | [WWS CityBusMANSG220engine](https://commons.wikimedia.org/wiki/File:WWS_CityBusMANSG220engine.ogg) | Work With Sounds / Technical Museum of Slovenia | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | 2027-01-01 |
| `cabin` | [Sound in air plane 1](https://commons.wikimedia.org/wiki/File:Sound_in_air_plane_1.ogg) | ezwa | [Public domain](https://creativecommons.org/publicdomain/mark/1.0/) | 2027-01-01 |
| `train-ride` | [Train on the Chūō line](https://commons.wikimedia.org/wiki/File:Sound_of_a_MoHa_201_series_electric_multiple_unit_train_on_the_Ch%C5%AB%C5%8D_Main_Line_%28Ochanomizu%E2%80%93Yotsuya%29,_Tokyo,_Japan_-_20101010.ogg) | Toshinori baba | [Public domain](https://creativecommons.org/publicdomain/mark/1.0/) | 2027-01-01 |

The other 98 were made for Kakueki from plain tones, in `scripts/sound-kit.js`, and are [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). They don't copy any real station, shop, game or brand: `ui-tap`, `ui-back`, `ui-open`, `ui-close`, `switch-on`, `switch-off`, `pick-up`, `put-down`, `snap`, `stamp-thud`, `stamp-gold`, `camera-shutter`, `right`, `nearly`, `try-again`, `streak`, `finished`, `unlocked`, `points`, `sparkle`, `time-soon`, `time-up`, `door-konbini`, `door-auto`, `register`, `scan`, `basket`, `machine-button`, `machine-done`, `vending`, `microwave`, `lift-ding`, `kettle`, `water-drops`, `slurp`, `bath-bucket`, `doorbell`, `phone-ring`, `phone-buzz`, `clock-strike`, `umbrella-open`, `school-bell`, `crossing`, `crosswalk`, `temple-bell`, `shrine-bell`, `clap-twice`, `taiko`, `festival-flute`, `wind-chime`, `bamboo`, `bus-go`, `bus-door`, `bus-button`, `tram-bell`, `bike-bell`, `car-pass`, `plane`, `cabin-ding`, `ferry-horn`, `train-toy`, `char-hello`, `char-happy`, `char-surprised`, `char-puzzled`, `char-giggle`, `char-aww`, `char-sleepy`, `char-nod`, `robot-beep`, `cat-meow`, `heartbeat`, `stomach-growl`, `wing-flaps`, `pop`, `boing`, `whoosh`, `slide-up`, `slide-down`, `drum-roll`, `rimshot`, `sad-sting`, `record-scratch`, `spin`, `whistle`, `cricket`, `koto`, `shamisen`, `lullaby`, `lullaby-new`, `lullaby-end`, `piano-tune`, `piano-end`, `piano-note`, `flute`, `music-box`, `ding`, `tune-platform`.
<!-- end of sounds -->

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
