# Colour trains

You hear a colour and catch the right train. The newcomer level is a short, easy game. N5 to N1 add words, shades and longer lines. This page is for anyone who changes it.

| File | What's in it |
|---|---|
| `client/colour-data.js` | Every word, line, expression and shade, and how a round is put together |
| `client/colour-eye.js` | How different two colours look, also with colour blindness |
| `client/colour-game.js`, `client/colours.css` | The screens |
| `test/colours.test.js` | Readings, shades that are too alike, and playing by name alone |

## Shades that can be told apart

Every pair of trains in a round is measured with CIEDE2000, where about 1 is the smallest difference people notice. The minimum is **20** with ordinary sight and **11** with full protanopia, deuteranopia and tritanopia, simulated as in Machado, Oliveira and Fernandes (2009). The two numbers are our own choice, not a standard. They hold for the shades as written: old screens and night modes can bring them closer.

Two trains never meet by chance if one word could fit both, such as 水色 and 薄い青. That's the last part of each entry in `PAINT`.

Nobody needs to see colour. Names can go on the signs, in English or Japanese, and screen readers always hear them.

## Traditional colours

Shades vary from book to book, so the app says "about this colour". Ours start from the JIS values below. Some are moved a little so they can be told apart. Checked on 1 January 2027.

| Name | Ours | [JIS common colour names](https://ja.wikipedia.org/wiki/JIS慣用色名), as listed on Wikipedia | Where the name comes from |
|---|---|---|---|
| 抹茶色 | `#B3B872` | 2GY 7.5/4, `#BDBF92` | Powdered green tea. Read from the word itself: we found no page that explains it |
| 桜色 | `#FBD6E2` | 10RP 9/2.5, `#FFDBED` | [Cherry petals](https://ja.wikipedia.org/wiki/桜色) |
| 藍色 | `#274A78` | 2PB 3/5, `#2E4B71` | [The indigo plant](https://ja.wikipedia.org/wiki/藍色) |
| 朱色 | `#EB5A3C` | 6R 5.5/14, `#ED514E` | [A pigment first made from cinnabar](https://ja.wikipedia.org/wiki/朱色) |
| 山吹色 | `#F8A80A` | 10YR 7.5/13, `#FFA500` | [Yamabuki flowers](https://ja.wikipedia.org/wiki/ヤマブキ) |
| 藤色 | `#A9A4DC` | 10PB 6.5/6.5, `#A09BD8` | [Wisteria flowers](https://ja.wikipedia.org/wiki/藤色) |
| 茜色 | `#A32A3A` | 4R 3.5/11, `#A0283A` | [Madder root](https://ja.wikipedia.org/wiki/茜色) |
| 群青色 | `#414FA3` | 7.5PB 3.5/11, `#414FA3` | [A pigment first made from azurite](https://ja.wikipedia.org/wiki/群青色) |
| 臙脂色 | `#9E2C44` | 4R 4/11, `#AE3846` | [An old red dye from China](https://ja.wikipedia.org/wiki/えんじ色) |
| 鶯色 | `#7A7A42` | 1GY 4.5/3.5, `#71714A` | [The Japanese bush warbler](https://ja.wikipedia.org/wiki/鶯色) |
| 小豆色 | `#94594F` | 8R 4.5/4.5, `#946259` | [Azuki beans](https://ja.wikipedia.org/wiki/小豆色) |

We couldn't read the JIS standard itself, only the list of it.

## Expressions and 青

Meanings were checked in the dictionaries on [Kotobank](https://kotobank.jp/): 赤の他人, 白い目で見る, 黄色い声, 隣の芝生は青い, 目の黒いうち, 腹黒い, 紅一点, 青二才, 白羽の矢が立つ, 朱に交われば赤くなる and 青天の霹靂. The explanation of 真っ赤な嘘 comes from a [language column](https://hugkum.sho.jp/782327).

Kotobank had no page under these exact words, so they rest on general knowledge: 顔が青い, 頭の中が真っ白になる, 黒山の人だかり.

Green things called 青, including traffic lights: [Kuruma News](https://kuruma-news.jp/post/362801).

No native speaker has checked any of this.
