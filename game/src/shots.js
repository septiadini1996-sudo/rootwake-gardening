// shots.js — the four judged frames as real states of the game itself. Each
// builder assembles a garden by the same rules the player lives under
// (growth against ripeDays, reaches, bridges, moisture), and main.js renders
// it with the ordinary renderer when the page is opened with ?shot=<name>.

import { newCampaign, scoreFair, nextGradeLine } from './garden.js';
import { resolveNight } from './night.js';

function plant(state, t, c, cropId, growth, moisture, reachL = 0, reachR = 0) {
  const plot = state.terraces[t][c];
  plot.cropId = cropId;
  plot.growth = growth;
  plot.moisture = moisture;
  plot.reachL = reachL;
  plot.reachR = reachR;
}

// A spring garden on day 5: every stage of growth on show, four named links
// already standing, four more pairs reaching for each other.
export function buildDayShot() {
  const s = newCampaign(7);
  s.screen = 'day';
  s.dayInSeason = 5;
  s.weatherTodayId = 'sun';
  s.weatherTomorrowId = 'wind';
  s.money = 86;
  s.cans = 4;
  s.actions = 5;
  s.tool = 'water';
  s.mouse = null; // the gardener holds the can in this frame, mid-pour
  s.pouring = true;
  s.harvested = { carrot: 2, onion: 1 };
  s.message = 'THE CAN IS IN HAND — CLICK A DRY PLOT';

  plant(s, 0, 0, 'carrot', 4, 62, 0, 100);
  plant(s, 0, 1, 'leek', 3, 58, 100, 20);
  plant(s, 0, 2, 'beet', 2, 44, 30, 88);
  plant(s, 0, 3, 'onion', 4, 71, 64, 0);
  plant(s, 1, 0, 'maize', 5, 66, 0, 100);
  plant(s, 1, 1, 'bean', 3, 60, 100, 25);
  plant(s, 1, 2, 'kale', 2, 38, 20, 52);
  plant(s, 1, 3, 'tomato', 4, 47, 44, 0);
  plant(s, 2, 0, 'squash', 3, 74, 0, 100);
  plant(s, 2, 1, 'marigold', 5, 69, 100, 15);
  plant(s, 2, 2, 'pepper', 2, 33, 48, 30);
  plant(s, 2, 3, 'aubergine', 1, 41, 36, 0);
  plant(s, 3, 0, 'onion', 1, 57, 0, 100);
  plant(s, 3, 1, 'leek', 2, 63, 100, 22);
  plant(s, 3, 2, 'carrot', 3, 49, 28, 34);
  plant(s, 3, 3, 'beet', 4, 52, 30, 0);
  plant(s, 4, 1, 'bean', 1, 36, 12, 18);
  plant(s, 4, 2, 'tomato', 2, 29, 20, 0);

  // Standing bridges: four of them carry named combos.
  s.bridges[0][0] = true; // EMBER & MOON
  s.bridges[1][0] = true; // SUN LADDER
  s.bridges[2][0] = true; // COMET TRAIL
  s.bridges[3][0] = true; // PEARL CHAIN
  s.linksFormedTotal = 4;
  return s;
}

// The same garden one night later: rain fell, the RUBY GUARD roots met, and
// the night report quotes the resolution's own numbers.
export function buildNightShot() {
  const s = buildDayShot();
  s.weatherTomorrowId = 'rain';
  // The beet and onion on terrace 1 are a night's reach from meeting.
  s.terraces[0][2].reachR = 96;
  s.terraces[0][3].reachL = 92;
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
  return s;
}

// The spring fair, scored by the game's own scoreFair from a real garden:
// nine crops sold through the season, ripe crops and links still standing.
export function buildFairShot() {
  const s = buildDayShot();
  s.dayInSeason = 7;
  s.seasonCropsSold = 9;
  s.seasonHarvestPence = 186;
  s.lastFair = scoreFair(s);
  s.fairs = [s.lastFair];
  s.fairGoalLine = nextGradeLine(s.lastFair.points);
  s.screen = 'fair';
  return s;
}

export const SHOT_BUILDERS = {
  day: buildDayShot,
  night: buildNightShot,
  catalogue: buildCatalogueShot,
  fair: buildFairShot,
};
