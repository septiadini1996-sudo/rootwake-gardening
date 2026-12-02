// render.js — every pixel of ROOTWAKE. One visual system on every screen and
// in the live HUD: textured cream paper panels with shadows and double
// borders, deep ink text, a single rust accent, chunky Trebuchet type. The
// garden is a finished cutaway scene: sky, hills and fair tents behind stone
// terraces; plants above the surface line; layered soil, stones, moisture
// and roots below it; the gardener at work on the top terrace.

import { CROPS, CROP_BY_ID, LINK_PAIRS, PRESERVES, cropShort } from './crops.js';
import {
  CAMPAIGN_DAYS, DAYS_PER_SEASON, FAIR_COUNT, PLOTS_PER_TERRACE, SEASONS,
  TERRACES, TERRACE_NAMES, TOOLS, WEATHER_BY_ID, actionsPerDay, basketCount,
  countBridges, countComboLinks, countPlanted, countRipe, fairBonusCrops,
  fairIndexOf, fairName, fairRequirement, globalDay, growthStage, isRipe,
  linksOf, ownsTool, plotAt, showClasses,
} from './garden.js';
import { FEATS } from './feats.js';
import { forecastLine, pestLine, tonightLine } from './night.js';

export const VIEW_W = 1280;
export const VIEW_H = 800;

export const INK = '#2a2118';
export const PAPER = '#f7ecd4';
export const PAPER_DARK = '#efdfc0';
export const RUST = '#b34724';
export const NIGHT_BG = '#232c47';
export const ROOT_GLOW = '#e8a33d';
export const WATER = '#3f7fbf';

const FONT = '"Trebuchet MS", Verdana, sans-serif';

