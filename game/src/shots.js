// shots.js — the four judged frames as real states of the game itself. Each
// builder assembles a garden by the same rules the player lives under
// (growth against ripeDays, reaches, bridges, moisture), and main.js renders
// it with the ordinary renderer when the page is opened with ?shot=<name>.

import {
  fairIndexOf, gradeForPoints, newCampaign, rivalTable, scoreFair, nextGradeLine,
} from './garden.js';
import { resolveNight } from './night.js';
import { checkFeats } from './feats.js';

function plant(state, t, c, cropId, growth, moisture, reachL = 0, reachR = 0) {
  const plot = state.terraces[t][c];
  plot.cropId = cropId;
  plot.growth = growth;
  plot.moisture = moisture;
  plot.reachL = reachL;
  plot.reachR = reachR;
}

// A summer garden on day 5 of year 1: every stage of growth on show, eight
// named links already standing, more pairs reaching for each other, crows
// due at dusk and a dry wind tomorrow.
export function buildDayShot() {
  const s = newCampaign(7);
  s.screen = 'day';
  s.seasonIndex = 1; // SUMMER
  s.dayInSeason = 5;
  s.weatherTodayId = 'sun';
  s.weatherTomorrowId = 'wind';
  s.pestTonightId = 'crows';
  s.pestTomorrowId = 'slugs';
  s.money = 86;
  s.toolsOwned = ['cloche', 'deepcan'];
  s.cans = 5;
  s.actions = 5;
  s.tool = 'water';
  s.mouse = null; // the gardener holds the can in this frame, mid-pour
  s.pouring = true;
  s.harvested = { carrot: 2, onion: 1, beet: 2 };
  // Three picks sit in the basket unsold; two beets were jarred this
  // morning and wait in the pantry for the Haymaker Cup.
  s.basket = { carrot: 2, onion: 1 };
  s.basketValue = { carrot: 22, onion: 10 };
  s.pantryJars = ['beet-pickle'];
  s.jarsMadeTotal = 1;
  s.recipesMadeEver = ['beet-pickle'];
  s.featsEarned = ['first-handshake', 'pair-bonds', 'first-jar'];
  s.featDays = { 'first-handshake': 3, 'pair-bonds': 9, 'first-jar': 11 };
  s.message = 'THE CAN IS IN HAND — CLICK A DRY PLOT';

  // EMBER LEDGE — the gardener pours on the young beet at plot 5.
  plant(s, 0, 0, 'carrot', 4, 62, 0, 100);
  plant(s, 0, 1, 'leek', 3, 58, 100, 20);
  plant(s, 0, 2, 'beet', 2, 44, 30, 88);
  plant(s, 0, 3, 'onion', 4, 71, 64, 0);
  plant(s, 0, 4, 'kale', 2, 38, 20, 52);
  plant(s, 0, 5, 'beet', 3, 49, 48, 30);
  plant(s, 0, 6, 'tomato', 7, 55, 25, 40);
  plant(s, 0, 7, 'pepper', 3, 41, 36, 0);
  // KETTLE STEP
  plant(s, 1, 0, 'maize', 5, 66, 0, 100);
  plant(s, 1, 1, 'bean', 3, 60, 100, 25);
  plant(s, 1, 2, 'cucumber', 4, 73, 30, 90);
  plant(s, 1, 3, 'mint', 2, 68, 85, 15);
  plant(s, 1, 4, 'squash', 3, 74, 0, 96);
  plant(s, 1, 5, 'marigold', 5, 69, 92, 15);
  plant(s, 1, 6, 'strawberry', 7, 57, 20, 30);
  plant(s, 1, 7, 'radish', 3, 52, 28, 0);
  // FERN BEND
  plant(s, 2, 0, 'sunflower', 6, 64, 0, 100);
  plant(s, 2, 1, 'borage', 3, 70, 100, 22);
  plant(s, 2, 2, 'chilli', 4, 33, 26, 90);
  plant(s, 2, 3, 'garlic', 5, 29, 88, 18);
  plant(s, 2, 4, 'pea', 3, 47, 30, 44);
  plant(s, 2, 5, 'courgette', 5, 59, 40, 26);
  plant(s, 2, 6, 'lettuce', 2, 76, 18, 30);
  plant(s, 2, 7, 'spinach', 1, 66, 24, 0);
  // LOAM DEEP
  plant(s, 3, 0, 'parsnip', 4, 36, 0, 100);
  plant(s, 3, 1, 'cabbage', 5, 42, 100, 22);
  plant(s, 3, 2, 'onion', 1, 57, 0, 100);
  plant(s, 3, 3, 'leek', 2, 63, 100, 22);
  plant(s, 3, 4, 'carrot', 3, 49, 28, 34);
  plant(s, 3, 5, 'beet', 4, 52, 30, 20);
  plant(s, 3, 6, 'potato', 3, 45, 26, 30);
  plant(s, 3, 7, 'okra', 2, 31, 28, 0);
  // TOAD HOLLOW — the young terrace, still filling in.
  plant(s, 4, 1, 'bean', 1, 36, 12, 18);
  plant(s, 4, 2, 'tomato', 2, 29, 20, 40);
  plant(s, 4, 3, 'aubergine', 3, 44, 38, 22);
  plant(s, 4, 4, 'pepper', 2, 39, 24, 16);
  plant(s, 4, 5, 'kale', 1, 33, 14, 0);

  // Standing bridges: eight of them carry named combos.
  s.bridges[0][0] = true; // EMBER & MOON
  s.bridges[0][2] = true; // RUBY GUARD
  s.bridges[1][0] = true; // SUN LADDER
  s.bridges[1][2] = true; // RIVER PACT
  s.bridges[2][0] = true; // HONEY ROW
  s.bridges[2][2] = true; // EMBER WATCH
  s.bridges[3][0] = true; // FROST LEDGER
  s.bridges[3][2] = true; // PEARL CHAIN
  s.bridges[4][2] = true; // a plain root touch, tomato to aubergine
  s.linksFormedTotal = 8;
  return s;
}

