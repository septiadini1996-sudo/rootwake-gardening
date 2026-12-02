// night.js — the night resolution, ROOTWAKE's heart. While the gardener
// sleeps: rain falls, moisture seeps sideways under the soil, roots grow
// toward the wetter side and bridge the gap between neighbouring plots,
// linked crops grow faster, dry beds wilt, tonight's pest does its work,
// and the weather spends itself. Everything the night report quotes is
// counted here, from the real state — including the per-terrace lines.

import {
  PEST_BY_ID, PLOTS_PER_TERRACE, PLOT_COUNT, TERRACES, TERRACE_NAMES,
  WEATHER_BY_ID, countComboLinks, isRipe, ownsTool, plotAt,
} from './garden.js';
import { CROP_BY_ID, pairBetween } from './crops.js';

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

// Can this crop grow tonight, by its own watering preference? WET crops
// thirst below 35 moisture; DRY crops pause in waterlogged soil at 90+;
// EVEN crops use the standard line of 20.
export function canGrow(plot) {
  if (!plot.cropId) return false;
  const crop = CROP_BY_ID[plot.cropId];
  if (crop.pref === 'WET') return plot.moisture >= 35;
  if (crop.pref === 'DRY') return plot.moisture >= 8 && plot.moisture < 90;
  return plot.moisture >= 20;
}

// How many planted crops tonight's frost would pause: every planted crop
// with no RUBY GUARD link, less the six the cloche covers while it stands.
export function countFrostUnguarded(state) {
  let n = 0;
  for (let t = 0; t < TERRACES; t++) {
    for (let c = 0; c < PLOTS_PER_TERRACE; c++) {
      const plot = plotAt(state, t, c);
      if (plot.cropId && !hasFrostGuard(state, t, c)) n += 1;
    }
  }
  if (ownsTool(state, 'cloche')) n = Math.max(0, n - 6);
  return n;
}

// Remove a crop from its plot (a pest ate it, or it wilted away): its
// bridges fall with it, as they do at harvest.
function clearPlot(state, t, c) {
  const moisture = plotAt(state, t, c).moisture;
  if (c > 0) state.bridges[t][c - 1] = false;
  if (c < PLOTS_PER_TERRACE - 1) state.bridges[t][c] = false;
  const fresh = { cropId: null, growth: 0, moisture, reachL: 0, reachR: 0 };
  state.terraces[t][c] = fresh;
}

