# ROOTWAKE — the garden that grows underground

[![make.fun](https://make.fun/badge/best-gardening-game-20261201-2200.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200)
[![rank](https://make.fun/badge/best-gardening-game-20261201-2200/septiadini1996-sudo/rootwake-gardening/rank.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200)
[![reward](https://make.fun/badge/best-gardening-game-20261201-2200/septiadini1996-sudo/rootwake-gardening/reward.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200)

An entry for make.fun's [Make the best gardening game](https://make.fun/bounty/best-gardening-game-20261201-2200) bounty.

ROOTWAKE is a side-view cutaway terraced garden. Above ground: 5 named
terraces (EMBER LEDGE, KETTLE STEP, FERN BEND, LOAM DEEP, TOAD HOLLOW),
40 plots, 48 crops in 5 growth stages each — 240 drawn stages, every crop
with its own watering preference the night maths honours. Below ground —
the half of the screen most gardening games never show — soil moisture,
and roots. By day you plant, water, prune and harvest with 8 daylight
actions. By night the roots grow toward moisture and link neighbouring
crops into named combos: 12 named root links (EMBER & MOON, SUN LADDER,
INDIGO SHADE…) pay bonuses at harvest and at the fairs, while 6 pests
(ROOT APHID, FIELD MICE, CROWS, SLUGS, MOLE, CATERPILLARS) do real damage
the forecast warns you about in numbers. The campaign runs 6 years ×
4 seasons × 7 days = 168 days, with a named, graded fair (D to S) at every
season's end — 24 fairs against 6 rival gardeners, each fair tripling two
named crops, paying out the pantry jar, judging 6 show classes and keeping
a rosette record of all six years. 10 tools in the almanac shop (CLOCHE,
MULCH, TRELLIS, SCARECROW, DEEP CAN, COMPOST HEAP, ROOT TONIC, STONE
LINING, BEEHIVE, LANTERN) change the night maths for good once bought,
and 6 weathers really change the soil. Harvested crops wait in a basket:
sell them at dusk, or spend a daylight action jarring one of 12 preserves
(PICKLED RUBY BEET, STRAWBERRY LAVENDER JAM, PUMPKIN GINGER CHUTNEY…) —
each jar scores its own points at the next fair. And 24 feats (FIRST
HANDSHAKE, UNBROKEN HARVEST, THE SIX-YEAR SHOW…) track what the six
years actually did, earned or locked in the almanac's second page.

## Play it

```sh
node serve.ts          # serves game/ at http://localhost:8080
```

Open the address in desktop Chrome. No build step, no network: every file
the game loads is under `game/`. Click a seed, then a plot; keys 1–4 pick a
tool, Space ends the day, A opens the almanac.

## Hand it in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` copies `game/` and `screenshots/` to the output directory and
writes `dossier.json` with the kit's vendored `buildDossier`
(`vendor/makefun-game.ts`, the kit's copy, unchanged).

## Layout

- `game/index.html` — the page; `game/src/` — the game, one job per file:
  `crops.js` (the catalogue and named link pairs), `garden.js` (state,
  actions, fairs), `night.js` (the night resolution and forecasts),
  `render.js` (all drawing), `shots.js` (the screenshot states),
  `main.js` (input and the turn of a day).
- `screenshots/` — the four judged frames, real renders of the game's own
  `?shot=` states (see `shots.json`).
