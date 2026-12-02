// garden.js — ROOTWAKE's living state: 5 named terraces x 8 plots = 40 plots,
// each with its own crop, growth and soil moisture; the root reaches and
// bridges under the soil; the money, cans and daylight actions; the 6-year
// campaign calendar (24 season fairs across 168 days); the 6 weathers, the
// 6 pests and the 10 tools, all with real effects; the 6 rival gardeners who
// score at every fair; and the pantry jar that pays out on fair day.

import { CROPS, CROP_BY_ID, PRESERVE_BY_ID, pairBetween } from './crops.js';

export const TERRACES = 5;
export const PLOTS_PER_TERRACE = 8;
export const PLOT_COUNT = TERRACES * PLOTS_PER_TERRACE;
export const TERRACE_NAMES = ['EMBER LEDGE', 'KETTLE STEP', 'FERN BEND', 'LOAM DEEP', 'TOAD HOLLOW'];
export const SEASONS = ['SPRING', 'SUMMER', 'AUTUMN', 'WINTER'];
export const DAYS_PER_SEASON = 7;
export const YEARS = 6;
export const FAIR_COUNT = YEARS * SEASONS.length;
export const CAMPAIGN_DAYS = FAIR_COUNT * DAYS_PER_SEASON;
export const ACTIONS_PER_DAY = 8;
export const CANS_PER_DAY = 6;
export const START_PENCE = 120;

// evap: moisture every plot loses overnight. rain: moisture every plot gains.
// frost: unlinked crops pause growth. storm: one root bridge snaps.
export const WEATHERS = [
  { id: 'sun',      name: 'BRIGHT SUN',  evap: 12, rain: 0,  frost: false, storm: false },
  { id: 'wind',     name: 'DRY WIND',    evap: 20, rain: 0,  frost: false, storm: false },
  { id: 'overcast', name: 'GREY CALM',   evap: 6,  rain: 4,  frost: false, storm: false },
  { id: 'rain',     name: 'STEADY RAIN', evap: 2,  rain: 30, frost: false, storm: false },
  { id: 'storm',    name: 'NIGHT STORM', evap: 4,  rain: 18, frost: false, storm: true },
  { id: 'frost',    name: 'FROST',       evap: 8,  rain: 0,  frost: true,  storm: false },
];
export const WEATHER_BY_ID = Object.fromEntries(WEATHERS.map((w) => [w.id, w]));

// The six pests. Each is a real night event: the forecast warns about
// tonight's pest with its counted consequence, resolveNight applies the
// effect, and the night report names what it did. scarecrow blocks crows.
export const PESTS = [
  { id: 'aphid',      name: 'ROOT APHID' },
  { id: 'mice',       name: 'FIELD MICE' },
  { id: 'crows',      name: 'CROWS' },
  { id: 'slugs',      name: 'SLUGS' },
  { id: 'mole',       name: 'MOLE' },
  { id: 'caterpillar', name: 'CATERPILLARS' },
];
export const PEST_BY_ID = Object.fromEntries(PESTS.map((p) => [p.id, p]));

// The ten tools, bought in the catalogue and owned for the whole campaign.
// Every effect is applied by the night maths, the harvest maths or the day
// allowance — none of them is decoration.
export const TOOLS = [
  { id: 'cloche',    name: 'CLOCHE',       price: 12, glyph: 'C', effect: '6 crops grow through frost' },
  { id: 'mulch',     name: 'MULCH',        price: 10, glyph: 'M', effect: 'overnight evaporation halved' },
  { id: 'trellis',   name: 'TRELLIS',      price: 14, glyph: 'T', effect: 'climber crops +1 growth a night' },
  { id: 'scarecrow', name: 'SCARECROW',    price: 16, glyph: 'S', effect: 'crows strip nothing, ever' },
  { id: 'deepcan',   name: 'DEEP CAN',     price: 18, glyph: 'D', effect: '+1 watering can every day' },
  { id: 'compost',   name: 'COMPOST HEAP', price: 12, glyph: 'O', effect: '+4 moisture to the 6 driest plots nightly' },
  { id: 'tonic',     name: 'ROOT TONIC',   price: 15, glyph: 'R', effect: 'roots reach half again as fast' },
  { id: 'lining',    name: 'STONE LINING', price: 20, glyph: 'L', effect: 'storms never snap a root bridge' },
  { id: 'beehive',   name: 'BEEHIVE',      price: 22, glyph: 'B', effect: 'flower crops sell for +25%' },
  { id: 'lantern',   name: 'LANTERN',      price: 9,  glyph: 'N', effect: '+1 daylight action every day' },
];
export const TOOL_BY_ID = Object.fromEntries(TOOLS.map((t) => [t.id, t]));

