// Emberfall Vale — deterministic screenshot staging.
// `?shot=day|night|build|threat` arranges a fixed, readable scene so the
// four screenshots are real renders of the game's own code, not mockups.
// Staging only moves things and sets the clock; it never draws anything
// the live game could not draw.

import { DAY_SECONDS } from './config.js';
import { addCampfire, addShelter } from './world.js';
import { spawnWolf } from './creatures.js';

export const SHOTS = ['day', 'night', 'build', 'threat'];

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
  // A neat row of things to gather, in front of the traveller.
  world.trees.length = 0;
  world.rocks.length = 0;
  world.bushes.length = 0;
  const spots = [
    { x: 1180, y: 780, kind: 'tree' },
    { x: 1420, y: 760, kind: 'tree' },
    { x: 1560, y: 860, kind: 'tree' },
    { x: 1100, y: 960, kind: 'rock' },
    { x: 1520, y: 1000, kind: 'rock' },
    { x: 1150, y: 1060, kind: 'bush' },
    { x: 1480, y: 1120, kind: 'bush' },
  ];
  for (const s of spots) {
    if (s.kind === 'tree') {
      world.trees.push({ x: s.x, y: s.y, hits: 2, maxHits: 3, size: 1.15, sway: 0.4 });
    } else if (s.kind === 'rock') {
      world.rocks.push({ x: s.x, y: s.y, hits: 3, maxHits: 3, size: 1.1 });
    } else {
      world.bushes.push({ x: s.x, y: s.y, berries: 3, maxBerries: 3, regrowIn: 0, size: 1.1 });
    }
  }
  // A few extra trees further out, for depth.
  const extra = [
    [1020, 700],
    [1660, 780],
    [1000, 1180],
    [1700, 1150],
    [1240, 660],
    [1560, 1240],
  ];
  for (const [x, y] of extra) {
    world.trees.push({ x, y, hits: 3, maxHits: 3, size: 1.0, sway: 1.2 });
  }
}

export function stageShot(game, name) {
  const { world, player, pack } = game;
  world.campfires.length = 0;
  world.shelters.length = 0;
  pack.wolves.length = 0;
  pack.spawnTimer = 999;
  game.state = 'play';
  game.frozen = true; // freeze the clock so the shot stays put

  if (name === 'day') {
    // Morning light, traveller beside a tree mid-chop, satchel full.
    stageClearing(game, 12);
    player.swingAnim = 0.55;
    player.swingAngle = -Math.PI / 2;
    player.facing = -Math.PI / 2;
    world.day = 1;
    game.toast = 'Chop trees, mine stone, pick berries — night is coming.';
    game.toastTimer = 999;
  } else if (name === 'night') {
    // Dark, campfire burning, two wolves circling outside the glow.
    stageClearing(game, DAY_SECONDS + 12);
    world.day = 2;
    addCampfire(world, player.x + 90, player.y + 60);
    player.health = 82;
    player.hunger = 64;
    const w1 = spawnWolf(pack, player);
    w1.x = player.x + 200;
    w1.y = player.y - 140;
    const w2 = spawnWolf(pack, player);
    w2.x = player.x - 140;
    w2.y = player.y + 60;
    game.toast = 'Night falls. Stay in the firelight.';
    game.toastTimer = 999;
  } else if (name === 'build') {
    // Crafting panel open, a shelter just raised beside a campfire.
    // The buildings sit clear of the centred panel so both stay visible.
    stageClearing(game, 55);
    world.day = 3;
    addCampfire(world, player.x + 330, player.y + 120);
    addShelter(world, player.x - 320, player.y - 40);
    player.inv.wood = 6;
    player.inv.stone = 4;
    game.state = 'craft';
    game.toast = 'Shelter raised — rest nearby to recover health.';
    game.toastTimer = 999;
  } else if (name === 'threat') {
    // Dusk, a wolf lunging at the traveller, health bar showing the cost.
    stageClearing(game, DAY_SECONDS - 4);
    world.day = 2;
    player.health = 58;
    player.hunger = 41;
    player.hurtTimer = 0.3;
    player.swingAnim = 0.7;
    player.swingAngle = 0.5;
    const w = spawnWolf(pack, player);
    w.x = player.x + 60;
    w.y = player.y - 30;
    w.state = 'attack';
    w.health = 25;
    const w2 = spawnWolf(pack, player);
    w2.x = player.x - 300;
    w2.y = player.y + 180;
    game.toast = 'A wolf lunges! Fight back with your axe.';
    game.toastTimer = 999;
  } else {
    return false;
  }
  return true;
}
