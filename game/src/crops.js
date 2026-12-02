// crops.js — the ROOTWAKE crop catalogue and the named root-link pairs.
// Every number the screenshots quote comes from this file: 48 crops, each with
// 5 growth stages (240 drawn stages in all), its own ripe-days count, its own
// watering preference and root behaviour, plus 12 named combo pairs whose
// bonuses the night resolution and the harvest maths actually apply.

export const STAGE_NAMES = ['Seed', 'Sprout', 'Leafing', 'Budding', 'Mature'];
export const STAGE_COUNT = 5;

// kind drives the drawn silhouette: root (bulb shows in the soil), leafy,
// fruit (bush with fruit), tall (one high stalk), flower (a bloom on stems).
// pref is the watering preference the night maths honours:
//   WET  — grows only in soil at 35+ moisture, but its roots reach half again
//          as fast; DRY — grows down to 8 moisture, yet pauses when the soil
//          is waterlogged at 90+; EVEN — the standard 20-moisture thirst line.
// climber crops gain +1 growth a night while the TRELLIS tool stands.
export const CROPS = [
  { id: 'carrot',    name: 'Ember Carrot',   seed: 4, sell: 11, ripeDays: 4, kind: 'root',   pref: 'EVEN', climber: false, colour: '#e8762c', dark: '#b34d14', leaf: '#4d8f3a' },
  { id: 'onion',     name: 'Pearl Onion',    seed: 4, sell: 10, ripeDays: 4, kind: 'root',   pref: 'EVEN', climber: false, colour: '#f2ead8', dark: '#c9b995', leaf: '#6fa34c' },
  { id: 'leek',      name: 'Moon Leek',      seed: 5, sell: 14, ripeDays: 5, kind: 'leafy',  pref: 'EVEN', climber: false, colour: '#bcd98a', dark: '#7ba24f', leaf: '#5d9240' },
  { id: 'beet',      name: 'Ruby Beet',      seed: 5, sell: 15, ripeDays: 5, kind: 'root',   pref: 'EVEN', climber: false, colour: '#b02a4a', dark: '#7e1a33', leaf: '#55883a' },
  { id: 'bean',      name: 'Velvet Bean',    seed: 6, sell: 16, ripeDays: 5, kind: 'fruit',  pref: 'EVEN', climber: true,  colour: '#69a83e', dark: '#49782a', leaf: '#5d9240' },
  { id: 'kale',      name: 'Indigo Kale',    seed: 6, sell: 17, ripeDays: 6, kind: 'leafy',  pref: 'EVEN', climber: false, colour: '#5a6fb0', dark: '#3c4c80', leaf: '#46589a' },
  { id: 'squash',    name: 'Sun Squash',     seed: 7, sell: 20, ripeDays: 6, kind: 'fruit',  pref: 'EVEN', climber: false, colour: '#f2b63c', dark: '#c78d1e', leaf: '#55883a' },
  { id: 'marigold',  name: 'Comet Marigold', seed: 7, sell: 19, ripeDays: 6, kind: 'flower', pref: 'EVEN', climber: false, colour: '#f08a24', dark: '#c05f10', leaf: '#4d8f3a' },
  { id: 'tomato',    name: 'Blush Tomato',   seed: 8, sell: 24, ripeDays: 7, kind: 'fruit',  pref: 'EVEN', climber: true,  colour: '#d93a2e', dark: '#a32418', leaf: '#4d8f3a' },
  { id: 'pepper',    name: 'Scarlet Pepper', seed: 8, sell: 23, ripeDays: 7, kind: 'fruit',  pref: 'EVEN', climber: false, colour: '#e0483a', dark: '#b02a1e', leaf: '#55883a' },
  { id: 'maize',     name: 'Golden Maize',   seed: 9, sell: 26, ripeDays: 8, kind: 'tall',   pref: 'EVEN', climber: false, colour: '#f5cd4e', dark: '#d1a41f', leaf: '#6fa34c' },
  { id: 'aubergine', name: 'Violet Aubergine', seed: 9, sell: 27, ripeDays: 8, kind: 'fruit', pref: 'EVEN', climber: false, colour: '#7a4a9e', dark: '#55306e', leaf: '#4d8f3a' },
  { id: 'radish',    name: 'Scarlet Radish', seed: 3, sell: 8,  ripeDays: 3, kind: 'root',   pref: 'EVEN', climber: false, colour: '#e0455a', dark: '#a82340', leaf: '#5d9240' },
  { id: 'lettuce',   name: 'Greenlace Lettuce', seed: 3, sell: 8, ripeDays: 2, kind: 'leafy', pref: 'WET',  climber: false, colour: '#8fce62', dark: '#5da23c', leaf: '#6fae4e' },
  { id: 'turnip',    name: 'Ivory Turnip',   seed: 4, sell: 11, ripeDays: 5, kind: 'root',   pref: 'EVEN', climber: false, colour: '#efe6f0', dark: '#b9a3c4', leaf: '#55883a' },
  { id: 'spinach',   name: 'Iron Spinach',   seed: 4, sell: 11, ripeDays: 4, kind: 'leafy',  pref: 'WET',  climber: false, colour: '#3e7d44', dark: '#27592e', leaf: '#35703b' },
  { id: 'cornsalad', name: 'Field Cornsalad', seed: 3, sell: 9, ripeDays: 4, kind: 'leafy',  pref: 'EVEN', climber: false, colour: '#7ab648', dark: '#52852c', leaf: '#639c3e' },
  { id: 'nasturtium', name: 'Flame Nasturtium', seed: 4, sell: 11, ripeDays: 4, kind: 'flower', pref: 'EVEN', climber: false, colour: '#f06423', dark: '#b54410', leaf: '#5d9240' },
  { id: 'borage',    name: 'Star Borage',    seed: 4, sell: 12, ripeDays: 5, kind: 'flower', pref: 'WET',  climber: false, colour: '#5a86d6', dark: '#3a5da3', leaf: '#55883a' },
  { id: 'basil',     name: 'Sweet Basil',    seed: 5, sell: 14, ripeDays: 5, kind: 'leafy',  pref: 'WET',  climber: false, colour: '#4da653', dark: '#2f7034', leaf: '#439148' },
  { id: 'pea',       name: 'Sugar Pea',      seed: 5, sell: 14, ripeDays: 5, kind: 'fruit',  pref: 'EVEN', climber: true,  colour: '#7cc24a', dark: '#558c2c', leaf: '#5d9240' },
  { id: 'courgette', name: 'Gold Courgette', seed: 6, sell: 16, ripeDays: 5, kind: 'fruit',  pref: 'EVEN', climber: false, colour: '#a8c256', dark: '#758c33', leaf: '#55883a' },
  { id: 'mint',      name: 'River Mint',     seed: 4, sell: 12, ripeDays: 6, kind: 'leafy',  pref: 'WET',  climber: false, colour: '#57b06a', dark: '#357d44', leaf: '#4da653' },
  { id: 'chamomile', name: 'Meadow Chamomile', seed: 5, sell: 15, ripeDays: 6, kind: 'flower', pref: 'EVEN', climber: false, colour: '#fdf6e3', dark: '#d9b84a', leaf: '#639c3e' },
  { id: 'chard',     name: 'Rainbow Chard',  seed: 5, sell: 15, ripeDays: 6, kind: 'leafy',  pref: 'EVEN', climber: false, colour: '#e2703a', dark: '#b34d1e', leaf: '#c94f6d' },
  { id: 'cucumber',  name: 'Jade Cucumber',  seed: 6, sell: 17, ripeDays: 6, kind: 'fruit',  pref: 'WET',  climber: true,  colour: '#4d9e57', dark: '#2f7038', leaf: '#55883a' },
  { id: 'potato',    name: 'Copper Potato',  seed: 6, sell: 19, ripeDays: 8, kind: 'root',   pref: 'EVEN', climber: false, colour: '#c98d4e', dark: '#96622a', leaf: '#5d9240' },
  { id: 'broadbean', name: 'Windsor Bean',   seed: 6, sell: 18, ripeDays: 8, kind: 'fruit',  pref: 'EVEN', climber: false, colour: '#8a9a5b', dark: '#5f7038', leaf: '#6fa34c' },
  { id: 'okra',      name: 'Star Okra',      seed: 6, sell: 19, ripeDays: 8, kind: 'fruit',  pref: 'DRY',  climber: false, colour: '#7fae4c', dark: '#557d2c', leaf: '#639c3e' },
  { id: 'endive',    name: 'Curly Endive',   seed: 5, sell: 16, ripeDays: 7, kind: 'leafy',  pref: 'EVEN', climber: false, colour: '#a5c96a', dark: '#75963c', leaf: '#8ab54e' },
  { id: 'strawberry', name: 'Alpine Strawberry', seed: 8, sell: 24, ripeDays: 7, kind: 'fruit', pref: 'EVEN', climber: false, colour: '#e0344a', dark: '#a81e33', leaf: '#4d8f3a' },
  { id: 'cabbage',   name: 'Stonehead Cabbage', seed: 7, sell: 21, ripeDays: 9, kind: 'leafy', pref: 'EVEN', climber: false, colour: '#9db98a', dark: '#6b8a56', leaf: '#7fa36a' },
  { id: 'parsnip',   name: 'Frost Parsnip',  seed: 7, sell: 22, ripeDays: 9, kind: 'root',   pref: 'DRY',  climber: false, colour: '#f0e3c0', dark: '#c4ab72', leaf: '#6fa34c' },
  { id: 'chilli',    name: 'Ember Chilli',   seed: 7, sell: 23, ripeDays: 9, kind: 'fruit',  pref: 'DRY',  climber: false, colour: '#d92b1e', dark: '#9c1a10', leaf: '#55883a' },
  { id: 'lavender',  name: 'Provence Lavender', seed: 8, sell: 27, ripeDays: 9, kind: 'flower', pref: 'DRY', climber: false, colour: '#8a6fc9', dark: '#5f479e', leaf: '#7a9a6d' },
  { id: 'garlic',    name: 'Silver Garlic',  seed: 8, sell: 26, ripeDays: 11, kind: 'root',  pref: 'DRY',  climber: false, colour: '#e8e2d2', dark: '#b5ab90', leaf: '#7ba24f' },
  { id: 'yam',       name: 'Amber Yam',      seed: 8, sell: 25, ripeDays: 10, kind: 'root',   pref: 'WET',  climber: false, colour: '#d98e4a', dark: '#a86424', leaf: '#5d9240' },
  { id: 'sunflower', name: 'Giant Sunflower', seed: 8, sell: 26, ripeDays: 10, kind: 'tall', pref: 'EVEN', climber: false, colour: '#f7c948', dark: '#d19a17', leaf: '#55883a' },
  { id: 'amaranth',  name: 'Love Amaranth',  seed: 8, sell: 28, ripeDays: 10, kind: 'tall',  pref: 'DRY',  climber: false, colour: '#c93a5e', dark: '#93233f', leaf: '#a83a54' },
  { id: 'sorghum',   name: 'Bronze Sorghum', seed: 8, sell: 25, ripeDays: 11, kind: 'tall',  pref: 'DRY',  climber: false, colour: '#b06a2c', dark: '#7d4717', leaf: '#96622a' },
  { id: 'pumpkin',   name: 'Lantern Pumpkin', seed: 10, sell: 34, ripeDays: 12, kind: 'fruit', pref: 'EVEN', climber: false, colour: '#ef7d1a', dark: '#b85608', leaf: '#4d8f3a' },
  { id: 'quinoa',    name: 'Rainbow Quinoa', seed: 9, sell: 31, ripeDays: 12, kind: 'tall',   pref: 'EVEN', climber: false, colour: '#d96a8a', dark: '#a83f60', leaf: '#7ba24f' },
  { id: 'ginger',    name: 'Sun Ginger',     seed: 9, sell: 30, ripeDays: 12, kind: 'root',   pref: 'WET',  climber: false, colour: '#e3b96a', dark: '#b3862f', leaf: '#6fa34c' },
  { id: 'melon',     name: 'Honeydew Melon', seed: 11, sell: 38, ripeDays: 13, kind: 'fruit', pref: 'WET', climber: false, colour: '#cfe08a', dark: '#97ad4e', leaf: '#55883a' },
  { id: 'celeriac',  name: 'Knob Celeriac',  seed: 9, sell: 29, ripeDays: 13, kind: 'root',   pref: 'EVEN', climber: false, colour: '#d9cdb2', dark: '#a3906a', leaf: '#5d9240' },
  { id: 'salsify',   name: 'Oyster Salsify', seed: 10, sell: 33, ripeDays: 14, kind: 'root',  pref: 'DRY',  climber: false, colour: '#efe8da', dark: '#bfae8d', leaf: '#6fa34c' },
  { id: 'cardoon',   name: 'Silver Cardoon', seed: 10, sell: 36, ripeDays: 14, kind: 'tall',  pref: 'EVEN', climber: false, colour: '#b9c4b0', dark: '#84917a', leaf: '#8a9a84' },
  { id: 'artichoke', name: 'Violet Artichoke', seed: 12, sell: 44, ripeDays: 16, kind: 'flower', pref: 'EVEN', climber: false, colour: '#7a9e57', dark: '#527a36', leaf: '#5d9240' },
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
  { name: 'HONEY ROW',      a: 'sunflower', b: 'borage',    bonusPct: 30, special: null,         note: '+30% harvest value to both' },
  { name: 'EMBER WATCH',    a: 'chilli',    b: 'garlic',    bonusPct: 25, special: null,         note: '+25% harvest value to both' },
  { name: 'RIVER PACT',     a: 'cucumber',  b: 'mint',      bonusPct: 35, special: null,         note: '+35% harvest value to both' },
  { name: 'FROST LEDGER',   a: 'parsnip',   b: 'cabbage',   bonusPct: 30, special: null,         note: '+30% harvest value to both' },
];

