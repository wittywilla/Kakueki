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
BACKGROUNDS.push(...w('n1lineday n1lineopen n1linedusk n1nightoffice n1linewax n1linewane n1moonwindow n1village n1villagelight n1front n1fronthalf n1tophouse n1lowlake n1bellbank n1fogbank n1fog n1bankmoon n1lowstation n1lowhouse n1moonhouse n1moonstation n1redtrain n1redshut n1redwindow n1shed n1graveyard'));
BACKGROUNDS.push(...w('xn2stop xn2branch xn2hill xn2coast xn2arcade xn2meeting xn2lakebed xn2dam xn2lake xn2lakenight xn2town xn2square xn2cellar xn2callsplit')); // the new N2 series
BACKGROUNDS.push(...w('n5longago n5river n5midriver'));
export const TIMES = w('day dawn evening night'), WEATHER = w('none rain snow petals wind'), CUTS = w('cut fade wipe iris');
// Sounds made from recordings in the shared sound library. Loops play in the background, with * noise.
export const RECORDED = w('door-slide door-open door-close knock footsteps running train-pass train-brake thunder phone-buzz phone-ring keyboard paper page-turn stamp-thud dishes pour kettle cloth umbrella-open splash clock-tick camera-shutter whoosh pop boing slide-up slide-down drum-roll rimshot sad-sting record-scratch sparkle thump crash robot-beep applause laugh cat-meow heartbeat snap pick-up put-down write stamp-gold points plastic-bag coin-drop machine-button vending coffee-machine printer lift-ding register scan receipt door-auto doorbell keys clock-strike switch-on switch-off slurp munch fry water-tap water-drops bath-bucket school-bell crossing crosswalk temple-bell shrine-bell clap-twice offering taiko festival-flute fireworks wind-chime bamboo bike-bell car-pass plane cabin-ding ferry-horn train-toy char-hello char-happy char-surprised char-puzzled char-giggle char-aww char-sleepy char-nod purr box label-peel spin rattle whistle clack wood-tap squeak cricket koto shamisen flute music-box ding');
RECORDED.push(...w('bus-go bus-door tram-bell kitchen-chop gong trash-can trash-bag trash-paper washing-machine microwave')); // the new N2 series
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
  x0counter x0counterback x0crate x0cratebits x0stool x0stoolbits x0steps x0stepsquilt x0stepswonky x0rule x0rulefold x0saw x0coins x0coinhill x0tower x0closed x0cushions x0undercloth x0stepstall x0ball x0spill x0cap x0kittencap x0twobowls x0onebowl
  x0apple x0slices x0slice x0mound x0sprout x0sprouthat x0flood x0sapling x0appletree x0appletreeone x0can x0glove x0hatflat x0puddingcup x0sproutdry x0canbow
  x0wallred x0hidered x0chamred x0wallblue x0hideblue x0chamblue x0wallyellow x0hideyellow x0chamyellow x0wallgreen x0hidegreen x0chamgreen x0wallwhite x0hidewhite x0chamwhite x0wallblack x0hideblack x0chamblack x0wallpink x0hidepink x0champink x0wallorange x0hideorange x0chamorange x0chameyes x0wallredeyes x0chamgray x0chamrainbow x0dark x0darkglow x0flashlight x0teacup
  x0stallback x0stall x0noren x0noodles x0emptybowl x0hotnoodles x0strangebowl x0ice x0oilcan
  x0elephantsit x0elephantsitglad x0elephantsitsleep x0elephant x0elephantglad x0elephantsad x0elephantout x0elephantsleep x0elephantears x0mouse x0mouseglad x0mousecross x0mousesleep x0mouseout x0bench x0benchbent x0benchbroken x0smallbench x0bigbench x0stick x0log x0elephantlog x0mousestick x0shadowbig x0shadowsmall x0cloth x0giraffelegs x0sea x0bag x0bagtail x0bagpeek x0birdhouse
  x0lampon x0lampoff x0vendon x0vendoff x0blanket x0star x0dima x0dimb x0dimc
  x0cherry x0clockmidnight x0clockmorning x0clocknoon x0redface x0fallpark x0winterpark x0elephantshade x0mousealarm x0redtree x0baretree x0seed x0petalhat x0firework x0potato x0potatobit x0feather x0birdbscarf x0scarfbirds
  x0wire x0birda x0birdaglad x0birdashy x0birdaup x0birdaround x0birdaroundshy x0birdaroundsleep x0birdb x0birdbglad x0birdbshy x0birdbup x0birdbround x0birdbroundshy x0birdbroundsleep
  x0kitten x0kittenglad x0kittensad x0kittensleep x0kittenpeek x0kittentail x0plate x0fishplate x0duck x0duckb x0kittenduck x0bush
  n3redumbrella n3redheld n3shoe n3rackone n3rack n3racksign n3racksignone n3signdown n3sign n3handle
  n3notes n3mikan n3mikanbag n3case n3casemikan n3futons n3spill
  n3ringing n3number n3phonetable
  n2formview n2formflat n2formcorner n2maze n2record n2recordbig n2button n2jacket n2jacketok n2drawer n2light n2shoe n2tenshoes n2sole n2label n2feetmei n2feetjii n2shoebag n2mixed n2slotwall n2bush n2madeshoe n2redshoe n2blueshoe
  n5page2 n5thinkl n5thinkr n5pad n5fishbook n5books n5lunch n5quiet n5bigplant
  n5page3 n5page3oil n5page4 n5last3 n5last4 n5croquette n5half n5halves n5coins n5rock n5paper n5stall n5oilystamp n5kids n5boat n5farboat n5over n5farover n5box n5boxopen n5eyes
  n4seven n4resume n4marks n4poster n4wet n4paint n4stripes n4radio
  n1oldmap n1wobbly n1staffonly n1flask n1busstop n1sheet n1stroke n1cross n1pawsheet n1sheetflat n1redline n1roster n1rulerback n1framedown n1flour n1railflour n1railpaws n1nightshot n1moonbook n1crewlist n1ledgergap n1ledgerfixed n1stain n1sumiko n1halves n1fishstall n1message n1kuri n1card n1stoplog n1loanform n1receiver n1sill n1lantern n1lanternname n1rednote n1moonred n1lostsign n1crate n1crateopen n1childnote n1finds n1stone n1jar n1quilt n1schoolphoto n1photoback n1photocorner n1recorder n1consent n1consentflat n1rulerchip n1boxlabel n1clock013 n1boxes n1grave n1frameback n1notes n1notenew
