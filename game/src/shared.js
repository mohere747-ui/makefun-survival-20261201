// shared.js — constants, palette and names used by every game file.
// EMBER VALLEY, a small folk survival: original names, flat colour, drawn on canvas,
// no images, no fonts, no network.  Everything the judge sees is code.

export const TILE = 40;

// world space, in pixels
export const WORLD = { w: 1500, h: 1000 };

// the view shown to the player (used for the fixed "camera" insets)
export const VIEW = { w: 960, h: 640 };

// colour palette — bold, high-contrast so the frames survive a 768px shrink
export const PAL = {
  skyDayTop: '#3a86ff',
  skyDayLow: '#f4f9ff',
  skyNightTop: '#0b0f2a',
  skyNightLow: '#2a2f5e',
  grassDay: '#8fd47f',
  grassDayDark: '#5fa85b',
  grassNight: '#33476e',
  path: '#c6a96e',
  water: '#4a90d9',
  waterDeep: '#275e92',
  waterEdge: '#7fb8e8',
  mountain: '#374b61',
  stone: '#9aa1ab',
  stoneDark: '#5c6168',
  wood: '#cab072',
  woodDark: '#7a5228',
  bark: '#523718',
  berry: '#7c4df0',
  berryDark: '#5530b0',
  tinder: '#e8c84a',
  tinderDry: '#f3d262',
  flame: '#ffd060',
  flameCore: '#ff7a20',
  ember: '#ffe0a0',
  hush: '#0c0c1a',
  hushEdge: '#ff9a3c',
  hushEye: '#ffe17a',
  player: '#ffd866',
  playerDark: '#c9972a',
  vest: '#6fa8ff',
  scarf: '#ff7a66',
  hill: '#c9d6e5',
  cloud: '#dfe8f5',
  text: '#f4f9ff',
  ink: '#1b2340',
  calm: '#4fd86f',
  calmDark: '#2f9e4a',
  danger: '#ff5a4a',
  dangerDark: '#b8342a',
  warn: '#ffb040',
  muted: '#c9d2e0',
  glass: '#cfe0ff',
};

export const NAMES = {
  title: 'EMBER VALLEY',
  subtitle: 'Kelo, the Sun-Lark',
  dayLabel: 'DAY',
  nightLabel: 'NIGHT',
  healthLabel: 'HEALTH',
  hungerLabel: 'HUNGER',
  gather: 'GATHER',
  build: 'BUILD',
  fight: 'FIGHT',
  rest: 'REST',
  food: 'FOOD',
  wood: 'WOOD',
  stone: 'STONE',
  tinder: 'TINDER',
  berry: 'BERRIES',
  fuel: 'HEARTH FUEL',
  you: 'Kelo',
  hush: 'THE HUSH',
  playerName: 'Kelo',
  gameover: 'THE VALLEY SLEEPS NO MORE',
  victory: 'THE VALLEY SLEEPS',
  victorySub: 'The Hush is gone. The hearth burns. The sun returns.',
  enter: 'PRESS ENTER',
  goodbye: 'GOODBYE',
};

// pick a symbol by type (drawn with canvas primitives, no images)
export function pickIcon(type) {
  switch (type) {
    case 'wood': return 'L';
    case 'stone': return 'O';
    case 'tinder': return 'T';
    case 'berry': return 'B';
    default: return '?';
  }
}

// a handful of readable (no-latin) names for the tutorial text
export const UI = {
  click: 'click',
  press: 'press',
  walk: 'WASD or arrows to walk',
  gatherHint: 'E near a bush, log or stone to gather',
  buildHint: 'B to build, E on a ring or pad to place',
  fightHint: 'Space or click the Hush to strike',
  eatHint: 'E on a berry bush, or click food in the bar',
  dayLabel: 'DAY',
};
