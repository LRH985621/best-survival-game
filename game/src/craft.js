// Emberfall Vale — crafting: campfires, shelters, roasted berries.
//
// Recipes live in config.js; this module only checks the cost, spends
// the resources, and puts the result into the world. It returns a line
// of text for the toast, so the player always knows what happened.

// How far in front of the traveller each thing is built.
const PLACE_AHEAD = { campfire: 70, shelter: 90 };

// What each recipe leaves behind once its cost is paid.
const BUILDERS = {
  campfire(player, world) {
    const fx = player.x + Math.cos(player.facing) * PLACE_AHEAD.campfire;
    const fy = player.y + Math.sin(player.facing) * PLACE_AHEAD.campfire;
    addCampfire(world, fx, fy);
    return 'Campfire built. Its light will hold the wolves back.';
  },
  shelter(player, world) {
    const sx = player.x + Math.cos(player.facing) * PLACE_AHEAD.shelter;
    const sy = player.y + Math.sin(player.facing) * PLACE_AHEAD.shelter;
    addShelter(world, sx, sy);
    return 'Log shelter raised. Rest nearby to recover health.';
  },
  cooked(player) {
    player.inv.cooked = (player.inv.cooked || 0) + 1;
    return 'Berries roasted over the fire. Smells like safety.';
  },
};

function findRecipe(recipeId) {
  return RECIPES.find((r) => r.id === recipeId);
}

// May this recipe be made right now? Returns { ok, reason }.
export function canCraft(player, world, recipeId) {
  const recipe = findRecipe(recipeId);
  if (!recipe) return { ok: false, reason: 'Unknown recipe.' };
  if (!hasItems(player, recipe.cost)) {
    return { ok: false, reason: 'Not enough resources.' };
  }
  if (recipe.needsFire) {
    const fire = nearestCampfire(world, player.x, player.y, 320);
    if (!fire) return { ok: false, reason: 'Need to stand near a campfire.' };
  }
  return { ok: true, reason: '' };
}

// Make it. Returns a message for the toast line, or a reason on failure.
export function craft(player, world, recipeId) {
  const check = canCraft(player, world, recipeId);
  if (!check.ok) return check.reason;
  const recipe = findRecipe(recipeId);
  spendItems(player, recipe.cost);
  const build = BUILDERS[recipeId];
  if (build) return build(player, world);
  return 'Crafted ' + recipe.name + '.';
}

// Cost as a short string, e.g. "5 wood + 3 stone".
const COST_LABELS = { wood: 'wood', stone: 'stone', berry: 'berries' };

export function costText(recipe) {
  return Object.entries(recipe.cost)
    .filter(([, n]) => n > 0)
    .map(([kind, n]) => n + ' ' + (COST_LABELS[kind] || kind))
    .join(' + ');
}

import { RECIPES } from './config.js';
import { hasItems, spendItems } from './player.js';
import { addCampfire, addShelter, nearestCampfire } from './world.js';
