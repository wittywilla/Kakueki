# Sounds

Every effect in Kakueki is played by its name, from `client/sound.js`:

```js
sfx('door-konbini');          // once
cue('right');                 // for lessons: stays quiet while someone is speaking
ambience('rain');             // in the background, until ambience(null)
prepare(['scan', 'receipt']); // fetches them early, so the first one isn't late
```

The names are in `client/sound-list.js`. A name that isn't there is silent.

- **Don't play sound any other way.** Everything goes through a ceiling in `client/sound.js`, so nothing can be loud. A test checks this.
- Nothing plays before the first touch, over a voice at full strength, or after someone leaves the page.
- Show everything important as well. Many people play with the sound off.

## Adding or changing a sound

1. Use a recording only if it's public domain, CC0, CC BY 4.0 or CC BY-SA 4.0, and the person who shared it made it. NonCommercial, NoDerivatives and "royalty free" terms don't fit. Don't use real station melodies, shop chimes, or anything from a game or film.
2. Add its name to a group in `scripts/sound-cuts.js`, and the part to use to `CUTS`. To make one from tones instead, add it to `scripts/sound-kit.js`.
3. Run `node scripts/sounds.js ORIGINALS`, with the folder of downloads and its `records.json`. It needs ffmpeg. It cuts, softens and levels everything, and never plays anything.
4. Run `node scripts/sound-credits.js`, then `npm test`.
5. Run `node test/sounds/check.mjs chrome`, then `firefox` and `webkit`. It writes down what each browser would play, and compares it with the file, in silence.
6. Run `node scripts/listen-page.js listen.html` and open the page to hear them, one at a time.
