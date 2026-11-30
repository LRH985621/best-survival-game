// Emberfall Vale — creatures: the wolves of the vale.
//
// Wolves doze in the treeline by day and hunt by night. A campfire's
// glow keeps them circling outside it; without one they close in and
// bite. An axe swing drives them off — two solid hits send one yelping
// back to the trees, and a badly hurt wolf breaks and runs on its own.

import {
  FIRE_SCARE_RADIUS,
  WOLF_BITE,
  WOLF_BITE_RANGE,
  WOLF_BITE_WAIT,
  WOLF_EDGE,
  WOLF_HEALTH,
  WOLF_SPEED,
  WOLF_SPEED_AT_NIGHT,
  WORLD_H,
  WORLD_W,
} from './config.js';
import { angleDiff, angleTo, clamp, dist, makeRng, range } from './random.js';
import { insideFirelight } from './world.js';

export function createWolfPack(seed) {
  return {
    rng: makeRng(seed ^ 0x9e3779b9),
    wolves: [],
    spawnTimer: 0,
  };
}

// How many wolves hunt tonight? One more each day, up to six.
export function wolvesTonight(day) {
  return Math.min(day + 1, 6);
}

// Where a wolf appears: one random point on each edge of the world.
const EDGE_POINTS = [
  (rng) => [range(rng, WOLF_EDGE, WORLD_W - WOLF_EDGE), WOLF_EDGE],
  (rng) => [range(rng, WOLF_EDGE, WORLD_W - WOLF_EDGE), WORLD_H - WOLF_EDGE],
  (rng) => [WOLF_EDGE, range(rng, WOLF_EDGE, WORLD_H - WOLF_EDGE)],
  (rng) => [WORLD_W - WOLF_EDGE, range(rng, WOLF_EDGE, WORLD_H - WOLF_EDGE)],
];

// Drop one wolf onto a random point of the world edge, far from the player.
export function spawnWolf(pack, player) {
  const rng = pack.rng;
  let [x, y] = EDGE_POINTS[Math.floor(rng() * 4)](rng);
  // Never appear right on top of the traveller: mirror to the far side.
  if (dist(x, y, player.x, player.y) < 500) {
    x = WORLD_W - x;
    y = WORLD_H - y;
  }
  const wolf = {
    x,
    y,
    health: WOLF_HEALTH,
    // stalk | circle | attack | flee | gone
    state: 'stalk',
    facing: angleTo(x, y, player.x, player.y),
    biteTimer: 0,
    // Each wolf runs a little faster or slower than the pack average.
    speed: range(rng, 0.9, 1.1),
    // Gait wobble, for the drawing.
    phase: range(rng, 0, Math.PI * 2),
    fleeTimer: 0,
    growlTimer: range(rng, 2, 6),
  };
  pack.wolves.push(wolf);
  return wolf;
}

// Drop wolves that fled or fell. Returns how many were driven off.
function prunePack(pack) {
  const survivors = [];
  let driven = 0;
  for (const w of pack.wolves) {
    if (w.health <= 0 || w.state === 'gone') driven += 1;
    else survivors.push(w);
  }
  pack.wolves = survivors;
  return driven;
}

// One wolf running from the player, then vanishing at the treeline.
function runAway(w, player, dt) {
  w.fleeTimer -= dt;
  const away = angleTo(player.x, player.y, w.x, w.y);
  w.x += Math.cos(away) * WOLF_SPEED * 1.25 * dt;
  w.y += Math.sin(away) * WOLF_SPEED * 1.25 * dt;
  w.facing = away;
  if (w.fleeTimer <= 0) w.state = 'gone';
}

// One wolf circling just outside the firelight, held back by the glow.
function circleFire(w, player, d, toPlayer, dt) {
  w.state = 'circle';
  const orbit = toPlayer + Math.PI / 2;
  const target = FIRE_SCARE_RADIUS + 30;
  const radial = target - d;
  const vx = Math.cos(toPlayer) * radial * 1.4 + Math.cos(orbit) * 90;
  const vy = Math.sin(toPlayer) * radial * 1.4 + Math.sin(orbit) * 90;
  w.x += vx * dt;
  w.y += vy * dt;
  w.facing = toPlayer;
}