export function ownsTool(state, toolId) {
  return state.toolsOwned.includes(toolId);
}
export function cansPerDay(state) {
  return CANS_PER_DAY + (ownsTool(state, 'deepcan') ? 1 : 0);
}
export function actionsPerDay(state) {
  return ACTIONS_PER_DAY + (ownsTool(state, 'lantern') ? 1 : 0);
}

// ---- fairs: names, bonus crops, requirements, grades ----

// One fair name per season per year — 24 named meets.
export const FAIR_NAMES = {
  SPRING: ['FIRST-FURROW MEET', 'BLOSSOM BENCH SHOW', 'SEEDLING STAKES', 'RAIN-BLESSING MEET', 'GREENHAND TROPHY', 'EARLY NEST FAIR'],
  SUMMER: ['HAYMAKER CUP', 'SUNSCORCH SHOW', 'BEESWAX BENCH', 'HIGH-SUMMER STAKES', 'THUNDERHEAD MEET', 'LONGEST LIGHT FAIR'],
  AUTUMN: ['HARVEST MOON MEET', 'ORCHARD LEDGER SHOW', 'FIRST-FROST BENCH', 'STOREHOUSE STAKES', 'AMBER FIELD FAIR', 'LAST-CART MEET'],
  WINTER: ['CANDLELIGHT BENCH', 'STORE-ROOT SHOW', 'MIDWINTER MEET', 'FROSTBELL STAKES', 'PANTRY LEDGER FAIR', 'YEAR-END ROSETTE'],
};

export function fairIndexOf(state) {
  return state.yearIndex * SEASONS.length + state.seasonIndex;
}
export function fairName(fairIdx) {
  const season = SEASONS[fairIdx % SEASONS.length];
  const year = Math.floor(fairIdx / SEASONS.length);
  return FAIR_NAMES[season][year];
}
// The two crops whose harvests score triple fair points at this fair,
// picked by a fixed rotation so the whole catalogue takes its turn.
export function fairBonusCrops(fairIdx) {
  const a = CROPS[(fairIdx * 7 + 3) % CROPS.length];
  let b = CROPS[(fairIdx * 11 + 19) % CROPS.length];
  if (b.id === a.id) b = CROPS[(fairIdx * 11 + 20) % CROPS.length];
  return [a, b];
}
// The points a fair asks for before it calls a garden respectable; the ask
// grows across the six years as the beds fill in.
export function fairRequirement(fairIdx) {
  return 260 + fairIdx * 35;
}

export function gradeForPoints(points, fairIdx) {
  const req = fairRequirement(fairIdx);
  if (points >= Math.round(req * 2.2)) return 'S';
  if (points >= Math.round(req * 1.6)) return 'A';
  if (points >= Math.round(req * 1.25)) return 'B';
  if (points >= Math.round(req * 0.85)) return 'C';
  return 'D';
}

export function nextGradeLine(points, fairIdx) {
  const req = fairRequirement(fairIdx);
  const steps = [
    [Math.round(req * 0.85), 'C'], [Math.round(req * 1.25), 'B'],
    [Math.round(req * 1.6), 'A'], [Math.round(req * 2.2), 'S'],
  ];
  for (const [need, grade] of steps) {
    if (points < need) return `NEXT GOAL: ${need - points} MORE POINTS REACHES GRADE ${grade}`;
  }
  return 'NEXT GOAL: GRADE S — THE ROOTWAKE STANDARD. HOLD IT NEXT FAIR';
}