`);
PROPS.push(...w('xn2goat xn2goatr xn2goatface xn2sealed xn2sealedbit xn2order xn2plate xn2request xn2rules xn2hay xn2lunch xn2fence xn2bento xn2bagenv xn2fridge xn2van xn2ballotbox xn2vote xn2votes xn2tally xn2tally15 xn2croquette xn2tofu xn2fish xn2hairwax xn2alarm xn2posters xn2housea xn2houseb xn2dry xn2siren xn2glow xn2step xn2contract xn2contractm xn2buswall xn2flag xn2broom xn2busopen xn2busshut xn2stoppole xn2speech xn2tel xn2telring xn2tel4 xn2tel4ring xn2handset xn2handset4 xn2duck xn2cooker xn2kettle xn2tune')); // the new N2 series
export const HELD = w(`
  box key mop phone umbrella cake camera clock photo pudding onigiri jug bill paper blank book club fork spoon bag suitcase plant lantern daruma bonsai trash bird crow roomba scales robot sign
  fish ramen rice bento soup tea apple ball guitar mic ticket pen medicine thermometer map letter gift trophy shoes hat sock kettle pan knife tofu tomato egg bread icecream watermelon scroll
  brush teabowl shogi fan wallet coin hammer chopsticks sockblack basket papers receipt phonering scissors remote stamp card calculator shards paperball mikan bowl tin wilt cakebox slip radish
  dumbbell stopwatch salt alarm alarmring coffee devil oldphoto classphoto resignation oldticket
  openbook stampbook sketchbook memo form formsealed formblank namelist trainplan resignback papercup papercuphot hanko taiyaki ruler redpencil envelope
  x0mikan x0scarf x0folded x0foldquilt
  x0crate x0stool x0rulefold x0saw x0cap x0apple x0slice x0can x0glove x0flashlight x0teacup x0noodles x0emptybowl x0hotnoodles x0strangebowl x0ice x0oilcan x0bag x0bagtail x0bagpeek x0potato x0blanket
  n3redumbrella n3redheld n3sign n3mikan n3mikanbag n3number
  n2formview n2record n2jacket n2jacketok n2label n2shoebag
  n5pad n5fishbook n5croquette n5half n5coins
  n4resume n4radio n4paint
  n1oldmap n1staffonly n1flask n1stone n1jar n1schoolphoto n1photoback n1flour n1nightshot n1crewlist n1loanform n1receiver n1lantern
`);
HELD.push(...w('xn2sealed xn2sealedbit xn2order xn2bagenv xn2croquette xn2tofu xn2fish xn2hairwax xn2alarm xn2dry xn2contract xn2contractm xn2flag xn2broom xn2speech xn2handset xn2handset4 xn2duck')); // the new N2 series
// Limits, so that one file can't slow down everyone who opens it.
export const MAX = { file: 300000, line: 700, stories: 60, scenes: 90, steps: 400, lines: 320, figures: 8, props: 24, asks: 14, cast: 24, words: 300, options: 4, choices: 4, title: 80, text: 200, english: 320, note: 500, wait: 10, problems: 50 };
