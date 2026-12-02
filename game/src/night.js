// night.js — the night resolution, ROOTWAKE's heart. While the gardener
// sleeps: rain falls, moisture seeps sideways under the soil, roots grow
// toward the wetter side and bridge the gap between neighbouring plots,
// linked crops grow faster, and the weather spends itself. Everything the
// night report quotes is counted here, from the real state.

import {
  PLOTS_PER_TERRACE, TERRACES, WEATHER_BY_ID,
  countComboLinks, isRipe, plotAt,
} from './garden.js';
import { pairBetween } from './crops.js';

const clampMoisture = (v) => Math.max(0, Math.min(100, v));

// Does this plot hold a RUBY GUARD link (beet + onion), which grows through
// frost? Checked by pair name so the rule lives in one place.
function hasFrostGuard(state, t, c) {
  const plot = plotAt(state, t, c);
  if (!plot.cropId) return false;
  const neighbours = [];
  if (c > 0 && state.bridges[t][c - 1]) neighbours.push(plotAt(state, t, c - 1).cropId);
  if (c < PLOTS_PER_TERRACE - 1 && state.bridges[t][c]) neighbours.push(plotAt(state, t, c + 1).cropId);
  return neighbours.some((id) => id && pairBetween(plot.cropId, id)?.special === 'frostguard');
}

function hasLadderLink(state, t, c) {
  const plot = plotAt(state, t, c);
  if (!plot.cropId) return false;
  const neighbours = [];
  if (c > 0 && state.bridges[t][c - 1]) neighbours.push(plotAt(state, t, c - 1).cropId);
  if (c < PLOTS_PER_TERRACE - 1 && state.bridges[t][c]) neighbours.push(plotAt(state, t, c + 1).cropId);
  return neighbours.some((id) => id && pairBetween(plot.cropId, id)?.special === 'ladder');
}

export function resolveNight(state) {
  const weather = WEATHER_BY_ID[state.weatherTomorrowId]; // tonight's weather is the one forecast yesterday
  const report = {
    weatherId: weather.id,
    weatherName: weather.name,
    rainGained: 0,
    moistureMoved: 0,
    rootGrowth: 0,
    newLinks: [],       // { name, aName, bName } named combos formed tonight
    newTouches: 0,      // plain root bridges with no named pair
    growthGained: 0,
    newlyRipe: 0,
    frostPaused: 0,
    brokenLink: null,   // name of the pair a storm snapped, or 'a plain root bridge'
    combosArmed: 0,
  };

  // 1. Rain falls on every plot alike.
  if (weather.rain > 0) {
    for (let t = 0; t < TERRACES; t++) {
      for (let c = 0; c < PLOTS_PER_TERRACE; c++) {
        const plot = plotAt(state, t, c);
        const before = plot.moisture;
        plot.moisture = clampMoisture(plot.moisture + weather.rain);
        report.rainGained += plot.moisture - before;
      }
    }
  }

  // 2. Moisture seeps sideways: a fifth of the difference walks from the
  // wetter plot to the drier one, on every terrace.
  for (let t = 0; t < TERRACES; t++) {
    for (let c = 0; c < PLOTS_PER_TERRACE - 1; c++) {
      const a = plotAt(state, t, c);
      const b = plotAt(state, t, c + 1);
      const move = Math.floor(Math.abs(a.moisture - b.moisture) * 0.2);
      if (move <= 0) continue;
      if (a.moisture > b.moisture) { a.moisture -= move; b.moisture += move; }
      else { b.moisture -= move; a.moisture += move; }
      report.moistureMoved += move;
    }
  }

  // 3. The night's weather dries the soil.
  for (let t = 0; t < TERRACES; t++) {
    for (let c = 0; c < PLOTS_PER_TERRACE; c++) {
      const plot = plotAt(state, t, c);
      plot.moisture = clampMoisture(plot.moisture - weather.evap);
    }
  }

  // 4. Roots grow toward moisture. Each planted plot reaches left and right;
  // the reach grows faster toward the wetter neighbour. When two reaches
  // together span the gap (100), the roots bridge it.
  for (let t = 0; t < TERRACES; t++) {
    for (let c = 0; c < PLOTS_PER_TERRACE; c++) {
      const plot = plotAt(state, t, c);
      if (!plot.cropId) continue;
      const base = plot.moisture >= 30 ? 16 : 8;
      if (c > 0) {
        const neighbour = plotAt(state, t, c - 1);
        const pull = Math.max(0, neighbour.moisture - plot.moisture) * 0.3;
        const grow = Math.round(base + pull);
        plot.reachL = Math.min(100, plot.reachL + grow);
        report.rootGrowth += grow;
      }
      if (c < PLOTS_PER_TERRACE - 1) {
        const neighbour = plotAt(state, t, c + 1);
        const pull = Math.max(0, neighbour.moisture - plot.moisture) * 0.3;
        const grow = Math.round(base + pull);
        plot.reachR = Math.min(100, plot.reachR + grow);
        report.rootGrowth += grow;
      }
    }
  }
  for (let t = 0; t < TERRACES; t++) {
    for (let c = 0; c < PLOTS_PER_TERRACE - 1; c++) {
      if (state.bridges[t][c]) continue;
      const a = plotAt(state, t, c);
      const b = plotAt(state, t, c + 1);
      if (!a.cropId || !b.cropId) continue;
      if (a.reachR + b.reachL < 100) continue;
      state.bridges[t][c] = true;
      const pair = pairBetween(a.cropId, b.cropId);
      if (pair) {
        report.newLinks.push({ name: pair.name });
        state.linksFormedTotal += 1;
      } else {
        report.newTouches += 1;
      }
    }
  }

  // 5. Growth. A crop drinks and grows if its soil is moist enough; a crop
  // standing in a named link grows one extra step; a SUN LADDER pair one
  // more. Frost pauses every crop that no RUBY GUARD link protects.
  for (let t = 0; t < TERRACES; t++) {
    for (let c = 0; c < PLOTS_PER_TERRACE; c++) {
      const plot = plotAt(state, t, c);
      if (!plot.cropId) continue;
      const wasRipe = isRipe(plot);
      if (weather.frost && !hasFrostGuard(state, t, c)) {
        report.frostPaused += 1;
        continue;
      }
      if (plot.moisture < 20) continue;
      let gain = 1;
      const combos = [];
      if (c > 0 && state.bridges[t][c - 1]) {
        const p = pairBetween(plotAt(state, t, c - 1).cropId, plot.cropId);
        if (p) combos.push(p);
      }
      if (c < PLOTS_PER_TERRACE - 1 && state.bridges[t][c]) {
        const p = pairBetween(plot.cropId, plotAt(state, t, c + 1).cropId);
        if (p) combos.push(p);
      }
      if (combos.length > 0) gain += 1;
      if (hasLadderLink(state, t, c)) gain += 1;
      plot.growth += gain;
      report.growthGained += gain;
      if (!wasRipe && isRipe(plot)) report.newlyRipe += 1;
    }
  }

  // 6. A storm snaps one bridge — the most recently formed kind suffers:
  // a plain touch goes before a named link when both stand.
  if (weather.storm) {
    const standing = [];
    for (let t = 0; t < TERRACES; t++) {
      for (let c = 0; c < PLOTS_PER_TERRACE - 1; c++) {
        if (state.bridges[t][c]) standing.push([t, c]);
      }
    }
    if (standing.length > 0) {
      const plain = standing.filter(([t, c]) => !pairBetween(plotAt(state, t, c).cropId, plotAt(state, t, c + 1).cropId));
      const [t, c] = (plain.length > 0 ? plain : standing)[0];
      const pair = pairBetween(plotAt(state, t, c).cropId, plotAt(state, t, c + 1).cropId);
      report.brokenLink = pair ? pair.name : 'A PLAIN ROOT BRIDGE';
      state.bridges[t][c] = false;
    }
  }

  report.combosArmed = countComboLinks(state);
  return report;
}

