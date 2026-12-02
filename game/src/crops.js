// crops.js — the ROOTWAKE crop catalogue and the named root-link pairs.
// Every number the screenshots quote comes from this file: 12 crops, each with
// 5 growth stages and its own ripe-days count, plus 8 named combo pairs whose
// bonuses the night resolution and the harvest maths actually apply.

export const STAGE_NAMES = ['Seed', 'Sprout', 'Leafing', 'Budding', 'Mature'];
export const STAGE_COUNT = 5;

// kind drives the drawn silhouette: root (bulb shows in the soil), leafy,
// fruit (bush with fruit), tall (one high stalk), flower (a bloom on stems).
export const CROPS = [
  { id: 'carrot',    name: 'Ember Carrot',   seed: 4, sell: 11, ripeDays: 4, kind: 'root',   colour: '#e8762c', dark: '#b34d14', leaf: '#4d8f3a' },
  { id: 'onion',     name: 'Pearl Onion',    seed: 4, sell: 10, ripeDays: 4, kind: 'root',   colour: '#f2ead8', dark: '#c9b995', leaf: '#6fa34c' },
  { id: 'leek',      name: 'Moon Leek',      seed: 5, sell: 14, ripeDays: 5, kind: 'leafy',  colour: '#bcd98a', dark: '#7ba24f', leaf: '#5d9240' },
  { id: 'beet',      name: 'Ruby Beet',      seed: 5, sell: 15, ripeDays: 5, kind: 'root',   colour: '#b02a4a', dark: '#7e1a33', leaf: '#55883a' },
  { id: 'bean',      name: 'Velvet Bean',    seed: 6, sell: 16, ripeDays: 5, kind: 'fruit',  colour: '#69a83e', dark: '#49782a', leaf: '#5d9240' },
  { id: 'kale',      name: 'Indigo Kale',    seed: 6, sell: 17, ripeDays: 6, kind: 'leafy',  colour: '#5a6fb0', dark: '#3c4c80', leaf: '#46589a' },
  { id: 'squash',    name: 'Sun Squash',     seed: 7, sell: 20, ripeDays: 6, kind: 'fruit',  colour: '#f2b63c', dark: '#c78d1e', leaf: '#55883a' },
  { id: 'marigold',  name: 'Comet Marigold', seed: 7, sell: 19, ripeDays: 6, kind: 'flower', colour: '#f08a24', dark: '#c05f10', leaf: '#4d8f3a' },
  { id: 'tomato',    name: 'Blush Tomato',   seed: 8, sell: 24, ripeDays: 7, kind: 'fruit',  colour: '#d93a2e', dark: '#a32418', leaf: '#4d8f3a' },
  { id: 'pepper',    name: 'Scarlet Pepper', seed: 8, sell: 23, ripeDays: 7, kind: 'fruit',  colour: '#e0483a', dark: '#b02a1e', leaf: '#55883a' },
  { id: 'maize',     name: 'Golden Maize',   seed: 9, sell: 26, ripeDays: 8, kind: 'tall',   colour: '#f5cd4e', dark: '#d1a41f', leaf: '#6fa34c' },
  { id: 'aubergine', name: 'Violet Aubergine', seed: 9, sell: 27, ripeDays: 8, kind: 'fruit', colour: '#7a4a9e', dark: '#55306e', leaf: '#4d8f3a' },
];

export const CROP_BY_ID = Object.fromEntries(CROPS.map((c) => [c.id, c]));

// Named root-link pairs: when the roots of these two crops meet under the soil
// between neighbouring plots, the link carries the pair's name and its bonus.
// bonusPct is added to the harvest value of BOTH crops while the link stands.
// special: 'frostguard' — the pair grows through frost nights;
//          'ladder'    — the pair gains +1 extra growth every night.
export const LINK_PAIRS = [
  { name: 'EMBER & MOON',   a: 'carrot',    b: 'leek',      bonusPct: 40, special: null,        note: '+40% harvest value to both' },
  { name: 'RUBY GUARD',     a: 'beet',      b: 'onion',     bonusPct: 20, special: 'frostguard', note: '+20% value; grows through frost' },
  { name: 'SUN LADDER',     a: 'maize',     b: 'bean',      bonusPct: 20, special: 'ladder',     note: '+20% value; +1 growth every night' },
  { name: 'INDIGO SHADE',   a: 'kale',      b: 'tomato',    bonusPct: 50, special: null,         note: '+50% harvest value to both' },
  { name: 'VIOLET COURT',   a: 'aubergine', b: 'pepper',    bonusPct: 35, special: null,         note: '+35% harvest value to both' },
  { name: 'PEARL CHAIN',    a: 'onion',     b: 'leek',      bonusPct: 25, special: null,         note: '+25% harvest value to both' },
  { name: 'COMET TRAIL',    a: 'marigold',  b: 'squash',    bonusPct: 30, special: null,         note: '+30% harvest value to both' },
  { name: 'BEET & BEAN',    a: 'beet',      b: 'bean',      bonusPct: 20, special: null,         note: '+20% harvest value to both' },
];

// The named pair for two crop ids, in either planting order, or null.
export function pairBetween(idA, idB) {
  if (!idA || !idB || idA === idB) return null;
  return LINK_PAIRS.find((p) => (p.a === idA && p.b === idB) || (p.a === idB && p.b === idA)) ?? null;
}
