// Emberfall Vale — the traveller: movement, health, hunger, satchel.
//
// A lone wanderer with an axe, a satchel, and an appetite that will not
// wait. The player object owns every number the HUD reads each frame,
// so the rest of the game treats it as the single source of truth about
// how the traveller is doing.

import {
  BERRY_FOOD,
  FIRE_WARM_RADIUS,
  HUNGER_PER_SECOND,
  MAX_HEALTH,
  MAX_HUNGER,
  PLAYER_RADIUS,
  PLAYER_SPEED,
  ROASTED_FOOD,
  ROASTED_HEAL,
  SHELTER_HEAL_PER_SECOND,
  SHELTER_HEAL_RADIUS,
  SLOTS,
  STARVE_DAMAGE_PER_SECOND,
  SWING_WAIT,
  WORLD_H,
  WORLD_W,
} from './config.js';
import { clamp } from './random.js';
import { nearestCampfire, nearestShelter } from './world.js';

export function createPlayer() {
  const inv = {};
  for (const s of SLOTS) inv[s.id] = 0;
  return {
    x: WORLD_W / 2,
    y: WORLD_H / 2 + 40,
    vx: 0,
    vy: 0,
    // Start looking up the screen.
    facing: -Math.PI / 2,
    radius: PLAYER_RADIUS,
    health: MAX_HEALTH,
    hunger: MAX_HUNGER,
    inv,
    // Index into SLOTS.
    selected: 0,
    // Time until the next axe swing is allowed.
    swingTimer: 0,
    // 0..1 progress of the swing you can see.
    swingAnim: 0,
    // Direction of the current swing.
    swingAngle: 0,
    // Brief red flash after taking a hit.
    hurtTimer: 0,
    moving: false,
    walkCycle: 0,
    dead: false,
    wolvesDrivenOff: 0,
  };
}

// --- Satchel ---------------------------------------------------------------

export function addItem(player, id, n) {
  player.inv[id] = (player.inv[id] || 0) + n;
}

export function removeItem(player, id, n) {
  if ((player.inv[id] || 0) < n) return false;
  player.inv[id] -= n;
  return true;
}

export function hasItems(player, cost) {
  return Object.entries(cost).every(([id, n]) => (player.inv[id] || 0) >= n);
}

export function spendItems(player, cost) {
  if (!hasItems(player, cost)) return false;
  for (const [id, n] of Object.entries(cost)) player.inv[id] -= n;
  return true;
}

// --- Eating ----------------------------------------------------------------

// What each food does: hunger restored, health restored, toast line.
const FOOD = {
  berry: {
    hunger: BERRY_FOOD,
    health: 0,
    text: 'Ate berries. (+' + BERRY_FOOD + ' hunger)',
  },
  cooked: {
    hunger: ROASTED_FOOD,
    health: ROASTED_HEAL,
    text:
      'Ate cooked berries. (+' + ROASTED_FOOD + ' hunger, +' + ROASTED_HEAL + ' health)',
  },
};

// Eat whatever food is in the selected slot. A message, or null.
export function eatSelected(player) {
  const slot = SLOTS[player.selected];
  if (!slot || !slot.edible) return null;
  const food = FOOD[slot.id];
  if (!food) return null;
  if ((player.inv[slot.id] || 0) <= 0) return null;
  player.inv[slot.id] -= 1;
  player.hunger = clamp(player.hunger + food.hunger, 0, MAX_HUNGER);
  if (food.health > 0) {
    player.health = clamp(player.health + food.health, 0, MAX_HEALTH);
  }
  return food.text;
}

// --- Hurt and healing ------------------------------------------------------

export function hurtPlayer(player, amount) {
  if (player.dead) return;
  player.health -= amount;
  player.hurtTimer = 0.35;
  if (player.health <= 0) {
    player.health = 0;
    player.dead = true;
  }
}

export function healPlayer(player, amount) {
  player.health = clamp(player.health + amount, 0, MAX_HEALTH);
}

// --- One frame of the traveller --------------------------------------------

// WASD or arrow keys, normalised so diagonals move no faster.
function walk(player, input, dt) {
  let mx = 0;
  let my = 0;
  if (input.left) mx -= 1;
  if (input.right) mx += 1;
  if (input.up) my -= 1;
  if (input.down) my += 1;
  const len = Math.sqrt(mx * mx + my * my);
  player.moving = len > 0;
  if (len <= 0) return;
  mx /= len;
  my /= len;
  player.x = clamp(
    player.x + mx * PLAYER_SPEED * dt,
    PLAYER_RADIUS,
    WORLD_W - PLAYER_RADIUS,
  );
  player.y = clamp(
    player.y + my * PLAYER_SPEED * dt,
    PLAYER_RADIUS,
    WORLD_H - PLAYER_RADIUS,
  );
  player.facing = Math.atan2(my, mx);
  player.walkCycle += dt * 10;
}

function tickTimers(player, dt) {
  if (player.swingTimer > 0) player.swingTimer -= dt;
  if (player.swingAnim > 0) {
    player.swingAnim = Math.max(0, player.swingAnim - dt / 0.28);
  }
  if (player.hurtTimer > 0) player.hurtTimer -= dt;
}

// Hunger drains; a campfire's warmth slows the drain a little. An empty
// belly eats the body instead.
function goHungry(player, world, dt) {
  const nearFire = nearestCampfire(world, player.x, player.y, FIRE_WARM_RADIUS);
  const drain = nearFire ? HUNGER_PER_SECOND * 0.7 : HUNGER_PER_SECOND;
  player.hunger = clamp(player.hunger - drain * dt, 0, MAX_HUNGER);
  if (player.hunger > 0) return;
  player.health -= STARVE_DAMAGE_PER_SECOND * dt;
  if (player.health <= 0) {
    player.health = 0;
    player.dead = true;
  }
}

// Resting close to a shelter slowly mends wounds.
function rest(player, world, dt) {
  const shelter = nearestShelter(world, player.x, player.y, SHELTER_HEAL_RADIUS);
  if (shelter && player.health < MAX_HEALTH) {
    healPlayer(player, SHELTER_HEAL_PER_SECOND * dt);
  }
}

// One frame of the traveller: walk, hunger, starving, resting.
export function updatePlayer(player, input, world, dt) {
  if (player.dead) return;
  walk(player, input, dt);

  // While swinging (or holding the mouse) the traveller faces the mouse.
  if (input.mouseDown || player.swingAnim > 0) {
    player.facing = Math.atan2(input.worldY - player.y, input.worldX - player.x);
  }

  tickTimers(player, dt);
  goHungry(player, world, dt);
  rest(player, world, dt);
}

// May the axe swing right now?
export function canSwing(player) {
  return !player.dead && player.swingTimer <= 0;
}

export function startSwing(player, angle) {
  player.swingTimer = SWING_WAIT;
  player.swingAnim = 1;
  player.swingAngle = angle;
}
