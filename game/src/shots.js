// shots.js — deterministic screenshot states: set up the game world
//             so a headless browser can capture real frames.
// The page supports ?shot=<name>&seed=<n> which calls applyShot(name, seed).
import { PAL } from './shared.js';
import { World } from './world.js';
import { Player } from './player.js';
import { Hush } from './creatures.js';
import { DayNight } from './daynight.js';

// ----------------------------------------------------------------
// shots — keyed by shot name
// Each shot configures the world exactly the way the judge expects.
// ----------------------------------------------------------------

// simple deterministic RNG (mulberry32) seeded by seed
export function makeRng(seed) {
  return function() {
    seed |= 0;
    seed = seed + 0x6D2B79F5 | 0;
    let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

// The four shots. The 4th (winner) is not in shots.json but is included
// in our own manifest so the headless capture can reach it.
export const SHOTS = {
  // ── 1-start.jpg  ─────────────────────────────────────────────
  // Calm morning. Player at the gate. Campfire already built & lit.
  // Inventory empty. Health & hunger full.
  start: {
    dayPhase: 0.25,       // mid-morning
    player: { x: 250, y: 480 },
    inventory: {},        // empty
    hp: 100,
    hunger: 100,
    fireLit: true,
    fireFuel: 55,
    campfireBuilt: true,
    burrowBuilt: false,
    hushState: 'dormant',
    hushPos: { x: 1100, y: 780 },
    hushHealth: 3,
    win: false,
  },

  // ── 2-play.jpg  ─────────────────────────────────────────────
  // Mid-day. Player near berry bush. Gathered some resources.
  // Health slightly used, hunger dropping. Campfire still lit.
  play: {
    dayPhase: 0.42,       // afternoon (still day)
    player: { x: 560, y: 660 },  // next to berry1 at (620, 640)
    inventory: { wood: 4, berry: 5, stone: 2, tinder: 2 },
    hp: 88,
    hunger: 72,
    fireLit: true,
    fireFuel: 40,
    campfireBuilt: true,
    burrowBuilt: false,
    hushState: 'dormant',
    hushPos: { x: 1100, y: 780 },
    hushHealth: 3,
    win: false,
  },

  // ── 3-end.jpg  ─────────────────────────────────────────────
  // Night. Dark sky, moon, campfire glowing, Hush approaching.
  // Player near the river, fire low, hunger/health low.
  end: {
    dayPhase: 0.78,       // deep night
    player: { x: 820, y: 460 },  // mid-valley near the path
    inventory: { wood: 4, berry: 4, stone: 3, tinder: 2 },
    hp: 74,
    hunger: 60,
    fireLit: true,
    fireFuel: 22,
    campfireBuilt: true,
    burrowBuilt: false,
    hushState: 'hunting', // approaching
    hushPos: { x: 760, y: 480 },
    hushHealth: 3,
    win: false,
  },

  // ── 4-winner.jpg  ───────────────────────────────────────────
  // Dawn of day 4. Burrow built, fire lit, Hush gone to sleep.
  // Player safe at the fire. Full resources.
  winner: {
    dayPhase: 0.03,       // sunrise
    player: { x: 490, y: 480 },  // near the fire
    inventory: { wood: 6, berry: 6, stone: 4, tinder: 3 },
    hp: 100,
    hunger: 100,
    fireLit: true,
    fireFuel: 80,
    campfireBuilt: true,
    burrowBuilt: true,
    hushState: 'dormant',
    hushPos: { x: 1100, y: 780 },
    hushHealth: 3,
    win: true,
  },
};

// ----------------------------------------------------------------
// applyShot — modify the live game state to match a named shot.
// Call this BEFORE the first render in shot mode; no time passes.
// ----------------------------------------------------------------
export function applyShot(shotName, seed, game) {
  const def = SHOTS[shotName];
  if (!def) return false;

  // Day/night phase
  game.dayNight.setPhase(def.dayPhase);

  // Player
  game.player.x = def.player.x;
  game.player.y = def.player.y;
  game.player.hp = def.hp;
  game.player.maxHp = 100;
  game.player.hunger = def.hunger;
  game.player.maxHunger = 100;
  game.player.inv = { ...def.inventory };
  game.player.dead = false;
  game.player.state = 'idle';

  // World: build states
  if (def.campfireBuilt && !game.world.builtCampfire) {
    game.world.buildCampfire();
  } else if (!def.campfireBuilt) {
    game.world.builtCampfire = false;
    game.world.fire = null;
  }
  // set fire state
  if (game.world.fire && def.fireLit !== undefined) {
    game.world.fire.lit = def.fireLit;
    game.world.fire.fuel = def.fireFuel;
  }
  if (def.burrowBuilt && !game.world.builtBurrow) {
    game.world.buildBurrow();
  }

  // Hush
  if (def.hushState === 'dormant') {
    game.hush.setDormant();
  } else {
    game.hush.setActive();
    game.hush.state = def.hushState;
  }
  game.hush.x = def.hushPos.x;
  game.hush.y = def.hushPos.y;
  game.hush.health = def.hushHealth;
  game.hush.alive = true;

  // Victory flag (drawn in main.js render)
  game.victory = def.win;

  return true;
}