// ---- the rivals ----

// Six rival gardeners show at every fair. Their scores are a deterministic
// function of the fair and the gardener — the same fair always scores the
// same — hovering around the fair's requirement so a good season wins and a
// lazy one loses.
export const RIVALS = ['WIDOW MARREN', 'TOMMASO REED', 'THE GABLE SISTERS', 'HUW PLOUGHMAN', 'SISTER ANSELM', 'BRAMWELL COBB'];
const RIVAL_SKILL = [1.02, 0.94, 1.08, 0.88, 0.98, 0.9];

export function rivalScore(fairIdx, rivalIdx) {
  const rng = mulberry32(fairIdx * 977 + rivalIdx * 131 + 17);
  const swing = 0.78 + rng() * 0.5;
  return Math.round(fairRequirement(fairIdx) * RIVAL_SKILL[rivalIdx] * swing);
}

// The show-tent table for a fair: the six rivals and YOU, sorted, with the
// player's place counted from the same numbers the screen prints.
export function rivalTable(fairIdx, yourPoints) {
  const rows = RIVALS.map((name, i) => ({ name, points: rivalScore(fairIdx, i), you: false }));
  rows.push({ name: 'YOU', points: yourPoints, you: true });
  rows.sort((a, b) => b.points - a.points);
  const place = rows.findIndex((r) => r.you) + 1;
  return { rows, place };
}

// What the beaten (or beating) rival says about it, under the fair buttons.
// One quote per fair, rotating through the six rivals' own words.
export const RIVAL_QUOTES = [
  'WIDOW MARREN: "YOUR ROOTS HOLD HANDS UNDER THE FENCE. MINE ONLY GOSSIP."',
  'TOMMASO REED: "I WATERED EVERY DAY. EVERY DAY. AND STILL — THAT."',
  'THE GABLE SISTERS: "SHE TALKS TO THE SOIL." "THE SOIL TALKS BACK."',
  'HUW PLOUGHMAN: "FORTY PLOTS AND NOT ONE OF THEM IDLE. I COUNTED."',
  'SISTER ANSELM: "THE JAR, CHILD. IT IS ALWAYS THE JAR THAT SINKS US."',
  'BRAMWELL COBB: "NEXT FAIR I PLANT THE PAIRS FIRST. SEE IF I DON\'T."',
  'WIDOW MARREN: "A ROSETTE IS A ROSETTE. I SHALL WANT IT BACK IN SPRING."',
  'TOMMASO REED: "MY TOMATOES TRIPLED AND STILL YOUR BEETS OUTRAN THEM."',
  'THE GABLE SISTERS: "WE PRUNED NOTHING." "WE REGRET EVERYTHING."',
  'HUW PLOUGHMAN: "SIX YEARS I HAVE SHOWN HERE. THE LEDGE NEVER LIES."',
  'SISTER ANSELM: "GROWTH UNDERGROUND IS STILL GROWTH. REMEMBER THAT."',
  'BRAMWELL COBB: "I BOUGHT A SCARECROW. THE CROWS SENT A DEPUTATION."',
];
export function rivalQuote(fairIdx) {
  return RIVAL_QUOTES[fairIdx % RIVAL_QUOTES.length];
}

// The six show classes judged at every fair, each from a real season count.
export function showClasses(fair) {
  return [
    { name: 'HEAVIEST TRUSS', won: fair.maxCropSold >= 6 },
    { name: 'BEST ROOTS', won: fair.kindsSold.root >= 6 },
    { name: 'FLOWER BENCH', won: fair.kindsSold.flower >= 4 },
    { name: 'DEEPEST ROOTS', won: fair.combos >= 6 },
    { name: 'FULL BEDS', won: fair.ripeStanding >= 12 },
    { name: 'FULL PANTRY', won: fair.pantryPoints >= 30 },
  ];
}

