# People for stories

Every anime, manga and story can use these people. They work in every pose, mood and arm position, from any side and at any size, in color and in black and white. They're all original designs.

![Everybody, with their names](images/people.webp)

There are three ways to get somebody:

1. **Use a ready-made person.** Write their name.
2. **Use an animal.** They talk, and wear clothes like anybody else.
3. **Build your own** from parts, in the script.

## Ready-made people

```
@ cast 空[そら] sora Y Sora
```

The name you give somebody in a story can be anything. The voice can't: each ready-made person has one voice, so they always sound the same.

<!-- people: made by scripts/people-docs.js -->
| Name | Age | Looks | Voice |
| --- | --- | --- | --- |
| `sora` | child | brown hair, fluffy | `Y` |
| `hina` | child | black hair, twintails | `M` |
| `kai` | child | black hair, crop | `Y` |
| `momo` | child | dark hair, bangs, glasses | `E` |
| `noa` | child | dark hair, curly | `F` |
| `riku` | teen | black hair, spiky | `H` |
| `akari` | teen | chestnut hair, ponytail | `V` |
| `yuzu` | teen | black hair, bob, glasses | `E` |
| `minato` | teen | dark hair, mop | `A` |
| `leo` | teen | dark hair, afro | `Y` |
| `nagisa` | adult | black hair, long | `I` |
| `takumi` | adult | dark hair, side, glasses | `S` |
| `shiori` | adult | dark hair, low bun, glasses | `L` |
| `daichi` | adult | black hair, crop, stubble | `K` |
| `emi` | adult | ginger hair, pixie | `O` |
| `hayato` | adult | blond hair, undercut | `H` |
| `aisha` | adult | teal headscarf | `Z` |
| `nur` | adult | pink headscarf, glasses | `W` |
| `kofi` | adult | black hair, crop, goatee | `R` |
| `amara` | adult | black hair, braids | `D` |
| `priya` | adult | black hair, braid | `Q` |
| `mateo` | adult | dark hair, curly, beard | `S` |
| `ingrid` | adult | blond hair, bun | `L` |
| `hikaru` | adult | black hair, topknot, uses a wheelchair | `A` |
| `tsubasa` | adult | brown hair, short, uses a wheelchair | `B` |
| `mio` | adult | brown hair, side ponytail, hearing aids | `W` |
| `ren` | adult | black hair, slick, hearing aids | `U` |
| `kanade` | adult | dark hair, wavy, dark glasses, white cane | `I` |
| `goro` | adult | black hair, short | `R` |
| `botan` | adult | chestnut hair, bob | `V` |
| `jun` | adult | dark hair, locs | `A` |
| `satsuki` | adult | purple hair, bangs | `n` |
| `umeko` | older | white hair, bun, glasses | `G` |
| `fumi` | older | gray hair, pixie, walks with a cane | `D` |
| `yone` | older | silver hair, curly | `Q` |
| `genzo` | older | bald, long beard, walks with a cane | `J` |
| `shigeru` | older | gray hair, thinning, glasses, hearing aids | `C` |
| `samuel` | older | white hair, crop, glasses, beard | `J` |
| `tomoe` | older | silver hair, long | `G` |
| `isamu` | older | gray hair, slick, moustache | `K` |
<!-- end people -->

## Animals and a robot

<!-- animals: made by scripts/people-docs.js -->
| Name | What it is | Voice |
| --- | --- | --- |
| `kitsu` | Fox | `L` |
| `ponta` | Tanuki | `R` |
| `shibao` | Dog | `B` |
| `haiiro` | Cat | `I` |
| `haiiroold` | Cat | `I` |
| `yagi` | Goat | `J` |
| `penny` | Penguin | `M` |
| `kuro` | Crow | `U` |
| `kero` | Frog | `Y` |
| `harika` | Hedgehog | `E` |
| `hoshiro` | Owl | `D` |
| `mame` | Small household robot | `F` |
<!-- end animals -->

`mame` is small, about as high as Mike. There's also `shoe`, a red left sneaker that talks. It hops instead of walking, its laces are its arms, and it can have any voice. Keep the one you pick.

## Build your own

Put an `@ person` line before the cast. Then use the name like any other.

```
@ person yui hair=bob,brown skin=3 looks=feminine top=sweater,green legs=skirt,navy shoes=white
@ cast 結衣[ゆい] yui O Yui
```

`hair=`, `skin=` and `looks=` are needed. Everything else has a sensible default. A top or a hairstyle takes up to two colors, with commas: `top=jacket,red,white` is a red jacket over white.

