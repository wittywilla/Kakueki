// What's in the sound library, and which part of each recording is used. Anything in GROUPS but not in CUTS is made by sound-kit.js.
export const GROUPS = {
  Interface: 'ui-tap ui-back ui-open ui-close switch-on switch-off pick-up put-down snap page-turn paper write stamp-thud stamp-gold camera-shutter keyboard',
  Feedback: 'right nearly try-again streak finished unlocked points sparkle time-soon time-up',
  'Shops and machines': 'door-konbini door-auto register scan receipt plastic-bag basket coin-drop machine-button machine-done vending coffee-machine microwave printer washing-machine lift-ding',
  'Kitchen and water': 'kitchen-chop fry pour kettle dishes water-tap water-drops splash slurp munch bath-bucket',
  Home: 'doorbell knock door-slide door-open door-close keys phone-ring phone-buzz clock-tick clock-strike cloth umbrella-open',
  'Town, school and shrine': 'school-bell crossing crosswalk footsteps running temple-bell shrine-bell clap-twice offering taiko festival-flute fireworks wind-chime bamboo thunder',
  Vehicles: 'bus-go bus-door bus-button tram-bell bike-bell car-pass plane cabin-ding ferry-horn train-pass train-brake train-toy',
  Characters: 'char-hello char-happy char-surprised char-puzzled char-giggle char-aww char-sleepy char-nod robot-beep cat-meow purr heartbeat laugh applause stomach-growl wing-flaps',
  'Trash and objects': 'trash-burn trash-can trash-bottle trash-plastic trash-paper trash-bag trash-lid rinse crush label-peel box',
  'Comedy and play': 'pop boing whoosh slide-up slide-down drum-roll rimshot sad-sting record-scratch thump crash squeak spin rattle whistle clack wood-tap cricket',
  Music: 'koto shamisen lullaby lullaby-new lullaby-end piano-tune piano-end piano-note flute music-box gong ding tune-platform',
  Background: 'rain heavy-rain birds wind waves stream crickets cicadas crowd office cafe kitchen festival bus-ride cabin train-ride',
};
// Heard so often that each play is a little higher or lower.
export const VARY = new Set('ui-tap ui-back pick-up put-down snap page-turn paper write keyboard stamp-thud scan basket machine-button coin-drop plastic-bag kitchen-chop dishes munch knock footsteps running clap-twice trash-burn trash-can trash-bottle trash-plastic trash-paper trash-bag trash-lid crush box pop thump clack wood-tap squeak char-hello char-happy char-surprised char-puzzled char-giggle char-aww char-nod points'.split(' '));
// Quieter than the rest, in dB: small things that happen all the time, and sharp things that could startle.
export const QUIET = Object.fromEntries(Object.entries({ '-4': 'ui-tap ui-back ui-open ui-close switch-on switch-off pick-up put-down write keyboard page-turn paper clock-tick cricket', '-3': 'crash thunder fireworks whistle record-scratch knock applause laugh crossing phone-ring clap-twice rimshot trash-can trash-bottle squeak machine-done ferry-horn plane drum-roll dishes' }).flatMap(([db, names]) => names.split(' ').map(n => [n, +db])));
// at, secs: which part. parts: several. low, high: what's above and below is taken out, in Hz. in, out: seconds to fade.
export const CUTS = {
  'page-turn': { at: 1.14, secs: 1.45, low: 3800 }, paper: { at: 13.28, secs: 1.1, low: 5500 }, write: { at: 43.15, secs: .6 }, keyboard: { at: 13.55, secs: 1.3 },
  'plastic-bag': { at: 10.55, secs: .95, low: 5000 }, 'trash-bag': { as: 'plastic-bag', at: 14.15, secs: 1.5, low: 5000 }, 'coin-drop': { at: .84, secs: .7, low: 2000 }, 'coffee-machine': { at: 3, secs: 2.4, in: .2, out: .5, low: 4500 }, 'washing-machine': { at: 3, secs: 2.6, in: .3, out: .6 },
  printer: { at: 3.86, secs: 2.1, low: 4500, out: .2 }, receipt: { at: 32.66, secs: .9, low: 4500, in: .02, out: .15 }, 'kitchen-chop': { parts: [[30.32, .22], [31.6, .24], [32.22, .28]] }, fry: { at: 3, secs: 2.4, in: .15, out: .6, low: 5500 }, pour: { at: 1.24, secs: 1.9, low: 3600, out: .2 },
  dishes: { parts: [[.84, .42], [2.86, .5]], low: 5000 }, 'water-tap': { at: .5, secs: 2.1, in: .1, out: .4, low: 3400 }, splash: { at: 25, secs: 1.15, low: 5500, out: .2 }, munch: { at: .28, secs: .8, low: 5500 }, knock: { at: .45, secs: .6 },
  keys: { at: .32, secs: 1.35, low: 3200, out: .2 }, 'clock-tick': { at: 7.05, secs: 2.3 }, cloth: { at: 39, secs: 1.15, low: 5500, out: .15 }, footsteps: { at: 17.12, secs: 1.45, low: 5000 }, running: { at: .08, secs: 1.9, low: 5000, out: .15 },
  thunder: { at: 34.85, secs: 2.8, low: 2500, in: .12, out: .9 }, fireworks: { at: 8.27, secs: 1.3, low: 3000, in: .02, out: .5 }, purr: { at: .8, secs: 2.2, in: .15, out: .5 }, laugh: { at: 2.92, secs: .95, low: 4500, in: .02, out: .12 }, applause: { at: 3, secs: 2.6, low: 4500, in: .3, out: .9 },
  'trash-burn': { at: .28, secs: .6, low: 4500, out: .1 }, 'trash-can': { at: .16, secs: .85, low: 4000, out: .2 }, 'trash-bottle': { at: .18, secs: .95, low: 4500, out: .2 }, 'trash-plastic': { at: .34, secs: .85, low: 4500, out: .1 }, 'trash-paper': { at: 6.7, secs: .9, in: .02, out: .2 }, 'trash-lid': { at: .08, secs: .35 },
  rinse: { at: 1.62, secs: 1.8, low: 3600, in: .1, out: .4 }, crush: { at: .12, secs: .65, low: 4500, out: .1 },
  'label-peel': { at: .12, secs: .8, low: 4000, out: .1 }, box: { at: 14.4, secs: 1.1, low: 4500, out: .15 }, thump: { at: 0, secs: .39 }, crash: { at: .34, secs: .85, low: 3500, out: .25 }, squeak: { at: 3.76, secs: .6, low: 3500, in: .03, out: .1 }, rattle: { at: .3, secs: 1.3, low: 4500, in: .02, out: .2 },
  clack: { at: .38, secs: .3 }, 'wood-tap': { at: .44, secs: .3 }, gong: { at: .26, secs: 3, in: .012, out: 1.2, low: 3500 }, offering: { at: .86, secs: 1.3, low: 4000, out: .15 },
  rain: { at: 17.2, secs: 11.2, low: 4500 }, 'heavy-rain': { at: 68.2, secs: 11.2, low: 4500 }, birds: { at: 18, secs: 11.2, low: 4800 }, wind: { at: 37.6, secs: 11.2, low: 3000 }, waves: { at: 5.6, secs: 13.2, low: 3500 }, stream: { at: 5.4, secs: 11.2, low: 4500 }, crickets: { at: 18.6, secs: 11.2, low: 5500 }, cicadas: { at: 48, secs: 11.2, low: 3800 },
  // People can be heard, but not what they say.
  crowd: { at: 17.6, secs: 11.2, low: 1400 }, cafe: { at: 16, secs: 11.2, low: 1100 }, festival: { as: 'crowd', at: 15, secs: 13.2, low: 1400 },
  office: { at: 20.2, secs: 11.2, low: 4000 }, kitchen: { as: 'fry', at: 20.15, secs: 8.7, low: 4000 }, 'bus-ride': { at: 11, secs: 11.2, low: 1500 }, cabin: { at: .6, secs: 11.2, low: 2000 },
  'train-pass': { own: 'client/sounds/depart.mp3', at: 2, secs: 3.6, in: .8, out: 1.6, low: 3500 }, 'train-brake': { own: 'client/sounds/stop.mp3', at: 4, secs: 3, in: .3, out: 1, low: 3500 }, 'train-ride': { own: 'client/sounds/ride.mp3', at: .1, secs: 12, low: 3000 },
  'door-slide': { at: .3, secs: 1.3, low: 5000 }, 'door-open': { at: .2, secs: 1.45 }, 'door-close': { at: .4, secs: .75 },
};
