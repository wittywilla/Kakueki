# Around Japan: places, map and sources

This is for developers and anyone adding places. Learners can read [Around Japan](GUIDE.md#around-japan).

| File | What it is |
|---|---|
| `content/places.txt` | Every place, with its clues |
| `content/places-pitch.txt` | Pitch accents, each with its dictionary |
| `server/places.js` | Reads both files, and says which line is wrong |
| `client/geo.js`, `geo-play.js`, `geo-ask.js`, `geo-lines.js` | The page, the games, the questions, and the spoken lines |
| `client/japan-map.js` | The map's outlines, made by `scripts/japan-map.js`. Don't edit it by hand |
| `client/japan-sheet.js`, `japan-water.js`, `japan-art.js`, `japan.css` | The projection, the rivers and lakes, the drawing, and the colors |

## Adding a place

```
@ id | type | name | reading | English | prefectures | longitude,latitude | extra
- easy Japanese | Japanese | English | source
~ a note about an unusual reading
```

- **type** is `region`, `pref`, `city`, `sea`, `strait`, `bay`, `river`, `lake`, `mountain`, `plain`, `island`, `peninsula` or `climate`.
- **prefectures** are official numbers, 1 to 47, separated by commas, or `all`.
- **extra** can be `capital=<id>` on a prefecture, `capital` on its capital, `draw=<name>` for a shape in `japan-water.js`, `range` for a mountain range, `big` for Honshu, or `quiet` for a name that's never asked about.
- Every kanji needs a reading. Clues go from hard to easy, never say the place's own name, and name a source from the list below. A prefecture has four.
- No brands, no real mascots, and nothing that laughs at anyone.

Places are ordinary course items with ids like `pl:aomori`, so they're saved and come back for review like words. They don't belong to a stop, and don't count toward a JLPT level.

## Levels and Japanese only

- `LEVEL` in `client/geo-lines.js` sets what each level gets: languages, round length, number of choices and clues, kinds of question, and how long a route is. `ASKED` holds the wording of every kind of question, once per level. A new kind of question needs all six.
- Words on the page go through `W(en, ja)` or `say(en, ja)` in `client/geo-ask.js`. Always give both, with a reading for every kanji, so **Japanese only** has nothing left in English.
- The facts about a place have an easy and a natural Japanese version, not one per level.
- Every place has a page at `#/places/<id>`, such as `#/places/aomori`.

## The map

The outlines come from <ruby>国土数値情報<rt>こくどすうちじょうほう</rt></ruby>（<ruby>行政区域<rt>ぎょうせいくいき</rt></ruby>データ）, 2026 edition, by the Ministry of Land, Infrastructure, Transport and Tourism of Japan, under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The [ministry's page](https://nlftp.mlit.go.jp/ksj/gml/datalist/KsjTmplt-N03-2026.html) was read on January 1, 2027. We simplified the outlines and moved two groups of islands closer. The ministry didn't make or approve this map.

The rivers and lakes come from <ruby>地球地図日本<rt>ちきゅうちずにほん</rt></ruby> (Global Map Japan), version 2, by the Geospatial Information Authority of Japan. Its [page](https://www.gsi.go.jp/kankyochiri/gm_jpn.html) says the Authority's [content terms](https://www.gsi.go.jp/kikakuchousei/kikakuchousei40182.html) apply. Those are the Public Data License 1.0, whose [text](https://www.digital.go.jp/resources/open_data/public_data_license_v1.0) allows use under CC BY 4.0. All three pages were read on January 1, 2027. The Authority didn't make or approve this map. Most pieces of river in the data have no name, so `scripts/japan-water.js` follows the water from spring to sea through places each river is known to pass. A test checks that every river stays inside its own prefectures and reaches the sea. The ministry's own river data (W05) is for non-commercial use only, so we don't use it.

To make it again, unpack both downloads in folders of their own, and run:

```bash
node --max-old-space-size=6000 scripts/japan-map.js <ministry folder> client/japan-map.js
node scripts/japan-water.js <folder with riverl_jpn and inwatera_jpn> client/japan-water.js
```

**Disputed places.** The map follows the ministry's data, and the games stay away from the subject.

- The data counts the Northern Territories as part of Hokkaido, so they have Hokkaido's color. They have no label and no question.
- Takeshima and the Senkaku Islands are smaller than the limit for drawing any island, so they aren't drawn.
- <ruby>日本海<rt>にほんかい</rt></ruby> is called that, its official name in Japan, where another fact needs it. It's never a question.

## Sources

Checked on January 1, 2027. "Page read" means the page or table itself was opened. "Search summary only" means the fact was seen in search results that cite the page, which is weaker, so open those first when you update this list. Where there's no link, the exact page wasn't noted.

| Key | For | Where | How |
|---|---|---|---|
| `unesco` | World Heritage sites, from the Agency for Cultural Affairs' list | <https://www.bunka.go.jp/seisaku/bunkazai/shokai/sekai_isan/ichiran/index.html> | Page read |
| `meti` | National traditional crafts. The list at KOGEI JAPAN, and its page for most of them | <https://kogeijapan.com/locale/ja_JP/> | Page read |
| `bunka` | National treasures and special sites | <https://online.bunka.go.jp/> | Search summary only |
| `bunka-folk` | Important intangible folk properties | <https://ja.wikipedia.org/wiki/%E9%87%8D%E8%A6%81%E7%84%A1%E5%BD%A2%E6%B0%91%E4%BF%97%E6%96%87%E5%8C%96%E8%B2%A1> | Page read |
| `bunka-nature` | Natural monuments and places of beauty | <https://online.bunka.go.jp/> | Search summary only |
| `bunka-town` | Preserved districts of old buildings | <https://www.bunka.go.jp/seisaku/bunkazai/shokai/hozonchiku/> | Search summary only |
| `maff-fruit` | Fruit harvests, 2025 | <https://www.e-stat.go.jp/stat-search/files?page=1&layout=datalist&lid=000001498229> | Page read |
| `maff-fruit2` | Citrus, olives and mangoes, 2023, the newest there is | <https://www.e-stat.go.jp/stat-search/files?page=1&layout=datalist&lid=000001478927> | Page read |
| `maff-veg` | Vegetable harvests, 2025 | <https://www.e-stat.go.jp/stat-search/files?page=1&layout=datalist&lid=000001498449> | Page read |
| `maff-rice` | Rice, 2026 | <https://www.e-stat.go.jp/stat-search/file-download?statInfId=000040463687&fileKind=0> | Page read |
| `maff-milk` | Milk, 2025 | <https://www.e-stat.go.jp/stat-search/file-download?statInfId=000040477606&fileKind=0> | Page read |
| `maff-bean` | Peanuts, 2025 | <https://www.e-stat.go.jp/stat-search/file-download?statInfId=000040469079&fileKind=0> | Page read |
| `maff-sweet` | Sweet potatoes, 2025 | <https://www.e-stat.go.jp/stat-search/file-download?statInfId=000040469082&fileKind=0> | Page read |
| `maff-cane` | Sugar cane, 2025 | <https://www.e-stat.go.jp/stat-search/file-download?statInfId=000040495187&fileKind=0> | Page read |
| `maff-igusa` | Rush grass for tatami, 2026. "Nearly all" is from another ministry page | <https://www.maff.go.jp/j/tokei/kouhyou/tokutei_sakumotu/pdf/syukaku_igusa_26.pdf> | Page read |
| `maff-fish` | Fish and shellfish farming, 2025 | <https://www.e-stat.go.jp/stat-search/files/data?sinfid=000040447691&ext=xls> | Page read |
| `maff-gias` | Agricultural heritage | <https://www.maff.go.jp/j/nousin/kantai/giahs_3_122.html> | Search summary only |
| `maff-area` | Farming on the plains | The ministry's Tohoku office, and a Niigata Prefecture document | Search summary only |
| `maff-food` | Local dishes by prefecture | <https://www.maff.go.jp/j/keikaku/syokubunka/k_ryouri/search_menu/area/index.html> | Page read |
| `maff-noodles` | Japan's noodles | <https://www.maff.go.jp/j/pr/aff/1611/n_search.html> | Search summary only |
| `wanko` | Wanko soba. Only travel sites were found | Travel sites | Search summary only |
| `stat-pop` | Population, 2025 census, first counts | <https://www.stat.go.jp/data/kokusei/2025/kekka/pdf/outline.pdf> | Page read |
| `meti-industry` | Manufacturing, 2023 figures | Aichi Prefecture's pages | Search summary only |
| `rinya` | Share of forest, 2022 | <https://www.rinya.maff.go.jp/j/keikaku/genkyou/r4/1.html> | Page read |
| `pearl` | Pearl farming in Ago Bay | Mie Prefecture and the Fisheries Agency | Search summary only |
| `awaai` | Awa indigo | Tokushima Prefecture and the land ministry | Search summary only |
| `gsi-area` | Areas, October 2025 | <https://www.gsi.go.jp/KOKUJYOHO/MENCHO/backnumber/GSI-menseki20251001.pdf> | Page read |
| `gsi-lake` | Lakes: the same survey, and depths | <https://www.gsi.go.jp/kankyochiri/koshouchousa-list.html> | Page read |
| `gsi-peak` | The highest point of each prefecture | <https://www.gsi.go.jp/KOKUJYOHO/MOUNTAIN/todofuken.pdf> | Page read |
| `gsi-isles` | Number of islands | <https://www.gsi.go.jp/common/000247634.pdf> | Page read |
| `gsi-ends` | The ends of Honshu and Kyushu | <https://yamaguchi-tourism.jp/spot/detail_18749.html> | Search summary only |
| `map` | Where it is, from the map itself, with the points checked against the survey's place finder. Everyday geography | The map, and the survey's place finder | Page read |
| `mlit-river` | Lengths and basins of rivers | <https://www.mlit.go.jp/river/toukei_chousa/kasen/jiten/toukei/birn88p.html> | Page read |
| `mlit-air` | Flights at Narita | The airport's own statistics | Search summary only |
| `jma-climate` | The climate of each part of Japan | <https://www.data.jma.go.jp/cpd/j_climate/hokkaido/main.html> | Page read |
| `jma-rain` | No clear rainy season in Hokkaido | <https://www.data.jma.go.jp/cpd/j_climate/hokkaido/main.html> | Page read |
| `jma-snow` | Snow depth | <https://www.nippon.com/ja/features/h00357/> | Search summary only |
| `jma-temp` | Winter in Naha | <https://www.data.jma.go.jp/stats/etrn/> | Page read |
| `jma-record` | The coldest day | <https://www.data.jma.go.jp/stats/etrn/view/rankall.php> | Page read |
| `jma-ice` | Sea ice | <https://www.data.jma.go.jp/kaiyou/db/seaice/archive/c_1/okhotsk_yearly/2024_2025/okhotsk_yearly.html> | Search summary only |
| `jma-tide` | Tides in the Ariake Sea | <https://www.data.jma.go.jp/fukuoka/chosa/files/harerun0082.pdf> | Search summary only |
| `jma-volcano` | Active volcanoes | <https://www.bousai.go.jp/kohou/kouhoubousai/h20/05/volcano.html> | Search summary only |
| `env-park` | National parks | <https://www.env.go.jp/park/setonaikai/intro/> | Page read |
| `env-onsen` | Hot springs | <https://www.pref.oita.jp/uploaded/attachment/2190213.pdf> | Search summary only |
| `env-toki` | The crested ibis | <https://www.env.go.jp/nature/kisho/hogozoushoku/toki.html> | Search summary only |
| `jaxa` | Space centers | <https://www.jaxa.jp/projects/pr/brochure/files/centers02.pdf> | Search summary only |
| `bridge` | The great bridges | <https://www.mlit.go.jp/policy/shingikai/content/001705757.pdf> | Search summary only |
| `tunnel` | The Seikan Tunnel | <https://www.jrhokkaido.co.jp/network/seikan/02.html> | Search summary only |
| `dam` | Kurobe Dam | <https://www.nippon.com/ja/guide-to-japan/gu011018/> | Search summary only |
| `suruga` | Suruga Bay | <https://www.pref.shizuoka.jp/machizukuri/kowan/1040846/1025741.html> | Search summary only |
| `plain` | The largest plains. No official ranking was found | <https://hugkum.sho.jp/261590> | Search summary only |
| `ou` | The Ou Mountains. No official ranking was found | <https://en.wikipedia.org/wiki/Ōu_Mountains> | Search summary only |
| `kii` | The largest peninsula. No official ranking was found | <https://skywardplus.jal.co.jp/hanto/kii/> | Search summary only |
| `sankei` | The three views of Japan | <https://www.nippon.com/ja/guide-to-japan/gu900004/> | Search summary only |
| `sendai` | The Star Festival | <https://www.mlit.go.jp/tagengo-db/en/R3-00002.html> | Search summary only |
| `takasaki` | Daruma dolls | A Takasaki City document | Search summary only |
| `kusatsu` | Kusatsu hot spring | <https://www.nippon.com/ja/guide-to-japan/gu005002/> | Search summary only |
| `tokyo` | Edo, and Izu Oshima | <https://www.archives.go.jp/exhibition/digital/henbou/contents/02.html> | Search summary only |
| `kyoto` | The old capital | <https://serai.jp/hobby/1090104> | Search summary only |
| `kanazawa` | Gold leaf | A JAIST paper, and the government's public relations site | Search summary only |
| `sabae` | Glasses | A Sabae City overview | Search summary only |
| `dino` | Dinosaurs | <https://online.bunka.go.jp/db/heritages/detail/440666> | Search summary only |
| `ise` | Ise Shrine | <https://www.isejingu.or.jp/about/> | Page read |
| `dogo` | Dogo hot spring | The land ministry's Shikoku office | Search summary only |
| `dejima` | Dejima | <https://www.ndl.go.jp/nichiran/s1/s1_2.html> | Search summary only |
| `olympic` | The 1998 Winter Olympics | <https://www.joc.or.jp/english/historyjapan/nagano1998.html> | Search summary only |
| `expo` | The 2025 World Expo | <https://www.meti.go.jp/policy/exhibition/index.html> | Search summary only |
| `balloon` | The balloon festival | <https://www.nta.co.jp/media/tripa/articles/YlW4b> | Search summary only |
| `awaodori` | Awa Odori | A land ministry document | Search summary only |
| `naruto` | The whirlpools | <https://www.mlit.go.jp/tagengo-db/common/001540657.docx> | Search summary only |
| `city` | Hakodate, Hamamatsu, Onomichi and Sasebo, from their own or the tourism agency's pages | <https://www.mlit.go.jp/tagengo-db/R1-02722.html> | Search summary only |

**Worth checking every year**, because first place could change: sweet potatoes in Kagoshima, and oysters in Hiroshima after a poor 2025. Rice in Niigata, cucumbers in Miyazaki and watermelons in Kumamoto are close races, so those clues don't claim first place.

Names, readings and the points on the map were checked against the [Gazetteer of Japan](https://www.gsi.go.jp/common/000238259.pdf) and the survey's place finder. <ruby>桜島<rt>さくらじま</rt></ruby>, <ruby>奄美大島<rt>あまみおおしま</rt></ruby> and <ruby>仙台平野<rt>せんだいへいや</rt></ruby> weren't found there. The notes on kanji are from general knowledge.

## Pitch accents

Only names with a dictionary behind them have an accent, as cited by [English Wiktionary](https://en.wiktionary.org/) (CC BY-SA 4.0). The rest still have to be checked by ear.

No native speaker has looked over any of this yet.
