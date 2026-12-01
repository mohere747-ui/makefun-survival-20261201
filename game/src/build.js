// build.js — building campfire and burrow from gathered materials.
import { PAL } from './shared.js';
import { Sound } from './sound.js';

// Recipes: each recipe has a name, a list of required materials
// { type, qty }, whether a foundation is needed, and a build function.
const RECIPES = [
  {
    id: 'campfire',
    name: 'Campfire',
    desc: 'Warmth at night. Pushes the Hush back.',
    require: { wood: 3, tinder: 2 },
    foundation: true,  // must be built at the hearth
    build(world) {
      world.buildCampfire();
    },
  },
  {
    id: 'burrow',
    name: 'Burrow',
    desc: 'Safe from the Hush at night.',
    require: { wood: 5, stone: 5 },
    foundation: true,  // built at the shelter pad
    build(world) {
      world.buildBurrow();
    },
  },
];

// canBuild(recipe, player) — does the player have the materials?
function canBuild(recipe, player) {
  return Object.entries(recipe.require).every(([type, amt]) => player.has(type, amt));
}

// getRecipeList — returns a list of recipe states for the HUD
export function getRecipeList(player) {
  return RECIPES.map(r => ({
    id: r.id,
    name: r.name,
    require: r.require,
    can: canBuild(r, player),
    have: {
      wood: player.inv.wood || 0,
      stone: player.inv.stone || 0,
      tinder: player.inv.tinder || 0,
    },
  }));
}

// tryBuild — player attempts to build; returns true if a recipe was built.
export function tryBuild(player, world, hud) {
  // Find which foundation the player is near (if any)
  const foundation = world.foundationHere(player.x, player.y);
  if (!foundation) {
    hud.showMsg('Go to a ring or pad.');
    return false;
  }

  // Which recipe matches this foundation?
  let recipe = null;
  if (foundation.type === 'fire_ring') recipe = RECIPES.find(r => r.id === 'campfire');
  else if (foundation.type === 'shelter_pad') recipe = RECIPES.find(r => r.id === 'burrow');
  if (!recipe) return false;

  if (!canBuild(recipe, player)) {
    // show what's missing
    const missing = Object.entries(recipe.require)
      .filter(([t, a]) => !player.has(t, a))
      .map(([t, a]) => `${t} ${a - (player.inv[t] || 0)}`)
      .join(', ');
    hud.showMsg(`Need: ${missing}`);
    return false;
  }

  // consume materials
  for (const [type, amt] of Object.entries(recipe.require)) player.take(type, amt);
  recipe.build(world);
  Sound.build();
  hud.showMsg(`Built ${recipe.name}!`);
  return true;
}