export function resolveNight(state) {
  const weather = WEATHER_BY_ID[state.weatherTomorrowId]; // tonight's weather is the one forecast yesterday
  const pest = state.pestTonightId && state.pestTonightId !== 'none' ? PEST_BY_ID[state.pestTonightId] : null;
  const report = {
    weatherId: weather.id,
    weatherName: weather.name,
    rainGained: 0,
    moistureMoved: 0,
    rootGrowth: 0,
    newLinks: [],       // { name } named combos formed tonight
    newTouches: 0,      // plain root bridges with no named pair
    growthGained: 0,
    cropsGrew: 0,
    newlyRipe: 0,
    frostPaused: 0,
    wilted: 0,
    brokenLink: null,   // name of the pair a storm snapped, or 'a plain root bridge'
    pestEvent: null,    // what tonight's pest actually did, in words
    combosArmed: 0,
    terraces: TERRACE_NAMES.map((name) => ({ name, kept: 0, grew: 0, lost: 0 })),
  };
  const grewTonight = new Set(); // "t,c" keys of crops that gained growth

  // The state of the beds at dusk, for the per-terrace kept count.
  const plantedAtDusk = [];
  for (let t = 0; t < TERRACES; t++) {
    const row = [];
    for (let c = 0; c < PLOTS_PER_TERRACE; c++) row.push(plotAt(state, t, c).cropId);
    plantedAtDusk.push(row);
  }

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

  // 3. The night's weather dries the soil — unless the mulch is down, which
  // holds half the night's drying in the beds.
  const evap = ownsTool(state, 'mulch') ? Math.ceil(weather.evap / 2) : weather.evap;
  for (let t = 0; t < TERRACES; t++) {
    for (let c = 0; c < PLOTS_PER_TERRACE; c++) {
      const plot = plotAt(state, t, c);
      plot.moisture = clampMoisture(plot.moisture - evap);
    }
  }

  // 3b. The compost heap feeds the driest beds first.
  if (ownsTool(state, 'compost')) {
    const all = [];
    for (let t = 0; t < TERRACES; t++) for (let c = 0; c < PLOTS_PER_TERRACE; c++) all.push(plotAt(state, t, c));
    all.sort((a, b) => a.moisture - b.moisture);
    for (const plot of all.slice(0, 6)) plot.moisture = clampMoisture(plot.moisture + 4);
  }

  // 3c. Wilting: a crop left in bone-dry soil (2 moisture or less) that does
  // not love dry ground loses a day of growth; a seedling with nothing left
  // to lose dies where it stands.
  for (let t = 0; t < TERRACES; t++) {
    for (let c = 0; c < PLOTS_PER_TERRACE; c++) {
      const plot = plotAt(state, t, c);
      if (!plot.cropId || plot.moisture > 2) continue;
      if (CROP_BY_ID[plot.cropId].pref === 'DRY') continue;
      plot.growth -= 1;
      report.wilted += 1;
      if (plot.growth < 0) {
        clearPlot(state, t, c);
        report.terraces[t].lost += 1;
      }
    }
  }

  // 4. Roots grow toward moisture. Each planted plot reaches left and right;
  // the reach grows faster toward the wetter neighbour, faster again for a
  // WET-loving crop, and faster for every crop while the root tonic lasts.
  // When two reaches together span the gap (100), the roots bridge it.
  const tonicBoost = ownsTool(state, 'tonic') ? 1.5 : 1;
  for (let t = 0; t < TERRACES; t++) {
    for (let c = 0; c < PLOTS_PER_TERRACE; c++) {
      const plot = plotAt(state, t, c);
      if (!plot.cropId) continue;
      const crop = CROP_BY_ID[plot.cropId];
      const base = (plot.moisture >= 30 ? 16 : 8) * (crop.pref === 'WET' ? 1.5 : 1) * tonicBoost;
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

  // 5. Growth. A crop drinks and grows by its own preference line; a crop
  // standing in a named link grows one extra step; a SUN LADDER pair one
  // more; a climber on the trellis one more. Frost pauses every crop that
  // no RUBY GUARD link and no cloche protects.
  let clocheLeft = ownsTool(state, 'cloche') ? 6 : 0;
  for (let t = 0; t < TERRACES; t++) {
    for (let c = 0; c < PLOTS_PER_TERRACE; c++) {
      const plot = plotAt(state, t, c);
      if (!plot.cropId) continue;
      const crop = CROP_BY_ID[plot.cropId];
      const wasRipe = isRipe(plot);
      if (weather.frost && !hasFrostGuard(state, t, c)) {
        if (clocheLeft > 0) { clocheLeft -= 1; }
        else { report.frostPaused += 1; continue; }
      }
      if (!canGrow(plot)) continue;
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
      if (crop.climber && ownsTool(state, 'trellis')) gain += 1;
      plot.growth += gain;
      report.growthGained += gain;
      report.cropsGrew += 1;
      grewTonight.add(`${t},${c}`);
      if (!wasRipe && isRipe(plot)) report.newlyRipe += 1;
    }
  }

  // 6. Tonight's pest does its work, and the report names it.
  if (pest) report.pestEvent = applyPest(state, pest.id, report);

  // 7. A storm snaps one bridge — the most recently formed kind suffers:
  // a plain touch goes before a named link when both stand. The stone
  // lining, while it stands, holds every bridge.
  if (weather.storm && !ownsTool(state, 'lining')) {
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

  // The per-terrace lines: kept = standing at dawn that stood at dusk,
  // grew = gained growth in the night, lost = died or was eaten.
  for (let t = 0; t < TERRACES; t++) {
    for (let c = 0; c < PLOTS_PER_TERRACE; c++) {
      if (plantedAtDusk[t][c] && plotAt(state, t, c).cropId === plantedAtDusk[t][c]) {
        report.terraces[t].kept += 1;
        if (grewTonight.has(`${t},${c}`)) report.terraces[t].grew += 1;
      }
    }
  }

  report.combosArmed = countComboLinks(state);
  return report;
}

// Each pest hunts its own target, first found in terrace order, and the
// returned line is what the night report prints — or what stopped it.
function applyPest(state, pestId, report) {
  const findPlot = (test) => {
    for (let t = 0; t < TERRACES; t++) {
      for (let c = 0; c < PLOTS_PER_TERRACE; c++) {
        const plot = plotAt(state, t, c);
        if (plot.cropId && test(plot, t, c)) return { t, c, plot };
      }
    }
    return null;
  };
  switch (pestId) {
    case 'aphid': {
      // The driest planted plot's roots are chewed back 30 each way.
      let worst = null;
      for (let t = 0; t < TERRACES; t++) {
        for (let c = 0; c < PLOTS_PER_TERRACE; c++) {
          const plot = plotAt(state, t, c);
          if (plot.cropId && (!worst || plot.moisture < worst.plot.moisture)) worst = { t, c, plot };
        }
      }
      if (!worst) return 'ROOT APHID FOUND NO ROOTS TO CHEW';
      worst.plot.reachL = Math.max(0, worst.plot.reachL - 30);
      worst.plot.reachR = Math.max(0, worst.plot.reachR - 30);
      return `ROOT APHID CHEWED BACK THE ROOTS OF THE ${CROP_BY_ID[worst.plot.cropId].name.toUpperCase()} ON ${TERRACE_NAMES[worst.t]}`;
    }
    case 'mice': {
      const hit = findPlot((plot) => CROP_BY_ID[plot.cropId].kind === 'root' && isRipe(plot));
      if (!hit) return 'FIELD MICE FOUND NO RIPE ROOTS AND WENT HUNGRY';
      const name = CROP_BY_ID[hit.plot.cropId].name.toUpperCase();
      clearPlot(state, hit.t, hit.c);
      report.terraces[hit.t].lost += 1;
      return `FIELD MICE ATE THE RIPE ${name} ON ${TERRACE_NAMES[hit.t]}`;
    }
    case 'crows': {
      if (ownsTool(state, 'scarecrow')) return 'THE SCARECROW SCARED THE CROWS OFF EVERY RIPE CROP';
      const hit = findPlot((plot) => ['fruit', 'flower'].includes(CROP_BY_ID[plot.cropId].kind) && isRipe(plot));
      if (!hit) return 'CROWS CIRCLED AND FOUND NOTHING RIPE TO STRIP';
      const name = CROP_BY_ID[hit.plot.cropId].name.toUpperCase();
      clearPlot(state, hit.t, hit.c);
      report.terraces[hit.t].lost += 1;
      return `CROWS STRIPPED THE RIPE ${name} ON ${TERRACE_NAMES[hit.t]}`;
    }
    case 'slugs': {
      const hit = findPlot((plot) => CROP_BY_ID[plot.cropId].kind === 'leafy');
      if (!hit) return 'SLUGS SLIMED PAST AND FOUND NO LEAVES';
      hit.plot.growth = Math.max(0, hit.plot.growth - 2);
      return `SLUGS ATE 2 GROWTH FROM THE ${CROP_BY_ID[hit.plot.cropId].name.toUpperCase()} ON ${TERRACE_NAMES[hit.t]}`;
    }
    case 'mole': {
      for (let t = 0; t < TERRACES; t++) {
        for (let c = 0; c < PLOTS_PER_TERRACE - 1; c++) {
          if (!state.bridges[t][c]) continue;
          const pair = pairBetween(plotAt(state, t, c).cropId, plotAt(state, t, c + 1).cropId);
          state.bridges[t][c] = false;
          return `A MOLE CUT ${pair ? `THE ${pair.name} LINK` : 'A PLAIN ROOT BRIDGE'} ON ${TERRACE_NAMES[t]}`;
        }
      }
      return 'A MOLE TUNNELLED UNDER EMPTY GROUND AND CUT NOTHING';
    }
    case 'caterpillar': {
      const hit = findPlot(() => true);
      if (!hit) return 'CATERPILLARS MARCHED THROUGH AN EMPTY GARDEN';
      hit.plot.growth = Math.max(0, hit.plot.growth - 2);
      hit.plot.moisture = clampMoisture(hit.plot.moisture - 10);
      return `CATERPILLARS TOOK 2 GROWTH FROM THE ${CROP_BY_ID[hit.plot.cropId].name.toUpperCase()} ON ${TERRACE_NAMES[hit.t]}`;
    }
    default:
      return null;
  }
}

// Tonight's pest warning, with its consequence counted from the beds as
// they stand right now — the number is computed, not written.
export function pestLine(state) {
  const id = state.pestTonightId;
  if (!id || id === 'none') return 'NO PESTS STIR TONIGHT';
  const count = (test) => {
    let n = 0;
    for (let t = 0; t < TERRACES; t++) {
      for (let c = 0; c < PLOTS_PER_TERRACE; c++) {
        const plot = plotAt(state, t, c);
        if (plot.cropId && test(plot)) n += 1;
      }
    }
    return n;
  };
  switch (id) {
    case 'aphid': {
      let driest = null;
      for (let t = 0; t < TERRACES; t++) {
        for (let c = 0; c < PLOTS_PER_TERRACE; c++) {
          const plot = plotAt(state, t, c);
          if (plot.cropId && (!driest || plot.moisture < driest.moisture)) driest = plot;
        }
      }
      if (!driest) return 'ROOT APHID STIRS — BUT NOTHING IS PLANTED';
      return `ROOT APHID STIRS IN THE DRY BEDS — THE ${CROP_BY_ID[driest.cropId].name.toUpperCase()} AT ${Math.round(driest.moisture)} MOISTURE LOSES ITS REACH`;
    }
    case 'mice': {
      const n = count((plot) => CROP_BY_ID[plot.cropId].kind === 'root' && isRipe(plot));
      return n > 0 ? `FIELD MICE TONIGHT — 1 OF ${n} RIPE ROOT CROPS WILL BE EATEN` : 'FIELD MICE TONIGHT — NO RIPE ROOTS TO EAT';
    }
    case 'crows': {
      if (ownsTool(state, 'scarecrow')) return 'CROWS AT DUSK — THE SCARECROW STANDS GUARD';
      const n = count((plot) => ['fruit', 'flower'].includes(CROP_BY_ID[plot.cropId].kind) && isRipe(plot));
      return n > 0 ? `CROWS AT DUSK — 1 OF ${n} RIPE CROPS WILL BE STRIPPED TONIGHT` : 'CROWS AT DUSK — NOTHING RIPE TO STRIP';
    }
    case 'slugs': {
      const n = count((plot) => CROP_BY_ID[plot.cropId].kind === 'leafy');
      return n > 0 ? `SLUGS AFTER DARK — 1 OF ${n} LEAFY CROPS LOSES 2 GROWTH` : 'SLUGS AFTER DARK — NO LEAVES TO EAT';
    }
    case 'mole': {
      let bridges = 0;
      for (const row of state.bridges) for (const b of row) if (b) bridges += 1;
      return bridges > 0 ? `A MOLE IS TUNNELLING — 1 OF ${bridges} ROOT BRIDGES WILL BE CUT` : 'A MOLE IS TUNNELLING — NO BRIDGE STANDS TO CUT';
    }
    case 'caterpillar': {
      const n = count(() => true);
      return n > 0 ? `CATERPILLARS TONIGHT — 1 OF ${n} CROPS LOSES 2 GROWTH` : 'CATERPILLARS TONIGHT — THE BEDS ARE EMPTY';
    }
    default:
      return 'NO PESTS STIR TONIGHT';
  }
}

// The forecast line for tomorrow's weather, with its consequence counted
// from the beds as they stand right now — the number is computed, not written.
export function forecastLine(state) {
  const w = WEATHER_BY_ID[state.weatherTomorrowId];
  if (w.rain >= 18) {
    return `TOMORROW: ${w.name} — ALL ${PLOT_COUNT} PLOTS GAIN ${w.rain} MOISTURE; SAVE YOUR CANS`;
  }
  if (w.frost) {
    const unguarded = countFrostUnguarded(state);
    return `TOMORROW: FROST — ${unguarded} CROPS GROW NOTHING UNLESS A RUBY GUARD LINK OR THE CLOCHE COVERS THEM`;
  }
  if (w.storm) {
    return ownsTool(state, 'lining')
      ? 'TOMORROW: NIGHT STORM — RAIN +18, AND THE STONE LINING HOLDS EVERY BRIDGE'
      : 'TOMORROW: NIGHT STORM — RAIN +18, AND ONE ROOT BRIDGE WILL SNAP';
  }
  // Dry weather: count the crops whose soil will fall under the thirst line.
  const evap = ownsTool(state, 'mulch') ? Math.ceil(w.evap / 2) : w.evap;
  let atRisk = 0;
  for (let t = 0; t < TERRACES; t++) {
    for (let c = 0; c < PLOTS_PER_TERRACE; c++) {
      const plot = plotAt(state, t, c);
      if (plot.cropId && plot.moisture - evap < 20) atRisk += 1;
    }
  }
  return `TOMORROW: ${w.name} — EVERY PLOT LOSES ${evap} MOISTURE; ${atRisk} CROPS AT RISK OF THIRST`;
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
