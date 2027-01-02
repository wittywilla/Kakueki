// Every name a story script may use, as plain lists. Scripts can only choose from these, so nothing in a script is ever run or drawn as code.
// docs/STORIES.md describes them. test/story-text.test.js checks that each one can really be drawn or played.
const w = s => s.trim().split(/\s+/);
export const LEVELS = w('NEW N5 N4 N3 N2 N1');
import { PEOPLE, ANIMALS, NEW_WEAR, NEW_HATS } from './anime-people.js';
export const FIGURES = w('haru mei mike ken gran jii kid clerk attendant boss mimi kumada penda ponkotsu maimai shoe').concat(Object.keys(PEOPLE), Object.keys(ANIMALS));
export const MOODS = w('happy eat proud shock angry sad sweat dizzy smug sleepy puzzled plain cry laugh love tired yawn cream');
export const POSES = w('stand walk run crouch sit seiza bow jump floor dogeza kneel ride fly fall lie bed loaf curl stretch');
export const ARMS = w('down hip up wave out hold front cam ear cheek chin head belly back point reach mouth bite pat stop umb low keys cross pray shrug type up-l up-r hold-l hold-r glass-l glass-r glass');
export const WEAR = w('work coat apron yukata scarf blanket overcoat uniform').concat(NEW_WEAR), HATS = w('sun flat rail news ears').concat(NEW_HATS);
export const VIEWS = w('wide mid close');
export const BACKGROUNDS = w('room nightroom kitchen office cafe shop station carriage gate street park class library museum clinic stage lift liftopen shrine onsen beach mountain night nightsea snow rain rainy window pane tone focus flash shock speed tabletop platform lostoffice corridor oldline oldlineopen oldcarriage cab lake paving nightfield n4store');
BACKGROUNDS.push(...w('n5longago n5river n5midriver'));
export const TIMES = w('day dawn evening night'), WEATHER = w('none rain snow petals wind'), CUTS = w('cut fade wipe iris');
// Sounds made from recordings in the shared sound library. Loops play in the background, with * noise.
export const RECORDED = w('door-slide door-open door-close knock footsteps running train-pass train-brake thunder phone-buzz phone-ring keyboard paper page-turn stamp-thud dishes pour kettle cloth umbrella-open splash clock-tick camera-shutter whoosh pop boing slide-up slide-down drum-roll rimshot sad-sting record-scratch sparkle thump crash robot-beep applause laugh cat-meow heartbeat snap pick-up put-down write stamp-gold points plastic-bag coin-drop machine-button vending coffee-machine printer lift-ding register scan receipt door-auto doorbell keys clock-strike switch-on switch-off slurp munch fry water-tap water-drops bath-bucket school-bell crossing crosswalk temple-bell shrine-bell clap-twice offering taiko festival-flute fireworks wind-chime bamboo bike-bell car-pass plane cabin-ding ferry-horn train-toy char-hello char-happy char-surprised char-puzzled char-giggle char-aww char-sleepy char-nod purr box label-peel spin rattle whistle clack wood-tap squeak cricket koto shamisen flute music-box ding');
RECORDED.push(...w('lullaby lullaby-new lullaby-end')); // the N3 series' song
export const LOOPS = w('rain heavy-rain birds wind waves train-ride crickets cicadas crowd office cafe stream kitchen festival bus-ride cabin');
export const SOUNDS = w('door doors beep drop lift coin till tap already good jingle oops leave arrive melody steam sale snooze win near miss pick place pair pass arrived terminus').concat(RECORDED);
export const NOISES = w('none konbini supa platform train evening home hall reading motor').concat(LOOPS);
export const CAMERA = w('in out left right up down home shake');
export const WAYS = w('walk run hop slide'), PATHS = w('slide arc drop');
export const HOW = w('talk think shout whisper off phone write');
// Short reactions, with the same names as in the rest of the app (client/react.js).
export const REACTIONS = w('happy hop clap cheer nod love proud laugh relieved tilt encourage thinking surprised worried shy sleepy wave bow');
// The shapes and borders a stamp can have, as in docs/STAMPS.md.
export const STAMP_SHAPES = w('round square soft wavy scallop flower clover hexagon octagon ticket plum shield sun drop'), STAMP_BORDERS = w('double single thick dotted dashed rails beads stars lace none');
// What people are called in scripts, and which figure plays them. A script can add its own with @ cast.
export const WHO = { ハル: 'haru', ミケ: 'mike', メイ: 'mei', 店員: 'attendant', 駅長: 'clerk', 作業員: 'attendant', 部長: 'boss', 店主: 'boss', 担当者: 'boss', 金貸し: 'boss', 男: 'haru', おばあさん: 'gran', 先生: 'gran', 子供: 'kid', ケン: 'ken', 旅行者: 'ken', おじいさん: 'jii', 医者: 'boss', 編集者: 'boss', 美容師: 'mei', 司書: 'mei', 運転手: 'clerk', お巡りさん: 'clerk', 係の人: 'clerk', 係員: 'attendant', ペン田: 'penda', ポンコツ3号: 'ponkotsu', マイマイ: 'maimai', ミミ: 'mimi', くまだ: 'kumada' };
export const PROPS = w(`
  house cupboard flowers dandelion pot potcool box chair key mop clock fridge fridgeopen umbrella broken cake camera tail photo train calendar laptop phone pudding cup onigiri table desk counter futon
  book jug glass bill paper blank club cushion finder split zig hand puff stars spark zzz spiral flash store fork spoon bench tree bike suitcase bag plant tv sign vending washer bed sofa
  aircon kotatsu roomba robot bird crow dog ghost snowman cloud bus car door lift stairs mirror bookshelf microwave rocket statue trash lantern daruma bonsai scales fish ramen rice bento soup
  tea apple ball guitar mic ticket pen medicine thermometer map letter gift trophy shoes hat sock kettle pan knife tofu tomato egg bread icecream watermelon scroll brush teabowl shogi fan
  wallet coin hammer sockblack puddle washing basket papers receipt phonering drips bathtub chopsticks hand1 hand2 hand3 hand4 hand5 lighthouse beacon scissors remote showcase shards petals
  stamp card liftin liftgap notice noticelong noticeone paperball calculator onestar mikan bowl buswin tin wilt cakebox statuenose slip radish checkout dumbbell stopwatch salt treadmill taxi
  van rearmirror alarm alarmring coffee chest devil devilsad devilhold water oldphoto kingcat diagram classphoto resignation track clockfive clockeight oldticket
  pawold pawpage lastpage openbook stampbook sketchbook memo rejected lakemap finger finger2 form formsealed formblank formflat formblankflat formsealedflat namelist trainplan resignback papercup papercuphot inkpad hanko taiyaki taiyakibag mailbag envelopebag tray ruler redpencil lamp ledgers slippers mailslot envelope lowtable stampdesk armchair doorway shutdoor stand stall trainopen trainshut lasttrain lasttrainopen lasttrainwindow traininside traindoors console
  x0news x0newssnow x0newslap x0quilt x0quiltsnow x0folded x0mikan x0peel x0snowcat x0moon x0scarf x0scarfon x0foldquilt
  n3redumbrella n3redheld n3shoe n3rackone n3rack n3racksign n3racksignone n3signdown n3sign n3handle
  n3notes n3mikan n3mikanbag n3case n3casemikan n3futons n3spill
  n3ringing n3number n3phonetable
  n2formview n2formflat n2formcorner n2maze n2record n2recordbig n2button n2jacket n2jacketok n2drawer n2light n2shoe n2tenshoes n2sole n2label n2feetmei n2feetjii n2shoebag n2mixed n2slotwall n2bush n2madeshoe n2redshoe n2blueshoe
  n5page2 n5thinkl n5thinkr n5pad n5fishbook n5books n5lunch n5quiet n5bigplant
  n5page3 n5page3oil n5page4 n5last3 n5last4 n5croquette n5half n5halves n5coins n5rock n5paper n5stall n5oilystamp n5kids n5boat n5farboat n5over n5farover n5box n5boxopen n5eyes
  n4seven n4resume n4marks n4poster n4wet n4paint n4stripes n4radio
`);
export const HELD = w(`
  box key mop phone umbrella cake camera clock photo pudding onigiri jug bill paper blank book club fork spoon bag suitcase plant lantern daruma bonsai trash bird crow roomba scales robot sign
  fish ramen rice bento soup tea apple ball guitar mic ticket pen medicine thermometer map letter gift trophy shoes hat sock kettle pan knife tofu tomato egg bread icecream watermelon scroll
  brush teabowl shogi fan wallet coin hammer chopsticks sockblack basket papers receipt phonering scissors remote stamp card calculator shards paperball mikan bowl tin wilt cakebox slip radish
  dumbbell stopwatch salt alarm alarmring coffee devil oldphoto classphoto resignation oldticket
  openbook stampbook sketchbook memo form formsealed formblank namelist trainplan resignback papercup papercuphot hanko taiyaki ruler redpencil envelope
  x0mikan x0scarf x0folded x0foldquilt
  n3redumbrella n3redheld n3sign n3mikan n3mikanbag n3number
  n2formview n2record n2jacket n2jacketok n2label n2shoebag
  n5pad n5fishbook n5croquette n5half n5coins
  n4resume n4radio n4paint
`);
// Made for the easy N5 series (anime-sets-new-n5b.js).
PROPS.push(...w(`xn5bshutyellow xn5bopenyellow xn5bshutblue xn5bopenblue xn5bshutblack xn5bopenblack xn5bshutgreen xn5bopengreen xn5bshutpink xn5bopenpink xn5bshutclear xn5bopenclear xn5bshutstripe xn5bopenstripe xn5bshutpurple xn5bopenpurple xn5bshutred xn5bopenred xn5bshutorange xn5bopenorange xn5bshutwhite xn5bopenwhite xn5bshutsmall xn5bopensmall xn5bshutthread xn5bopenthread xn5bstand1 xn5bstand2 xn5bstand6 xn5bstand7 xn5bstand8 xn5bstand9 xn5bstand10 xn5bstand0 xn5bstandgive xn5bthread xn5bname xn5bhandle xn5bnameume xn5binsidesun xn5binsidecat xn5bglasses xn5bflask xn5bpaws xn5bflower xn5bwetflower xn5bsignmon xn5bsigntue xn5bsignwed xn5bsignthu xn5bsignfri xn5bsignsat xn5bsignsun xn5bdrawing xn5bpad xn5bchair xn5bplate xn5brod xn5bscissors xn5bclock xn5bhair xn5blonghair xn5blineend xn5bbandage xn5bpigeon xn5bletter xn5bletterfront xn5bletterback xn5bmigir xn5bmigil xn5bhidarir xn5bhidaril xn5btree xn5bbigtree xn5bpaint xn5bbrush xn5bpaintgreen xn5bbrushgreen xn5bpaintyellow xn5bbrushyellow xn5bdrawnletter xn5bmap xn5bmapdown xn5bpinkprint xn5bpot xn5bbrokenpot xn5bjarred xn5bjarorange xn5bjaryellow xn5bjargreen xn5bjarblue xn5bjarsky xn5bjarpurple xn5bjarpink xn5bjarbrown xn5bjarwhite xn5bjarblack xn5bjargray xn5bjarempty xn5bpersimmon xn5bpersimmontree xn5bwave xn5bbulboff xn5bbulbon xn5bpostoff xn5bposton xn5bfootprints xn5bgoatphoto xn5bblank xn5bsheet xn5blongtable xn5bnigiri10 xn5bnigiri9 xn5bnigiri3 xn5bnigiri1 xn5bnoplate xn5bleaf xn5broll xn5btimer xn5btowels xn5bfamilyphoto xn5bfuton xn5bbrokenred xn5btub xn5bbucket xn5bshelldoor xn5bshelldooropen xn5binvite xn5bshellbig xn5bletters xn5bmailbox xn5bpole xn5bstrawhat xn5bhatinside xn5bmomoletter xn5bcloudpic xn5bbeardtip xn5bheights`));
HELD.push(...w(`xn5bshutyellow xn5bopenyellow xn5bshutblue xn5bopenblue xn5bshutblack xn5bopenblack xn5bshutgreen xn5bopengreen xn5bshutpink xn5bopenpink xn5bshutclear xn5bopenclear xn5bshutstripe xn5bopenstripe xn5bshutpurple xn5bopenpurple xn5bshutred xn5bopenred xn5bshutorange xn5bopenorange xn5bshutwhite xn5bopenwhite xn5bshutsmall xn5bopensmall xn5bshutthread xn5bopenthread xn5bthread xn5bflask xn5bflower xn5bdrawing xn5bpad xn5bchair xn5bplate xn5brod xn5bscissors xn5bclock xn5bletter xn5bbrush xn5bbrushgreen xn5bbrushyellow xn5bjarred xn5bjarorange xn5bjaryellow xn5bjargreen xn5bjarblue xn5bjarsky xn5bjarpurple xn5bjarpink xn5bjarbrown xn5bjarwhite xn5bjarblack xn5bjargray xn5bjarempty xn5bbulboff xn5bbulbon xn5bgoatphoto xn5bleaf xn5broll xn5bbrokenred xn5bbucket xn5bcloudpic`));
BACKGROUNDS.push(...w(`xn5bcorner xn5bcornerwet xn5bcornerlate xn5bfront xn5bfrontnight xn5batmuseum xn5batbarber xn5batmarket xn5batclinic xn5batbath xn5batbank xn5btwo xn5brow xn5bdoorplain xn5bdoorred xn5bdoorblue xn5bdooryellow xn5bdoorgreen xn5bdoorhands xn5bflaghouse xn5bcrossing xn5bcolors xn5bcolorsfull xn5bcolorfront xn5bredstreet xn5bsnow xn5bundersea xn5bdarkalley xn5byellowwindow xn5bhall xn5bhallused xn5bhallopen xn5bdining xn5bquietroom xn5bnextdoor xn5bshellroom xn5bmomoroom xn5bsnowfront`));
// Limits, so that one file can't slow down everyone who opens it.
export const MAX = { file: 300000, line: 700, stories: 60, scenes: 90, steps: 400, lines: 320, figures: 8, props: 24, asks: 14, cast: 24, words: 300, options: 4, choices: 4, title: 80, text: 200, english: 320, note: 500, wait: 10, problems: 50 };