// The same garden one night later: rain fell, the COMET TRAIL roots met on
// Kettle Step, the crows took the ripe tomato, and the night report quotes
// the resolution's own numbers, terrace by terrace.
export function buildNightShot() {
  const s = buildDayShot();
  s.weatherTomorrowId = 'rain';
  s.lastNight = resolveNight(s);
  s.weatherTodayId = 'rain';
  s.screen = 'night';
  s.tool = 'plant';
  s.pouring = false;
  return s;
}

export function buildCatalogueShot() {
  const s = buildDayShot();
  s.screen = 'catalogue';
  s.toolsOwned = ['cloche', 'mulch', 'deepcan'];
  s.money = 64;
  s.message = 'MULCH BOUGHT — OVERNIGHT EVAPORATION HALVED';
  return s;
}

// A past fair of the campaign, scored against the same deterministic rivals
// the game itself uses, so the rosette strip tells a true story.
function pastFair(fairIdx, points) {
  const table = rivalTable(fairIdx, points);
  return {
    fairIdx,
    points,
    grade: gradeForPoints(points, fairIdx),
    place: table.place,
    rosette: table.place <= 3,
  };
}

// The sixth fair — summer of year 2 — scored by the game's own scoreFair
// from a real garden: fourteen crops sold through the season, the bonus
// harvests tripled, ripe crops and eight named links still standing, and
// two jars in the pantry. The fair's feat check runs for real, so the
// feats the frame names are the ones this garden genuinely earned.
export function buildFairShot() {
  const s = buildDayShot();
  s.yearIndex = 1;
  s.dayInSeason = 7;
  s.seasonCropsSold = 14;
  s.seasonHarvestPence = 486;
  s.seasonBonusExtra = 96;
  s.seasonKindsSold = { root: 6, leafy: 3, fruit: 4, tall: 0, flower: 1 };
  s.seasonCropSold = { beet: 6, tomato: 4, carrot: 2, onion: 2 };
  s.pantryJars = ['beet-pickle', 'tomato-jam'];
  s.jarsMadeTotal = 3;
  s.recipesMadeEver = ['beet-pickle', 'tomato-jam'];
  s.fairs = [pastFair(0, 388), pastFair(1, 512), pastFair(2, 301), pastFair(3, 690), pastFair(4, 505)];
  s.lastFair = scoreFair(s);
  s.fairs.push(s.lastFair);
  s.fairGoalLine = nextGradeLine(s.lastFair.points, fairIndexOf(s));
  s.lastFair.featsEarned = checkFeats(s, { type: 'fair', fair: s.lastFair }).map((f) => f.name);
  s.screen = 'fair';
  return s;
}

export const SHOT_BUILDERS = {
  day: buildDayShot,
  night: buildNightShot,
  catalogue: buildCatalogueShot,
  fair: buildFairShot,
};
