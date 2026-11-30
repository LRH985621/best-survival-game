// Emberfall Vale — crafting: campfires, shelters, roasted berries.
// The recipes are defined in config.js; this module checks the cost,
// spends the resources and puts the result into the world.

import { RECIPES } from './config.js';
import { hasItems, spendItems } from './player.js';
import { addCampfire, addShelter, nearestCampfire } from './world.js';

// May this recipe be made right now? Returns { ok, reason }.
export function canCraft(player, world, recipeId) {
  const recipe = RECIPES.find((r) => r.id === recipeId);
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
  const recipe = RECIPES.find((r) => r.id === recipeId);
  spendItems(player, recipe.cost);

  if (recipeId === 'campfire') {
    // The fire goes up just in front of the traveller.
    const fx = player.x + Math.cos(player.facing) * 70;
    const fy = player.y + Math.sin(player.facing) * 70;
    addCampfire(world, fx, fy);
    return 'Campfire built. Its light will hold the wolves back.';
  }
  if (recipeId === 'shelter') {
    const sx = player.x + Math.cos(player.facing) * 90;
    const sy = player.y + Math.sin(player.facing) * 90;
    addShelter(world, sx, sy);
    return 'Log shelter raised. Rest nearby to recover health.';
  }
  if (recipeId === 'cooked') {
    player.inv.cooked = (player.inv.cooked || 0) + 1;
    return 'Berries roasted over the fire. Smells like safety.';
  }
  return 'Crafted ' + recipe.name + '.';
}

// Cost as a short string, e.g. "5 wood + 3 stone".
export function costText(recipe) {
  const parts = [];
  if (recipe.cost.wood) parts.push(recipe.cost.wood + ' wood');
  if (recipe.cost.stone) parts.push(recipe.cost.stone + ' stone');
  if (recipe.cost.berry) parts.push(recipe.cost.berry + ' berries');
  return parts.join(' + ');
}