// One wolf stalking the traveller, closing in until it can bite.
function stalk(w, player, d, toPlayer, dt, night, callbacks) {
  w.state = 'stalk';
  const speed = (night ? WOLF_SPEED_AT_NIGHT : WOLF_SPEED) * w.speed;
  if (d > WOLF_BITE_RANGE) {
    w.x += Math.cos(toPlayer) * speed * dt;
    w.y += Math.sin(toPlayer) * speed * dt;
    w.facing = toPlayer;
    return;
  }
  if (w.biteTimer > 0) return;
  // Close enough: bite.
  w.biteTimer = WOLF_BITE_WAIT;
  w.state = 'attack';
  if (callbacks.onBite) callbacks.onBite(WOLF_BITE);
}

// One frame for one wolf. Returns nothing; the wolf's state decides
// whether it keeps hunting, circles the fire, or runs.
function stepWolf(w, world, player, dt, night, callbacks, rng) {
  if (w.biteTimer > 0) w.biteTimer -= dt;
  if (w.growlTimer > 0) w.growlTimer -= dt;
  w.phase += dt * 9;

  const d = dist(w.x, w.y, player.x, player.y);
  const toPlayer = angleTo(w.x, w.y, player.x, player.y);
  const playerLit = insideFirelight(world, player.x, player.y);

  if (w.state === 'flee') {
    runAway(w, player, dt);
    return;
  }

  if (player.dead) {
    // No prey left: wander off.
    w.state = 'flee';
    w.fleeTimer = 1.5;
    return;
  }

  // A wolf hurt badly breaks and runs.
  if (w.health <= WOLF_HEALTH * 0.4 && w.state !== 'flee') {
    w.state = 'flee';
    w.fleeTimer = 3;
    if (callbacks.onFlee) callbacks.onFlee();
    return;
  }

  if (w.growlTimer <= 0) {
    w.growlTimer = range(rng, 4, 9);
    if (callbacks.onGrowl) callbacks.onGrowl(d);
  }

  // Firelight holds wolves back: they circle just outside the glow.
  if (playerLit && d < FIRE_SCARE_RADIUS) {
    circleFire(w, player, d, toPlayer, dt);
    return;
  }

  stalk(w, player, d, toPlayer, dt, night, callbacks);
  w.x = clamp(w.x, 20, WORLD_W - 20);
  w.y = clamp(w.y, 20, WORLD_H - 20);
}

// One frame of the pack. `onBite` fires with damage when a wolf lands a
// bite; `onGrowl` when a wolf growls (for sound).
export function updateWolves(pack, world, player, dt, night, callbacks) {
  // Spawning: only at night, a slow trickle up to tonight's quota.
  if (night && !player.dead) {
    const quota = wolvesTonight(world.day);
    pack.spawnTimer -= dt;
    if (pack.wolves.length < quota && pack.spawnTimer <= 0) {
      spawnWolf(pack, player);
      pack.spawnTimer = 2.5;
    }
  }

  // At dawn every wolf left slinks back to the treeline.
  if (!night) {
    for (const w of pack.wolves) {
      if (w.state !== 'flee') {
        w.state = 'flee';
        w.fleeTimer = 2.5;
      }
    }
  }

  for (const w of pack.wolves) {
    stepWolf(w, world, player, dt, night, callbacks, pack.rng);
  }

  return prunePack(pack);
}

// The traveller's axe swing: hurt wolves inside the swing arc.
// Returns how many wolves were hit.
export function axeHitWolves(pack, player, angle, reach, arc) {
  let hits = 0;
  for (const w of pack.wolves) {
    if (w.state === 'gone') continue;
    const d = dist(player.x, player.y, w.x, w.y);
    if (d > reach + 26) continue;
    const toWolf = angleTo(player.x, player.y, w.x, w.y);
    if (Math.abs(angleDiff(angle, toWolf)) > arc) continue;
    w.health -= 25;
    hits += 1;
    if (w.health <= 0) {
      w.state = 'gone';
    } else if (w.health <= WOLF_HEALTH * 0.4) {
      w.state = 'flee';
      w.fleeTimer = 3;
    }
  }
  return hits;
}
