// Emberfall Vale — the world: terrain, resource nodes, buildings, time.
//
// A fixed clearing in a pine valley. Trees, rocks and berry bushes are
// scattered from a seed; campfires and shelters are built by the player
// (or arranged by the screenshot stager). The clock here drives day and
// night, and the bushes fruit again when a new day dawns.

import {
  BERRIES_PER_BUSH,
  COUNT_BUSHES,
  COUNT_FLOWERS,
  COUNT_GRASS,
  COUNT_ROCKS,
  COUNT_TREES,
  CYCLE_SECONDS,
  DAY_SECONDS,
  FIRE_GLOW_RADIUS,
  ROCK_STRIKES,
  TREE_CHOPS,
  WORLD_H,
  WORLD_W,
} from './config.js';
import { clamp, int, makeRng, range } from './random.js';

// --- Scattering ------------------------------------------------------------

// Is this spot clear of the pond, with room to spare?
function clearOfPond(pond, x, y, pad) {
  const dx = x - pond.x;
  const dy = y - pond.y;
  return Math.sqrt(dx * dx + dy * dy) > pond.r + pad;
}

// Scatter `count` points with a minimum gap, keeping the centre clearing
// open for the traveller to spawn in. Points come from the seeded rng,
// so the same seed always grows the same valley.
function scatterPoints(rng, count, edge, pondPad, pond) {
  const pts = [];
  const gap = 70;
  for (let tries = 0; pts.length < count && tries < count * 40; tries++) {
    const x = range(rng, edge, WORLD_W - edge);
    const y = range(rng, edge, WORLD_H - edge);
    if (!clearOfPond(pond, x, y, pondPad)) continue;
    const cx = x - WORLD_W / 2;
    const cy = y - WORLD_H / 2;
    if (Math.sqrt(cx * cx + cy * cy) < 150) continue;
    let crowded = false;
    for (const p of pts) {
      const dx = p.x - x;
      const dy = p.y - y;
      if (dx * dx + dy * dy < gap * gap) {
        crowded = true;
        break;
      }
    }
    if (!crowded) pts.push({ x, y });
  }
  return pts;
}

export function createWorld(seed) {
  const rng = makeRng(seed);
  // A quiet pond for looks, off to one side of the clearing.
  const pond = { x: WORLD_W * 0.78, y: WORLD_H * 0.72, r: 130 };
  const world = {
    seed,
    // Seconds since dawn on day 1.
    time: 0,
    day: 1,
    trees: [],
    rocks: [],
    bushes: [],
    flowers: [],
    grass: [],
    campfires: [],
    shelters: [],
    pond,
  };

  for (const p of scatterPoints(rng, COUNT_TREES, 60, 60, pond)) {
    world.trees.push({
      x: p.x,
      y: p.y,
      size: range(rng, 0.85, 1.3),
      sway: range(rng, 0, Math.PI * 2),
      hits: TREE_CHOPS,
      maxHits: TREE_CHOPS,
    });
  }
  for (const p of scatterPoints(rng, COUNT_ROCKS, 60, 50, pond)) {
    world.rocks.push({
      x: p.x,
      y: p.y,
      size: range(rng, 0.8, 1.25),
      hits: ROCK_STRIKES,
      maxHits: ROCK_STRIKES,
    });
  }
  for (const p of scatterPoints(rng, COUNT_BUSHES, 60, 50, pond)) {
    world.bushes.push({
      x: p.x,
      y: p.y,
      size: range(rng, 0.9, 1.2),
      berries: BERRIES_PER_BUSH,
      maxBerries: BERRIES_PER_BUSH,
      // Days until fruit returns after picking.
      regrowIn: 0,
    });
  }
  let i = 0;
  while (i < COUNT_FLOWERS) {
    world.flowers.push({
      x: range(rng, 40, WORLD_W - 40),
      y: range(rng, 40, WORLD_H - 40),
      hue: int(rng, 0, 3),
      size: range(rng, 2, 4),
    });
    i++;
  }
  i = 0;
  while (i < COUNT_GRASS) {
    world.grass.push({
      x: range(rng, 30, WORLD_W - 30),
      y: range(rng, 30, WORLD_H - 30),
      lean: range(rng, -0.4, 0.4),
      len: range(rng, 5, 11),
    });
    i++;
  }
  return world;
}

// --- Clock -----------------------------------------------------------------

// Seconds into the current day/night cycle.
export function cycleTime(world) {
  return world.time % CYCLE_SECONDS;
}

export function isNight(world) {
  return cycleTime(world) >= DAY_SECONDS;
}

// 0 is bright noon, 1 is the dead of night, with soft fades at dusk/dawn.
export function darkness(world) {
  const t = cycleTime(world);
  // Seconds the light takes to change.
  const fade = 8;
  if (t < DAY_SECONDS - fade) return 0;
  if (t < DAY_SECONDS) return (t - DAY_SECONDS + fade) / fade;
  if (t < DAY_SECONDS + fade) return 1;
  if (t < CYCLE_SECONDS - fade) return 1;
  return (CYCLE_SECONDS - t) / fade;
}

// At dawn, every bush counts down a day towards fruiting again.
function rolloverBushes(world) {
  for (const bush of world.bushes) {
    if (bush.regrowIn <= 0) continue;
    bush.regrowIn -= 1;
    if (bush.regrowIn <= 0) bush.berries = bush.maxBerries;
  }
}

// Move the clock forward by dt. True when a fresh day has dawned.
export function tickClock(world, dt) {
  const before = Math.floor(world.time / CYCLE_SECONDS);
  world.time += dt;
  const after = Math.floor(world.time / CYCLE_SECONDS);
  if (after <= before) return false;
  world.day = after + 1;
  rolloverBushes(world);
  return true;
}

// --- Buildings -------------------------------------------------------------

export function addCampfire(world, x, y) {
  const fire = {
    x: clamp(x, 60, WORLD_W - 60),
    y: clamp(y, 60, WORLD_H - 60),
    lightRadius: FIRE_GLOW_RADIUS,
    flicker: 0,
  };
  world.campfires.push(fire);
  return fire;
}

export function addShelter(world, x, y) {
  const shelter = {
    x: clamp(x, 80, WORLD_W - 80),
    y: clamp(y, 80, WORLD_H - 80),
  };
  world.shelters.push(shelter);
  return shelter;
}

// --- Nearest searches ------------------------------------------------------

// The closest entry of a list to (x, y), or null past maxDist.
function closestIn(list, x, y, maxDist) {
  let best = null;
  let bestD = maxDist;
  for (const item of list) {
    const dx = item.x - x;
    const dy = item.y - y;
    const d = Math.sqrt(dx * dx + dy * dy);
    if (d < bestD) {
      bestD = d;
      best = item;
    }
  }
  return best;
}

export function nearestCampfire(world, x, y, maxDist) {
  return closestIn(world.campfires, x, y, maxDist);
}

export function nearestShelter(world, x, y, maxDist) {
  return closestIn(world.shelters, x, y, maxDist);
}

// Closest node in a list, or null when none is within maxDist.
export function nearestNode(list, x, y, maxDist) {
  return closestIn(list, x, y, maxDist);
}

// Is this spot inside any campfire's protective glow?
export function insideFirelight(world, x, y) {
  for (const f of world.campfires) {
    const dx = f.x - x;
    const dy = f.y - y;
    if (Math.sqrt(dx * dx + dy * dy) < f.lightRadius) return true;
  }
  return false;
}
