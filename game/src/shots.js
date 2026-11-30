// Emberfall Vale — deterministic screenshot staging.
//
// `?shot=day|night|build|threat` arranges a fixed, readable scene so the
// four screenshots are real renders of the game's own code, not mockups.
// Staging only moves things and sets the clock; it never draws anything
// the live game could not draw.

import { DAY_SECONDS } from './config.js';
import { addCampfire, addShelter } from './world.js';
import { spawnWolf } from './creatures.js';

export const SHOTS = ['day', 'night', 'build', 'threat'];

// Resources placed in front of the traveller, and a few trees further
// out for depth. Every shot starts from this same tidy clearing.
const NEAR_SPOTS = [
  { x: 1180, y: 780, kind: 'tree' },
  { x: 1420, y: 760, kind: 'tree' },
  { x: 1560, y: 860, kind: 'tree' },
  { x: 1100, y: 960, kind: 'rock' },
  { x: 1520, y: 1000, kind: 'rock' },
  { x: 1150, y: 1060, kind: 'bush' },
  { x: 1480, y: 1120, kind: 'bush' },
];

const FAR_TREES = [
  [1020, 700],
  [1660, 780],
  [1000, 1180],
  [1700, 1150],
  [1240, 660],
  [1560, 1240],
];

// Put the traveller and a tidy cluster of resources right in view.
function stageClearing(game, timeOfDay) {
  const { world, player } = game;
  world.time = timeOfDay;
  player.x = 1300;
  player.y = 900;
  player.facing = -Math.PI / 2;
  player.health = 100;
  player.hunger = 100;
  player.inv.wood = 12;
  player.inv.stone = 8;
  player.inv.berry = 5;
  player.inv.cooked = 2;

  world.trees.length = 0;
  world.rocks.length = 0;
  world.bushes.length = 0;
  for (const s of NEAR_SPOTS) {
    if (s.kind === 'tree') {
      world.trees.push({ x: s.x, y: s.y, hits: 2, maxHits: 3, size: 1.15, sway: 0.4 });
    } else if (s.kind === 'rock') {
      world.rocks.push({ x: s.x, y: s.y, hits: 3, maxHits: 3, size: 1.1 });
    } else {
      world.bushes.push({ x: s.x, y: s.y, berries: 3, maxBerries: 3, regrowIn: 0, size: 1.1 });
    }
  }
  for (const [x, y] of FAR_TREES) {
    world.trees.push({ x, y, hits: 3, maxHits: 3, size: 1.0, sway: 1.2 });
  }
}

function placeWolf(game, dx, dy) {
  const w = spawnWolf(game.pack, game.player);
  w.x = game.player.x + dx;
  w.y = game.player.y + dy;
  return w;
}

// One stager per shot: what makes this frame different from the others.
const STAGERS = {
  // Morning light, traveller beside a tree mid-chop, satchel full.
  day(game) {
    stageClearing(game, 12);
    game.player.swingAnim = 0.55;
    game.player.swingAngle = -Math.PI / 2;
    game.player.facing = -Math.PI / 2;
    game.world.day = 1;
    return 'Chop trees, mine stone, pick berries — night is coming.';
  },

  // Dark, campfire burning, two wolves circling outside the glow.
  night(game) {
    stageClearing(game, DAY_SECONDS + 12);
    game.world.day = 2;
    addCampfire(game.world, game.player.x + 90, game.player.y + 60);
    game.player.health = 82;
    game.player.hunger = 64;
    placeWolf(game, 200, -140);
    placeWolf(game, -140, 60);
    return 'Night falls. Stay in the firelight.';
  },

  // Crafting panel open, a shelter just raised beside a campfire.
  // The buildings sit clear of the centred panel so both stay visible.
  build(game) {
    stageClearing(game, 55);
    game.world.day = 3;
    addCampfire(game.world, game.player.x + 330, game.player.y + 120);
    addShelter(game.world, game.player.x - 320, game.player.y - 40);
    game.player.inv.wood = 6;
    game.player.inv.stone = 4;
    game.state = 'craft';
    return 'Shelter raised — rest nearby to recover health.';
  },

  // Dusk, a wolf lunging at the traveller, health bar showing the cost.
  threat(game) {
    stageClearing(game, DAY_SECONDS - 4);
    game.world.day = 2;
    game.player.health = 58;
    game.player.hunger = 41;
    game.player.hurtTimer = 0.3;
    game.player.swingAnim = 0.7;
    game.player.swingAngle = 0.5;
    const w = placeWolf(game, 60, -30);
    w.state = 'attack';
    w.health = 25;
    placeWolf(game, -300, 180);
    return 'A wolf lunges! Fight back with your axe.';
  },
};

export function stageShot(game, name) {
  const stager = STAGERS[name];
  if (!stager) return false;
  const { world, pack } = game;
  world.campfires.length = 0;
  world.shelters.length = 0;
  pack.wolves.length = 0;
  pack.spawnTimer = 999;
  game.state = 'play';
  // Freeze the clock so the shot stays put.
  game.frozen = true;
  game.toast = stager(game);
  game.toastTimer = 999;
  return true;
}
