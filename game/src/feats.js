// feats.js — the 24 feats of the six years: named achievements whose
// conditions are computed from the live campaign state — and, for the
// night and fair feats, from the night report or the fair just judged,
// passed in as the event. checkFeats runs after day actions, nights and
// fairs; a feat once earned stays earned, with its day kept for the
// ledger in the almanac.

import { basketCount, countComboLinks, countPlanted, globalDay } from './garden.js';

function nightLost(report) {
  return report.terraces.reduce((s, t) => s + t.lost, 0);
}
function totalHarvested(state) {
  return Object.values(state.harvested).reduce((s, n) => s + n, 0);
}

// test(state, ev): ev is null, { type: 'night', report } or
// { type: 'fair', fair }. Spread early, middle and late, so a full
// campaign earns a believable subset and the rest stay worth chasing.
export const FEATS = [
  { id: 'first-handshake', name: 'FIRST HANDSHAKE', cond: 'A NAMED ROOT LINK STANDS BY DAY 3', test: (s) => s.linksFormedTotal >= 1 && globalDay(s) <= 3 },
  { id: 'pair-bonds', name: 'PAIR BONDS', cond: '6 NAMED COMBOS STANDING AT ONCE', test: (s) => countComboLinks(s) >= 6 },
  { id: 'first-jar', name: 'FIRST JAR', cond: 'JAR YOUR FIRST PRESERVE', test: (s) => s.jarsMadeTotal >= 1 },
  { id: 'triple-treat', name: 'TRIPLE TREAT', cond: 'SELL A TRIPLED FAIR-BONUS HARVEST', test: (s) => s.bonusTreats >= 1 },
  { id: 'ten-in-a-season', name: 'TEN IN A SEASON', cond: 'SELL 10 CROPS IN ONE SEASON', test: (s) => s.seasonCropsSold >= 10 },
  { id: 'full-beds', name: 'FULL BEDS', cond: 'ALL 40 PLOTS PLANTED AT ONCE', test: (s) => countPlanted(s) >= 40 },
  { id: 'big-basket', name: 'BIG BASKET', cond: 'HOLD 10 CROPS IN THE BASKET AT ONCE', test: (s) => basketCount(s) >= 10 },
  { id: 'frostproof', name: 'FROSTPROOF', cond: 'A FROST NIGHT PASSES WITH NO CROP LOST', test: (s, ev) => ev?.type === 'night' && ev.report.weatherId === 'frost' && nightLost(ev.report) === 0 && countPlanted(s) > 0 },
  { id: 'first-rosette', name: 'FIRST ROSETTE', cond: 'FINISH IN A FAIR’S TOP THREE', test: (s) => s.fairs.some((f) => f.rosette) },
  { id: 'champion', name: 'CHAMPION OF THE TENT', cond: 'WIN A FAIR — FIRST OF SEVEN', test: (s) => s.fairs.some((f) => f.place === 1) },
  { id: 'unbroken-harvest', name: 'UNBROKEN HARVEST', cond: 'WIN A FAIR WITH NO CROP LOST ALL SEASON', test: (s, ev) => ev?.type === 'fair' && ev.fair.place === 1 && s.seasonCropsLost === 0 },
  { id: 'wiltless-season', name: 'WILTLESS SEASON', cond: 'A WHOLE SEASON WITH NO CROP LOST', test: (s, ev) => ev?.type === 'fair' && s.seasonCropsLost === 0 },
  { id: 'grade-s', name: 'THE S STANDARD', cond: 'A FAIR GRADED S', test: (s) => s.fairs.some((f) => f.grade === 'S') },
  { id: 'full-pantry-shelf', name: 'FULL PANTRY SHELF', cond: '5 JARS WAITING IN THE PANTRY AT ONCE', test: (s) => s.pantryJars.length >= 5 },
  { id: 'master-preserver', name: 'MASTER PRESERVER', cond: 'MAKE 12 JARS ACROSS THE CAMPAIGN', test: (s) => s.jarsMadeTotal >= 12 },
  { id: 'hundred-harvests', name: 'HUNDRED HARVESTS', cond: 'HARVEST 100 CROPS IN THE CAMPAIGN', test: (s) => totalHarvested(s) >= 100 },
  { id: 'rootweave', name: 'ROOTWEAVE', cond: 'FORM 150 NAMED LINKS IN THE CAMPAIGN', test: (s) => s.linksFormedTotal >= 150 },
  { id: 'deep-pockets', name: 'DEEP POCKETS', cond: 'HOLD 1,000 PENCE AT ONCE', test: (s) => s.money >= 1000 },
  { id: 'ten-tools', name: 'FULLY TOOLED', cond: 'OWN ALL 10 TOOLS', test: (s) => s.toolsOwned.length >= 10 },
  { id: 'every-recipe', name: 'EVERY RECIPE', cond: 'MAKE ALL 12 PRESERVES AT LEAST ONCE', test: (s) => s.recipesMadeEver.length >= 12 },
  { id: 'six-rosettes', name: 'SIX ROSETTES', cond: 'WIN 6 ROSETTES ACROSS THE SIX YEARS', test: (s) => s.fairs.filter((f) => f.rosette).length >= 6 },
  { id: 'thousand-point-fair', name: 'THOUSAND-POINT FAIR', cond: 'SCORE 1,000 POINTS AT ONE FAIR', test: (s) => s.fairs.some((f) => f.points >= 1000) },
  { id: 'all-twelve-pairs', name: 'ALL TWELVE PAIRS', cond: 'FORM EVERY NAMED PAIR IN THE CAMPAIGN', test: (s) => s.pairsEver.length >= 12 },
  { id: 'six-year-show', name: 'THE SIX-YEAR SHOW', cond: 'SEE ALL 24 FAIRS JUDGED', test: (s) => s.fairs.length >= 24 },
];
export const FEAT_BY_ID = Object.fromEntries(FEATS.map((f) => [f.id, f]));

// Earn every feat whose condition now holds; returns the feats that
// fell on this call, in ledger order.
export function checkFeats(state, ev = null) {
  const earned = [];
  for (const feat of FEATS) {
    if (state.featsEarned.includes(feat.id)) continue;
    let ok = false;
    try { ok = feat.test(state, ev); } catch { ok = false; }
    if (ok) {
      state.featsEarned.push(feat.id);
      state.featDays[feat.id] = globalDay(state);
      earned.push(feat);
    }
  }
  return earned;
}
