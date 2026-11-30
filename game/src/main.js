// Emberfall Vale — main: game state, loop, gathering, combat, screens.
//
// The glue between the modules: input -> player -> world -> creatures
// -> render, one frame at a time. Nothing is drawn here and nothing is
// simulated here; this file only decides what happens when, and in what
// order the other modules run.

import {
  AXE_ARC,
  AXE_REACH,
  PICKUP_RANGE,
  RECIPES,
  STONE_PER_ROCK,
  WOOD_PER_TREE,
} from './config.js';
import { createWorld, isNight, nearestCampfire, nearestNode, tickClock } from './world.js';
import {
  addItem,
  canSwing,
  createPlayer,
  eatSelected,
  hurtPlayer,
  startSwing,
  updatePlayer,
} from './player.js';
import { axeHitWolves, createWolfPack, updateWolves } from './creatures.js';
import { craft } from './craft.js';
import { attachInput, createInput, endFrame, wasPressed } from './input.js';
import { createAudio, ensureAudio, sfx } from './audio.js';
import { cameraFor, render } from './render.js';
import { SHOTS, stageShot } from './shots.js';
import { angleTo, clamp, dist } from './random.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

function newGame(seed) {
  const world = createWorld(seed);
  const player = createPlayer();
  const pack = createWolfPack(seed + 77);
  return {
    seed,
    world,
    player,
    pack,
    // title | play | craft | dead
    state: 'title',
    score: 0,
    toast: '',
    toastTimer: 0,
    hint: '',
    // Staged screenshots freeze the clock.
    frozen: false,
    time: 0,
    elapsed: 0,
    mouseHeld: false,
  };
}

let game = newGame(20261130);
const input = createInput();
const audio = createAudio();
attachInput(input, canvas);

// For headless smoke tests: window.__game is the live state.
window.__game = game;

function setToast(game, msg, seconds) {
  game.toast = msg;
  game.toastTimer = seconds || 3.5;
}

// --- Gathering and combat --------------------------------------------------

// What each breakable node drops, and what it says when struck or felled.
const NODE_SPECS = {
  tree: {
    list: 'trees',
    drop: 'wood',
    per: WOOD_PER_TREE,
    hitVerb: 'Chop',
    breakVerb: 'Tree felled!',
    hitSound: 'chop',
    breakSound: 'treeFall',
  },
  rock: {
    list: 'rocks',
    drop: 'stone',
    per: STONE_PER_ROCK,
    hitVerb: 'Strike',
    breakVerb: 'Rock broken!',
    hitSound: 'rockHit',
    breakSound: 'rockHit',
  },
};

// One axe blow against a tree or a rock. Falls it at zero hits.
function strikeNode(game, node, kind, angle) {
  const { world, player } = game;
  const spec = NODE_SPECS[kind];
  startSwing(player, angle);
  node.hits -= 1;
  if (node.hits > 0) {
    sfx[spec.hitSound](audio);
    setToast(game, spec.hitVerb + '… (' + node.hits + ' more)');
    return;
  }
  world[spec.list] = world[spec.list].filter((n) => n !== node);
  addItem(player, spec.drop, spec.per);
  sfx[spec.breakSound](audio);
  setToast(game, spec.breakVerb + ' +' + spec.per + ' ' + spec.drop);
}

// The nearest node of a kind that the axe can actually reach.
function nodeInReach(world, kind, player) {
  const node = nearestNode(world[NODE_SPECS[kind].list], player.x, player.y, PICKUP_RANGE + 60);
  if (!node) return null;
  if (dist(player.x, player.y, node.x, node.y) >= AXE_REACH + 30) return null;
  return node;
}

function tryGather(game) {
  const { player } = game;
  const angle = angleTo(player.x, player.y, input.worldX, input.worldY);

  // Wolves first: an axe swing in their direction hits them.
  const wolvesHit = axeHitWolves(game.pack, player, angle, AXE_REACH, AXE_ARC);
  if (wolvesHit > 0) {
    startSwing(player, angle);
    sfx.wolfHit(audio);
    setToast(game, wolvesHit > 1 ? 'You drive the wolves back!' : 'You strike the wolf!');
    return;
  }

  // Trees: three chops fells one, and it drops wood.
  const tree = nodeInReach(game.world, 'tree', player);
  if (tree) {
    strikeNode(game, tree, 'tree', angle);
    return;
  }

  // Rocks: three strikes breaks one, and it drops stone.
  const rock = nodeInReach(game.world, 'rock', player);
  if (rock) {
    strikeNode(game, rock, 'rock', angle);
    return;
  }

  // Nothing in reach: an empty swing.
  startSwing(player, angle);
  sfx.chop(audio);
}

function tryInteract(game) {
  const { world, player } = game;
  const bush = nearestNode(world.bushes, player.x, player.y, PICKUP_RANGE);
  if (bush && bush.berries > 0) {
    addItem(player, 'berry', bush.berries);
    setToast(game, 'Picked ' + bush.berries + ' berries');
    sfx.pickup(audio);
    bush.berries = 0;
    bush.regrowIn = 1;
    return;
  }
  if (bush && bush.berries <= 0) {
    setToast(game, 'This bush is picked clean — it will fruit again tomorrow.');
    return;
  }
  setToast(game, 'Nothing to pick up here. Chop a tree or break a rock.');
}