<!-- parts: made by scripts/people-docs.js -->
| Part | What it can be |
| --- | --- |
| `animal=` | `rabbit` `cat` `dog` `fox` `tanuki` `goat` `penguin` `crow` `frog` `hedgehog` `owl`<br>Then a comma and a color: `white` `cream` `gray` `charcoal` `black` `brown` `golden` `orange` `blue` `green`. Use it in place of `hair=` and `skin=`. |
| `accent=` | `ears` `tail` `paws`<br>Then a comma and a clothes color. Only for animals. |
| `hair=` | `short` `crop` `bald` `thinning` `side` `spiky` `fluffy` `curly` `afro` `pixie` `mop` `slick` `bob` `bangs` `long` `wavy` `ponytail` `sideponytail` `twintails` `bun` `topknot` `lowbun` `braid` `braids` `locs` `undercut` `scarf`<br>Then a comma and a color: `black` `dark` `brown` `chestnut` `ginger` `blond` `gray` `silver` `white` `pink` `blue` `green` `purple`. A `scarf` takes a clothes color. |
| `skin=` | 1 (lightest) to 7 (darkest) |
| `looks=` | `feminine` `masculine` `either` |
| `age=` | `small` `child` `teen` `adult` `older` |
| `body=` | `slim` `medium` `broad` `round` |
| `height=` | `short` `medium` `tall` |
| `top=` | `tee` `polo` `shirt` `blouse` `sweater` `turtleneck` `hoodie` `cardigan` `jacket` `vest` `suit` `blazer` `stripes` `overalls` `dress` `kimono` |
| `legs=` | `pants` `jeans` `wide` `shorts` `skirt` `pleats` `longskirt` `leggings` |
| `shoes=` | A color |
| `glasses=` | `none` `round` `square` `half` `dark` |
| `beard=` | `none` `stubble` `moustache` `goatee` `beard` `longbeard` |
| `aid=` | `none` `hearing` `wheelchair` `cane` `whitecane`<br>Two can go together: `aid=hearing,cane`. |
| `mark=` | `none` `freckles` `mole` `lines` |
| Clothes colors | `white` `cream` `yellow` `orange` `red` `pink` `purple` `navy` `blue` `sky` `teal` `green` `olive` `brown` `beige` `gray` `charcoal` `black` |
<!-- end parts -->

### Build an animal

```
@ person hana animal=rabbit,white looks=feminine age=older top=cardigan,green legs=longskirt,brown
@ person sumi animal=cat,gray looks=either top=sweater,white
```

`age=` sets the size, so a whole family of rabbits can have a grandparent, parents, teenagers and small ones. To change one part's color later in a series, add `accent=tail,red` to the same line from that episode on.

### Rules

- `looks=` is only for choosing a voice. It says how somebody looks, not who they are. Use `either` when it shouldn't matter.
- The voice has to suit the look and the age. If it doesn't, the error lists the ones that do. [Voices](VOICES.md) describes each one.
- Two people in a story can't look exactly alike.
- **In a series, copy the same `@ person` line into every episode**, so the person never changes.

## Changing clothes

Apart from `swim`, `wear=` works for everybody except `kid`, and the person keeps their hair, glasses and everything else.

| For | `wear=` |
|---|---|
| Home | `pajamas` `sweats` |
| School | `school` `gakuran` `sailor` `gym` |
| Work | `suit` `station` `hivis` `scrubs` `chef` `police` `waiter` `samue` (an old restaurant or inn) |
| A hospital stay | `gown` |
| Festivals | `happi` `kimono` `yukata` |
| The pool | `swim`, with `hat=swim` and goggles. This one works for `kid` too, and the cap for `penda` |
| Seasons | `summer` `knit` `parka` `raincoat` `trench` |

New hats: `hat=chef`, `beanie`, `cap`, `kidcap` (a child's orange one), `hardhat`, `headband`, `swim`, `police`, `driver`, `kerchief` (tied at the back, for kitchens) and `wabou` (an old restaurant's round cap). `hat=bare` takes off a clerk's own cap, and `hat=bedhair` is for somebody who has just got up.

## Showing people well

- **Wheelchair users** stay in their chair. Write `walk` or `run` and they roll, and their hands push the wheels. `seiza`, `floor`, `fly`, `fall`, `lie` and `bed` are out of the chair.
- **Somebody with a cane** has it in a free hand. It's put away when both hands are full.
- **Somebody in a headscarf** keeps it on, and their arms and legs stay covered, whatever they wear. At home with only family, many people don't wear one, so don't set a scene there that depends on it.
- **Give people a life that isn't about this.** A person who uses a wheelchair can be the one who's late, in love or good at fishing. Don't make anybody a lesson, a joke or an inspiration.
- **Mix ages, bodies and skin tones** in every series. Plenty of people who live in Japan, or were born there, aren't what a textbook draws. Don't explain it, and don't have others remark on it.
- If you don't say what somebody's pronouns are, use "they".
