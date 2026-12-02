// main.js — ROOTWAKE's wiring: the canvas, the mouse and keyboard, the turn
// of a day (work the beds, end the day, watch the night resolve, dawn), the
// season fairs, and the ?shot= states the screenshots are taken from.

import {
  SEASONS, TOOLS, YEARS, actBuyTool, actHarvest, actPlant, actPreserve,
  actPrune, actWater, actionsPerDay, cansPerDay, fairIndexOf, newCampaign,
  nextGradeLine, pickPest, pickWeather, scoreFair, sellBasket,
} from './garden.js';
import { resolveNight } from './night.js';
import {
  ALMANAC_PAGE_BTN, BUTTONS, SEED_PAGE_BTN, SEEDS_PER_PAGE, VIEW_H, VIEW_W,
  catalogueCropRect, catalogueRecipeRect, catalogueToolRect, hitPlot,
  hitRect, render, seedRect,
} from './render.js';
import { CROPS, PRESERVES } from './crops.js';
import { checkFeats } from './feats.js';
import { SHOT_BUILDERS } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW_W;
canvas.height = VIEW_H;

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') ?? 7) || 7;

let state = newCampaign(seed);
const shotName = params.get('shot');
if (shotName && SHOT_BUILDERS[shotName]) {
  state = SHOT_BUILDERS[shotName]();
}

function canvasPoint(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((event.clientX - rect.left) / rect.width) * VIEW_W,
    y: ((event.clientY - rect.top) / rect.height) * VIEW_H,
  };
}

// The day ends: the stall sells what the basket still holds, the night
// resolves (its losses and new named pairs are tallied for the feats),
// and on a season's seventh day the fair judges the season instead of
// showing the night report.
function endDay() {
  sellBasket(state);
  state.lastNight = resolveNight(state);
  const lost = state.lastNight.terraces.reduce((s, t) => s + t.lost, 0);
  state.cropsLostTotal += lost;
  state.seasonCropsLost += lost;
  for (const link of state.lastNight.newLinks) {
    if (!state.pairsEver.includes(link.name)) state.pairsEver.push(link.name);
  }
  checkFeats(state, { type: 'night', report: state.lastNight });
  if (state.dayInSeason === 7) {
    state.lastFair = scoreFair(state);
    state.fairs.push(state.lastFair);
    state.fairGoalLine = nextGradeLine(state.lastFair.points, fairIndexOf(state));
    state.lastFair.featsEarned = checkFeats(state, { type: 'fair', fair: state.lastFair }).map((f) => f.name);
    state.screen = 'fair';
  } else {
    state.screen = 'night';
  }
  checkFeats(state);
}

// Dawn: the forecast weather becomes today's, a new one is drawn, tonight's
// pest is the one the beds were warned about, the cans refill and the
// daylight returns. After a fair the season turns — after winter the year
// turns — and after the sixth winter the campaign ends.
function advanceDay() {
  state.weatherTodayId = state.weatherTomorrowId;
  state.pestTonightId = state.pestTomorrowId;
  if (state.dayInSeason === 7) {
    state.seasonIndex += 1;
    state.dayInSeason = 1;
    state.seasonHarvestPence = 0;
    state.seasonCropsSold = 0;
    state.seasonBonusExtra = 0;
    state.seasonKindsSold = { root: 0, leafy: 0, fruit: 0, tall: 0, flower: 0 };
    state.seasonCropSold = {};
    state.pantryJars = [];
    state.seasonCropsLost = 0;
    if (state.seasonIndex >= SEASONS.length) {
      state.seasonIndex = 0;
      state.yearIndex += 1;
      if (state.yearIndex >= YEARS) {
        state.yearIndex = YEARS - 1;
        state.seasonIndex = SEASONS.length - 1;
        state.screen = 'end';
        return;
      }
    }
  } else {
    state.dayInSeason += 1;
  }
  state.weatherTomorrowId = pickWeather(state.rng, state.seasonIndex);
  state.pestTomorrowId = pickPest(state.rng);
  state.cans = cansPerDay(state);
  state.actions = actionsPerDay(state);
  state.message = '';
  state.screen = 'day';
}

