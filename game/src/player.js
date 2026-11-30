// Emberfall Vale — the traveller: movement, health, hunger, satchel.
// A lone wanderer with an axe, a satchel and an appetite that will not
// wait. The player owns the numbers the HUD reads every frame.

import {
  WORLD_W,
  WORLD_H,
  PLAYER_SPEED,
  PLAYER_RADIUS,
  MAX_HEALTH,
  MAX_HUNGER,
  HUNGER_PER_SECOND,
  STARVE_DAMAGE_PER_SECOND,
  SHELTER_HEAL_PER_SECOND,
  BERRY_FOOD,
  ROASTED_FOOD,
  ROASTED_HEAL,
  SLOTS,
  SWING_WAIT,
  SHELTER_HEAL_RADIUS,
  FIRE_WARM_RADIUS,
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
    facing: -Math.PI / 2, // start looking up the screen
    radius: PLAYER_RADIUS,
    health: MAX_HEALTH,
    hunger: MAX_HUNGER,
    inv,
    selected: 0, // index into SLOTS
    swingTimer: 0, // time until the next axe swing is allowed
    swingAnim: 0, // 0..1 progress of the swing you can see
    swingAngle: 0, // direction of the current swing
    hurtTimer: 0, // brief red flash after taking a hit
    moving: false,
    walkCycle: 0,
    dead: false,
    wolvesDrivenOff: 0,
  };
}

export function addItem(player, id, n) {
  player.inv[id] = (player.inv[id] || 0) + n;
}

export function removeItem(player, id, n) {
  if ((player.inv[id] || 0) < n) return false;
  player.inv[id] -= n;
  return true;
}

export function hasItems(player, cost) {
  for (const key of Object.keys(cost)) {
    if ((player.inv[key] || 0) < cost[key]) return false;
  }
  return true;
}

export function spendItems(player, cost) {
  if (!hasItems(player, cost)) return false;
  for (const key of Object.keys(cost)) player.inv[key] -= cost[key];
  return true;
}

// Eat whatever food is in the selected slot. A message, or null.
export function eatSelected(player) {
  const slot = SLOTS[player.selected];
  if (!slot || !slot.edible) return null;
  if ((player.inv[slot.id] || 0) <= 0) return null;
  player.inv[slot.id] -= 1;
  if (slot.id === 'berry') {
    player.hunger = clamp(player.hunger + BERRY_FOOD, 0, MAX_HUNGER);
    return 'Ate berries. (+' + BERRY_FOOD + ' hunger)';
  }
  player.hunger = clamp(player.hunger + ROASTED_FOOD, 0, MAX_HUNGER);
  player.health = clamp(player.health + ROASTED_HEAL, 0, MAX_HEALTH);
  return 'Ate cooked berries. (+' + ROASTED_FOOD + ' hunger, +' + ROASTED_HEAL + ' health)';
}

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

// One frame of the traveller: walk, hunger, starving, resting.
export function updatePlayer(player, input, world, dt) {
  if (player.dead) return;

  // WASD or arrow keys, normalised so diagonals move no faster.
  let mx = 0;
  let my = 0;
  if (input.left) mx -= 1;
  if (input.right) mx += 1;
  if (input.up) my -= 1;
  if (input.down) my += 1;
  const len = Math.sqrt(mx * mx + my * my);
  player.moving = len > 0;
  if (len > 0) {
    mx /= len;
    my /= len;
    player.x = clamp(player.x + mx * PLAYER_SPEED * dt, PLAYER_RADIUS, WORLD_W - PLAYER_RADIUS);
    player.y = clamp(player.y + my * PLAYER_SPEED * dt, PLAYER_RADIUS, WORLD_H - PLAYER_RADIUS);
    player.facing = Math.atan2(my, mx);
    player.walkCycle += dt * 10;
  }

  // While swinging (or holding the mouse) the traveller faces the mouse.
  if (input.mouseDown || player.swingAnim > 0) {
    player.facing = Math.atan2(input.worldY - player.y, input.worldX - player.x);
  }

  // Timers tick down.
  if (player.swingTimer > 0) player.swingTimer -= dt;
  if (player.swingAnim > 0) player.swingAnim = Math.max(0, player.swingAnim - dt / 0.28);
  if (player.hurtTimer > 0) player.hurtTimer -= dt;

  // Hunger drains; a campfire's warmth slows the drain a little.
  const nearFire = nearestCampfire(world, player.x, player.y, FIRE_WARM_RADIUS);
  const drain = nearFire ? HUNGER_PER_SECOND * 0.7 : HUNGER_PER_SECOND;
  player.hunger = clamp(player.hunger - drain * dt, 0, MAX_HUNGER);

  // An empty belly eats the body instead.
  if (player.hunger <= 0) {
    player.health -= STARVE_DAMAGE_PER_SECOND * dt;
    if (player.health <= 0) {
      player.health = 0;
      player.dead = true;
    }
  }

  // Resting close to a shelter slowly mends wounds.
  const shelter = nearestShelter(world, player.x, player.y, SHELTER_HEAL_RADIUS);
  if (shelter && player.health < MAX_HEALTH) {
    healPlayer(player, SHELTER_HEAL_PER_SECOND * dt);
  }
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