// --- Score -----------------------------------------------------------------

function tallyScore(game) {
  return (game.world.day - 1) * 10 + game.player.wolvesDrivenOff;
}

// --- One frame of play -----------------------------------------------------

// Number keys 1-9 (top row or numpad) pressed this frame, as an index.
function digitPressed(input, i) {
  return wasPressed(input, 'Digit' + (i + 1)) || wasPressed(input, 'Numpad' + (i + 1));
}

function handleKeys(game) {
  const { player, world } = game;
  if (wasPressed(input, 'KeyC')) {
    if (game.state === 'play') game.state = 'craft';
    else if (game.state === 'craft') game.state = 'play';
  }
  if (game.state === 'craft') {
    for (let i = 0; i < RECIPES.length; i++) {
      if (!digitPressed(input, i)) continue;
      const msg = craft(player, world, RECIPES[i].id);
      setToast(game, msg);
      if (msg.indexOf('Not enough') !== 0 && msg.indexOf('Need to') !== 0) {
        if (RECIPES[i].id === 'campfire') sfx.fireIgnite(audio);
        else sfx.craft(audio);
      }
    }
    return;
  }
  for (let i = 0; i < 4; i++) {
    if (digitPressed(input, i)) player.selected = i;
  }
  if (wasPressed(input, 'KeyQ')) {
    const msg = eatSelected(player);
    if (msg) {
      setToast(game, msg);
      sfx.eat(audio);
    } else {
      setToast(game, 'Nothing edible in this slot. Pick berries first (E).');
    }
  }
  if (wasPressed(input, 'KeyE')) tryInteract(game);
}

// The small hint under the toast line, from whatever is nearby.
function refreshHint(game) {
  const { world, player } = game;
  const bush = nearestNode(world.bushes, player.x, player.y, PICKUP_RANGE);
  if (bush && bush.berries > 0) {
    game.hint = 'Press E to pick berries';
    return;
  }
  const fire = nearestCampfire(world, player.x, player.y, 320);
  game.hint = fire ? 'Near a campfire — press C, then 3 to roast berries' : '';
}

function update(game, dt) {
  const { world, player, pack } = game;
  if (game.state === 'title' || game.state === 'dead') return;
  // Staged screenshots do not advance.
  if (game.frozen) return;

  game.elapsed += dt;
  if (game.toastTimer > 0) game.toastTimer -= dt;

  // Mouse position in world coordinates, through the camera.
  const cam = cameraFor(player);
  input.worldX = input.mouseX + cam.x;
  input.worldY = input.mouseY + cam.y;

  handleKeys(game);

  // Holding the mouse keeps the axe swinging.
  if (input.mouseDown && canSwing(player) && game.state === 'play') {
    tryGather(game);
  }

  // Clock, hunger, wolves.
  const dawned = tickClock(world, dt);
  if (dawned) {
    setToast(game, 'Day ' + world.day + ' dawns. The wolves retreat… for now.');
    sfx.dawn(audio);
  }
  updatePlayer(player, input, world, dt);
  const driven = updateWolves(pack, world, player, dt, isNight(world), {
    onBite(dmg) {
      hurtPlayer(player, dmg);
      sfx.hurt(audio);
      setToast(game, 'Bitten! -' + dmg + ' health');
    },
    onGrowl(d) {
      sfx.growl(audio, d);
    },
    onFlee() {
      // A wolf that breaks counts as driven off when it leaves.
    },
  });
  if (driven > 0) {
    player.wolvesDrivenOff += driven;
    setToast(game, 'Wolf driven off! +' + driven);
    sfx.wolfDie(audio);
  }

  refreshHint(game);
  game.score = tallyScore(game);

  // Death.
  if (player.dead && game.state !== 'dead') {
    game.state = 'dead';
    sfx.death(audio);
  }
}

// --- Main loop -------------------------------------------------------------

let last = performance.now();

// Audio may only start after a gesture; poll the pressed set cheaply.
let audioUnlocked = false;
function ensureAudioOnGesture() {
  if (audioUnlocked) return;
  if (input.pressed.size > 0 || input.mouseDown) {
    ensureAudio(audio);
    audioUnlocked = true;
  }
}

function startOver() {
  game = newGame(game.seed + 1);
  window.__game = game;
  game.state = 'play';
  setToast(game, 'A new dawn. Gather before dark.', 5);
}

function frame(now) {
  const dt = clamp((now - last) / 1000, 0, 0.1);
  last = now;

  ensureAudioOnGesture();
  if (game.state === 'title' && wasPressed(input, 'Enter')) {
    game.state = 'play';
    ensureAudio(audio);
    setToast(game, 'Day 1 — gather wood, stone and berries before dark.', 5);
  }
  if (game.state === 'dead' && wasPressed(input, 'KeyR')) {
    startOver();
  }
  // R also starts from the title screen.
  if (game.state === 'title' && wasPressed(input, 'KeyR')) {
    game.state = 'play';
  }

  update(game, dt);
  render(ctx, game);
  endFrame(input);
  requestAnimationFrame(frame);
}

// --- Screenshot staging ----------------------------------------------------

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
if (shot && SHOTS.indexOf(shot) !== -1) {
  game.state = 'play';
  stageShot(game, shot);
  // Render one settled frame at once so headless screenshots catch it.
  render(ctx, game);
}

requestAnimationFrame(frame);