// The named pair for two crop ids, in either planting order, or null.
export function pairBetween(idA, idB) {
  if (!idA || !idB || idA === idB) return null;
  return LINK_PAIRS.find((p) => (p.a === idA && p.b === idB) || (p.a === idB && p.b === idA)) ?? null;
}

// The twelve preserves. The PRESERVE action jars basket crops by one of
// these recipes: the jarred crops never sell, the jar waits in the pantry,
// and at the fair it scores its recipe's points — worth more than the
// crops' stall price, which is the whole point of putting food by.
// needs: cropId -> count taken from the basket. points: fair points.
export const PRESERVES = [
  { id: 'beet-pickle',     name: 'PICKLED RUBY BEET',      needs: { beet: 2 },               points: 42 },
  { id: 'carrot-brine',    name: 'EMBER CARROT BRINE',     needs: { carrot: 2 },             points: 32 },
  { id: 'onion-marmalade', name: 'PEARL ONION MARMALADE',  needs: { onion: 3 },              points: 44 },
  { id: 'tomato-jam',      name: 'BLUSH TOMATO JAM',       needs: { tomato: 2 },             points: 60 },
  { id: 'pepper-relish',   name: 'SCARLET FIRE RELISH',    needs: { pepper: 2, chilli: 1 },  points: 80 },
  { id: 'squash-butter',   name: 'SUN SQUASH BUTTER',      needs: { squash: 2 },             points: 52 },
  { id: 'kale-ferment',    name: 'KALE & GARLIC FERMENT',  needs: { kale: 1, garlic: 1 },    points: 55 },
  { id: 'strawberry-jam',  name: 'STRAWBERRY LAVENDER JAM', needs: { strawberry: 2, lavender: 1 }, points: 88 },
  { id: 'aubergine-dried', name: 'DRIED AUBERGINE & PEPPER', needs: { aubergine: 1, pepper: 1 }, points: 62 },
  { id: 'pearl-pickle',    name: 'PEARL & LEEK PICKLE',    needs: { onion: 1, leek: 1 },     points: 36 },
  { id: 'melon-cordial',   name: 'HONEYDEW MINT CORDIAL',  needs: { melon: 1, mint: 1 },     points: 64 },
  { id: 'pumpkin-chutney', name: 'PUMPKIN GINGER CHUTNEY', needs: { pumpkin: 1, ginger: 1 }, points: 78 },
];
export const PRESERVE_BY_ID = Object.fromEntries(PRESERVES.map((p) => [p.id, p]));

// A crop's short name — the vegetable without its colour word ('Ember
// Carrot' -> 'CARROT') — for recipe needs and other tight lines.
export function cropShort(id) {
  return CROP_BY_ID[id].name.split(' ').slice(1).join(' ').toUpperCase();
}