// A small seeded RNG so the campaign — and every screenshot state — is the
// same on every run.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function emptyPlot() {
  return { cropId: null, growth: 0, moisture: 55, reachL: 0, reachR: 0 };
}

export function newCampaign(seed = 7) {
  const rng = mulberry32(seed);
  const terraces = [];
  for (let t = 0; t < TERRACES; t++) {
    const row = [];
    for (let c = 0; c < PLOTS_PER_TERRACE; c++) row.push(emptyPlot());
    terraces.push(row);
  }
  // bridges[t][c] joins plot (t,c) to its right-hand neighbour (t,c+1).
  const bridges = [];
  for (let t = 0; t < TERRACES; t++) bridges.push(Array(PLOTS_PER_TERRACE - 1).fill(false));
  const state = {
    screen: 'title',
    yearIndex: 0,
    seasonIndex: 0,
    dayInSeason: 1,
    money: START_PENCE,
    cans: CANS_PER_DAY,
    actions: ACTIONS_PER_DAY,
    terraces,
    bridges,
    weatherTodayId: 'sun',
    weatherTomorrowId: pickWeather(rng, 0),
    pestTonightId: 'none',
    pestTomorrowId: pickPest(rng),
    harvested: {},          // cropId -> count, whole campaign
    seasonHarvestPence: 0,  // fair points come from this season's sales
    seasonCropsSold: 0,
    seasonBonusExtra: 0,    // extra fair points from tripled bonus harvests
    seasonKindsSold: { root: 0, leafy: 0, fruit: 0, tall: 0, flower: 0 },
    seasonCropSold: {},     // cropId -> count this season (show classes)
    basket: {},             // cropId -> count held unsold (sells at dusk)
    basketValue: {},        // cropId -> pence the held crops will sell for
    pantryJars: [],         // preserve recipe ids jarred, waiting for the fair
    jarsMadeTotal: 0,
    recipesMadeEver: [],    // preserve recipe ids made at least once
    pairsEver: [],          // names of named pairs formed, campaign-wide
    featsEarned: [],        // feat ids, in the order they fell
    featDays: {},           // feat id -> campaign day it was earned
    cropsLostTotal: 0,      // crops lost to pests and wilting, campaign-wide
    seasonCropsLost: 0,     // ...and this season (reset as the season turns)
    bonusTreats: 0,         // tripled fair-bonus crops sold, campaign-wide
    totalSold: 0,           // crops sold at the stall, campaign-wide
    almanacPage: 0,         // 0 = crops/links/tools, 1 = preserves/feats
    toolsOwned: [],
    totalEarned: 0,
    linksFormedTotal: 0,
    fairs: [],              // { fairIdx, name, points, grade, place, rosette }
    lastNight: null,        // the night report object from night.js
    lastFair: null,
    tool: 'plant',
    seedId: 'carrot',
    seedPage: 0,
    rng,
    message: '',
  };
  return state;
}

export function pickWeather(rng, seasonIndex) {
  // Frost belongs to autumn and winter; storms favour summer.
  const pool = ['sun', 'sun', 'overcast', 'rain', 'wind'];
  if (seasonIndex === 1) pool.push('storm', 'sun');
  if (seasonIndex === 2) pool.push('frost', 'wind');
  if (seasonIndex === 3) pool.push('frost', 'frost', 'overcast');
  if (seasonIndex === 0) pool.push('rain');
  return pool[Math.floor(rng() * pool.length)];
}

export function pickPest(rng) {
  // Most nights something stirs; some nights the garden sleeps clean.
  const pool = ['none', 'none', 'none', 'aphid', 'mice', 'crows', 'slugs', 'mole', 'caterpillar'];
  return pool[Math.floor(rng() * pool.length)];
}

export function globalDay(state) {
  return (state.yearIndex * SEASONS.length + state.seasonIndex) * DAYS_PER_SEASON + state.dayInSeason;
}

export function plotAt(state, t, c) {
  return state.terraces[t][c];
}

