// Emberfall Vale — main: game state, loop, gathering, combat, screens.
// The glue between the modules: input -> player -> world -> creatures
// -> render, one frame at a time.

import {
  VIEW_W,
  VIEW_H,
  PICKUP_RANGE,
  AXE_REACH,
  AXE_ARC,
  WOOD_PER_TREE,
  STONE_PER_ROCK,
  RECIPES,
} from './config.js';
import { createWorld, tickClock, isNight, nearestNode, nearestCampfire } from './world.js';
import { createPlayer, updatePlayer, addItem, eatSelected, hurtPlayer, canSwing, startSwing } from './player.js';
import { createWolfPack, updateWolves, axeHitWolves } from './creatures.js';
import { craft } from './craft.js';
import { createInput, attachInput, wasPressed, endFrame } from './input.js';
import { createAudio, ensureAudio, sfx } from './audio.js';
import { render, cameraFor } from './render.js';
import { stageShot, SHOTS } from './shots.js';
import { clamp, dist, angleTo } from './random.js';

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
    state: 'title', // title | play | craft | dead
    score: 0,
    toast: '',
    toastTimer: 0,
    hint: '',
    frozen: false, // staged screenshots freeze the clock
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

function tryGather(game) {
  const { world, player } = game;
  const angle = Math.atan2(input.worldY - player.y, input.worldX - player.x);

  // Wolves first: an axe swing in their direction hits them.
  const wolvesHit = axeHitWolves(game.pack, player, angle, AXE_REACH, AXE_ARC);
  if (wolvesHit > 0) {
    startSwing(player, angle);
    sfx.wolfHit(audio);
    setToast(game, wolvesHit > 1 ? 'You drive the wolves back!' : 'You strike the wolf!');
    return;
  }

  // Trees: three chops fells one, and it drops wood.
  const tree = nearestNode(world.trees, player.x, player.y, PICKUP_RANGE + 60);
  const treeInArc =
    tree && dist(player.x, player.y, tree.x, tree.y) < AXE_REACH + 30;
  if (treeInArc) {
    startSwing(player, angle);
    tree.hits -= 1;
    if (tree.hits <= 0) {
      world.trees = world.trees.filter((t) => t !== tree);
      addItem(player, 'wood', WOOD_PER_TREE);
      sfx.treeFall(audio);
      setToast(game, 'Tree felled! +' + WOOD_PER_TREE + ' wood');
    } else {
      sfx.chop(audio);
      setToast(game, 'Chop… (' + tree.hits + ' more)');
    }
    return;
  }

  // Rocks: three strikes breaks one, and it drops stone.
  const rock = nearestNode(world.rocks, player.x, player.y, PICKUP_RANGE + 60);
  if (rock && dist(player.x, player.y, rock.x, rock.y) < AXE_REACH + 30) {
    startSwing(player, angle);
    rock.hits -= 1;
    if (rock.hits <= 0) {
      world.rocks = world.rocks.filter((r) => r !== rock);
      addItem(player, 'stone', STONE_PER_ROCK);
      sfx.rockHit(audio);
      setToast(game, 'Rock broken! +' + STONE_PER_ROCK + ' stone');
    } else {
      sfx.rockHit(audio);
      setToast(game, 'Strike… (' + rock.hits + ' more)');
    }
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

function computeScore(game) {
  return (game.world.day - 1) * 10 + game.player.wolvesDrivenOff;
}

// --- One frame of play -----------------------------------------------------

function update(game, dt) {
  const { world, player, pack } = game;
  if (game.state === 'title' || game.state === 'dead') return;
  if (game.frozen) return; // staged screenshots do not advance

  game.elapsed += dt;
  if (game.toastTimer > 0) game.toastTimer -= dt;

  // Mouse position in world coordinates, through the camera.
  const cam = cameraFor(player);
  input.worldX = input.mouseX + cam.x;
  input.worldY = input.mouseY + cam.y;

  // One-shot keys.
  if (wasPressed(input, 'KeyC')) {
    if (game.state === 'play') game.state = 'craft';
    else if (game.state === 'craft') game.state = 'play';
  }
  if (game.state === 'craft') {
    for (let i = 0; i < RECIPES.length; i++) {
      if (wasPressed(input, 'Digit' + (i + 1)) || wasPressed(input, 'Numpad' + (i + 1))) {
        const msg = craft(player, world, RECIPES[i].id);
        setToast(game, msg);
        if (msg.indexOf('Not enough') !== 0 && msg.indexOf('Need to') !== 0) {
          if (RECIPES[i].id === 'campfire') sfx.fireIgnite(audio);
          else sfx.craft(audio);
        }
      }
    }
  } else {
    for (let i = 0; i < 4; i++) {
      if (wasPressed(input, 'Digit' + (i + 1)) || wasPressed(input, 'Numpad' + (i + 1))) {
        player.selected = i;
      }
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

  // Context hint under the toast line.
  const bush = nearestNode(world.bushes, player.x, player.y, PICKUP_RANGE);
  if (bush && bush.berries > 0) game.hint = 'Press E to pick berries';
  else {
    const fire = nearestCampfire(world, player.x, player.y, 320);
    if (fire) game.hint = 'Near a campfire — press C, then 3 to roast berries';
    else game.hint = '';
  }

  game.score = computeScore(game);

  // Death.
  if (player.dead && game.state !== 'dead') {
    game.state = 'dead';
    sfx.death(audio);
  }
}

// --- Main loop -------------------------------------------------------------

let last = performance.now();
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
    game = newGame(game.seed + 1);
    window.__game = game;
    game.state = 'play';
    setToast(game, 'A new dawn. Gather before dark.', 5);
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

// Audio may only start after a gesture; poll the pressed set cheaply.
let audioUnlocked = false;
function ensureAudioOnGesture() {
  if (audioUnlocked) return;
  if (input.pressed.size > 0 || input.mouseDown) {
    ensureAudio(audio);
    audioUnlocked = true;
  }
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