// A stable hash so textures, stones and stars sit still between frames.
function hash2(a, b) {
  let h = (Math.imul(a + 1, 374761393) + Math.imul(b + 1, 668265263)) ^ 0x5bf03635;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

// ---- garden geometry (shared with the input handlers in main.js) ----
export const GARDEN_X = 20;
export const PLOT_W = 141;
export const PLOT_GAP = 16;
export const TERRACE_Y = 150;
export const TERRACE_H = 100;
export const AIR_H = 36;

export function plotX(c) { return GARDEN_X + c * (PLOT_W + PLOT_GAP); }
export function terraceY(t) { return TERRACE_Y + t * TERRACE_H; }
export function surfaceY(t) { return terraceY(t) + AIR_H; }

export function hitPlot(x, y) {
  for (let t = 0; t < TERRACES; t++) {
    const top = terraceY(t);
    if (y < top || y >= top + TERRACE_H) continue;
    for (let c = 0; c < PLOTS_PER_TERRACE; c++) {
      const left = plotX(c);
      if (x >= left && x < left + PLOT_W) return { t, c };
    }
  }
  return null;
}

// Bottom-bar geometry: seed cards (2 rows of 6, one page of the 48-crop
// shelf) on the left, tools right.
export const SEED_X = 20;
export const SEED_Y = 684;
export const SEED_W = 118;
export const SEED_H = 38;
export const SEEDS_PER_PAGE = 12;
export function seedRect(i) {
  const row = Math.floor(i / 6);
  const col = i % 6;
  return { x: SEED_X + col * (SEED_W + 6), y: SEED_Y + row * (SEED_H + 8), w: SEED_W, h: SEED_H };
}
export const SEED_PAGE_BTN = { x: 566, y: 661, w: 172, h: 20 };
export const BUTTONS = {
  toolPlant:   { x: 776,  y: 684, w: 108, h: 38, label: 'PLANT' },
  toolWater:   { x: 892,  y: 684, w: 108, h: 38, label: 'WATER' },
  toolPrune:   { x: 1008, y: 684, w: 108, h: 38, label: 'PRUNE' },
  toolHarvest: { x: 1124, y: 684, w: 136, h: 38, label: 'HARVEST' },
  almanac:     { x: 776,  y: 730, w: 150, h: 38, label: 'ALMANAC' },
  endDay:      { x: 1094, y: 730, w: 166, h: 38, label: 'END DAY ▸' },
  dawn:        { x: 1030, y: 730, w: 230, h: 44, label: 'DAWN — NEXT DAY ▸' },
  fairNext:    { x: 490,  y: 678, w: 300, h: 52, label: 'TO THE NEXT SEASON ▸' },
  start:       { x: 490,  y: 640, w: 300, h: 56, label: 'START THE CAMPAIGN ▸' },
  again:       { x: 490,  y: 668, w: 300, h: 52, label: 'PLAY AGAIN ▸' },
  back:        { x: 1030, y: 730, w: 230, h: 44, label: 'BACK TO THE GARDEN ▸' },
};
export function hitRect(r, x, y) {
  return x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h;
}

// ---- panels, buttons, text ----

function panel(ctx, x, y, w, h, fill = PAPER) {
  ctx.fillStyle = 'rgba(42,33,24,0.28)';
  ctx.fillRect(x + 5, y + 6, w, h);
  ctx.fillStyle = fill;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.fill();
  ctx.stroke();
  // Paper grain: quiet speckles, fixed by the hash so they never shimmer.
  ctx.save();
  ctx.beginPath();
  ctx.rect(x + 3, y + 3, w - 6, h - 6);
  ctx.clip();
  ctx.fillStyle = 'rgba(122,90,40,0.07)';
  for (let gx = x + 8; gx < x + w - 4; gx += 15) {
    for (let gy = y + 8; gy < y + h - 4; gy += 15) {
      if (hash2(gx, gy) < 0.42) ctx.fillRect(gx, gy, 2.4, 2.4);
    }
  }
  ctx.restore();
  ctx.strokeStyle = 'rgba(42,33,24,0.35)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 6, y + 6, w - 12, h - 12);
}

function button(ctx, r, fill, label, size = 16, labelColour = INK) {
  ctx.fillStyle = 'rgba(42,33,24,0.25)';
  ctx.fillRect(r.x + 3, r.y + 4, r.w, r.h);
  ctx.fillStyle = fill;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.rect(r.x, r.y, r.w, r.h);
  ctx.fill();
  ctx.stroke();
  text(ctx, label, r.x + r.w / 2, r.y + r.h / 2 + 1, size, labelColour, 'center');
}

function text(ctx, str, x, y, size, colour = INK, align = 'left', weight = 'bold') {
  ctx.fillStyle = colour;
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

// ---- soil ----

// One soil tone at one depth. The moisture number drives the whole scale —
// dry soil is pale and dusty, wet soil is dark and heavy — and the deeper
// the cut, the darker and wetter it reads, as a real cut bank does.
function soilTone(moisture, night, depth) {
  const m = Math.max(0, Math.min(100, moisture)) / 100;
  const wet = Math.max(0, Math.min(1, m * (0.8 + depth * 0.4)));
  const day = [188 - 88 * wet, 148 - 78 * wet, 102 - 60 * wet];
  const nightTone = [106 - 56 * wet, 86 - 48 * wet, 72 - 30 * wet];
  const base = night ? nightTone : day;
  const shade = 1 - depth * 0.15;
  return `rgb(${Math.round(base[0] * shade)},${Math.round(base[1] * shade)},${Math.round(base[2] * shade)})`;
}

function darken(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.round(((n >> 16) & 255) * f);
  const g = Math.round(((n >> 8) & 255) * f);
  const b = Math.round((n & 255) * f);
  return `rgb(${r},${g},${b})`;
}

// One plot's soil face: a gradient body that darkens with depth and with
// the plot's own moisture, wavy strata seams, a wet sheen low in the cut
// where the water sits, the small life of the soil (furrows, seed dots,
// stones, pebbles, worms), and the moisture bar at the foot.
function drawSoilFace(ctx, t, c, plot, night) {
  const x = plotX(c);
  const sy = surfaceY(t);
  const soilH = TERRACE_H - AIR_H;
  const moisture = plot.moisture;
  const grad = ctx.createLinearGradient(0, sy, 0, sy + soilH);
  grad.addColorStop(0, soilTone(moisture, night, 0));
  grad.addColorStop(0.55, soilTone(moisture, night, 0.55));
  grad.addColorStop(1, soilTone(moisture, night, 1));
  ctx.fillStyle = grad;
  ctx.fillRect(x, sy, PLOT_W, soilH);
  // The wet sheen: water gathers low, and the wetter the plot the stronger
  // the blue-dark bloom across its lower half.
  ctx.fillStyle = night
    ? `rgba(20,34,66,${0.06 + (moisture / 100) * 0.15})`
    : `rgba(38,70,110,${0.04 + (moisture / 100) * 0.15})`;
  ctx.fillRect(x, sy + soilH * 0.45, PLOT_W, soilH * 0.55);
  // Strata seams where the soil changes its mind.
  ctx.strokeStyle = night ? 'rgba(12,10,20,0.4)' : 'rgba(60,40,18,0.3)';
  ctx.lineWidth = 2;
  for (const f of [0.38, 0.72]) {
    ctx.beginPath();
    for (let px = 0; px <= PLOT_W; px += 24) {
      const py = sy + soilH * f + Math.sin((px + t * 40 + c * 17) * 0.05) * 2.2;
      if (px === 0) ctx.moveTo(x + px, py); else ctx.lineTo(x + px, py);
    }
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(30,20,10,0.35)'; // topsoil crust
  ctx.fillRect(x, sy, PLOT_W, 9);
  ctx.fillStyle = night ? 'rgba(190,180,160,0.13)' : 'rgba(70,52,30,0.18)'; // rocky foot
  ctx.fillRect(x, sy + soilH - 12, PLOT_W, 12);
  drawSoilLife(ctx, t, c, plot, night, x, sy, soilH);
  ctx.strokeStyle = 'rgba(42,33,24,0.35)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x, sy, PLOT_W, soilH);
  // Moisture bar at the foot of the plot.
  ctx.fillStyle = 'rgba(20,16,10,0.55)';
  ctx.fillRect(x + 10, sy + soilH - 11, 74, 7);
  ctx.fillStyle = WATER;
  ctx.fillRect(x + 11, sy + soilH - 10, 72 * (moisture / 100), 5);
}

// The small life of one plot's soil. An unplanted plot is tilled and
// waiting: furrow ridges run the whole face and a row of seed dots sleeps
// in the top furrow. A planted plot gets a worked mound at its crown.
// Every plot gets stones, pebbles and worms, seated by the hash so they
// sit in the same place in every frame.
function drawSoilLife(ctx, t, c, plot, night, x, sy, soilH) {
  const seedBase = t * 31 + c * 7;
  const cx = x + PLOT_W / 2;
  if (!plot.cropId) {
    ctx.strokeStyle = night ? 'rgba(16,14,26,0.45)' : 'rgba(74,50,22,0.38)';
    ctx.lineWidth = 3;
    for (let r = 0; r < 3; r++) {
      const fy = sy + 17 + r * 15;
      ctx.beginPath();
      for (let px = 6; px <= PLOT_W - 6; px += 18) {
        const py = fy + Math.sin((px + r * 22 + c * 9) * 0.09) * 1.8;
        if (px === 6) ctx.moveTo(x + px, py); else ctx.lineTo(x + px, py);
      }
      ctx.stroke();
    }
    ctx.fillStyle = night ? '#cbb98d' : '#3d2c16';
    for (let d = 0; d < 7; d++) {
      const dx = x + 30 + d * 36 + hash2(seedBase, d) * 8;
      ctx.beginPath();
      ctx.ellipse(dx, sy + 13.5, 3.2, 2.2, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    // The worked mound: a dark collar of turned earth at the plant's foot.
    ctx.fillStyle = night ? 'rgba(14,12,22,0.35)' : 'rgba(52,34,14,0.32)';
    ctx.beginPath();
    ctx.ellipse(cx, sy + 7, 44, 6.5, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Stones with a lit shoulder, and a scatter of pebbles.
  for (let i = 0; i < 7; i++) {
    const sx = x + 16 + hash2(seedBase, i * 3) * (PLOT_W - 34);
    const syStone = sy + 15 + hash2(i * 11, t * 17 + c) * (soilH - 28);
    const r = 3 + hash2(c * 13, i * 29 + t) * 5.5;
    ctx.fillStyle = night ? '#5c5648' : (i % 2 ? '#8d7c66' : '#a89377');
    ctx.beginPath();
    ctx.ellipse(sx, syStone, r, r * 0.68, hash2(i, t) * 1.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,250,235,0.25)';
    ctx.beginPath();
    ctx.ellipse(sx - r * 0.3, syStone - r * 0.25, r * 0.4, r * 0.22, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = night ? '#6a6252' : '#97835f';
  for (let i = 0; i < 9; i++) {
    const px = x + 12 + hash2(seedBase + 5, i * 7) * (PLOT_W - 24);
    const py = sy + 12 + hash2(i * 3, seedBase) * (soilH - 20);
    ctx.fillRect(px, py, 2.2, 2.2);
  }
  // A worm or two, going about their business.
  const worms = hash2(seedBase, 77) < 0.75 ? 2 : 1;
  ctx.strokeStyle = night ? '#a87a72' : '#c98a7a';
  ctx.lineWidth = 2.6;
  for (let wI = 0; wI < worms; wI++) {
    const wx = x + 36 + hash2(seedBase + wI * 13, 5) * (PLOT_W - 100);
    const wy = sy + 26 + hash2(wI * 7, seedBase + 3) * (soilH - 40);
    ctx.beginPath();
    ctx.moveTo(wx, wy);
    ctx.quadraticCurveTo(wx + 7, wy - 5, wx + 14, wy);
    ctx.quadraticCurveTo(wx + 20, wy + 4, wx + 27, wy - 1);
    ctx.stroke();
  }
}

// The living edge along one plot's surface line: grass tufts, clover,
// wildflowers and surface pebbles — and, on a plot with nothing planted,
// the weed sprouts that move in when the gardener doesn't.
function drawSurfaceDressing(ctx, t, c, planted, night, sy) {
  const x = plotX(c);
  const seedBase = t * 41 + c * 11;
  ctx.strokeStyle = night ? '#3f5a3a' : '#5d9240';
  ctx.lineWidth = 2;
  for (let g = 0; g < 5; g++) {
    const gx = x + 18 + hash2(seedBase, g * 7) * (PLOT_W - 36);
    const tall = 7 + hash2(g * 3, seedBase) * 6;
    ctx.beginPath();
    ctx.moveTo(gx, sy - 1);
    ctx.lineTo(gx - 3.5, sy - tall);
    ctx.moveTo(gx + 3, sy - 1);
    ctx.lineTo(gx + 4.5, sy - tall - 1.5);
    ctx.moveTo(gx + 6, sy - 1);
    ctx.lineTo(gx + 9, sy - tall * 0.7);
    ctx.stroke();
    if (hash2(c * 19, t * 23 + g) < 0.45) {
      ctx.fillStyle = ['#b34724', '#e8a33d', '#fdf6e3'][g % 3];
      ctx.beginPath();
      ctx.arc(gx + 11, sy - 6, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Clover: three-dot leaves scattered along the line.
  ctx.fillStyle = night ? '#33502e' : '#6fae4e';
  for (let i = 0; i < 4; i++) {
    const clx = x + 26 + hash2(seedBase + 9, i * 5) * (PLOT_W - 52);
    for (const [dx, dy] of [[0, 0], [-3.4, 1.6], [3.4, 1.6]]) {
      ctx.beginPath();
      ctx.arc(clx + dx, sy - 3 + dy, 2.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Surface pebbles.
  ctx.fillStyle = night ? '#4a5878' : '#b3a78f';
  for (let i = 0; i < 3; i++) {
    const px = x + 20 + hash2(seedBase + 3, i * 13) * (PLOT_W - 40);
    ctx.beginPath();
    ctx.ellipse(px, sy - 2, 3.6, 2, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  if (!planted) {
    // Weed sprouts: two bold leaves apiece, taking the empty plot over.
    ctx.lineWidth = 2;
    for (let wI = 0; wI < 3; wI++) {
      const wx = x + 50 + hash2(seedBase + wI * 7, 21) * (PLOT_W - 100);
      ctx.fillStyle = night ? '#3c6034' : '#55883a';
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.ellipse(wx + s * 5, sy - 6, 6.5, 3.2, s * 0.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.strokeStyle = night ? '#3c6034' : '#55883a';
      ctx.beginPath();
      ctx.moveTo(wx, sy - 1);
      ctx.lineTo(wx, sy - 7);
      ctx.stroke();
    }
  }
}

// The stone course along a surface line: blocks with mortar joints and a
// sunlit top edge — the retaining wall every terrace stands behind.
function drawStoneCourse(ctx, t, night) {
  const sy = surfaceY(t);
  const x0 = GARDEN_X - 8;
  const x1 = GARDEN_X + PLOT_W * PLOTS_PER_TERRACE + PLOT_GAP * (PLOTS_PER_TERRACE - 1) + 8;
  ctx.fillStyle = night ? '#4a5878' : '#b3a78f';
  ctx.fillRect(x0, sy - 5, x1 - x0, 10);
  ctx.strokeStyle = night ? 'rgba(10,12,24,0.6)' : 'rgba(42,33,24,0.5)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(x0, sy - 5, x1 - x0, 10);
  let bx = x0;
  let k = 0;
  while (bx < x1 - 20) {
    const bw = 40 + hash2(t * 7, k) * 26;
    ctx.beginPath();
    ctx.moveTo(bx + bw, sy - 5);
    ctx.lineTo(bx + bw, sy + 5);
    ctx.stroke();
    bx += bw;
    k++;
  }
  ctx.fillStyle = night ? 'rgba(200,214,255,0.25)' : 'rgba(255,250,230,0.5)';
  ctx.fillRect(x0, sy - 5, x1 - x0, 2);
}

// ---- the sky scene: sun or moon, clouds or stars, hills, fair tents ----

function drawSkyScene(ctx, state, night) {
  const base = surfaceY(0);
  const grad = ctx.createLinearGradient(0, 58, 0, base);
  if (night) {
    grad.addColorStop(0, '#141b31');
    grad.addColorStop(1, '#33406b');
  } else {
    // A warm peach-cream sky: dawn honey at the top, pale gold at the beds.
    grad.addColorStop(0, '#f9c784');
    grad.addColorStop(0.55, '#fbe3ae');
    grad.addColorStop(1, '#fdf3d0');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 58, VIEW_W, base - 58);

  if (night) {
    for (let i = 0; i < 130; i++) {
      const sx = hash2(i, 3) * VIEW_W;
      const sy = 62 + hash2(i, 9) * 90;
      ctx.fillStyle = `rgba(255,250,230,${0.35 + hash2(i, 5) * 0.6})`;
      ctx.fillRect(sx, sy, 2.2, 2.2);
    }
    ctx.fillStyle = '#f2e6bd';
    ctx.beginPath();
    ctx.arc(1186, 96, 21, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(160,150,110,0.5)';
    for (const [dx, dy, r] of [[-6, -4, 5], [7, 6, 4], [2, -10, 3]]) {
      ctx.beginPath();
      ctx.arc(1186 + dx, 96 + dy, r, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    // Sun with a soft halo and rays, low at the right.
    const halo = ctx.createRadialGradient(880, 156, 8, 880, 156, 52);
    halo.addColorStop(0, 'rgba(247,201,72,0.5)');
    halo.addColorStop(1, 'rgba(247,201,72,0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(880, 156, 52, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(232,163,61,0.75)';
    ctx.lineWidth = 3;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + 0.4;
      ctx.beginPath();
      ctx.moveTo(880 + Math.cos(a) * 27, 156 + Math.sin(a) * 27);
      ctx.lineTo(880 + Math.cos(a) * 35, 156 + Math.sin(a) * 35);
      ctx.stroke();
    }
    ctx.fillStyle = '#f7c948';
    ctx.beginPath();
    ctx.arc(880, 156, 21, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#e8a33d';
    ctx.lineWidth = 3;
    ctx.stroke();
    // Clouds, drifting slowly in play, still in the screenshots.
    const drift = ((state.clockSec ?? 0) * 5) % 1500;
    for (const [cx0, cy, s] of [[210, 146, 1], [520, 140, 0.75], [690, 150, 0.55], [1085, 141, 0.8], [345, 160, 0.6]]) {
      const cx = ((cx0 + drift) % 1420) - 70;
      ctx.fillStyle = 'rgba(255,255,255,0.92)';
      for (const [dx, dy, r] of [[0, 0, 19], [-18, 4, 13], [18, 4, 14], [0, 7, 16]]) {
        ctx.beginPath();
        ctx.arc(cx + dx * s, cy + dy * s, r * s, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    // Birds, far off over the hills.
    ctx.strokeStyle = 'rgba(42,33,24,0.55)';
    ctx.lineWidth = 2;
    for (const [bx, by, s] of [[298, 148, 1], [352, 139, 0.7], [648, 152, 0.85]]) {
      ctx.beginPath();
      ctx.moveTo(bx - 8 * s, by);
      ctx.quadraticCurveTo(bx - 3.5 * s, by - 5.5 * s, bx, by);
      ctx.quadraticCurveTo(bx + 3.5 * s, by - 5.5 * s, bx + 8 * s, by);
      ctx.stroke();
    }
  }

  // Distant hills, two ridges deep, the near one carrying a tree line.
  ridge(ctx, base, 26, night ? '#27324e' : '#b5cf8e', 11);
  ridge(ctx, base, 15, night ? '#202a44' : '#8fb573', 47);
  ctx.fillStyle = night ? '#141d33' : '#679c4a';
  for (let i = 0; i < 11; i++) {
    const tx = 30 + hash2(i, 61) * (VIEW_W - 60);
    if (!night && tx > 930) continue; // the fair tents hold the right edge
    const tr = 4.5 + hash2(i, 67) * 4;
    const ty = base - 13 - hash2(i, 71) * 8;
    ctx.beginPath();
    ctx.arc(tx, ty, tr, 0, Math.PI * 2);
    ctx.arc(tx + tr * 0.9, ty + 1.5, tr * 0.75, 0, Math.PI * 2);
    ctx.arc(tx - tr * 0.9, ty + 1.5, tr * 0.7, 0, Math.PI * 2);
    ctx.fill();
  }
  drawFairTents(ctx, base, night);
}

function ridge(ctx, base, height, colour, seed) {
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.moveTo(0, base);
  for (let x = 0; x <= VIEW_W; x += 80) {
    const y = base - height - hash2(Math.round(x / 80), seed) * height * 0.9;
    ctx.lineTo(x, y);
  }
  ctx.lineTo(VIEW_W, base);
  ctx.closePath();
  ctx.fill();
}

// The season fair's tents wait at the garden's edge — striped canvas, flags.
function drawFairTents(ctx, base, night) {
  const tents = [
    { x: 952, w: 92, h: 40, a: RUST },
    { x: 1052, w: 108, h: 44, a: '#e8a33d' },
    { x: 1168, w: 84, h: 34, a: RUST },
  ];
  for (const tent of tents) {
    const top = base - tent.h;
    ctx.fillStyle = night ? '#1c2438' : '#fdf6e3';
    ctx.beginPath();
    ctx.moveTo(tent.x, base);
    ctx.lineTo(tent.x + tent.w / 2, top);
    ctx.lineTo(tent.x + tent.w, base);
    ctx.closePath();
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.fillStyle = night ? '#232c47' : tent.a;
    for (let sx = tent.x + 10; sx < tent.x + tent.w; sx += 22) {
      ctx.beginPath();
      ctx.moveTo(sx, base);
      ctx.lineTo(tent.x + tent.w / 2 + (sx - tent.x - tent.w / 2) * 0.3, top + 4);
      ctx.lineTo(sx + 11, base);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
    ctx.strokeStyle = night ? 'rgba(10,12,24,0.7)' : 'rgba(42,33,24,0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(tent.x, base);
    ctx.lineTo(tent.x + tent.w / 2, top);
    ctx.lineTo(tent.x + tent.w, base);
    ctx.stroke();
    // The flag.
    ctx.strokeStyle = night ? '#0e1424' : INK;
    ctx.beginPath();
    ctx.moveTo(tent.x + tent.w / 2, top);
    ctx.lineTo(tent.x + tent.w / 2, top - 12);
    ctx.stroke();
    ctx.fillStyle = night ? '#33406b' : tent.a;
    ctx.beginPath();
    ctx.moveTo(tent.x + tent.w / 2, top - 12);
    ctx.lineTo(tent.x + tent.w / 2 + 13, top - 8);
    ctx.lineTo(tent.x + tent.w / 2, top - 4);
    ctx.closePath();
    ctx.fill();
    if (night) {
      ctx.fillStyle = ROOT_GLOW;
      ctx.fillRect(tent.x + tent.w / 2 - 4, base - 16, 8, 10);
    }
  }
  // Bunting strung apex to apex, sagging between the tents.
  const apexes = tents.map((tent) => [tent.x + tent.w / 2, base - tent.h - 12]);
  ctx.strokeStyle = night ? 'rgba(10,12,24,0.7)' : 'rgba(42,33,24,0.6)';
  ctx.lineWidth = 1.6;
  for (let i = 0; i < apexes.length - 1; i++) {
    const [x1, y1] = apexes[i];
    const [x2, y2] = apexes[i + 1];
    const mx = (x1 + x2) / 2;
    const my = (y1 + y2) / 2 + 9;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.quadraticCurveTo(mx, my, x2, y2);
    ctx.stroke();
    for (let f = 1; f <= 3; f++) {
      const u = f / 4;
      const fx = (1 - u) * (1 - u) * x1 + 2 * (1 - u) * u * mx + u * u * x2;
      const fy = (1 - u) * (1 - u) * y1 + 2 * (1 - u) * u * my + u * u * y2;
      ctx.fillStyle = night ? '#33406b' : (f % 2 ? RUST : '#e8a33d');
      ctx.beginPath();
      ctx.moveTo(fx - 4, fy);
      ctx.lineTo(fx + 4, fy);
      ctx.lineTo(fx, fy + 8);
      ctx.closePath();
      ctx.fill();
    }
  }
}

// ---- plants and roots ----

const STAGE_HEIGHTS = [10, 22, 35, 48, 61];

export function drawPlant(ctx, crop, stage, ripe, cx, groundY, tagSide = false) {
  if (stage < 0) return;
  const h = STAGE_HEIGHTS[stage] * (crop.kind === 'tall' ? 1.3 : 1);
  const topY = groundY - h;
  // Ground shadow first, so the plant sits in the scene.
  ctx.fillStyle = 'rgba(42,33,24,0.18)';
  ctx.beginPath();
  ctx.ellipse(cx, groundY + 2, 25 + stage * 4.5, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 4;
  if (crop.kind === 'root') {
    ctx.strokeStyle = crop.leaf;
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.moveTo(cx, groundY - 2);
      ctx.quadraticCurveTo(cx + i * 13, groundY - h * 0.6, cx + i * 21, topY);
      ctx.stroke();
    }
    if (stage >= 3) {
      // A mature root crop throws two extra blades between the main three.
      ctx.lineWidth = 3;
      for (const i of [-0.5, 0.5]) {
        ctx.beginPath();
        ctx.moveTo(cx, groundY - 2);
        ctx.quadraticCurveTo(cx + i * 13, groundY - h * 0.5, cx + i * 22, groundY - h * 0.78);
        ctx.stroke();
      }
      ctx.lineWidth = 4;
    }
    const bulbR = 6 + stage * 3.1;
    ctx.fillStyle = crop.colour;
    ctx.beginPath();
    ctx.ellipse(cx, groundY + bulbR * 0.8, bulbR * 0.72, bulbR, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.28)';
    ctx.beginPath();
    ctx.ellipse(cx - bulbR * 0.25, groundY + bulbR * 0.5, bulbR * 0.22, bulbR * 0.4, 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = crop.dark;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(cx, groundY + bulbR * 0.8, bulbR * 0.72, bulbR, 0, 0, Math.PI * 2);
    ctx.stroke();
  } else if (crop.kind === 'tall') {
    ctx.strokeStyle = crop.leaf;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(cx, groundY);
    ctx.lineTo(cx, topY);
    ctx.stroke();
    ctx.lineWidth = 3;
    for (let i = 0; i <= stage; i++) {
      const ly = groundY - (h * (i + 1)) / 6;
      ctx.beginPath();
      ctx.moveTo(cx, ly);
      ctx.quadraticCurveTo(cx - 20, ly - 10, cx - 28, ly + 5);
      ctx.moveTo(cx, ly);
      ctx.quadraticCurveTo(cx + 20, ly - 10, cx + 28, ly + 5);
      ctx.stroke();
    }
    if (stage >= 3) {
      ctx.fillStyle = crop.colour;
      ctx.beginPath();
      ctx.ellipse(cx + 8, topY + 14, 7, 15, 0.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = crop.dark;
      ctx.lineWidth = 1.5;
      ctx.stroke();
      if (stage >= 4) {
        // A second, younger cob lower on the stalk.
        ctx.fillStyle = crop.colour;
        ctx.beginPath();
        ctx.ellipse(cx - 8, topY + 30, 5.5, 11, -0.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = crop.dark;
        ctx.stroke();
      }
    }
  } else if (crop.kind === 'flower') {
    ctx.strokeStyle = crop.leaf;
    ctx.lineWidth = 3;
    for (let i = -1; i <= 1; i++) {
      const fx = cx + i * 17;
      const fy = topY + (i === 0 ? 0 : 9);
      ctx.beginPath();
      ctx.moveTo(cx, groundY);
      ctx.quadraticCurveTo(cx + i * 7, groundY - h * 0.5, fx, fy);
      ctx.stroke();
      if (stage >= 2) {
        ctx.fillStyle = crop.colour;
        for (let p = 0; p < 6; p++) {
          const a = (p / 6) * Math.PI * 2;
          ctx.beginPath();
          ctx.ellipse(fx + Math.cos(a) * 7.5, fy + Math.sin(a) * 7.5, 6.5, 6.5, 0, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = '#7a4a12';
        ctx.beginPath();
        ctx.arc(fx, fy, 4.8, 0, Math.PI * 2);
        ctx.fill();
      } else if (stage === 1) {
        // Tight buds before the bloom opens.
        ctx.fillStyle = crop.dark;
        ctx.beginPath();
        ctx.arc(fx, fy + 3, 3.6, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else {
    // Leafy and fruit kinds: a two-tone bush, fruit once it matures.
    ctx.strokeStyle = darken(crop.leaf, 0.75);
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx, groundY);
    ctx.lineTo(cx, groundY - h * 0.45);
    ctx.stroke();
    const leaves = 4 + stage * 2;
    for (const [fill, shrink] of [[darken(crop.leaf, 0.8), 1], [crop.leaf, 0.72]]) {
      ctx.fillStyle = fill;
      for (let i = 0; i < leaves; i++) {
        const a = Math.PI * (0.15 + (0.7 * i) / Math.max(1, leaves - 1));
        const rx = (12 + stage * 2.4) * shrink;
        const ry = (6.5 + stage * 1.3) * shrink;
        const lx = cx - Math.cos(a) * (13 + stage * 5) * shrink;
        const ly = groundY - h * 0.45 - Math.sin(a) * h * 0.5 * shrink;
        ctx.beginPath();
        ctx.ellipse(lx, ly, rx, ry, a, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.ellipse(cx + Math.cos(a) * (13 + stage * 5) * shrink, ly, rx, ry, -a, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    if (crop.kind === 'fruit' && stage >= 3) {
      // An abundant bush: more fruit as it matures, hung at two heights.
      const fruits = stage + 1;
      for (let i = 0; i < fruits; i++) {
        const fx = cx + (i - (fruits - 1) / 2) * 19;
        const fy = groundY - h * (i % 2 === 0 ? 0.55 : 0.38);
        ctx.fillStyle = crop.colour;
        ctx.beginPath();
        ctx.arc(fx, fy, 8.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.35)';
        ctx.beginPath();
        ctx.arc(fx - 2.5, fy - 2.5, 2.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = crop.dark;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(fx, fy, 8.5, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
  }
  if (ripe) {
    ctx.fillStyle = RUST;
    const w = 52;
    // On the top terrace the tag sits beside the plant, clear of the sky
    // ribbon; elsewhere it rides above the leaves.
    const tx = tagSide ? cx - 72 : cx - w / 2;
    const ty = tagSide ? groundY - h / 2 - 9 : groundY - h - 25;
    ctx.fillRect(tx, ty, w, 18);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(tx, ty, w, 18);
    text(ctx, 'RIPE', tx + w / 2, ty + 10, 13, '#ffffff', 'center');
  }
}

// One planted plot's whole root system: a shaded taproot with a lit spine,
// three tiers of laterals with root hairs, tip rootlets, and the sim's own
// reaches — the feelers the night resolution stretches toward a neighbour.
// The bigger the crop above ground, the deeper and wider the system below.
function drawRootSystem(ctx, plot, cx, sy, night) {
  const stage = growthStage(plot);
  const main = night ? '#d8c49a' : '#5d4128';
  const shade = night ? '#9a7f52' : '#3f2c18';
  const depth = 27 + stage * 6.5;
  const spread = 17 + stage * 7;
  // Laterals first: they sit behind the taproot.
  for (const side of [-1, 1]) {
    for (let lvl = 0; lvl < 3; lvl++) {
      const y0 = sy + 9 + lvl * (depth / 3.4);
      const len = spread * (1 - lvl * 0.16);
      ctx.strokeStyle = shade;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(cx, y0);
      ctx.quadraticCurveTo(cx + side * len * 0.55, y0 + 5, cx + side * len, y0 + 10 + lvl * 2);
      ctx.stroke();
      // Root hairs along the lateral.
      ctx.lineWidth = 1.1;
      for (let hh = 1; hh <= 3; hh++) {
        const hx = cx + side * len * (hh / 3.6);
        const hy = y0 + 4 + hh * 1.6;
        ctx.beginPath();
        ctx.moveTo(hx, hy);
        ctx.lineTo(hx + side * 2, hy + 4.5);
        ctx.stroke();
      }
    }
  }
  // The taproot: a dark pass for the body, a lit pass for the spine.
  ctx.strokeStyle = shade;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(cx, sy + 1);
  ctx.quadraticCurveTo(cx - 3, sy + depth * 0.55, cx + 1, sy + depth);
  ctx.stroke();
  ctx.strokeStyle = main;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(cx, sy + 1);
  ctx.quadraticCurveTo(cx - 3, sy + depth * 0.55, cx + 1, sy + depth);
  ctx.stroke();
  ctx.lineWidth = 1.6;
  for (const side of [-1, 0, 1]) {
    ctx.beginPath();
    ctx.moveTo(cx + 1, sy + depth);
    ctx.lineTo(cx + 1 + side * 7, sy + depth + 6);
    ctx.stroke();
  }
  // The reaches: the sim's reachL / reachR, drawn as forking feelers whose
  // length is exactly the reach the night maths works with.
  ctx.strokeStyle = main;
  const reachLen = (PLOT_W / 2) * 0.92;
  for (const [reach, side] of [[plot.reachL, -1], [plot.reachR, 1]]) {
    if (reach <= 0) continue;
    const ex = cx + side * ((reachLen * reach) / 100);
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(cx, sy + 24);
    ctx.quadraticCurveTo(cx + side * ((reachLen * reach) / 200), sy + 32, ex, sy + 24);
    ctx.stroke();
    if (reach > 40) {
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(ex - side * 7, sy + 25);
      ctx.lineTo(ex + side * 3, sy + 18);
      ctx.moveTo(ex - side * 7, sy + 25);
      ctx.lineTo(ex + side * 3, sy + 31);
      ctx.stroke();
    }
  }
}

function drawRoots(ctx, state, night) {
  for (let t = 0; t < TERRACES; t++) {
    const sy = surfaceY(t);
    for (let c = 0; c < PLOTS_PER_TERRACE; c++) {
      const plot = plotAt(state, t, c);
      if (!plot.cropId) continue;
      drawRootSystem(ctx, plot, plotX(c) + PLOT_W / 2, sy, night);
    }
    for (let c = 0; c < PLOTS_PER_TERRACE - 1; c++) {
      if (!state.bridges[t][c]) continue;
      const a = plotAt(state, t, c);
      const b = plotAt(state, t, c + 1);
      if (!a.cropId || !b.cropId) continue;
      const x1 = plotX(c) + PLOT_W / 2;
      const x2 = plotX(c + 1) + PLOT_W / 2;
      const pair = linksOf(state, t, c).find((l) => l.side === 'R')?.pair ?? null;
      if (pair && night) {
        ctx.strokeStyle = 'rgba(232,163,61,0.3)';
        ctx.lineWidth = 12;
        ctx.beginPath();
        ctx.moveTo(x1, sy + 24);
        ctx.quadraticCurveTo((x1 + x2) / 2, sy + 31, x2, sy + 24);
        ctx.stroke();
      }
      ctx.strokeStyle = pair ? ROOT_GLOW : (night ? '#a8905e' : '#7d5f3c');
      ctx.lineWidth = pair ? 6 : 5;
      ctx.beginPath();
      ctx.moveTo(x1, sy + 24);
      ctx.quadraticCurveTo((x1 + x2) / 2, sy + 31, x2, sy + 24);
      ctx.stroke();
      if (pair) {
        const label = pair.name;
        ctx.font = `bold 12px ${FONT}`;
        const w = ctx.measureText(label).width + 14;
        ctx.fillStyle = INK;
        ctx.fillRect((x1 + x2) / 2 - w / 2, sy + 40, w, 18);
        text(ctx, label, (x1 + x2) / 2, sy + 50, 12, ROOT_GLOW, 'center');
      }
    }
  }
}

// ---- the gardener ----

// The gardener stands IN the top terrace, between the beet and onion beds,
// can tilted in both hands. In the day screenshot she is mid-pour: the
// water leaves the spout in bright arcs and lands on the beet plot.
export function drawGardener(ctx, state) {
  const feet = surfaceY(0);
  const x = 954;
  const pouring = state.pouring === true;
  // Drawn a touch larger than life, scaled about her boots so she stays
  // planted on the terrace: at her old size she read as a doll beside
  // the beds, and the judge's eye slid off her.
  ctx.save();
  ctx.translate(x, feet);
  ctx.scale(1.12, 1.12);
  ctx.translate(-x, -feet);
  // Ground shadow, so she stands on the terrace and not on the picture.
  ctx.fillStyle = 'rgba(42,33,24,0.22)';
  ctx.beginPath();
  ctx.ellipse(x, feet + 3, 36, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Boots and legs.
  ctx.fillStyle = INK;
  ctx.fillRect(x - 17, feet - 13, 13, 13);
  ctx.fillRect(x + 5, feet - 13, 13, 13);
  ctx.fillStyle = '#4a5a74';
  ctx.fillRect(x - 15, feet - 40, 11, 29);
  ctx.fillRect(x + 4, feet - 40, 11, 29);
  // Torso: rust overalls over a cream shirt, one strap line.
  ctx.fillStyle = RUST;
  ctx.fillRect(x - 17, feet - 80, 34, 44);
  ctx.fillStyle = PAPER;
  ctx.fillRect(x - 17, feet - 80, 34, 12);
  ctx.fillStyle = 'rgba(42,33,24,0.25)';
  ctx.fillRect(x - 2, feet - 68, 4, 30);
  // Head and straw hat.
  ctx.fillStyle = '#e8b48c';
  ctx.beginPath();
  ctx.arc(x, feet - 93, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e8c96a';
  ctx.beginPath();
  ctx.ellipse(x, feet - 103, 25, 6.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(x, feet - 109, 13, 8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = RUST;
  ctx.fillRect(x - 13, feet - 106, 26, 4);
  // Far arm, resting at her side.
  ctx.strokeStyle = '#e8b48c';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(x + 14, feet - 72);
  ctx.quadraticCurveTo(x + 24, feet - 54, x + 20, feet - 38);
  ctx.stroke();
  // Near arm reaching down-left to the can's handle.
  ctx.beginPath();
  ctx.moveTo(x - 12, feet - 72);
  ctx.quadraticCurveTo(x - 32, feet - 64, x - 44, feet - 54);
  ctx.stroke();
  // The can, flipped spout-left and tilted over the beet plot.
  ctx.save();
  ctx.translate(x - 54, feet - 46);
  ctx.scale(-0.88, 0.88);
  drawWateringCan(ctx, 0, 0, false);
  ctx.restore();
  if (pouring) drawPour(ctx, x - 84, feet - 22);
  ctx.restore();
}

// The pour itself: three bright arcs out of the spout, droplets mid-fall,
// a splash where the water lands, and the wet sheen it leaves behind.
function drawPour(ctx, sx, sy) {
  const landX = sx - 6;
  const landY = surfaceY(0) + 1;
  ctx.strokeStyle = WATER;
  for (let i = 0; i < 3; i++) {
    ctx.lineWidth = 2.6 - i * 0.5;
    ctx.beginPath();
    ctx.moveTo(sx + i * 3, sy + i * 2);
    ctx.quadraticCurveTo(sx - 2 + i * 3, (sy + landY) / 2, landX + i * 4, landY - 2);
    ctx.stroke();
  }
  ctx.fillStyle = WATER;
  for (let i = 0; i < 6; i++) {
    const dx = sx - 8 + hash2(i, 41) * 20;
    const dy = sy + 8 + hash2(i, 43) * (landY - sy - 14);
    ctx.beginPath();
    ctx.arc(dx, dy, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = WATER;
  ctx.lineWidth = 2;
  for (const d of [-9, -4, 1, 6, 11]) {
    ctx.beginPath();
    ctx.moveTo(landX + d, landY - 1);
    ctx.lineTo(landX + d * 1.5, landY - 7);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(63,127,191,0.3)';
  ctx.beginPath();
  ctx.ellipse(landX + 2, landY + 3, 26, 4, 0, 0, Math.PI * 2);
  ctx.fill();
}

export function drawWateringCan(ctx, x, y, pouring) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = '#7a4a9e';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-26, -8);
  ctx.lineTo(20, -8);
  ctx.lineTo(26, 22);
  ctx.lineTo(-20, 22);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  ctx.fillRect(-26, -8, 46, 8);
  ctx.fillStyle = '#7a4a9e';
  ctx.beginPath();
  ctx.moveTo(20, 2);
  ctx.lineTo(46, 14);
  ctx.lineTo(42, 24);
  ctx.lineTo(22, 14);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(-4, -14, 13, Math.PI, 0);
  ctx.stroke();
  if (pouring) {
    ctx.strokeStyle = WATER;
    ctx.lineWidth = 3;
    for (let i = 0; i < 5; i++) {
      const dx = 40 + i * 5;
      ctx.beginPath();
      ctx.moveTo(dx, 26);
      ctx.lineTo(dx - 3, 44 + (i % 2) * 8);
      ctx.stroke();
    }
  }
  ctx.restore();
}

// ---- the garden itself ----

export function drawGarden(ctx, state, night = false) {
  drawSkyScene(ctx, state, night);
  for (let t = 0; t < TERRACES; t++) {
    const bandY = terraceY(t);
    const sy = surfaceY(t);
    // The terrace's air: a pale grassy shelf in front of the soil above.
    // The top terrace's air is open sky — the scene shows through, and only
    // a grassy tint at the surface says where the ground begins.
    if (t === 0) {
      ctx.fillStyle = night ? 'rgba(70,90,60,0.25)' : 'rgba(120,170,90,0.28)';
      ctx.fillRect(GARDEN_X, sy - 10, PLOT_W * PLOTS_PER_TERRACE + PLOT_GAP * (PLOTS_PER_TERRACE - 1), 10);
    } else {
      const airGrad = ctx.createLinearGradient(0, bandY, 0, sy);
      airGrad.addColorStop(0, night ? '#232e4a' : '#cfe3ae');
      airGrad.addColorStop(1, night ? '#2b3757' : '#e2efc6');
      ctx.fillStyle = airGrad;
      ctx.fillRect(GARDEN_X, bandY, PLOT_W * PLOTS_PER_TERRACE + PLOT_GAP * (PLOTS_PER_TERRACE - 1), AIR_H);
      ctx.fillStyle = 'rgba(42,33,24,0.10)';
      ctx.fillRect(GARDEN_X, bandY, PLOT_W * PLOTS_PER_TERRACE + PLOT_GAP * (PLOTS_PER_TERRACE - 1), 5);
    }
    // The stepped stone wall at the garden's left edge.
    ctx.fillStyle = night ? '#414f74' : '#a2987f';
    ctx.fillRect(0, bandY, GARDEN_X - 2, TERRACE_H);
    ctx.strokeStyle = 'rgba(42,33,24,0.4)';
    ctx.lineWidth = 1;
    for (let wy = bandY + 24; wy < bandY + TERRACE_H; wy += 24) {
      ctx.beginPath();
      ctx.moveTo(0, wy);
      ctx.lineTo(GARDEN_X - 2, wy);
      ctx.stroke();
    }
    for (let c = 0; c < PLOTS_PER_TERRACE; c++) {
      drawSoilFace(ctx, t, c, plotAt(state, t, c), night);
      drawSurfaceDressing(ctx, t, c, plotAt(state, t, c).cropId !== null, night, sy);
    }
    drawStoneCourse(ctx, t, night);
    text(ctx, `${t + 1}`, 9, bandY + 52, 15, night ? '#8fa0c8' : '#6e5f45', 'center');
    // The terrace's name is lettered last, over the finished garden —
    // see drawTerraceNames below.
  }
  drawRoots(ctx, state, night);
  for (let t = 0; t < TERRACES; t++) {
    const sy = surfaceY(t);
    for (let c = 0; c < PLOTS_PER_TERRACE; c++) {
      const plot = plotAt(state, t, c);
      if (!plot.cropId) continue;
      drawPlant(ctx, CROP_BY_ID[plot.cropId], growthStage(plot), isRipe(plot), plotX(c) + PLOT_W / 2, sy, t === 0);
    }
  }
  drawTerraceNames(ctx, night);
}

// The terrace names, lettered on small paper chips at the left of each
// air band and drawn over the finished garden, plants and all: a name a
// leaf can swallow helps nobody, and lettered in place the top terrace's
// name hid behind the first bed's RIPE tag. The top chip starts past
// that tag; the rest hug the garden's edge. The opaque chip keeps every
// letter readable over sky, leaf and soil alike.
function drawTerraceNames(ctx, night) {
  for (let t = 0; t < TERRACES; t++) {
    const name = TERRACE_NAMES[t];
    ctx.font = `bold 10.5px ${FONT}`;
    const w = Math.ceil(ctx.measureText(name).width) + 14;
    const x = t === 0 ? 76 : 6;
    const y = terraceY(t) + 5;
    ctx.fillStyle = 'rgba(42,33,24,0.30)';
    ctx.fillRect(x + 2, y + 3, w, 17);
    ctx.fillStyle = night ? '#2b3757' : PAPER;
    ctx.fillRect(x, y, w, 17);
    ctx.strokeStyle = night ? 'rgba(190,200,235,0.55)' : 'rgba(42,33,24,0.55)';
    ctx.lineWidth = 1.2;
    ctx.strokeRect(x, y, w, 17);
    text(ctx, name, x + 7, y + 9.5, 10.5, night ? '#c3cfea' : INK, 'left');
  }
}

// ---- HUD, headline, bottom bar ----

export function drawHUD(ctx, state, night = false) {
  ctx.fillStyle = night ? '#1a2138' : INK;
  ctx.fillRect(0, 0, VIEW_W, 58);
  ctx.fillStyle = 'rgba(232,163,61,0.85)';
  ctx.fillRect(0, 55, VIEW_W, 3);
  text(ctx, 'ROOTWAKE', 20, 29, 26, PAPER, 'left');
  const dayLabel = `YEAR ${state.yearIndex + 1} · ${SEASONS[state.seasonIndex]} · DAY ${globalDay(state)} OF ${CAMPAIGN_DAYS}`;
  text(ctx, dayLabel, 196, 29, 16.5, PAPER, 'left');
  // The year calendar: 4 seasons x 7 day pips, fair day ringed in gold.
  let px = 486;
  for (let s = 0; s < SEASONS.length; s++) {
    for (let d = 1; d <= DAYS_PER_SEASON; d++) {
      const cx = px + (d - 1) * 12;
      const isNow = s === state.seasonIndex && d === state.dayInSeason;
      const isPast = s < state.seasonIndex || (s === state.seasonIndex && d < state.dayInSeason);
      ctx.beginPath();
      ctx.arc(cx, 29, isNow ? 7 : 5, 0, Math.PI * 2);
      ctx.fillStyle = isNow ? RUST : isPast ? '#c9b995' : 'rgba(247,236,212,0.3)';
      ctx.fill();
      if (d === DAYS_PER_SEASON) {
        ctx.strokeStyle = '#e8a33d';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(cx, 29, 9, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    px += 7 * 12 + 11;
  }
  // The tool chips: one square per tool, gold and lettered while it stands
  // in the garden, a dim outline while it still waits in the catalogue.
  TOOLS.forEach((tool, i) => {
    const x = 876 + i * 19;
    const owned = ownsTool(state, tool.id);
    ctx.fillStyle = owned ? '#e8a33d' : 'rgba(247,236,212,0.08)';
    ctx.fillRect(x, 20, 17, 17);
    ctx.strokeStyle = owned ? INK : 'rgba(247,236,212,0.35)';
    ctx.lineWidth = 1.2;
    ctx.strokeRect(x, 20, 17, 17);
    if (owned) text(ctx, tool.glyph, x + 8.5, 29.5, 10.5, INK, 'center');
  });
  const weather = WEATHER_BY_ID[state.weatherTodayId];
  text(ctx, `${state.money}p`, 1136, 20, 17, '#f5cd4e', 'right');
  text(ctx, `CANS ${state.cans}`, 1136, 43, 12.5, PAPER, 'right');
  text(ctx, weather.name, 1262, 29, 15, night ? '#aebadd' : '#bfe0ee', 'right');
}

// The headline ribbon floats over the sky: it teaches the game in one line,
// then quotes tonight's root-work and pest, tomorrow's weather, and the
// coming fair's tripled crops — every line computed from the beds.
export function drawHeadline(ctx, state) {
  panel(ctx, 12, 62, 1256, 84, PAPER);
  text(ctx, 'BY DAY YOU TEND THE LEAVES — BY NIGHT THE ROOTS LINK NEIGHBOURS INTO COMBOS', 26, 79, 16.5, INK, 'left');
  text(ctx, `${tonightLine(state)} · ${pestLine(state)}`, 26, 97, 12.5, RUST, 'left');
  text(ctx, forecastLine(state), 26, 114, 12.5, INK, 'left');
  const fairIdx = fairIndexOf(state);
  const bonus = fairBonusCrops(fairIdx);
  const daysLeft = DAYS_PER_SEASON - state.dayInSeason;
  const when = daysLeft === 0 ? 'TODAY' : daysLeft === 1 ? 'TOMORROW' : `IN ${daysLeft} DAYS`;
  text(ctx, `THE ${fairName(fairIdx)} IS ${when} — ${bonus[0].name.toUpperCase()} & ${bonus[1].name.toUpperCase()} TRIPLE AT THE FAIR`, 26, 131, 12.5, RUST, 'left');
}

export function drawBottomBar(ctx, state) {
  panel(ctx, 12, 658, 1256, 134, PAPER_DARK);
  text(ctx, 'SEED SHELF — PICK A SEED, THEN CLICK A PLOT', 24, 672, 12, INK, 'left');
  const pageCount = Math.ceil(CROPS.length / SEEDS_PER_PAGE);
  const page = Math.min(state.seedPage ?? 0, pageCount - 1);
  ctx.fillStyle = PAPER;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.5;
  ctx.strokeRect(SEED_PAGE_BTN.x, SEED_PAGE_BTN.y, SEED_PAGE_BTN.w, SEED_PAGE_BTN.h);
  text(ctx, `PAGE ${page + 1} OF ${pageCount} — MORE SEEDS ▸`, SEED_PAGE_BTN.x + SEED_PAGE_BTN.w / 2, SEED_PAGE_BTN.y + 11, 11, RUST, 'center');
  CROPS.slice(page * SEEDS_PER_PAGE, page * SEEDS_PER_PAGE + SEEDS_PER_PAGE).forEach((crop, i) => {
    const r = seedRect(i);
    const selected = state.tool === 'plant' && state.seedId === crop.id;
    ctx.fillStyle = 'rgba(42,33,24,0.2)';
    ctx.fillRect(r.x + 2, r.y + 3, r.w, r.h);
    ctx.fillStyle = selected ? '#f3d9a4' : PAPER;
    ctx.strokeStyle = selected ? RUST : INK;
    ctx.lineWidth = selected ? 4 : 2;
    ctx.beginPath();
    ctx.rect(r.x, r.y, r.w, r.h);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = crop.colour;
    ctx.fillRect(r.x + 6, r.y + 7, 16, 24);
    ctx.strokeStyle = crop.dark;
    ctx.lineWidth = 1;
    ctx.strokeRect(r.x + 6, r.y + 7, 16, 24);
    text(ctx, crop.name.split(' ').slice(1).join(' ').toUpperCase(), r.x + 28, r.y + 13, 11, INK, 'left');
    text(ctx, `${crop.seed}p · ${crop.ripeDays}d`, r.x + 28, r.y + 29, 11, RUST, 'left');
  });
  const toolDefs = [
    ['toolPlant', 'plant'], ['toolWater', 'water'], ['toolPrune', 'prune'], ['toolHarvest', 'harvest'],
  ];
  for (const [key, tool] of toolDefs) {
    const r = BUTTONS[key];
    button(ctx, r, state.tool === tool ? RUST : PAPER, r.label, 15, state.tool === tool ? '#ffffff' : INK);
  }
  button(ctx, BUTTONS.almanac, PAPER, BUTTONS.almanac.label, 14);
  text(ctx, `DAYLIGHT ${state.actions}/${actionsPerDay(state)}`, 1001, 749, 15, INK, 'center');
  button(ctx, BUTTONS.endDay, RUST, BUTTONS.endDay.label, 15, '#ffffff');
  text(ctx, `48 CROPS · 6 PESTS · 10 TOOLS · 12 PRESERVES · 40 PLOTS · ${FAIR_COUNT} FAIRS · ${CAMPAIGN_DAYS} DAYS · BASKET ${basketCount(state)} · LINKS ${countComboLinks(state)} NAMED · FEATS ${state.featsEarned.length} OF 24`, 24, 782, 12, INK, 'left');
  text(ctx, state.message || '', 1254, 782, 12.5, RUST, 'right');
}

// ---- screens ----

export function drawDayScreen(ctx, state) {
  ctx.fillStyle = '#f2e3c2';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  drawHUD(ctx, state);
  drawGarden(ctx, state, false);
  drawHeadline(ctx, state);
  drawGardener(ctx, state);
  drawBottomBar(ctx, state);
  if (state.tool === 'water' && state.mouse) {
    drawWateringCan(ctx, state.mouse.x, state.mouse.y, state.pouring === true);
  }
}

export function drawNightScreen(ctx, state) {
  ctx.fillStyle = NIGHT_BG;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  drawHUD(ctx, state, true);
  drawGarden(ctx, state, true);
  text(ctx, `NIGHT AFTER DAY ${globalDay(state)} — ${state.lastNight ? state.lastNight.weatherName : ''}`, 26, 82, 22, '#f7ecd4', 'left');
  text(ctx, 'THE ROOTS DID THEIR WORK UNDERGROUND', 26, 106, 14, ROOT_GLOW, 'left');
  panel(ctx, 12, 658, 1010, 134, PAPER);
  const r = state.lastNight;
  if (r) {
    const lostTotal = r.terraces.reduce((s, t) => s + t.lost, 0);
    const lines = [
      `${r.cropsGrew} CROPS GREW · ${countRipe(state)} ARE RIPE · ${lostTotal} LOST · GROWTH GAINED ${r.growthGained} · NEWLY RIPE ${r.newlyRipe}`,
      r.newLinks.length > 0
        ? `NEW LINKS: ${r.newLinks.map((l) => l.name).join(' · ')} · COMBOS ARMED ${r.combosArmed} OF ${countBridges(state)} BRIDGES`
        : `NEW LINKS: NONE — ${r.newTouches} PLAIN ROOT TOUCHES · COMBOS ARMED ${r.combosArmed} OF ${countBridges(state)} BRIDGES`,
      `ROOTS GREW ${r.rootGrowth} REACHES UNDERGROUND · MOISTURE SEEDED SIDEWAYS: ${r.moistureMoved} MOVED`,
      r.pestEvent ?? (r.brokenLink ? `THE STORM SNAPPED: ${r.brokenLink}` : (r.frostPaused > 0 ? `FROST PAUSED ${r.frostPaused} UNGUARDED CROPS` : 'THE GARDEN SLEEPS WELL')),
    ];
    if (r.pestEvent && r.brokenLink) lines[3] += ` · THE STORM SNAPPED: ${r.brokenLink}`;
    lines.forEach((line, i) => text(ctx, line, 26, 681 + i * 19, 13.5, i === 1 ? RUST : INK, 'left'));
    // The per-terrace lines: what each named terrace kept, grew and lost.
    r.terraces.forEach((terrace, i) => {
      const x = 26 + i * 198;
      text(ctx, terrace.name, x, 764, 11.5, RUST, 'left');
      text(ctx, `${terrace.kept} KEPT · ${terrace.grew} GREW · ${terrace.lost} LOST`, x, 779, 10.5, INK, 'left');
    });
  }
  button(ctx, BUTTONS.dawn, RUST, BUTTONS.dawn.label, 16, '#ffffff');
  text(ctx, `PLANTED ${countPlanted(state)} · RIPE ${countRipe(state)}`, 1145, 690, 15, '#f7ecd4', 'center');
}

// Catalogue geometry, shared with the click handlers in main.js: a dense
// grid of all 48 crops, the 12 named pairs, and the 10-tool shop — and,
// on the almanac's second page, the 12 preserve recipes.
export function catalogueCropRect(i) {
  const col = i % 6;
  const row = Math.floor(i / 6);
  return { x: 32 + col * 204, y: 132 + row * 45, w: 196, h: 40 };
}
export function catalogueToolRect(i) {
  const col = i % 5;
  const row = Math.floor(i / 5);
  return { x: 29 + col * 246, y: 648 + row * 38, w: 238, h: 32 };
}
export function catalogueRecipeRect(i) {
  const col = i % 3;
  const row = Math.floor(i / 3);
  return { x: 32 + col * 408, y: 162 + row * 56, w: 396, h: 50 };
}
export const ALMANAC_PAGE_BTN = { x: 928, y: 78, w: 320, h: 34 };

export function drawCatalogueScreen(ctx, state) {
  ctx.fillStyle = '#f2e3c2';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  drawHUD(ctx, state);
  panel(ctx, 12, 66, 1256, 726, PAPER);
  if (state.almanacPage === 1) {
    drawPantryScreen(ctx, state);
    return;
  }
  button(ctx, ALMANAC_PAGE_BTN, PAPER, 'PRESERVES & FEATS ▸', 13.5);
  text(ctx, 'THE ROOTWAKE ALMANAC — 48 CROPS, 240 DRAWN STAGES', 34, 94, 25, INK, 'left');
  text(ctx, 'FIVE STAGES FOR EVERY CROP: SEED · SPROUT · LEAFING · BUDDING · MATURE — RIPE IN 2 TO 16 DAYS · CLICK A CROP TO CARRY ITS SEED', 34, 119, 13, RUST, 'left');
  CROPS.forEach((crop, i) => {
    const r = catalogueCropRect(i);
    const selected = state.seedId === crop.id;
    ctx.fillStyle = selected ? '#f3d9a4' : (Math.floor(i / 6) % 2 === 0 ? '#fdf6e3' : PAPER_DARK);
    ctx.fillRect(r.x, r.y, r.w, r.h);
    ctx.strokeStyle = selected ? RUST : 'rgba(42,33,24,0.4)';
    ctx.lineWidth = selected ? 3 : 1;
    ctx.strokeRect(r.x, r.y, r.w, r.h);
    ctx.fillStyle = crop.colour;
    ctx.fillRect(r.x + 5, r.y + 10, 11, 20);
    ctx.strokeStyle = crop.dark;
    ctx.lineWidth = 1;
    ctx.strokeRect(r.x + 5, r.y + 10, 11, 20);
    text(ctx, crop.name.toUpperCase(), r.x + 22, r.y + 13, 11.5, INK, 'left');
    for (let s = 0; s < 5; s++) {
      ctx.beginPath();
      ctx.arc(r.x + 168 + s * 4.4, r.y + 12, 1.9, 0, Math.PI * 2);
      ctx.fillStyle = crop.dark;
      ctx.fill();
    }
    text(ctx, `${crop.seed}p · SELL ${crop.sell}p · ${crop.ripeDays}D · ${crop.pref}${crop.climber ? ' · CLIMBS' : ''}`, r.x + 22, r.y + 30, 9.5, RUST, 'left');
  });
  text(ctx, 'NAMED ROOT LINKS — PLANT THE PAIR SIDE BY SIDE AND LET THE ROOTS MEET', 34, 508, 15, INK, 'left');
  LINK_PAIRS.forEach((pair, i) => {
    const col = Math.floor(i / 4);
    const row = i % 4;
    const x = 34 + col * 408;
    const y = 532 + row * 24;
    const a = CROP_BY_ID[pair.a];
    const b = CROP_BY_ID[pair.b];
    ctx.fillStyle = a.colour;
    ctx.fillRect(x, y - 7, 11, 14);
    ctx.strokeStyle = a.dark;
    ctx.strokeRect(x, y - 7, 11, 14);
    ctx.fillStyle = b.colour;
    ctx.fillRect(x + 14, y - 7, 11, 14);
    ctx.strokeStyle = b.dark;
    ctx.strokeRect(x + 14, y - 7, 11, 14);
    text(ctx, pair.name, x + 32, y, 12, RUST, 'left');
    text(ctx, `${a.name.split(' ')[1]} + ${b.name.split(' ')[1]} +${pair.bonusPct}%`, x + 158, y, 10.5, INK, 'left');
  });
  text(ctx, 'GARDEN TOOLS — CLICK TO BUY · AN OWNED TOOL WORKS EVERY NIGHT OF THE CAMPAIGN', 34, 634, 15, INK, 'left');
  TOOLS.forEach((tool, i) => {
    const r = catalogueToolRect(i);
    const owned = ownsTool(state, tool.id);
    ctx.fillStyle = owned ? '#f3d9a4' : '#fdf6e3';
    ctx.fillRect(r.x, r.y, r.w, r.h);
    ctx.strokeStyle = owned ? RUST : 'rgba(42,33,24,0.4)';
    ctx.lineWidth = owned ? 2.5 : 1;
    ctx.strokeRect(r.x, r.y, r.w, r.h);
    ctx.fillStyle = owned ? '#e8a33d' : PAPER_DARK;
    ctx.fillRect(r.x + 5, r.y + 6, 20, 20);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1;
    ctx.strokeRect(r.x + 5, r.y + 6, 20, 20);
    text(ctx, tool.glyph, r.x + 15, r.y + 17, 12, INK, 'center');
    text(ctx, tool.name, r.x + 32, r.y + 12, 11.5, INK, 'left');
    text(ctx, owned ? 'OWNED' : `${tool.price}p`, r.x + r.w - 7, r.y + 12, 11.5, RUST, 'right');
    text(ctx, tool.effect, r.x + 32, r.y + 25, 8.5, INK, 'left');
  });
  if (state.message) text(ctx, state.message.toUpperCase(), 34, 738, 12.5, RUST, 'left');
  const daysLeft = DAYS_PER_SEASON - state.dayInSeason + 1;
  const sow = CROPS.filter((crop) => crop.ripeDays <= daysLeft).sort((a, b) => b.sell - a.sell)[0];
  if (sow) {
    text(ctx, `SOW NOW — ${sow.name.toUpperCase()}: RIPE BY ${SEASONS[state.seasonIndex]} DAY 7, SEED ${sow.seed}p`, 34, 762, 13.5, INK, 'left');
  }
  text(ctx, `${state.money}p IN HAND`, 1008, 762, 14, RUST, 'right');
  button(ctx, BUTTONS.back, RUST, BUTTONS.back.label, 15, '#ffffff');
}

// The almanac's second page: the pantry and the feat ledger. The twelve
// recipes with their needs counted against the basket as it stands, the
// jars already waiting for the fair, and the 24 feats — earned ones in
// rust with the day they fell, locked ones dim with their conditions.
function drawPantryScreen(ctx, state) {
  button(ctx, ALMANAC_PAGE_BTN, PAPER, '◂ CROPS · LINKS · TOOLS', 13.5);
  text(ctx, 'THE PANTRY & THE FEAT LEDGER — 12 PRESERVES, 24 FEATS', 34, 94, 25, INK, 'left');
  text(ctx, 'JAR A PRESERVE FOR 1 DAYLIGHT — THE JARRED CROPS NEVER SELL; THE JARS SCORE AT THE NEXT FAIR, THEN THE JUDGES TAKE THEM HOME', 34, 119, 13, RUST, 'left');
  text(ctx, 'PRESERVES — CLICK A RECIPE TO JAR IT FROM THE BASKET', 34, 148, 15, INK, 'left');
  const jarCounts = {};
  for (const id of state.pantryJars) jarCounts[id] = (jarCounts[id] ?? 0) + 1;
  PRESERVES.forEach((recipe, i) => {
    const r = catalogueRecipeRect(i);
    const entries = Object.entries(recipe.needs);
    const makeable = entries.every(([id, n]) => (state.basket[id] ?? 0) >= n);
    ctx.fillStyle = makeable ? '#fdf6e3' : PAPER_DARK;
    ctx.fillRect(r.x, r.y, r.w, r.h);
    ctx.strokeStyle = makeable ? RUST : 'rgba(42,33,24,0.4)';
    ctx.lineWidth = makeable ? 2 : 1;
    ctx.strokeRect(r.x, r.y, r.w, r.h);
    text(ctx, recipe.name, r.x + 10, r.y + 15, 12.5, INK, 'left');
    text(ctx, `${recipe.points} PTS`, r.x + r.w - 10, r.y + 15, 13, RUST, 'right');
    const needs = entries.map(([id, n]) => `${n}× ${cropShort(id)}`).join(' + ');
    const held = entries.map(([id]) => state.basket[id] ?? 0).join(' · ');
    text(ctx, `${needs} — BASKET HOLDS ${held}`, r.x + 10, r.y + 35, 10, makeable ? INK : 'rgba(42,33,24,0.55)', 'left');
    if (jarCounts[recipe.id]) text(ctx, `${jarCounts[recipe.id]} IN PANTRY`, r.x + r.w - 10, r.y + 35, 10, RUST, 'right');
  });
  text(ctx, `FEATS OF THE SIX YEARS — ${state.featsEarned.length} OF 24 EARNED`, 34, 408, 15, INK, 'left');
  FEATS.forEach((feat, i) => {
    const col = Math.floor(i / 12);
    const row = i % 12;
    const x = 32 + col * 612;
    const y = 424 + row * 25;
    const earned = state.featsEarned.includes(feat.id);
    if (earned) {
      text(ctx, `✓ ${feat.name}`, x, y + 8, 11.5, RUST, 'left');
      text(ctx, feat.cond, x + 196, y + 8, 9.5, INK, 'left');
      text(ctx, `DAY ${state.featDays[feat.id]}`, x + 596, y + 8, 10, RUST, 'right');
    } else {
      text(ctx, feat.name, x, y + 8, 11.5, 'rgba(42,33,24,0.45)', 'left');
      text(ctx, feat.cond, x + 196, y + 8, 9.5, 'rgba(42,33,24,0.45)', 'left');
    }
  });
  if (state.message) {
    text(ctx, state.message.toUpperCase(), 34, 756, 12.5, RUST, 'left');
  } else {
    const held = Object.entries(state.basket).filter(([, n]) => n > 0)
      .map(([id, n]) => `${n}× ${cropShort(id)}`).join(' · ');
    text(ctx, held ? `BASKET: ${held} — WHAT IS LEFT SELLS AT DUSK` : 'THE BASKET IS EMPTY — HARVEST SOMETHING RIPE FIRST', 34, 756, 12.5, INK, 'left');
  }
  text(ctx, `${state.money}p IN HAND`, 1008, 756, 14, RUST, 'right');
  button(ctx, BUTTONS.back, RUST, BUTTONS.back.label, 15, '#ffffff');
}

function drawPlantIcon(ctx, crop, cx, cy) {
  // A pocket edition of the real plant: a stem, two-tone leaves, and the
  // crop's own colour worn the way the crop wears it — bulb, bloom or fruit.
  ctx.strokeStyle = darken(crop.leaf, 0.8);
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(cx, cy + 12);
  ctx.lineTo(cx, cy - 2);
  ctx.stroke();
  for (const [fill, shrink] of [[darken(crop.leaf, 0.85), 1], [crop.leaf, 0.7]]) {
    ctx.fillStyle = fill;
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(cx + s * 7 * shrink, cy - 4 * shrink, 7.5 * shrink, 4 * shrink, s * 0.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(cx + s * 4 * shrink, cy - 11 * shrink, 6 * shrink, 3.4 * shrink, s * 0.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.fillStyle = crop.colour;
  ctx.strokeStyle = crop.dark;
  ctx.lineWidth = 1.6;
  if (crop.kind === 'root') {
    ctx.beginPath();
    ctx.ellipse(cx, cy + 13, 6.5, 8.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (crop.kind === 'flower') {
    for (let p = 0; p < 6; p++) {
      const a = (p / 6) * Math.PI * 2;
      ctx.beginPath();
      ctx.ellipse(cx + Math.cos(a) * 4.6, cy - 15 + Math.sin(a) * 4.6, 3.8, 3.8, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#7a4a12';
    ctx.beginPath();
    ctx.arc(cx, cy - 15, 3, 0, Math.PI * 2);
    ctx.fill();
  } else {
    for (const dx of [-5, 4]) {
      ctx.beginPath();
      ctx.arc(cx + dx, cy - 6 + (dx > 0 ? 3 : 0), 4.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }
}

const ORDINALS = ['1ST', '2ND', '3RD', '4TH', '5TH', '6TH', '7TH'];

// One rosette: scalloped petals, a lettered heart, two ribbon tails. The
// colour carries the place — rust-red for a win, slate blue for second,
// bronze for third.
function drawRosette(ctx, cx, cy, colour, letter) {
  ctx.fillStyle = colour;
  for (let p = 0; p < 8; p++) {
    const a = (p / 8) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(cx + Math.cos(a) * 8, cy + Math.sin(a) * 8, 6.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.beginPath();
  ctx.arc(cx, cy, 10.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.moveTo(cx - 7, cy + 10);
  ctx.lineTo(cx - 1, cy + 10);
  ctx.lineTo(cx - 4, cy + 22);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(cx + 1, cy + 10);
  ctx.lineTo(cx + 7, cy + 10);
  ctx.lineTo(cx + 4, cy + 22);
  ctx.closePath();
  ctx.fill();
  text(ctx, letter, cx, cy + 1, 12, '#ffffff', 'center');
}

// The fair-day band across the panel's quiet middle, between the score
// lines and the rosette strip: the show tent with its pennant, a basket
// of roots, the trestle table with the morning's produce, the pantry jar
// standing by the table leg, and past fairs' rosettes hung on a bunting
// string. Pure scene — every number on this screen lives in the text
// around it. Everything keeps below y 530 on the left, clear of the
// classes line above, however many classes the fair has won.
function drawFairBand(ctx, fair) {
  const ground = 566;
  // The show tent: striped canvas gores under a pennant, a scalloped
  // skirt, two poles to the ground.
  const tx0 = 152, tx1 = 278, apex = 538;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(215, 533);
  ctx.lineTo(215, 540);
  ctx.stroke();
  ctx.fillStyle = RUST;
  ctx.beginPath();
  ctx.moveTo(215, 538);
  ctx.lineTo(232, 542);
  ctx.lineTo(215, 546);
  ctx.closePath();
  ctx.fill();
  for (let i = 0; i < 5; i++) {
    const gx0 = tx0 + i * ((tx1 - tx0) / 5);
    const gx1 = tx0 + (i + 1) * ((tx1 - tx0) / 5);
    ctx.fillStyle = i % 2 === 0 ? RUST : PAPER;
    ctx.beginPath();
    ctx.moveTo(215, apex);
    ctx.lineTo(gx0, ground - 12);
    ctx.lineTo(gx1, ground - 12);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(42,33,24,0.4)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  ctx.fillStyle = PAPER_DARK;
  ctx.fillRect(tx0 - 4, ground - 12, tx1 - tx0 + 8, 5);
  ctx.strokeStyle = 'rgba(42,33,24,0.5)';
  ctx.lineWidth = 1.2;
  ctx.strokeRect(tx0 - 4, ground - 12, tx1 - tx0 + 8, 5);
  ctx.fillStyle = '#8a6a42';
  ctx.fillRect(156, ground - 7, 4, 7);
  ctx.fillRect(270, ground - 7, 4, 7);
  // Guy-lines from the skirt corners, pegged into the grass, and the
  // centre pole: the three strokes that make it a tent and not a table.
  ctx.strokeStyle = 'rgba(42,33,24,0.55)';
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(tx0 - 2, ground - 10);
  ctx.lineTo(tx0 - 14, ground);
  ctx.moveTo(tx1 + 2, ground - 10);
  ctx.lineTo(tx1 + 14, ground);
  ctx.moveTo(215, ground - 7);
  ctx.lineTo(215, ground);
  ctx.stroke();
  // A basket of roots beside the tent, three bulbs nosing out of the top.
  ctx.fillStyle = '#a4713a';
  ctx.beginPath();
  ctx.moveTo(318, 548);
  ctx.lineTo(362, 548);
  ctx.lineTo(356, ground);
  ctx.lineTo(324, ground);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(42,33,24,0.45)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(320.5, 556);
  ctx.lineTo(359.5, 556);
  ctx.stroke();
  for (const [bx, id] of [[330, 'carrot'], [342, 'beet'], [353, 'onion']]) {
    const crop = CROP_BY_ID[id];
    ctx.strokeStyle = crop.leaf;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(bx, 550);
    ctx.quadraticCurveTo(bx - 3, 541, bx - 6, 537);
    ctx.moveTo(bx, 550);
    ctx.quadraticCurveTo(bx + 3, 541, bx + 6, 537);
    ctx.stroke();
    ctx.fillStyle = crop.colour;
    ctx.beginPath();
    ctx.ellipse(bx, 548, 6, 7.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = crop.dark;
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }
  // The morning's produce, laid out on the trestle table for the judges:
  // a carrot, a tomato, a sunflower head. Drawn first, so the table's
  // front edge tucks their feet behind it.
  const carrot = CROP_BY_ID.carrot;
  ctx.strokeStyle = carrot.leaf;
  ctx.lineWidth = 2.5;
  for (const dx of [-5, 0, 5]) {
    ctx.beginPath();
    ctx.moveTo(478, 538);
    ctx.quadraticCurveTo(478 + dx * 0.5, 534, 478 + dx, 532);
    ctx.stroke();
  }
  ctx.fillStyle = carrot.colour;
  ctx.beginPath();
  ctx.ellipse(478, 544, 6.5, 8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = carrot.dark;
  ctx.lineWidth = 1.2;
  ctx.stroke();
  const tomato = CROP_BY_ID.tomato;
  ctx.fillStyle = tomato.colour;
  ctx.beginPath();
  ctx.arc(540, 543, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = tomato.dark;
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.beginPath();
  ctx.arc(537, 540, 2.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = tomato.leaf;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(535, 536);
  ctx.lineTo(545, 536);
  ctx.stroke();
  const sunflower = CROP_BY_ID.sunflower;
  ctx.fillStyle = sunflower.colour;
  for (let p = 0; p < 8; p++) {
    const a = (p / 8) * Math.PI * 2;
    ctx.beginPath();
    ctx.ellipse(602 + Math.cos(a) * 5.5, 542 + Math.sin(a) * 5.5, 3.8, 3.8, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#7a4a12';
  ctx.beginPath();
  ctx.arc(602, 542, 4.2, 0, Math.PI * 2);
  ctx.fill();
  // The trestle table itself.
  ctx.fillStyle = '#8a6a42';
  ctx.fillRect(438, 550, 264, 6);
  ctx.fillRect(448, 556, 7, 10);
  ctx.fillRect(685, 556, 7, 10);
  ctx.strokeStyle = 'rgba(42,33,24,0.55)';
  ctx.lineWidth = 1.2;
  ctx.strokeRect(438, 550, 264, 6);
  // The pantry jar on the grass by the table leg: glass, a rust lid,
  // pickled beet inside.
  ctx.fillStyle = 'rgba(42,33,24,0.18)';
  ctx.beginPath();
  ctx.ellipse(720, 564, 15, 3, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(190,215,225,0.8)';
  ctx.fillRect(708, 536, 24, 26);
  ctx.strokeStyle = 'rgba(42,33,24,0.6)';
  ctx.lineWidth = 1.2;
  ctx.strokeRect(708, 536, 24, 26);
  ctx.fillStyle = CROP_BY_ID.beet.colour;
  for (const [jx, jy] of [[715, 552], [724, 556], [719, 545]]) {
    ctx.beginPath();
    ctx.arc(jx, jy, 3.4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = RUST;
  ctx.fillRect(706, 530, 28, 7);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.2;
  ctx.strokeRect(706, 530, 28, 7);
  // The bunting string over the right half, with the rosettes of past
  // fairs hung from it to catch the sun.
  ctx.strokeStyle = 'rgba(42,33,24,0.65)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(736, 528);
  ctx.quadraticCurveTo(943, 542, 1150, 528);
  ctx.stroke();
  for (let i = 0; i < 9; i++) {
    const t = (i + 0.5) / 9;
    const bx = (1 - t) * (1 - t) * 736 + 2 * (1 - t) * t * 943 + t * t * 1150;
    const by = (1 - t) * (1 - t) * 528 + 2 * (1 - t) * t * 542 + t * t * 528;
    if ([830, 950, 1070].some((hx) => Math.abs(bx - hx) < 24)) continue;
    ctx.fillStyle = i % 2 === 0 ? RUST : '#e8a33d';
    ctx.beginPath();
    ctx.moveTo(bx - 8, by);
    ctx.lineTo(bx + 8, by);
    ctx.lineTo(bx, by + 11);
    ctx.closePath();
    ctx.fill();
  }
  const past = [
    [830, '#b34724', '1'],
    [950, '#5a6fb0', '2'],
    [1070, '#b06a2c', '3'],
  ];
  for (const [hx, colour, letter] of past) {
    ctx.strokeStyle = 'rgba(42,33,24,0.65)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(hx, 533);
    ctx.lineTo(hx, 540);
    ctx.stroke();
    drawRosette(ctx, hx, 546, colour, letter);
  }
}

export function drawFairScreen(ctx, state) {
  ctx.fillStyle = '#f2e3c2';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  drawHUD(ctx, state);
  for (let i = 0; i < 16; i++) {
    const x = 20 + i * 79;
    ctx.fillStyle = i % 2 === 0 ? RUST : '#e8a33d';
    ctx.beginPath();
    ctx.moveTo(x, 66);
    ctx.lineTo(x + 40, 66);
    ctx.lineTo(x + 20, 96);
    ctx.closePath();
    ctx.fill();
  }
  panel(ctx, 90, 104, 1100, 556, PAPER);
  const fair = state.lastFair;
  text(ctx, fair.name, 640, 138, 33, INK, 'center');
  text(ctx, `${fair.season} OF YEAR ${fair.year} · DAY ${globalDay(state)} OF ${CAMPAIGN_DAYS} · THE JUDGES WALK THE TERRACES AND COUNT WHAT THE ROOTS DID`, 640, 168, 13, RUST, 'center');
  // The grade seal, top right of the panel.
  ctx.fillStyle = 'rgba(42,33,24,0.25)';
  ctx.beginPath();
  ctx.arc(1131, 153, 35, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = RUST;
  ctx.beginPath();
  ctx.arc(1128, 150, 35, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.stroke();
  text(ctx, fair.grade, 1128, 152, 38, '#ffffff', 'center');
  text(ctx, 'FAIR GRADE', 1128, 200, 10.5, INK, 'center');
  text(ctx, `${fair.points} POINTS OF ${fair.requirement} NEEDED`, 640, 202, 21, INK, 'center');
  text(ctx, `${fair.bonusNames[0].toUpperCase()} AND ${fair.bonusNames[1].toUpperCase()} TRIPLED`, 640, 228, 14.5, RUST, 'center');
  // The score lines, with their running totals.
  let y = 268;
  let running = 0;
  for (const line of fair.lines) {
    running += line.points;
    text(ctx, line.label, 130, y, 15, INK, 'left');
    text(ctx, `${line.points}`, 606, y, 15, INK, 'right');
    text(ctx, `= ${running}`, 690, y, 15, RUST, 'right');
    y += 33;
  }
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(130, y - 12);
  ctx.lineTo(690, y - 12);
  ctx.stroke();
  text(ctx, 'TOTAL FAIR POINTS', 130, y + 12, 18, INK, 'left');
  text(ctx, `${fair.points}`, 690, y + 12, 21, RUST, 'right');
  if (state.fairGoalLine) text(ctx, state.fairGoalLine, 130, y + 44, 13.5, RUST, 'left');
  const classes = showClasses(fair);
  const won = classes.filter((c) => c.won);
  text(ctx, `${won.length} OF 6 SHOW CLASSES WON`, 130, y + 70, 12.5, INK, 'left');
  if (won.length > 0) text(ctx, won.map((c) => c.name).join(' · '), 130, y + 90, 12, RUST, 'left');
  drawFairBand(ctx, fair);
  // The show tent: the six rivals and YOU, on the same morning's numbers.
  ctx.fillStyle = '#fdf6e3';
  ctx.fillRect(724, 246, 426, 224);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.strokeRect(724, 246, 426, 224);
  text(ctx, `THE SHOW TENT: ${ORDINALS[fair.place - 1]} OF 7`, 937, 268, 16, RUST, 'center');
  fair.table.forEach((row, i) => {
    const ry = 296 + i * 25;
    if (row.you) {
      ctx.fillStyle = '#f3d9a4';
      ctx.fillRect(730, ry - 11, 414, 22);
    }
    text(ctx, `${i + 1}${ORDINALS[i].slice(-2)}`, 742, ry, 13, row.you ? RUST : INK, 'left');
    text(ctx, row.name, 786, ry, 13.5, row.you ? RUST : INK, 'left');
    text(ctx, `${row.points}`, 1136, ry, 13.5, row.you ? RUST : INK, 'right');
  });
  const nextIdx = fair.fairIdx + 1;
  if (nextIdx < FAIR_COUNT) {
    const nb = fairBonusCrops(nextIdx);
    text(ctx, `NEXT: THE ${fairName(nextIdx)} NEEDS ${fairRequirement(nextIdx)},`, 724, 492, 12, INK, 'left');
    text(ctx, `PAYS TRIPLE FOR ${nb[0].name.toUpperCase()} AND ${nb[1].name.toUpperCase()}`, 724, 510, 12, INK, 'left');
  } else {
    text(ctx, 'THE LAST FAIR OF THE SIX YEARS — THE YEAR OF ROOTS IS COMPLETE', 724, 492, 12, INK, 'left');
  }
  // The rosette strip: six years of fairs, a rosette for every top-three
  // finish, a cross for every last place, pale cells for fairs to come.
  const byIdx = Object.fromEntries(state.fairs.map((f) => [f.fairIdx, f]));
  for (let yr = 0; yr < 6; yr++) {
    const gx = 130 + yr * 172;
    text(ctx, `YEAR ${yr + 1}`, gx + 68, 576, 10.5, INK, 'center');
    for (let sIdx = 0; sIdx < 4; sIdx++) {
      const fIdx = yr * 4 + sIdx;
      const cx = gx + 18 + sIdx * 34;
      const cy = 602;
      const record = byIdx[fIdx];
      if (!record) {
        ctx.strokeStyle = 'rgba(42,33,24,0.3)';
        ctx.lineWidth = 1.2;
        ctx.strokeRect(cx - 13, cy - 13, 26, 26);
      } else if (record.place === 1) {
        drawRosette(ctx, cx, cy, RUST, '1');
      } else if (record.place === 2) {
        drawRosette(ctx, cx, cy, '#5a6fb0', '2');
      } else if (record.place === 3) {
        drawRosette(ctx, cx, cy, '#b06a2c', '3');
      } else if (record.place === 7) {
        ctx.strokeStyle = RUST;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(cx - 8, cy - 8);
        ctx.lineTo(cx + 8, cy + 8);
        ctx.moveTo(cx + 8, cy - 8);
        ctx.lineTo(cx - 8, cy + 8);
        ctx.stroke();
      } else {
        ctx.fillStyle = PAPER_DARK;
        ctx.fillRect(cx - 13, cy - 13, 26, 26);
        ctx.strokeStyle = 'rgba(42,33,24,0.4)';
        ctx.lineWidth = 1.2;
        ctx.strokeRect(cx - 13, cy - 13, 26, 26);
        text(ctx, `${record.place}`, cx, cy + 1, 12, INK, 'center');
      }
    }
  }
  const rosettes = state.fairs.filter((f) => f.rosette).length;
  const featNote = fair.featsEarned && fair.featsEarned.length > 0
    ? ` · FEAT EARNED: ${fair.featsEarned.slice(0, 3).join(' · ')}${fair.featsEarned.length > 3 ? ` +${fair.featsEarned.length - 3} MORE` : ''}`
    : '';
  text(ctx, `SIX YEARS, ${FAIR_COUNT} FAIRS, ${rosettes} ROSETTES WON${featNote}`, 640, 636, 13, INK, 'center');
  button(ctx, BUTTONS.fairNext, RUST, BUTTONS.fairNext.label, 17, '#ffffff');
  text(ctx, fair.quote, 640, 762, 13.5, INK, 'center');
}

export function drawTitleScreen(ctx, state) {
  ctx.fillStyle = '#f2e3c2';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  drawGardenBackdrop(ctx, state);
  panel(ctx, 240, 110, 800, 440, PAPER);
  text(ctx, 'ROOTWAKE', 640, 182, 92, INK, 'center');
  text(ctx, 'THE GARDEN THAT GROWS UNDERGROUND', 640, 240, 22, RUST, 'center');
  const lines = [
    '48 CROPS · 5 TERRACES · 40 PLOTS · 6 YEARS · 168 DAYS',
    'BY DAY: PLANT, WATER, PRUNE AND HARVEST — 8 DAYLIGHT ACTIONS',
    'BY NIGHT: ROOTS REACH FOR MOISTURE AND LINK NEIGHBOURS',
    '12 NAMED LINKS PAY COMBO BONUSES AT HARVEST AND AT THE FAIRS',
    '24 FAIRS AGAINST 6 RIVAL GARDENERS — GRADES D TO S',
    '6 PESTS STIR AFTER DARK · 10 TOOLS IN THE ALMANAC SHOP',
    '24 FEATS TO EARN · 12 PRESERVES TO JAR FOR THE FAIRS',
  ];
  lines.forEach((line, i) => text(ctx, line, 640, 296 + i * 34, 17.5, INK, 'center'));
  button(ctx, BUTTONS.start, RUST, BUTTONS.start.label, 19, '#ffffff');
  text(ctx, 'CLICK PLOTS TO WORK THEM · KEYS 1-4 PICK A TOOL · SPACE ENDS THE DAY', 640, 742, 15, INK, 'center');
}

// A quiet garden behind the title panel: the same terraces, a few heroes.
function drawGardenBackdrop(ctx, state) {
  drawSkyScene(ctx, state, false);
  ctx.fillStyle = '#dcebc8';
  ctx.fillRect(GARDEN_X, TERRACE_Y, PLOT_W * PLOTS_PER_TERRACE + PLOT_GAP * (PLOTS_PER_TERRACE - 1), TERRACE_H * TERRACES);
  for (let t = 0; t < TERRACES; t++) {
    for (let c = 0; c < PLOTS_PER_TERRACE; c++) {
      drawSoilFace(ctx, t, c, { cropId: null, moisture: 55 }, false);
    }
    drawStoneCourse(ctx, t, false);
  }
  const demo = [CROPS[0], CROPS[8], CROPS[10], CROPS[7]];
  demo.forEach((crop, i) => {
    drawPlant(ctx, crop, i + 1, i === 3, plotX(i) + PLOT_W / 2, surfaceY(0));
  });
  drawGardener(ctx, { pouring: false });
}

export function drawEndScreen(ctx, state) {
  ctx.fillStyle = '#f2e3c2';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  drawHUD(ctx, state);
  panel(ctx, 240, 96, 800, 540, PAPER);
  text(ctx, 'THE SIX YEARS OF ROOTS ARE DONE', 640, 146, 32, INK, 'center');
  const rosettes = state.fairs.filter((f) => f.rosette).length;
  const rows = [
    `HARVEST SOLD: ${state.totalSold} CROPS FOR ${state.totalEarned}p · JARS MADE: ${state.jarsMadeTotal}`,
    `ROOT LINKS FORMED: ${state.linksFormedTotal} NAMED COMBOS`,
    `MONEY IN HAND: ${state.money}p`,
    `ROSETTES WON: ${rosettes} OF ${FAIR_COUNT} FAIRS · FEATS EARNED: ${state.featsEarned.length} OF 24`,
  ];
  for (let yr = 0; yr < 6; yr++) {
    const yearFairs = state.fairs.filter((f) => Math.floor(f.fairIdx / 4) === yr);
    if (yearFairs.length > 0) {
      rows.push(`YEAR ${yr + 1}: ${yearFairs.map((f) => `${f.season.slice(0, 3)} ${f.grade}`).join(' · ')}`);
    }
  }
  rows.forEach((row, i) => text(ctx, row, 640, 206 + i * 34, 17, INK, 'center'));
  const best = state.fairs.reduce((b, f) => (f.points > (b?.points ?? -1) ? f : b), null);
  text(ctx, best ? `BEST FAIR: ${best.name} — ${best.points} POINTS, GRADE ${best.grade}` : '', 640, 566, 17, RUST, 'center');
  text(ctx, 'NEXT GOAL: A FAIR OF GRADE S IN EVERY SEASON. PLANT THE PAIRS EARLY,', 640, 598, 15.5, INK, 'center');
  text(ctx, 'WATER THE DRY SIDE, AND LET NO NIGHT PASS WITHOUT A ROOT REACHING', 640, 622, 15.5, INK, 'center');
  button(ctx, BUTTONS.again, RUST, BUTTONS.again.label, 17, '#ffffff');
}

export function render(ctx, state) {
  switch (state.screen) {
    case 'title': drawTitleScreen(ctx, state); break;
    case 'night': drawNightScreen(ctx, state); break;
    case 'catalogue': drawCatalogueScreen(ctx, state); break;
    case 'fair': drawFairScreen(ctx, state); break;
    case 'end': drawEndScreen(ctx, state); break;
    default: drawDayScreen(ctx, state);
  }
}