export function isRipe(plot) {
  if (!plot.cropId) return false;
  return plot.growth >= CROP_BY_ID[plot.cropId].ripeDays;
}

export function growthStage(plot) {
  if (!plot.cropId) return -1;
  const crop = CROP_BY_ID[plot.cropId];
  return Math.min(4, Math.floor((plot.growth / crop.ripeDays) * 5));
}

// The bridges touching one plot, each as { pair } where pair is the named
// LINK_PAIRS entry or null for a plain root touch.
export function linksOf(state, t, c) {
  const out = [];
  const plot = plotAt(state, t, c);
  if (!plot.cropId) return out;
  if (c > 0 && state.bridges[t][c - 1]) {
    const left = plotAt(state, t, c - 1);
    if (left.cropId) out.push({ side: 'L', pair: pairBetween(left.cropId, plot.cropId) });
  }
  if (c < PLOTS_PER_TERRACE - 1 && state.bridges[t][c]) {
    const right = plotAt(state, t, c + 1);
    if (right.cropId) out.push({ side: 'R', pair: pairBetween(plot.cropId, right.cropId) });
  }
  return out;
}

export function comboLinksOf(state, t, c) {
  return linksOf(state, t, c).filter((l) => l.pair !== null);
}

export function countBridges(state) {
  let n = 0;
  for (const row of state.bridges) for (const b of row) if (b) n++;
  return n;
}

export function countComboLinks(state) {
  let n = 0;
  for (let t = 0; t < TERRACES; t++) {
    for (let c = 0; c < PLOTS_PER_TERRACE - 1; c++) {
      if (!state.bridges[t][c]) continue;
      const a = plotAt(state, t, c);
      const b = plotAt(state, t, c + 1);
      if (a.cropId && b.cropId && pairBetween(a.cropId, b.cropId)) n++;
    }
  }
  return n;
}

export function countPlanted(state) {
  let n = 0;
  for (const row of state.terraces) for (const p of row) if (p.cropId) n++;
  return n;
}

export function countRipe(state) {
  let n = 0;
  for (const row of state.terraces) for (const p of row) if (isRipe(p)) n++;
  return n;
}

// The harvest value of one ripe plot right now: base sell price plus the
// bonusPct of every named link standing on it, plus the beehive's quarter
// on flower crops while the hive stands in the garden.
export function harvestValue(state, t, c) {
  const plot = plotAt(state, t, c);
  if (!plot.cropId) return 0;
  const crop = CROP_BY_ID[plot.cropId];
  let pct = 0;
  for (const link of comboLinksOf(state, t, c)) pct += link.pair.bonusPct;
  if (crop.kind === 'flower' && ownsTool(state, 'beehive')) pct += 25;
  return Math.round(crop.sell * (1 + pct / 100));
}

// ---- day actions (each returns a player-facing message) ----

export function actPlant(state, t, c) {
  const plot = plotAt(state, t, c);
  const crop = CROP_BY_ID[state.seedId];
  if (plot.cropId) return 'That plot is already planted.';
  if (state.actions <= 0) return 'No daylight left — end the day.';
  if (state.money < crop.seed) return `Not enough pence for ${crop.name} seed (${crop.seed}p).`;
  plot.cropId = crop.id;
  plot.growth = 0;
  plot.reachL = 0;
  plot.reachR = 0;
  state.money -= crop.seed;
  state.actions -= 1;
  return `${crop.name} planted — ripe in ${crop.ripeDays} days.`;
}

export function actWater(state, t, c) {
  const plot = plotAt(state, t, c);
  if (state.actions <= 0) return 'No daylight left — end the day.';
  if (state.cans <= 0) return 'The can is empty — rain or a new day refills it.';
  plot.moisture = Math.min(100, plot.moisture + 35);
  state.cans -= 1;
  state.actions -= 1;
  return `Watered — soil moisture ${Math.round(plot.moisture)} of 100.`;
}

