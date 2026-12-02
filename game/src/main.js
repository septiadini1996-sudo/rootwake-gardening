// main.js — ROOTWAKE's wiring: the canvas, the mouse and keyboard, the turn
// of a day (work the beds, end the day, watch the night resolve, dawn), the
// season fairs, and the ?shot= states the screenshots are taken from.

import {
  ACTIONS_PER_DAY, CANS_PER_DAY, SEASONS, actHarvest, actPlant, actPrune,
  actWater, newCampaign, nextGradeLine, pickWeather, scoreFair,
} from './garden.js';
import { resolveNight } from './night.js';
import { BUTTONS, VIEW_H, VIEW_W, hitPlot, hitRect, render, seedRect } from './render.js';
import { CROPS } from './crops.js';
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

// The day ends: the night resolves, and on a season's seventh day the fair
// judges the season instead of showing the night report.
function endDay() {
  state.lastNight = resolveNight(state);
  if (state.dayInSeason === 7) {
    state.lastFair = scoreFair(state);
    state.fairs.push(state.lastFair);
    state.fairGoalLine = nextGradeLine(state.lastFair.points);
    state.screen = 'fair';
  } else {
    state.screen = 'night';
  }
}

// Dawn: the forecast weather becomes today's, a new one is drawn, the cans
// refill and the daylight returns. After a fair the season turns — or, after
// winter, the campaign ends.
function advanceDay() {
  state.weatherTodayId = state.weatherTomorrowId;
  if (state.dayInSeason === 7) {
    state.seasonIndex += 1;
    state.dayInSeason = 1;
    state.seasonHarvestPence = 0;
    state.seasonCropsSold = 0;
    if (state.seasonIndex >= SEASONS.length) {
      state.seasonIndex = SEASONS.length - 1;
      state.screen = 'end';
      return;
    }
  } else {
    state.dayInSeason += 1;
  }
  state.weatherTomorrowId = pickWeather(state.rng, state.seasonIndex);
  state.cans = CANS_PER_DAY;
  state.actions = ACTIONS_PER_DAY;
  state.message = '';
  state.screen = 'day';
}

function clickDay(x, y) {
  for (let i = 0; i < CROPS.length; i++) {
    if (hitRect(seedRect(i), x, y)) {
      state.seedId = CROPS[i].id;
      state.tool = 'plant';
      state.message = `${CROPS[i].name.toUpperCase()} SEED — ${CROPS[i].seed}p, RIPE IN ${CROPS[i].ripeDays} DAYS`;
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
      if (hitRect(BUTTONS.back, x, y)) state.screen = 'day';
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
    if (event.key.toLowerCase() === 'a') state.screen = 'catalogue';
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