function clickDay(x, y) {
  if (hitRect(SEED_PAGE_BTN, x, y)) {
    const pageCount = Math.ceil(CROPS.length / SEEDS_PER_PAGE);
    state.seedPage = ((state.seedPage ?? 0) + 1) % pageCount;
    return;
  }
  const page = Math.min(state.seedPage ?? 0, Math.ceil(CROPS.length / SEEDS_PER_PAGE) - 1);
  for (let i = 0; i < SEEDS_PER_PAGE; i++) {
    const crop = CROPS[page * SEEDS_PER_PAGE + i];
    if (!crop) break;
    if (hitRect(seedRect(i), x, y)) {
      state.seedId = crop.id;
      state.tool = 'plant';
      state.message = `${crop.name.toUpperCase()} SEED — ${crop.seed}p, RIPE IN ${crop.ripeDays} DAYS`;
      return;
    }
  }
  const toolButtons = [
    ['toolPlant', 'plant'], ['toolWater', 'water'], ['toolPrune', 'prune'], ['toolHarvest', 'harvest'],
  ];
  for (const [key, tool] of toolButtons) {
    if (hitRect(BUTTONS[key], x, y)) { state.tool = tool; return; }
  }
  if (hitRect(BUTTONS.almanac, x, y)) { state.screen = 'catalogue'; return; }
  if (hitRect(BUTTONS.endDay, x, y)) { endDay(); return; }
  const hit = hitPlot(x, y);
  if (!hit) return;
  const actions = { plant: actPlant, water: actWater, prune: actPrune, harvest: actHarvest };
  state.message = actions[state.tool](state, hit.t, hit.c).toUpperCase();
  checkFeats(state);
}

canvas.addEventListener('click', (event) => {
  const { x, y } = canvasPoint(event);
  switch (state.screen) {
    case 'title':
      if (hitRect(BUTTONS.start, x, y)) state.screen = 'day';
      break;
    case 'day':
      clickDay(x, y);
      break;
    case 'night':
      if (hitRect(BUTTONS.dawn, x, y)) advanceDay();
      break;
    case 'fair':
      if (hitRect(BUTTONS.fairNext, x, y)) advanceDay();
      break;
    case 'catalogue':
      if (hitRect(BUTTONS.back, x, y)) { state.screen = 'day'; break; }
      if (hitRect(ALMANAC_PAGE_BTN, x, y)) {
        state.almanacPage = state.almanacPage === 1 ? 0 : 1;
        break;
      }
      if (state.almanacPage === 1) {
        for (let i = 0; i < PRESERVES.length; i++) {
          if (hitRect(catalogueRecipeRect(i), x, y)) {
            state.message = actPreserve(state, PRESERVES[i].id).toUpperCase();
            checkFeats(state);
            break;
          }
        }
        break;
      }
      for (let i = 0; i < CROPS.length; i++) {
        if (hitRect(catalogueCropRect(i), x, y)) {
          state.seedId = CROPS[i].id;
          state.tool = 'plant';
          state.seedPage = Math.floor(i / SEEDS_PER_PAGE);
          state.message = `${CROPS[i].name.toUpperCase()} SEED CARRIED — ${CROPS[i].seed}p, RIPE IN ${CROPS[i].ripeDays} DAYS`;
          break;
        }
      }
      for (let i = 0; i < TOOLS.length; i++) {
        if (hitRect(catalogueToolRect(i), x, y)) {
          state.message = actBuyTool(state, TOOLS[i].id).toUpperCase();
          checkFeats(state);
          break;
        }
      }
      break;
    case 'end':
      if (hitRect(BUTTONS.again, x, y)) { state = newCampaign(seed); state.screen = 'day'; }
      break;
  }
});

canvas.addEventListener('mousemove', (event) => {
  state.mouse = canvasPoint(event);
  const overPlot = hitPlot(state.mouse.x, state.mouse.y) !== null;
  state.pouring = state.tool === 'water' && overPlot;
});

window.addEventListener('keydown', (event) => {
  if (state.screen === 'day') {
    const tools = { 1: 'plant', 2: 'water', 3: 'prune', 4: 'harvest' };
    if (tools[event.key]) state.tool = tools[event.key];
    if (event.key === ' ') { event.preventDefault(); endDay(); }
    if (event.key.toLowerCase() === 'a') { state.almanacPage = 0; state.screen = 'catalogue'; }
    if (event.key.toLowerCase() === 'p') { state.almanacPage = 1; state.screen = 'catalogue'; }
  } else if (state.screen === 'catalogue' && event.key === 'Escape') {
    state.screen = 'day';
  } else if (state.screen === 'night' && event.key === ' ') {
    event.preventDefault();
    advanceDay();
  }
});

function frame() {
  state.clockSec = performance.now() / 1000;
  render(ctx, state);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