export function actPrune(state, t, c) {
  const plot = plotAt(state, t, c);
  if (state.actions <= 0) return 'No daylight left — end the day.';
  let cut = 0;
  if (c > 0 && state.bridges[t][c - 1]) { state.bridges[t][c - 1] = false; cut++; }
  if (c < PLOTS_PER_TERRACE - 1 && state.bridges[t][c]) { state.bridges[t][c] = false; cut++; }
  plot.reachL = Math.min(plot.reachL, 30);
  plot.reachR = Math.min(plot.reachR, 30);
  if (cut === 0) return 'No root bridge at that plot to prune.';
  state.actions -= 1;
  state.money += 2 * cut;
  return `Pruned ${cut} root bridge${cut > 1 ? 's' : ''} — +${2 * cut}p of compost.`;
}

export function actHarvest(state, t, c) {
  const plot = plotAt(state, t, c);
  if (!plot.cropId) return 'Nothing grows there yet.';
  if (!isRipe(plot)) return 'Not ripe yet — it needs more nights.';
  if (state.actions <= 0) return 'No daylight left — end the day.';
  const value = harvestValue(state, t, c);
  const crop = CROP_BY_ID[plot.cropId];
  state.harvested[crop.id] = (state.harvested[crop.id] ?? 0) + 1;
  // The crop goes into the basket, not straight to the stall: whatever
  // the basket still holds at dusk sells for its harvest value, and
  // whatever the PRESERVE action jars never sells at all.
  state.basket[crop.id] = (state.basket[crop.id] ?? 0) + 1;
  state.basketValue[crop.id] = (state.basketValue[crop.id] ?? 0) + value;
  // The crop leaves; its bridges fall with it.
  if (c > 0) state.bridges[t][c - 1] = false;
  if (c < PLOTS_PER_TERRACE - 1) state.bridges[t][c] = false;
  state.terraces[t][c] = emptyPlot();
  state.terraces[t][c].moisture = plot.moisture;
  state.actions -= 1;
  const bonus = fairBonusCrops(fairIndexOf(state));
  const note = bonus.some((b) => b.id === crop.id) ? ' — a tripled fair crop' : '';
  return `${crop.name} into the basket${note}.`;
}

export function basketCount(state) {
  return Object.values(state.basket).reduce((s, n) => s + n, 0);
}

// Dusk: the stall sells whatever the basket still holds. The money and
// the season's sale tallies (the fair's lines, the show classes) land
// here, as they always did — a fair-bonus crop is paid once in pence
// and counted three times at the fair.
export function sellBasket(state) {
  const bonus = fairBonusCrops(fairIndexOf(state));
  let sold = 0;
  let pence = 0;
  for (const [cropId, count] of Object.entries(state.basket)) {
    if (count <= 0) continue;
    const value = state.basketValue[cropId] ?? 0;
    const crop = CROP_BY_ID[cropId];
    state.money += value;
    state.totalEarned += value;
    state.totalSold += count;
    state.seasonHarvestPence += value;
    state.seasonCropsSold += count;
    state.seasonKindsSold[crop.kind] += count;
    state.seasonCropSold[cropId] = (state.seasonCropSold[cropId] ?? 0) + count;
    if (bonus.some((b) => b.id === cropId)) {
      state.seasonBonusExtra += value * 2;
      state.bonusTreats += count;
    }
    sold += count;
    pence += value;
  }
  state.basket = {};
  state.basketValue = {};
  return { sold, pence };
}

