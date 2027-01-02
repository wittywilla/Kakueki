// Every name a story script may use, as plain lists. Scripts can only choose from these, so nothing in a script is ever run or drawn as code.
// docs/STORIES.md describes them. test/story-text.test.js checks that each one can really be drawn or played.
const w = s => s.trim().split(/\s+/);
export const LEVELS = w('NEW N5 N4 N3 N2 N1');
export const FIGURES = w('haru mei mike ken gran jii kid clerk boss mimi kumada penda ponkotsu maimai');
export const MOODS = w('happy eat proud shock angry sad sweat dizzy smug sleepy puzzled plain cry laugh love tired yawn cream');
export const POSES = w('stand walk run crouch sit seiza bow jump floor dogeza kneel ride fly fall lie bed loaf curl stretch');
export const ARMS = w('down hip up wave out hold front cam ear cheek chin head belly back point reach mouth bite pat stop umb low keys cross pray shrug type up-l up-r hold-l hold-r glass-l glass-r glass');
export const WEAR = w('work coat apron yukata scarf blanket overcoat uniform'), HATS = w('sun flat rail news ears');
export const VIEWS = w('wide mid close');
export const BACKGROUNDS = w('room nightroom kitchen office cafe shop station carriage gate street park class library museum clinic stage lift liftopen shrine onsen beach mountain night nightsea snow rain rainy window pane tone focus flash shock speed tabletop platform lostoffice corridor oldline oldlineopen oldcarriage cab lake paving nightfield');
BACKGROUNDS.push(...w('n5longago n5river n5midriver n5sea n5shore n5school n5hall n5ashiyu n5dark n5deep n5tunneltrain n5orchard n5sandtop n5bridge n5hashi n5hilltrain n5snow n5stars n5starstop n5startrain'));
export const TIMES = w('day dawn evening night'), WEATHER = w('none rain snow petals wind'), CUTS = w('cut fade wipe iris');
// Sounds made from recordings in the shared sound library. Loops play in the background, with * noise.
export const RECORDED = w('door-slide door-open door-close knock footsteps running train-pass train-brake thunder phone-buzz phone-ring keyboard paper page-turn stamp-thud dishes pour kettle cloth umbrella-open splash clock-tick camera-shutter whoosh pop boing slide-up slide-down drum-roll rimshot sad-sting record-scratch sparkle thump crash robot-beep applause laugh cat-meow heartbeat');
export const LOOPS = w('rain heavy-rain birds wind waves train-ride crickets cicadas crowd office cafe');
export const SOUNDS = w('door doors beep drop lift coin till tap already good jingle oops leave arrive melody steam sale snooze win near miss pick place pair pass arrived terminus').concat(RECORDED);
export const NOISES = w('none konbini supa platform train evening').concat(LOOPS);
export const CAMERA = w('in out left right up down home shake');
export const WAYS = w('walk run hop slide'), PATHS = w('slide arc drop');
export const HOW = w('talk think shout whisper off phone write');
// Short reactions, with the same names as in the rest of the app (client/react.js).
export const REACTIONS = w('happy hop clap cheer nod love proud laugh relieved tilt encourage thinking surprised worried shy sleepy wave bow');
// The shapes and borders a stamp can have, as in docs/STAMPS.md.
export const STAMP_SHAPES = w('round square soft wavy scallop flower clover hexagon octagon ticket plum shield sun drop'), STAMP_BORDERS = w('double single thick dotted dashed rails beads stars lace none');
// What people are called in scripts, and which figure plays them. A script can add its own with @ cast.
export const WHO = { ハル: 'haru', ミケ: 'mike', メイ: 'mei', 店員: 'clerk', 駅長: 'clerk', 作業員: 'clerk', 部長: 'boss', 店主: 'boss', 担当者: 'boss', 金貸し: 'boss', 男: 'haru', おばあさん: 'gran', 先生: 'gran', 子供: 'kid', ケン: 'ken', 旅行者: 'ken', おじいさん: 'jii', 医者: 'boss', 編集者: 'boss', 美容師: 'mei', 司書: 'mei', 運転手: 'clerk', お巡りさん: 'clerk', 係の人: 'clerk', 係員: 'clerk', ペン田: 'penda', ポンコツ3号: 'ponkotsu', マイマイ: 'maimai', ミミ: 'mimi', くまだ: 'kumada' };
export const PROPS = w(`
  house cupboard flowers dandelion pot potcool box chair key mop clock fridge fridgeopen umbrella broken cake camera tail photo train calendar laptop phone pudding cup onigiri table desk counter futon
  book jug glass bill paper blank club cushion finder split zig hand puff stars spark zzz spiral flash store fork spoon bench tree bike suitcase bag plant tv sign vending washer bed sofa
  aircon kotatsu roomba robot bird crow dog ghost snowman cloud bus car door lift stairs mirror bookshelf microwave rocket statue trash lantern daruma bonsai scales fish ramen rice bento soup
  tea apple ball guitar mic ticket pen medicine thermometer map letter gift trophy shoes hat sock kettle pan knife tofu tomato egg bread icecream watermelon scroll brush teabowl shogi fan
  wallet coin hammer sockblack puddle washing basket papers receipt phonering drips bathtub chopsticks hand1 hand2 hand3 hand4 hand5 lighthouse beacon scissors remote showcase shards petals
  stamp card liftin liftgap notice noticelong noticeone paperball calculator onestar mikan bowl buswin tin wilt cakebox statuenose slip radish checkout dumbbell stopwatch salt treadmill taxi
  van rearmirror alarm alarmring coffee chest devil devilsad devilhold water oldphoto kingcat diagram classphoto resignation track clockfive clockeight oldticket
  pawold pawpage lastpage openbook stampbook sketchbook memo rejected lakemap finger finger2 form formsealed formblank formflat formblankflat formsealedflat namelist trainplan resignback papercup papercuphot inkpad hanko taiyaki taiyakibag mailbag envelopebag tray ruler redpencil lamp ledgers slippers mailslot envelope lowtable stampdesk armchair doorway shutdoor stand stall trainopen trainshut lasttrain lasttrainopen lasttrainwindow traininside traindoors console
  n5page2 n5thinkl n5thinkr n5pad n5fishbook n5books n5lunch n5quiet n5bigplant
  n5page3 n5page3oil n5page4 n5last3 n5last4 n5croquette n5half n5halves n5coins n5rock n5paper n5vest n5vestbig n5vestcat n5pole n5futon n5quilt n5page5old n5page5 n5last5 n5last5b n5atschool n5class n5hands n5board n5boardnear n5page6old n5page6 n5last6 n5pool n5sand n5sandlow n5newgate n5stone n5eyesharu n5eyesmike n5eyesother n5eyesmaimai n5eyesponko n5othercat n5page7old n5page7 n5last7 n5last7b n5page8old n5page8 n5last8 n5last8b n5page9old n5page9 n5last9 n5last9b n5page10old n5page10 n5last10 n5last10b n5last11 n5snailscarf n5page11old n5page11 n5erased n5last11b n5last11c n5heap n5snowdesk n5shovel n5capsnow n5starsign n5house n5houseopen n5waiting n5localfar n5hashisign n5express n5shell n5sandline n5shelltable n5sandmap n5bigtree n5basket n5knote n5notemei n5noteharu n5notestamp n5notekenzo n5towel n5page4old n5page3done n5stall n5oilystamp n5kids n5boat n5farboat n5over n5farover n5box n5boxopen n5eyes
`);
export const HELD = w(`
  box key mop phone umbrella cake camera clock photo pudding onigiri jug bill paper blank book club fork spoon bag suitcase plant lantern daruma bonsai trash bird crow roomba scales robot sign
  fish ramen rice bento soup tea apple ball guitar mic ticket pen medicine thermometer map letter gift trophy shoes hat sock kettle pan knife tofu tomato egg bread icecream watermelon scroll
  brush teabowl shogi fan wallet coin hammer chopsticks sockblack basket papers receipt phonering scissors remote stamp card calculator shards paperball mikan bowl tin wilt cakebox slip radish
  dumbbell stopwatch salt alarm alarmring coffee devil oldphoto classphoto resignation oldticket
  openbook stampbook sketchbook memo form formsealed formblank namelist trainplan resignback papercup papercuphot hanko taiyaki ruler redpencil envelope
  n5pad n5fishbook n5croquette n5half n5coins n5shell n5knote n5shovel
`);
// Limits, so that one file can't slow down everyone who opens it.
export const MAX = { file: 300000, line: 700, stories: 60, scenes: 90, steps: 400, lines: 320, figures: 8, props: 24, asks: 14, cast: 24, words: 300, options: 4, choices: 4, title: 80, text: 200, english: 320, note: 500, wait: 10, problems: 50 };
