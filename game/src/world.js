// Emberfall Vale — the world: terrain, resource nodes, buildings, time.
// A fixed clearing in a pine valley. Trees, rocks and berry bushes are
// scattered from a seed; campfires and shelters are built by the player
// (or arranged by the screenshot stager).

import {
  WORLD_W,
  WORLD_H,
  COUNT_TREES,
  COUNT_ROCKS,
  COUNT_BUSHES,
  COUNT_FLOWERS,
  COUNT_GRASS,
  DAY_SECONDS,
  NIGHT_SECONDS,
  CYCLE_SECONDS,
  TREE_CHOPS,
  ROCK_STRIKES,
  BERRIES_PER_BUSH,
  FIRE_GLOW_RADIUS,
} from './config.js';
import { makeRng, range, int, clamp } from './random.js';

export function createWorld(seed) {
  const rng = makeRng(seed);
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
    // A quiet pond for looks, off to one side of the clearing.
    pond: { x: WORLD_W * 0.78, y: WORLD_H * 0.72, r: 130 },
  };

  const awayFromPond = (x, y, pad) => {
    const dx = x - world.pond.x;
    const dy = y - world.pond.y;
    return Math.sqrt(dx * dx + dy * dy) > world.pond.r + pad;
  };

  // Scatter points with a minimum gap, keeping the centre clearing open.
  const scatter = (count, edge, pondPad) => {
    const pts = [];
    let tries = 0;
    while (pts.length < count && tries < count * 40) {
      tries++;
      const x = range(rng, edge, WORLD_W - edge);
      const y = range(rng, edge, WORLD_H - edge);
      if (!awayFromPond(x, y, pondPad)) continue;
      const fromCentre = Math.sqrt((x - WORLD_W / 2) ** 2 + (y - WORLD_H / 2) ** 2);
      if (fromCentre < 150) continue;
      let clear = true;
      for (const p of pts) {
        const dx = p.x - x;
        const dy = p.y - y;
        if (dx * dx + dy * dy < 70 * 70) {
          clear = false;
          break;
        }
      }
      if (clear) pts.push({ x, y });
    }
    return pts;
  };

  for (const p of scatter(COUNT_TREES, 60, 60)) {
    world.trees.push({
      x: p.x,
      y: p.y,
      hits: TREE_CHOPS,
      maxHits: TREE_CHOPS,
      size: range(rng, 0.85, 1.3),
      sway: range(rng, 0, Math.PI * 2),
    });
  }
  for (const p of scatter(COUNT_ROCKS, 60, 50)) {
    world.rocks.push({
      x: p.x,
      y: p.y,
      hits: ROCK_STRIKES,
      maxHits: ROCK_STRIKES,
      size: range(rng, 0.8, 1.25),
    });
  }
  for (const p of scatter(COUNT_BUSHES, 60, 50)) {
    world.bushes.push({
      x: p.x,
      y: p.y,
      berries: BERRIES_PER_BUSH,
      maxBerries: BERRIES_PER_BUSH,
      regrowIn: 0, // days until fruit returns after picking
      size: range(rng, 0.9, 1.2),
    });
  }
  for (let i = 0; i < COUNT_FLOWERS; i++) {
    world.flowers.push({
      x: range(rng, 40, WORLD_W - 40),
      y: range(rng, 40, WORLD_H - 40),
      hue: int(rng, 0, 3),
      size: range(rng, 2, 4),
    });
  }
  for (let i = 0; i < COUNT_GRASS; i++) {
    world.grass.push({
      x: range(rng, 30, WORLD_W - 30),
      y: range(rng, 30, WORLD_H - 30),
      lean: range(rng, -0.4, 0.4),
      len: range(rng, 5, 11),
    });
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
  const fade = 8; // seconds the light takes to change
  if (t < DAY_SECONDS - fade) return 0;
  if (t < DAY_SECONDS) return (t - (DAY_SECONDS - fade)) / fade;
  if (t < DAY_SECONDS + fade) return 1;
  if (t < CYCLE_SECONDS - fade) return 1;
  return 1 - (t - (CYCLE_SECONDS - fade)) / fade;
}

// Move the clock forward by dt. True when a fresh day has dawned.
export function tickClock(world, dt) {
  const before = Math.floor(world.time / CYCLE_SECONDS);
  world.time += dt;
  const after = Math.floor(world.time / CYCLE_SECONDS);
  if (after > before) {
    world.day = after + 1;
    for (const bush of world.bushes) {
      if (bush.regrowIn > 0) {
        bush.regrowIn -= 1;
        if (bush.regrowIn <= 0) bush.berries = bush.maxBerries;
      }
    }
    return true;
  }
  return false;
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

export function nearestCampfire(world, x, y, maxDist) {
  let best = null;
  let bestD = maxDist;
  for (const f of world.campfires) {
    const d = Math.sqrt((f.x - x) ** 2 + (f.y - y) ** 2);
    if (d < bestD) {
      bestD = d;
      best = f;
    }
  }
  return best;
}

export function nearestShelter(world, x, y, maxDist) {
  let best = null;
  let bestD = maxDist;
  for (const s of world.shelters) {
    const d = Math.sqrt((s.x - x) ** 2 + (s.y - y) ** 2);
    if (d < bestD) {
      bestD = d;
      best = s;
    }
  }
  return best;
}

// Is this spot inside any campfire's protective glow?
export function insideFirelight(world, x, y) {
  for (const f of world.campfires) {
    const d = Math.sqrt((f.x - x) ** 2 + (f.y - y) ** 2);
    if (d < f.lightRadius) return true;
  }
  return false;
}

// --- Resource nodes --------------------------------------------------------

// Closest node in a list, or null when none is within maxDist.
export function nearestNode(list, x, y, maxDist) {
  let best = null;
  let bestD = maxDist;
  for (const n of list) {
    const d = Math.sqrt((n.x - x) ** 2 + (n.y - y) ** 2);
    if (d < bestD) {
      bestD = d;
      best = n;
    }
  }
  return best;
}