// The PRESERVE action: one daylight turns basket crops into a pantry
// jar by one of the twelve recipes. The jarred crops never sell; the
// jar waits in the pantry and scores its recipe's points at the fair.
export function actPreserve(state, recipeId) {
  const recipe = PRESERVE_BY_ID[recipeId];
  if (!recipe) return 'No such recipe.';
  if (state.actions <= 0) return 'No daylight left — end the day.';
  for (const [cropId, need] of Object.entries(recipe.needs)) {
    if ((state.basket[cropId] ?? 0) < need) {
      return `The basket holds too little ${CROP_BY_ID[cropId].name.toUpperCase()} for that jar.`;
    }
  }
  for (const [cropId, need] of Object.entries(recipe.needs)) {
    const held = state.basket[cropId];
    const value = state.basketValue[cropId] ?? 0;
    state.basketValue[cropId] = value - Math.round((value * need) / held);
    state.basket[cropId] = held - need;
    if (state.basket[cropId] <= 0) {
      delete state.basket[cropId];
      delete state.basketValue[cropId];
    }
  }
  state.pantryJars.push(recipe.id);
  state.jarsMadeTotal += 1;
  if (!state.recipesMadeEver.includes(recipe.id)) state.recipesMadeEver.push(recipe.id);
  state.actions -= 1;
  return `${recipe.name} jarred — ${recipe.points} fair points wait in the pantry.`;
}

// Buying a tool in the catalogue: a shop visit, not a daylight action.
export function actBuyTool(state, toolId) {
  const tool = TOOL_BY_ID[toolId];
  if (!tool) return 'No such tool.';
  if (ownsTool(state, toolId)) return `The ${tool.name.toLowerCase()} already stands in the garden.`;
  if (state.money < tool.price) return `Not enough pence for the ${tool.name.toLowerCase()} (${tool.price}p).`;
  state.money -= tool.price;
  state.toolsOwned.push(toolId);
  if (toolId === 'deepcan') state.cans += 1;
  if (toolId === 'lantern') state.actions += 1;
  return `${tool.name} bought — ${tool.effect}.`;
}

// ---- fairs ----

// A season fair scores the season's sales, the tripled bonus harvests, the
// ripe crops still standing in the beds, every named link standing on fair
// morning, and the pantry: every jar the PRESERVE action put by, named on
// the pantry line and scored at its recipe's points. The rivals are scored
// on the same morning.
export function scoreFair(state) {
  const fairIdx = fairIndexOf(state);
  const ripeStanding = countRipe(state);
  const combos = countComboLinks(state);
  const bonus = fairBonusCrops(fairIdx);
  const jarCounts = {};
  for (const id of state.pantryJars) jarCounts[id] = (jarCounts[id] ?? 0) + 1;
  const jarNames = Object.entries(jarCounts).map(([id, n]) => `${PRESERVE_BY_ID[id].name}${n > 1 ? ` ×${n}` : ''}`);
  const pantryPoints = state.pantryJars.reduce((s, id) => s + PRESERVE_BY_ID[id].points, 0);
  const lines = [
    { label: `HARVEST SOLD — ${state.seasonCropsSold} CROPS`, points: state.seasonHarvestPence },
    { label: `BONUS HARVESTS TRIPLED — ${bonus[0].name.split(' ')[1].toUpperCase()} & ${bonus[1].name.split(' ')[1].toUpperCase()}`, points: state.seasonBonusExtra },
    { label: `RIPE CROPS STANDING — ${ripeStanding} × 15`, points: ripeStanding * 15 },
    { label: `ROOT LINKS STANDING — ${combos} × 10`, points: combos * 10 },
    { label: state.pantryJars.length > 0 ? `PANTRY — ${jarNames.join(' · ')}` : 'PANTRY — NO JARS PUT BY', points: pantryPoints },
  ];
  const points = lines.reduce((s, l) => s + l.points, 0);
  const maxCropSold = Object.values(state.seasonCropSold).reduce((m, n) => Math.max(m, n), 0);
  const table = rivalTable(fairIdx, points);
  return {
    fairIdx,
    name: fairName(fairIdx),
    season: SEASONS[state.seasonIndex],
    year: state.yearIndex + 1,
    bonusNames: bonus.map((b) => b.name),
    lines, points,
    grade: gradeForPoints(points, fairIdx),
    requirement: fairRequirement(fairIdx),
    ripeStanding, combos, pantryPoints,
    kindsSold: { ...state.seasonKindsSold },
    maxCropSold,
    place: table.place,
    table: table.rows,
    rosette: table.place <= 3,
    quote: rivalQuote(fairIdx),
  };
}
