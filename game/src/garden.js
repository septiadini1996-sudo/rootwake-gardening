// garden.js — ROOTWAKE's living state: 5 terraces x 4 plots = 20 plots, each
// with its own crop, growth and soil moisture; the root reaches and bridges
// under the soil; the money, cans and daylight actions; the 4-season x 7-day
// campaign calendar; and the 6 weathers with their real effects.

import { CROP_BY_ID, pairBetween } from './crops.js';

export const TERRACES = 5;
export const PLOTS_PER_TERRACE = 4;
export const PLOT_COUNT = TERRACES * PLOTS_PER_TERRACE;
export const SEASONS = ['SPRING', 'SUMMER', 'AUTUMN', 'WINTER'];
export const DAYS_PER_SEASON = 7;
export const CAMPAIGN_DAYS = SEASONS.length * DAYS_PER_SEASON;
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
  for (let t = 0; t < TERRACES; t++) bridges.push([false, false, false]);
  const state = {
    screen: 'title',
    seasonIndex: 0,
    dayInSeason: 1,
    money: START_PENCE,
    cans: CANS_PER_DAY,
    actions: ACTIONS_PER_DAY,
    terraces,
    bridges,
    weatherTodayId: 'sun',
    weatherTomorrowId: pickWeather(rng, 0),
    harvested: {},          // cropId -> count, whole campaign
    seasonHarvestPence: 0,  // fair points come from this season's sales
    seasonCropsSold: 0,
    totalEarned: 0,
    linksFormedTotal: 0,
    fairs: [],              // { season, points, grade }
    lastNight: null,        // the night report object from night.js
    lastFair: null,
    tool: 'plant',
    seedId: 'carrot',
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

export function globalDay(state) {
  return state.seasonIndex * DAYS_PER_SEASON + state.dayInSeason;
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
// bonusPct of every named link standing on it.
export function harvestValue(state, t, c) {
  const plot = plotAt(state, t, c);
  if (!plot.cropId) return 0;
  const crop = CROP_BY_ID[plot.cropId];
  let pct = 0;
  for (const link of comboLinksOf(state, t, c)) pct += link.pair.bonusPct;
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
  state.money += value;
  state.totalEarned += value;
  state.seasonHarvestPence += value;
  state.seasonCropsSold += 1;
  state.harvested[crop.id] = (state.harvested[crop.id] ?? 0) + 1;
  // The crop leaves; its bridges fall with it.
  if (c > 0) state.bridges[t][c - 1] = false;
  if (c < PLOTS_PER_TERRACE - 1) state.bridges[t][c] = false;
  state.terraces[t][c] = emptyPlot();
  state.terraces[t][c].moisture = plot.moisture;
  state.actions -= 1;
  return `${crop.name} harvested — sold for ${value}p.`;
}

// ---- fairs ----

export function gradeForPoints(points) {
  if (points >= 400) return 'S';
  if (points >= 300) return 'A';
  if (points >= 220) return 'B';
  if (points >= 140) return 'C';
  return 'D';
}

export function nextGradeLine(points) {
  const steps = [[140, 'C'], [220, 'B'], [300, 'A'], [400, 'S']];
  for (const [need, grade] of steps) {
    if (points < need) return `NEXT GOAL: ${need - points} MORE POINTS REACHES GRADE ${grade}`;
  }
  return 'NEXT GOAL: GRADE S — THE ROOTWAKE STANDARD. HOLD IT NEXT SEASON';
}

// A season fair scores the season's sales, the ripe crops still standing in
// the beds, and every named link standing on fair morning.
export function scoreFair(state) {
  const ripeStanding = countRipe(state);
  const combos = countComboLinks(state);
  const lines = [
    { label: `HARVEST SOLD — ${state.seasonCropsSold} CROPS`, points: state.seasonHarvestPence },
    { label: `RIPE CROPS STANDING — ${ripeStanding} × 15`, points: ripeStanding * 15 },
    { label: `ROOT LINKS STANDING — ${combos} × 10`, points: combos * 10 },
  ];
  const points = lines.reduce((s, l) => s + l.points, 0);
  return { season: SEASONS[state.seasonIndex], lines, points, grade: gradeForPoints(points), ripeStanding, combos };
}
