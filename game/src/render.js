// render.js — every pixel of ROOTWAKE. One visual system on every screen and
// in the live HUD: textured cream paper panels with shadows and double
// borders, deep ink text, a single rust accent, chunky Trebuchet type. The
// garden is a finished cutaway scene: sky, hills and fair tents behind stone
// terraces; plants above the surface line; layered soil, stones, moisture
// and roots below it; the gardener at work on the top terrace.

import { CROPS, CROP_BY_ID, LINK_PAIRS } from './crops.js';
import {
  DAYS_PER_SEASON, PLOTS_PER_TERRACE, SEASONS, TERRACES,
  WEATHER_BY_ID, countBridges, countComboLinks, countPlanted, countRipe,
  globalDay, growthStage, isRipe, linksOf, plotAt,
} from './garden.js';
import { forecastLine, tonightLine } from './night.js';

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
export const PLOT_W = 298;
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

// Bottom-bar geometry: seed cards (2 rows of 6) on the left, tools right.
export const SEED_X = 20;
export const SEED_Y = 684;
export const SEED_W = 118;
export const SEED_H = 38;
export function seedRect(i) {
  const row = Math.floor(i / 6);
  const col = i % 6;
  return { x: SEED_X + col * (SEED_W + 6), y: SEED_Y + row * (SEED_H + 8), w: SEED_W, h: SEED_H };
}
export const BUTTONS = {
  toolPlant:   { x: 776,  y: 684, w: 108, h: 38, label: 'PLANT' },
  toolWater:   { x: 892,  y: 684, w: 108, h: 38, label: 'WATER' },
  toolPrune:   { x: 1008, y: 684, w: 108, h: 38, label: 'PRUNE' },
  toolHarvest: { x: 1124, y: 684, w: 136, h: 38, label: 'HARVEST' },
  almanac:     { x: 776,  y: 730, w: 150, h: 38, label: 'ALMANAC' },
  endDay:      { x: 1094, y: 730, w: 166, h: 38, label: 'END DAY ▸' },
  dawn:        { x: 1030, y: 730, w: 230, h: 44, label: 'DAWN — NEXT DAY ▸' },
  fairNext:    { x: 490,  y: 660, w: 300, h: 52, label: 'TO THE NEXT SEASON ▸' },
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

function soilColour(moisture, night = false) {
  const m = Math.max(0, Math.min(100, moisture)) / 100;
  if (night) {
    return `rgb(${Math.round(96 + (52 - 96) * m)},${Math.round(78 + (40 - 78) * m)},${Math.round(66 + (44 - 66) * m)})`;
  }
  return `rgb(${Math.round(154 + (86 - 154) * m)},${Math.round(120 + (62 - 120) * m)},${Math.round(80 + (38 - 80) * m)})`;
}

function darken(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.round(((n >> 16) & 255) * f);
  const g = Math.round(((n >> 8) & 255) * f);
  const b = Math.round((n & 255) * f);
  return `rgb(${r},${g},${b})`;
}

// One plot's soil face: topsoil band, the moist body, a rocky foot with
// stones, and the moisture bar at the foot.
function drawSoilFace(ctx, t, c, moisture, night) {
  const x = plotX(c);
  const sy = surfaceY(t);
  const soilH = TERRACE_H - AIR_H;
  ctx.fillStyle = soilColour(moisture, night);
  ctx.fillRect(x, sy, PLOT_W, soilH);
  ctx.fillStyle = 'rgba(30,20,10,0.35)'; // topsoil
  ctx.fillRect(x, sy, PLOT_W, 11);
  ctx.fillStyle = night ? 'rgba(190,180,160,0.13)' : 'rgba(70,52,30,0.18)'; // rocky foot
  ctx.fillRect(x, sy + soilH - 13, PLOT_W, 13);
  // Stones, seated by the hash: same stones every frame.
  for (let i = 0; i < 5; i++) {
    const sx = x + 18 + hash2(t * 31 + c * 7, i * 3) * (PLOT_W - 40);
    const syStone = sy + 16 + hash2(i * 11, t * 17 + c) * (soilH - 30);
    const r = 3.5 + hash2(c * 13, i * 29 + t) * 5;
    ctx.fillStyle = night ? '#5c5648' : (i % 2 ? '#8d7c66' : '#a08b6d');
    ctx.beginPath();
    ctx.ellipse(sx, syStone, r, r * 0.68, hash2(i, t) * 1.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(42,33,24,0.35)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x, sy, PLOT_W, soilH);
  // Moisture bar at the foot of the plot.
  ctx.fillStyle = 'rgba(20,16,10,0.55)';
  ctx.fillRect(x + 10, sy + soilH - 11, 74, 7);
  ctx.fillStyle = WATER;
  ctx.fillRect(x + 11, sy + soilH - 10, 72 * (moisture / 100), 5);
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
    grad.addColorStop(0, '#8ec9e8');
    grad.addColorStop(0.7, '#c4e5ef');
    grad.addColorStop(1, '#eef3d4');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 58, VIEW_W, base - 58);

  if (night) {
    for (let i = 0; i < 80; i++) {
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
    // Sun with rays, low at the right.
    ctx.strokeStyle = 'rgba(232,163,61,0.75)';
    ctx.lineWidth = 3;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + 0.4;
      ctx.beginPath();
      ctx.moveTo(880 + Math.cos(a) * 24, 156 + Math.sin(a) * 24);
      ctx.lineTo(880 + Math.cos(a) * 31, 156 + Math.sin(a) * 31);
      ctx.stroke();
    }
    ctx.fillStyle = '#f7c948';
    ctx.beginPath();
    ctx.arc(880, 156, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#e8a33d';
    ctx.lineWidth = 3;
    ctx.stroke();
    // Clouds, drifting slowly in play, still in the screenshots.
    const drift = ((state.clockSec ?? 0) * 5) % 1500;
    for (const [cx0, cy, s] of [[210, 146, 1], [520, 140, 0.75], [690, 150, 0.55]]) {
      const cx = ((cx0 + drift) % 1420) - 70;
      ctx.fillStyle = 'rgba(255,255,255,0.92)';
      for (const [dx, dy, r] of [[0, 0, 17], [-16, 4, 12], [16, 4, 13], [0, 6, 14]]) {
        ctx.beginPath();
        ctx.arc(cx + dx * s, cy + dy * s, r * s, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // Distant hills, two ridges deep.
  ridge(ctx, base, 26, night ? '#27324e' : '#a9c79b', 11);
  ridge(ctx, base, 15, night ? '#202a44' : '#84b06f', 47);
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
}

// ---- plants and roots ----

const STAGE_HEIGHTS = [8, 17, 27, 37, 47];

export function drawPlant(ctx, crop, stage, ripe, cx, groundY, tagSide = false) {
  if (stage < 0) return;
  const h = STAGE_HEIGHTS[stage] * (crop.kind === 'tall' ? 1.35 : 1);
  const topY = groundY - h;
  // Ground shadow first, so the plant sits in the scene.
  ctx.fillStyle = 'rgba(42,33,24,0.18)';
  ctx.beginPath();
  ctx.ellipse(cx, groundY + 2, 20 + stage * 3, 4.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 4;
  if (crop.kind === 'root') {
    ctx.strokeStyle = crop.leaf;
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.moveTo(cx, groundY - 2);
      ctx.quadraticCurveTo(cx + i * 10, groundY - h * 0.6, cx + i * 16, topY);
      ctx.stroke();
    }
    const bulbR = 5 + stage * 2.4;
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
      ctx.quadraticCurveTo(cx - 16, ly - 8, cx - 22, ly + 4);
      ctx.moveTo(cx, ly);
      ctx.quadraticCurveTo(cx + 16, ly - 8, cx + 22, ly + 4);
      ctx.stroke();
    }
    if (stage >= 3) {
      ctx.fillStyle = crop.colour;
      ctx.beginPath();
      ctx.ellipse(cx + 7, topY + 12, 6, 13, 0.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = crop.dark;
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
  } else if (crop.kind === 'flower') {
    ctx.strokeStyle = crop.leaf;
    ctx.lineWidth = 3;
    for (let i = -1; i <= 1; i++) {
      const fx = cx + i * 14;
      const fy = topY + (i === 0 ? 0 : 8);
      ctx.beginPath();
      ctx.moveTo(cx, groundY);
      ctx.quadraticCurveTo(cx + i * 6, groundY - h * 0.5, fx, fy);
      ctx.stroke();
      if (stage >= 2) {
        ctx.fillStyle = crop.colour;
        for (let p = 0; p < 6; p++) {
          const a = (p / 6) * Math.PI * 2;
          ctx.beginPath();
          ctx.ellipse(fx + Math.cos(a) * 6, fy + Math.sin(a) * 6, 5, 5, 0, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = '#7a4a12';
        ctx.beginPath();
        ctx.arc(fx, fy, 4, 0, Math.PI * 2);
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
    const leaves = 3 + stage * 2;
    for (const [fill, shrink] of [[darken(crop.leaf, 0.8), 1], [crop.leaf, 0.72]]) {
      ctx.fillStyle = fill;
      for (let i = 0; i < leaves; i++) {
        const a = Math.PI * (0.15 + (0.7 * i) / Math.max(1, leaves - 1));
        const rx = (9 + stage * 1.6) * shrink;
        const ry = (5 + stage) * shrink;
        const lx = cx - Math.cos(a) * (10 + stage * 4) * shrink;
        const ly = groundY - h * 0.45 - Math.sin(a) * h * 0.5 * shrink;
        ctx.beginPath();
        ctx.ellipse(lx, ly, rx, ry, a, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.ellipse(cx + Math.cos(a) * (10 + stage * 4) * shrink, ly, rx, ry, -a, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    if (crop.kind === 'fruit' && stage >= 3) {
      const fruits = stage - 1;
      for (let i = 0; i < fruits; i++) {
        const fx = cx + (i - (fruits - 1) / 2) * 18;
        const fy = groundY - h * 0.55;
        ctx.fillStyle = crop.colour;
        ctx.beginPath();
        ctx.arc(fx, fy, 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.35)';
        ctx.beginPath();
        ctx.arc(fx - 2, fy - 2, 2.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = crop.dark;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(fx, fy, 7, 0, Math.PI * 2);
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

function drawRoots(ctx, state, night) {
  for (let t = 0; t < TERRACES; t++) {
    const sy = surfaceY(t);
    for (let c = 0; c < PLOTS_PER_TERRACE; c++) {
      const plot = plotAt(state, t, c);
      if (!plot.cropId) continue;
      const cx = plotX(c) + PLOT_W / 2;
      ctx.strokeStyle = night ? '#d8c49a' : '#5d4128';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(cx, sy + 2);
      ctx.quadraticCurveTo(cx - 6, sy + 24, cx - 15, sy + 42);
      ctx.moveTo(cx, sy + 2);
      ctx.quadraticCurveTo(cx + 6, sy + 24, cx + 15, sy + 42);
      ctx.moveTo(cx, sy + 2);
      ctx.lineTo(cx, sy + 38);
      ctx.moveTo(cx - 15, sy + 42);
      ctx.lineTo(cx - 22, sy + 50);
      ctx.moveTo(cx + 15, sy + 42);
      ctx.lineTo(cx + 22, sy + 50);
      ctx.stroke();
      ctx.lineWidth = 4;
      const reachLen = (PLOT_W / 2) * 0.92;
      if (plot.reachL > 0) {
        ctx.beginPath();
        ctx.moveTo(cx, sy + 24);
        ctx.quadraticCurveTo(cx - (reachLen * plot.reachL) / 200, sy + 32, cx - (reachLen * plot.reachL) / 100, sy + 24);
        ctx.stroke();
      }
      if (plot.reachR > 0) {
        ctx.beginPath();
        ctx.moveTo(cx, sy + 24);
        ctx.quadraticCurveTo(cx + (reachLen * plot.reachR) / 200, sy + 32, cx + (reachLen * plot.reachR) / 100, sy + 24);
        ctx.stroke();
      }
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

// The gardener stands on the top terrace by the fair tents, can in hand.
// In the day screenshot she is mid-pour over the last plot of the terrace.
export function drawGardener(ctx, state) {
  const feet = surfaceY(0);
  const x = 1152;
  const pouring = state.pouring === true;
  // Boots and legs.
  ctx.fillStyle = INK;
  ctx.fillRect(x - 13, feet - 16, 10, 16);
  ctx.fillRect(x + 4, feet - 16, 10, 16);
  ctx.fillStyle = '#4a5a74';
  ctx.fillRect(x - 12, feet - 38, 9, 24);
  ctx.fillRect(x + 3, feet - 38, 9, 24);
  // Torso: rust overalls over a cream shirt.
  ctx.fillStyle = RUST;
  ctx.fillRect(x - 14, feet - 72, 28, 38);
  ctx.fillStyle = PAPER;
  ctx.fillRect(x - 14, feet - 72, 28, 10);
  // Head and straw hat.
  ctx.fillStyle = '#e8b48c';
  ctx.beginPath();
  ctx.arc(x, feet - 84, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e8c96a';
  ctx.beginPath();
  ctx.ellipse(x, feet - 92, 21, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(x, feet - 97, 11, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = RUST;
  ctx.fillRect(x - 11, feet - 95, 22, 3.4);
  // Arm reaching down to the can.
  ctx.strokeStyle = '#e8b48c';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(x + 10, feet - 66);
  ctx.quadraticCurveTo(x + 26, feet - 52, x + 30, feet - 38);
  ctx.stroke();
  drawWateringCan(ctx, x + 40, feet - 34, pouring);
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
      drawSoilFace(ctx, t, c, plotAt(state, t, c).moisture, night);
      // Grass tufts and tiny wildflowers along the surface.
      ctx.strokeStyle = night ? '#3f5a3a' : '#5d9240';
      ctx.lineWidth = 2;
      for (let g = 0; g < 3; g++) {
        const gx = plotX(c) + 24 + hash2(t * 13 + c * 3, g * 7) * (PLOT_W - 48);
        ctx.beginPath();
        ctx.moveTo(gx, sy - 1);
        ctx.lineTo(gx - 3, sy - 8);
        ctx.moveTo(gx + 4, sy - 1);
        ctx.lineTo(gx + 5, sy - 9);
        ctx.stroke();
        if (hash2(c * 19, t * 23 + g) < 0.4) {
          ctx.fillStyle = ['#b34724', '#e8a33d', '#fdf6e3'][g % 3];
          ctx.beginPath();
          ctx.arc(gx + 9, sy - 6, 2.8, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
    drawStoneCourse(ctx, t, night);
    text(ctx, `${t + 1}`, 9, bandY + 52, 15, night ? '#8fa0c8' : '#6e5f45', 'center');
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
}

// ---- HUD, headline, bottom bar ----

export function drawHUD(ctx, state, night = false) {
  ctx.fillStyle = night ? '#1a2138' : INK;
  ctx.fillRect(0, 0, VIEW_W, 58);
  ctx.fillStyle = 'rgba(232,163,61,0.85)';
  ctx.fillRect(0, 55, VIEW_W, 3);
  text(ctx, 'ROOTWAKE', 20, 29, 26, PAPER, 'left');
  const dayLabel = `${SEASONS[state.seasonIndex]} · DAY ${globalDay(state)} OF 28`;
  text(ctx, dayLabel, 196, 29, 19, PAPER, 'left');
  // The season calendar: 4 seasons x 7 day pips, fair day ringed in gold.
  let px = 478;
  for (let s = 0; s < SEASONS.length; s++) {
    for (let d = 1; d <= DAYS_PER_SEASON; d++) {
      const cx = px + (d - 1) * 13;
      const isNow = s === state.seasonIndex && d === state.dayInSeason;
      const isPast = s < state.seasonIndex || (s === state.seasonIndex && d < state.dayInSeason);
      ctx.beginPath();
      ctx.arc(cx, 29, isNow ? 7.5 : 5.5, 0, Math.PI * 2);
      ctx.fillStyle = isNow ? RUST : isPast ? '#c9b995' : 'rgba(247,236,212,0.3)';
      ctx.fill();
      if (d === DAYS_PER_SEASON) {
        ctx.strokeStyle = '#e8a33d';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(cx, 29, 9.5, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    px += 7 * 13 + 12;
  }
  const weather = WEATHER_BY_ID[state.weatherTodayId];
  text(ctx, `${state.money}p`, 1006, 29, 22, '#f5cd4e', 'right');
  text(ctx, `CANS ${state.cans}`, 1104, 29, 16, PAPER, 'right');
  text(ctx, weather.name, 1262, 29, 16, night ? '#aebadd' : '#bfe0ee', 'right');
}

// The headline ribbon floats over the sky: it teaches the game in one line,
// then quotes tonight's root-work and tomorrow's weather, both computed.
export function drawHeadline(ctx, state) {
  panel(ctx, 12, 62, 1256, 64, PAPER);
  text(ctx, 'BY DAY YOU TEND THE LEAVES — BY NIGHT THE ROOTS LINK NEIGHBOURS INTO COMBOS', 26, 80, 17, INK, 'left');
  text(ctx, tonightLine(state), 26, 99, 13, RUST, 'left');
  text(ctx, forecastLine(state), 26, 117, 13, INK, 'left');
}

export function drawBottomBar(ctx, state) {
  panel(ctx, 12, 658, 1256, 134, PAPER_DARK);
  text(ctx, 'SEED SHELF — PICK A SEED, THEN CLICK A PLOT', 24, 672, 12, INK, 'left');
  CROPS.forEach((crop, i) => {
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
    text(ctx, crop.name.split(' ')[1].toUpperCase(), r.x + 28, r.y + 13, 12, INK, 'left');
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
  text(ctx, `DAYLIGHT ${state.actions}/8`, 1001, 749, 15, INK, 'center');
  button(ctx, BUTTONS.endDay, RUST, BUTTONS.endDay.label, 15, '#ffffff');
  const basket = Object.entries(state.harvested).reduce((s, [, n]) => s + n, 0);
  text(ctx, `12 CROPS · 5 TERRACES · 20 PLOTS · 4 SEASONS · 28 DAYS · BASKET ${basket} · LINKS ${countComboLinks(state)} NAMED`, 24, 782, 13, INK, 'left');
  text(ctx, state.message || '', 1254, 782, 13, RUST, 'right');
}

// ---- screens ----

export function drawDayScreen(ctx, state) {
  ctx.fillStyle = '#e9dfc8';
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
    const lines = [
      `ROOTS GREW ${r.rootGrowth} REACHES UNDERGROUND · MOISTURE SEEDED SIDEWAYS: ${r.moistureMoved} MOVED`,
      r.newLinks.length > 0
        ? `NEW LINKS: ${r.newLinks.map((l) => l.name).join(' · ')}`
        : `NEW LINKS: NONE — ${r.newTouches} PLAIN ROOT TOUCHES`,
      `GROWTH GAINED ${r.growthGained} · NEWLY RIPE ${r.newlyRipe} · COMBOS ARMED ${r.combosArmed} OF ${countBridges(state)} BRIDGES`,
      r.brokenLink ? `THE STORM SNAPPED: ${r.brokenLink}` : (r.frostPaused > 0 ? `FROST PAUSED ${r.frostPaused} UNGUARDED CROPS` : 'THE GARDEN SLEEPS WELL'),
    ];
    lines.forEach((line, i) => text(ctx, line, 26, 692 + i * 26, 16, i === 1 ? RUST : INK, 'left'));
  }
  button(ctx, BUTTONS.dawn, RUST, BUTTONS.dawn.label, 16, '#ffffff');
  text(ctx, `PLANTED ${countPlanted(state)} · RIPE ${countRipe(state)}`, 1145, 690, 15, '#f7ecd4', 'center');
}

export function drawCatalogueScreen(ctx, state) {
  ctx.fillStyle = '#e9dfc8';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  drawHUD(ctx, state);
  panel(ctx, 12, 66, 1256, 726, PAPER);
  text(ctx, 'THE ROOTWAKE ALMANAC — EVERY CROP, EVERY ROOT LINK', 34, 96, 26, INK, 'left');
  text(ctx, 'FIVE STAGES FOR EVERY CROP: SEED · SPROUT · LEAFING · BUDDING · MATURE — THEN RIPE, AND THE FAIR PAYS FOR IT', 34, 124, 14, RUST, 'left');
  CROPS.forEach((crop, i) => {
    const col = Math.floor(i / 6);
    const row = i % 6;
    const x = 34 + col * 616;
    const y = 146 + row * 62;
    ctx.fillStyle = row % 2 === 0 ? '#fdf6e3' : PAPER_DARK;
    ctx.fillRect(x, y, 596, 54);
    ctx.strokeStyle = 'rgba(42,33,24,0.4)';
    ctx.lineWidth = 1;
    ctx.strokeRect(x, y, 596, 54);
    drawPlantIcon(ctx, crop, x + 30, y + 27);
    text(ctx, crop.name.toUpperCase(), x + 62, y + 18, 16, INK, 'left');
    for (let s = 0; s < 5; s++) {
      ctx.beginPath();
      ctx.arc(x + 70 + s * 16, y + 40, 5, 0, Math.PI * 2);
      ctx.fillStyle = crop.dark;
      ctx.fill();
    }
    text(ctx, '5 STAGES', x + 160, y + 40, 11, INK, 'left');
    text(ctx, `RIPE IN ${crop.ripeDays} DAYS`, x + 580, y + 18, 14, INK, 'right');
    text(ctx, `SEED ${crop.seed}p · SELLS ${crop.sell}p`, x + 580, y + 40, 14, RUST, 'right');
  });
  const ly = 146 + 6 * 62 + 12;
  text(ctx, 'NAMED ROOT LINKS — PLANT THE PAIR SIDE BY SIDE AND LET THE ROOTS MEET', 34, ly + 8, 17, INK, 'left');
  LINK_PAIRS.forEach((pair, i) => {
    const col = Math.floor(i / 4);
    const row = i % 4;
    const x = 34 + col * 616;
    const y = ly + 30 + row * 40;
    const a = CROP_BY_ID[pair.a];
    const b = CROP_BY_ID[pair.b];
    ctx.fillStyle = a.colour;
    ctx.fillRect(x, y - 9, 14, 18);
    ctx.strokeStyle = a.dark;
    ctx.strokeRect(x, y - 9, 14, 18);
    ctx.fillStyle = b.colour;
    ctx.fillRect(x + 18, y - 9, 14, 18);
    ctx.strokeStyle = b.dark;
    ctx.strokeRect(x + 18, y - 9, 14, 18);
    text(ctx, pair.name, x + 44, y, 14, RUST, 'left');
    text(ctx, `${a.name} + ${b.name} — ${pair.note}`, x + 196, y, 13, INK, 'left');
  });
  button(ctx, BUTTONS.back, RUST, BUTTONS.back.label, 15, '#ffffff');
}

function drawPlantIcon(ctx, crop, cx, cy) {
  ctx.fillStyle = crop.colour;
  ctx.strokeStyle = crop.dark;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.beginPath();
  ctx.arc(cx - 4, cy - 4, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = crop.leaf;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(cx, cy - 10);
  ctx.quadraticCurveTo(cx - 8, cy - 22, cx - 12, cy - 24);
  ctx.moveTo(cx, cy - 10);
  ctx.quadraticCurveTo(cx + 8, cy - 22, cx + 12, cy - 24);
  ctx.stroke();
}

export function drawFairScreen(ctx, state) {
  ctx.fillStyle = '#e9dfc8';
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
  panel(ctx, 190, 116, 900, 520, PAPER);
  const fair = state.lastFair;
  text(ctx, `${fair.season} FAIR — DAY ${globalDay(state)} OF 28`, 640, 152, 30, INK, 'center');
  text(ctx, 'THE JUDGES WALK THE TERRACES AND COUNT WHAT THE ROOTS DID', 640, 184, 15, RUST, 'center');
  let y = 236;
  let running = 0;
  for (const line of fair.lines) {
    running += line.points;
    text(ctx, line.label, 250, y, 19, INK, 'left');
    text(ctx, `${line.points}`, 900, y, 19, INK, 'right');
    text(ctx, `= ${running}`, 1030, y, 19, RUST, 'right');
    y += 44;
  }
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(250, y - 16);
  ctx.lineTo(1030, y - 16);
  ctx.stroke();
  text(ctx, 'TOTAL FAIR POINTS', 250, y + 12, 22, INK, 'left');
  text(ctx, `${fair.points}`, 1030, y + 12, 26, RUST, 'right');
  ctx.fillStyle = 'rgba(42,33,24,0.25)';
  ctx.beginPath();
  ctx.arc(643, 505, 58, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = RUST;
  ctx.beginPath();
  ctx.arc(640, 500, 58, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.stroke();
  text(ctx, fair.grade, 640, 502, 64, '#ffffff', 'center');
  text(ctx, 'FAIR GRADE', 640, 580, 15, INK, 'center');
  const standing = state.fairs.length > 1
    ? `FAIRS SO FAR: ${state.fairs.map((f) => `${f.season} ${f.grade} (${f.points})`).join(' · ')}`
    : 'FIRST FAIR OF THE CAMPAIGN';
  text(ctx, standing, 640, 612, 14, INK, 'center');
  button(ctx, BUTTONS.fairNext, RUST, BUTTONS.fairNext.label, 17, '#ffffff');
  if (state.fairGoalLine) text(ctx, state.fairGoalLine, 640, 742, 17, RUST, 'center');
}

export function drawTitleScreen(ctx, state) {
  ctx.fillStyle = '#e9dfc8';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  drawGardenBackdrop(ctx, state);
  panel(ctx, 240, 120, 800, 400, PAPER);
  text(ctx, 'ROOTWAKE', 640, 190, 84, INK, 'center');
  text(ctx, 'THE GARDEN THAT GROWS UNDERGROUND', 640, 246, 22, RUST, 'center');
  const lines = [
    '12 CROPS · 5 TERRACES · 20 PLOTS · 4 SEASONS · 28 DAYS',
    'BY DAY: PLANT, WATER, PRUNE AND HARVEST — 8 DAYLIGHT ACTIONS',
    'BY NIGHT: ROOTS REACH FOR MOISTURE AND LINK NEIGHBOURS',
    '8 NAMED LINKS PAY COMBO BONUSES AT HARVEST AND AT THE FAIRS',
    'A FAIR ENDS EVERY SEASON — GRADES D TO S. FEED THE ROOTS.',
  ];
  lines.forEach((line, i) => text(ctx, line, 640, 306 + i * 36, 18, INK, 'center'));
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
      drawSoilFace(ctx, t, c, 55, false);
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
  ctx.fillStyle = '#e9dfc8';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  drawHUD(ctx, state);
  panel(ctx, 240, 96, 800, 540, PAPER);
  text(ctx, 'THE YEAR OF ROOTS IS DONE', 640, 146, 34, INK, 'center');
  const sold = Object.values(state.harvested).reduce((s, n) => s + n, 0);
  const rows = [
    `HARVEST SOLD: ${sold} CROPS FOR ${state.totalEarned}p`,
    `ROOT LINKS FORMED: ${state.linksFormedTotal} NAMED COMBOS`,
    `MONEY IN HAND: ${state.money}p`,
    `FAIRS: ${state.fairs.map((f) => `${f.season} ${f.grade} (${f.points})`).join(' · ')}`,
  ];
  rows.forEach((row, i) => text(ctx, row, 640, 226 + i * 44, 20, INK, 'center'));
  const best = state.fairs.reduce((b, f) => (f.points > (b?.points ?? -1) ? f : b), null);
  text(ctx, best ? `BEST FAIR: ${best.season} — ${best.points} POINTS, GRADE ${best.grade}` : '', 640, 420, 18, RUST, 'center');
  text(ctx, 'NEXT GOAL: A SEASON OF GRADE S — 400 POINTS. PLANT THE PAIRS EARLY,', 640, 486, 17, INK, 'center');
  text(ctx, 'WATER THE DRY SIDE, AND LET NO NIGHT PASS WITHOUT A ROOT REACHING', 640, 514, 17, INK, 'center');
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