// The forecast line for tomorrow's weather, with its consequence counted
// from the beds as they stand right now — the number is computed, not written.
export function forecastLine(state) {
  const w = WEATHER_BY_ID[state.weatherTomorrowId];
  if (w.rain >= 18) {
    return `TOMORROW: ${w.name} — ALL ${20} PLOTS GAIN ${w.rain} MOISTURE; SAVE YOUR CANS`;
  }
  if (w.frost) {
    let unguarded = 0;
    for (let t = 0; t < TERRACES; t++) {
      for (let c = 0; c < PLOTS_PER_TERRACE; c++) {
        const plot = plotAt(state, t, c);
        if (plot.cropId && !hasFrostGuard(state, t, c)) unguarded += 1;
      }
    }
    return `TOMORROW: FROST — ${unguarded} CROPS GROW NOTHING UNLESS A RUBY GUARD LINK COVERS THEM`;
  }
  if (w.storm) {
    return 'TOMORROW: NIGHT STORM — RAIN +18, AND ONE ROOT BRIDGE WILL SNAP';
  }
  // Dry weather: count the crops whose soil will fall under the thirst line.
  let atRisk = 0;
  for (let t = 0; t < TERRACES; t++) {
    for (let c = 0; c < PLOTS_PER_TERRACE; c++) {
      const plot = plotAt(state, t, c);
      if (plot.cropId && plot.moisture - w.evap < 20) atRisk += 1;
    }
  }
  return `TOMORROW: ${w.name} — EVERY PLOT LOSES ${w.evap} MOISTURE; ${atRisk} CROPS AT RISK OF THIRST`;
}

// The day scene's second live line: what tonight's roots are about to do,
// counted from the reaches as they stand.
export function tonightLine(state) {
  let reaching = 0;
  let nearLinks = 0;
  for (let t = 0; t < TERRACES; t++) {
    for (let c = 0; c < PLOTS_PER_TERRACE - 1; c++) {
      if (state.bridges[t][c]) continue;
      const a = plotAt(state, t, c);
      const b = plotAt(state, t, c + 1);
      if (!a.cropId || !b.cropId) continue;
      reaching += 1;
      if (a.reachR + b.reachL >= 70) nearLinks += 1;
    }
  }
  return `TONIGHT: ROOTS STRETCH ACROSS ${reaching} GAPS — ${nearLinks} NEW LINKS WITHIN REACH`;
}
