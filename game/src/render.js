// Emberfall Vale — render: everything drawn on the canvas.
//
// The world is drawn in world space under a camera that trails the
// traveller; the HUD, panels and overlays are drawn in screen space on
// top. Night is a dark veil with warm holes cut around fires and the
// traveller, so the world beneath is never erased — only the dark is cut
// away. Colours blend from their day value to their night value as the
// light fades, through the palette in config.js.

import {
  DAY_SECONDS,
  FIRE_GLOW_RADIUS,
  MAX_HEALTH,
  MAX_HUNGER,
  NIGHT_SECONDS,
  PALETTE,
  RECIPES,
  SLOTS,
  VIEW_H,
  VIEW_W,
  WOLF_HEALTH,
  WORLD_H,
  WORLD_W,
} from './config.js';
import { clamp, lerp } from './random.js';
import { cycleTime, darkness, isNight } from './world.js';
import { costText } from './craft.js';

// --- Small drawing helpers -------------------------------------------------

// Split '#rrggbb' into its three channels.
function channels(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

// Blend two hex colours: t = 0 gives a, t = 1 gives b.
function blendHex(a, b, t) {
  const ca = channels(a);
  const cb = channels(b);
  const out = [0, 1, 2].map((i) => Math.round(lerp(ca[i], cb[i], t)));
  return 'rgb(' + out[0] + ',' + out[1] + ',' + out[2] + ')';
}

// A rounded-rectangle path, not yet filled or stroked.
function roundedPath(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// A circle path, not yet filled.
function disc(ctx, x, y, r) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
}

// An ellipse path, not yet filled.
function oval(ctx, x, y, rx, ry, rot) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, rot || 0, 0, Math.PI * 2);
}

// ---------------------------------------------------------------------------
// Camera
// ---------------------------------------------------------------------------

export function cameraFor(player) {
  return {
    x: clamp(player.x - VIEW_W / 2, 0, WORLD_W - VIEW_W),
    y: clamp(player.y - VIEW_H / 2, 0, WORLD_H - VIEW_H),
  };
}

// ---------------------------------------------------------------------------
// Ground, plants and water
// ---------------------------------------------------------------------------

function drawGround(ctx, world, cam, dark) {
  ctx.fillStyle = blendHex(PALETTE.grassDay, PALETTE.grassNight, dark);
  ctx.fillRect(cam.x, cam.y, VIEW_W, VIEW_H);

  // Soft mottled patches so the grass is not one flat colour. Their
  // positions come from a fixed hash of the index, not from the rng,
  // so they never move.
  for (let i = 0; i < 40; i++) {
    const px = ((i * 613) % WORLD_W) - 100;
    const py = ((i * 397) % WORLD_H) - 100;
    if (px < cam.x - 120 || px > cam.x + VIEW_W + 120) continue;
    if (py < cam.y - 120 || py > cam.y + VIEW_H + 120) continue;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(0,0,0,0.05)' : 'rgba(255,255,255,0.045)';
    oval(ctx, px, py, 90 + (i % 5) * 22, 55 + (i % 3) * 18, 0);
    ctx.fill();
  }

  // The pond.
  const pond = world.pond;
  ctx.fillStyle = blendHex('#4f8fb5', '#16283a', dark);
  oval(ctx, pond.x, pond.y, pond.r, pond.r * 0.72, 0);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.10)';
  oval(ctx, pond.x - 30, pond.y - 18, 52, 16, -0.3);
  ctx.fill();

  // Grass tufts.
  ctx.strokeStyle = blendHex('#4a7a3c', '#14261a', dark);
  ctx.lineWidth = 1.5;
  for (const g of world.grass) {
    if (g.x < cam.x - 20 || g.x > cam.x + VIEW_W + 20) continue;
    if (g.y < cam.y - 20 || g.y > cam.y + VIEW_H + 20) continue;
    ctx.beginPath();
    ctx.moveTo(g.x, g.y);
    ctx.lineTo(g.x + g.lean * 6, g.y - g.len);
    ctx.stroke();
  }

  // Flowers.
  const petal = ['#e8e8f0', '#f2c94c', '#e88bb0', '#c9a7e8'];
  for (const f of world.flowers) {
    if (f.x < cam.x - 10 || f.x > cam.x + VIEW_W + 10) continue;
    if (f.y < cam.y - 10 || f.y > cam.y + VIEW_H + 10) continue;
    ctx.fillStyle = blendHex(petal[f.hue], '#3a3a44', dark * 0.7);
    disc(ctx, f.x, f.y, f.size);
    ctx.fill();
  }
}

// ---------------------------------------------------------------------------
// Nodes and buildings
// ---------------------------------------------------------------------------

function drawTree(ctx, tree, dark, time) {
  const sway = Math.sin(time * 0.9 + tree.sway) * 2 * tree.size;
  const s = tree.size;
  // Trunk.
  ctx.fillStyle = blendHex(PALETTE.trunk, '#2c1e12', dark);
  ctx.fillRect(tree.x - 5 * s, tree.y - 6 * s, 10 * s, 26 * s);
  // Three stacked pine triangles, widest at the bottom.
  const leaf = blendHex(PALETTE.pineDay, PALETTE.pineNight, dark);
  ctx.fillStyle = leaf;
  // [width, height, top offset] per layer, bottom to top.
  const layers = [
    [62 * s, 34 * s, -58 * s],
    [48 * s, 30 * s, -78 * s],
    [32 * s, 26 * s, -96 * s],
  ];
  for (let i = 0; i < layers.length; i++) {
    const [w, h, top] = layers[i];
    ctx.beginPath();
    ctx.moveTo(tree.x + sway * 0.4 - w / 2, tree.y + top + h);
    ctx.lineTo(tree.x + sway, tree.y + top);
    ctx.lineTo(tree.x + sway * 0.4 + w / 2, tree.y + top + h);
    ctx.closePath();
    ctx.fill();
  }
  // A chopped tree shows pale notches on its trunk.
  if (tree.hits < tree.maxHits) {
    ctx.fillStyle = '#e8d9b0';
    for (let i = 0; i < tree.maxHits - tree.hits; i++) {
      ctx.fillRect(tree.x - 7 * s + i * 5 * s, tree.y + 2 * s, 3 * s, 6 * s);
    }
  }
}

function drawRock(ctx, rock, dark) {
  const s = rock.size;
  ctx.fillStyle = blendHex(PALETTE.stone, PALETTE.stoneDark, dark);
  oval(ctx, rock.x, rock.y, 24 * s, 17 * s, 0);
  ctx.fill();
  ctx.fillStyle = blendHex('#b9b9c0', '#43434a', dark);
  oval(ctx, rock.x - 5 * s, rock.y - 5 * s, 12 * s, 8 * s, -0.4);
  ctx.fill();
  if (rock.hits < rock.maxHits) {
    ctx.strokeStyle = '#3a3a3a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(rock.x - 8, rock.y - 4);
    ctx.lineTo(rock.x + 2, rock.y + 4);
    ctx.lineTo(rock.x + 10, rock.y - 6);
    ctx.stroke();
  }
}

function drawBush(ctx, bush, dark) {
  const s = bush.size;
  ctx.fillStyle = blendHex('#2e5d2a', '#122b16', dark);
  ctx.beginPath();
  ctx.arc(bush.x - 12 * s, bush.y, 15 * s, 0, Math.PI * 2);
  ctx.arc(bush.x + 12 * s, bush.y, 15 * s, 0, Math.PI * 2);
  ctx.arc(bush.x, bush.y - 10 * s, 17 * s, 0, Math.PI * 2);
  ctx.fill();
  if (bush.berries > 0) {
    ctx.fillStyle = blendHex(PALETTE.berry, '#7a2033', dark * 0.6);
    const spots = [
      [-10, -8],
      [8, -12],
      [14, 2],
      [-2, 4],
      [2, -2],
    ];
    for (let i = 0; i < Math.min(bush.berries, 5); i++) {
      disc(ctx, bush.x + spots[i][0] * s, bush.y + spots[i][1] * s, 4 * s);
      ctx.fill();
    }
  }
}

function drawCampfire(ctx, fire, dark, time) {
  const flick = Math.sin(time * 11 + fire.x) * 0.5 + Math.sin(time * 23 + fire.y) * 0.5;
  // Ring of stones.
  ctx.fillStyle = blendHex(PALETTE.stone, PALETTE.stoneDark, dark);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    disc(ctx, fire.x + Math.cos(a) * 26, fire.y + Math.sin(a) * 18, 7);
    ctx.fill();
  }
  // Crossed logs.
  ctx.strokeStyle = blendHex(PALETTE.trunk, '#2c1e12', dark);
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(fire.x - 14, fire.y + 6);
  ctx.lineTo(fire.x + 14, fire.y - 6);
  ctx.moveTo(fire.x + 14, fire.y + 6);
  ctx.lineTo(fire.x - 14, fire.y - 6);
  ctx.stroke();
  // Flames, outer then inner.
  const h = 36 + flick * 6;
  ctx.fillStyle = PALETTE.flame;
  ctx.beginPath();
  ctx.moveTo(fire.x - 15, fire.y + 4);
  ctx.quadraticCurveTo(fire.x - 9, fire.y - h, fire.x, fire.y - h - 10);
  ctx.quadraticCurveTo(fire.x + 9, fire.y - h, fire.x + 15, fire.y + 4);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = PALETTE.flameCore;
  ctx.beginPath();
  ctx.moveTo(fire.x - 8, fire.y + 4);
  ctx.quadraticCurveTo(fire.x - 5, fire.y - h * 0.55, fire.x, fire.y - h * 0.7);
  ctx.quadraticCurveTo(fire.x + 5, fire.y - h * 0.55, fire.x + 8, fire.y + 4);
  ctx.closePath();
  ctx.fill();
  // Warm pool of light on the ground.
  const glow = ctx.createRadialGradient(fire.x, fire.y, 10, fire.x, fire.y, 120);
  glow.addColorStop(0, 'rgba(255,150,50,0.30)');
  glow.addColorStop(1, 'rgba(255,150,50,0)');
  ctx.fillStyle = glow;
  disc(ctx, fire.x, fire.y, 120);
  ctx.fill();
}

function drawShelter(ctx, shelter, dark) {
  const { x, y } = shelter;
  // A-frame of crossed logs.
  ctx.strokeStyle = blendHex('#7a5233', '#33220f', dark);
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x - 46, y + 22);
  ctx.lineTo(x, y - 34);
  ctx.lineTo(x + 46, y + 22);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x - 30, y + 22);
  ctx.lineTo(x, y - 14);
  ctx.lineTo(x + 30, y + 22);
  ctx.stroke();
  // Hide roof: layered strokes across the frame.
  ctx.strokeStyle = blendHex('#a97c50', '#4a3018', dark);
  ctx.lineWidth = 4;
  for (let i = 0; i < 4; i++) {
    const t = i / 3;
    const lx = lerp(x - 42, x, t);
    const ly = lerp(y + 20, y - 32, t);
    const rx = lerp(x + 42, x, t);
    const ry = lerp(y + 20, y - 32, t);
    ctx.beginPath();
    ctx.moveTo(lx, ly);
    ctx.lineTo(rx, ry);
    ctx.stroke();
  }
  // Bedroll tucked inside.
  ctx.fillStyle = blendHex('#7a4a3a', '#3a2018', dark);
  roundedPath(ctx, x - 16, y + 12, 32, 12, 5);
  ctx.fill();
}

// ---------------------------------------------------------------------------
// The traveller and the wolves
// ---------------------------------------------------------------------------

function drawPlayer(ctx, player, dark) {
  const bob = player.moving ? Math.sin(player.walkCycle) * 2 : 0;
  const x = player.x;
  const y = player.y + bob * 0.3;
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  oval(ctx, x, player.y + 16, 16, 6, 0);
  ctx.fill();
  // Legs, stepping as the walk cycle turns.
  ctx.fillStyle = blendHex(PALETTE.trousers, '#1c2436', dark);
  const step = player.moving ? Math.sin(player.walkCycle) * 5 : 0;
  ctx.fillRect(x - 9, y + 2, 7, 14 + step * 0.2);
  ctx.fillRect(x + 2, y + 2, 7, 14 - step * 0.2);
  // Warm shirt.
  ctx.fillStyle = blendHex(PALETTE.shirt, '#6e3413', dark);
  roundedPath(ctx, x - 13, y - 14, 26, 20, 8);
  ctx.fill();
  // Belt.
  ctx.fillStyle = '#3a2a18';
  ctx.fillRect(x - 13, y + 2, 26, 4);
  // Head.
  ctx.fillStyle = blendHex(PALETTE.skin, '#a87c52', dark);
  disc(ctx, x, y - 22, 11);
  ctx.fill();
  // Hair.
  ctx.fillStyle = blendHex('#4a2f1d', '#241608', dark);
  ctx.beginPath();
  ctx.arc(x, y - 25, 11, Math.PI, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(x - 11, y - 26, 5, 8);
  ctx.fillRect(x + 6, y - 26, 5, 8);
  // Axe in hand, angled by facing and swinging with the attack.
  const swing = player.swingAnim > 0 ? Math.sin(player.swingAnim * Math.PI) * 1.1 : 0;
  const axeAngle = player.facing + 0.6 - swing;
  const hx = x + Math.cos(player.facing) * 12;
  const hy = y - 4 + Math.sin(player.facing) * 12;
  const ax = hx + Math.cos(axeAngle) * 22;
  const ay = hy + Math.sin(axeAngle) * 22;
  ctx.strokeStyle = blendHex('#7a5233', '#33220f', dark);
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(hx, hy);
  ctx.lineTo(ax, ay);
  ctx.stroke();
  ctx.fillStyle = blendHex('#c8ccd4', '#6a6e78', dark);
  disc(ctx, ax, ay, 7);
  ctx.fill();
  // Red flash right after taking a hit.
  if (player.hurtTimer > 0) {
    ctx.fillStyle = 'rgba(255,40,40,' + (player.hurtTimer * 0.9).toFixed(2) + ')';
    disc(ctx, x, y - 8, 24);
    ctx.fill();
  }
}

function drawWolf(ctx, wolf, dark, time) {
  const x = wolf.x;
  const y = wolf.y + Math.sin(wolf.phase) * 1.5;
  const flip = Math.cos(wolf.facing) < 0 ? -1 : 1;
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  oval(ctx, x, wolf.y + 12, 20, 6, 0);
  ctx.fill();
  // Wolves stay readable at night: their fur lightens instead of sinking
  // into the dark, and their eyes glow amber.
  const wolfDark = Math.min(dark, 0.45);
  const body = blendHex(PALETTE.wolf, '#565a66', wolfDark);
  const darkFur = blendHex(PALETTE.wolfDark, '#33333c', wolfDark);
  // Tail.
  ctx.strokeStyle = darkFur;
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x - flip * 20, y);
  ctx.lineTo(x - flip * 30, y - 8 + Math.sin(time * 3 + wolf.phase) * 3);
  ctx.stroke();
  // Body.
  ctx.fillStyle = body;
  oval(ctx, x, y, 22, 11, 0);
  ctx.fill();
  // Legs.
  ctx.fillStyle = darkFur;
  const run = Math.sin(wolf.phase * 1.4) * 4;
  ctx.fillRect(x - 14, y + 6, 5, 10 + run * 0.3);
  ctx.fillRect(x - 2, y + 6, 5, 10 - run * 0.3);
  ctx.fillRect(x + 8, y + 6, 5, 10 + run * 0.3);
  ctx.fillRect(x + 16, y + 6, 5, 10 - run * 0.3);
  // Head and snout.
  const hx = x + flip * 24;
  ctx.fillStyle = body;
  disc(ctx, hx, y - 4, 10);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(hx + flip * 6, y - 6);
  ctx.lineTo(hx + flip * 18, y - 1);
  ctx.lineTo(hx + flip * 6, y + 2);
  ctx.closePath();
  ctx.fill();
  // Ears.
  ctx.fillStyle = darkFur;
  ctx.beginPath();
  ctx.moveTo(hx - 6, y - 11);
  ctx.lineTo(hx - 3, y - 20);
  ctx.lineTo(hx + 1, y - 11);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(hx + 2, y - 12);
  ctx.lineTo(hx + 6, y - 20);
  ctx.lineTo(hx + 9, y - 11);
  ctx.closePath();
  ctx.fill();
  // Eyes: amber, glowing at night so wolves can be spotted in the dark.
  const eyeGlow = ctx.createRadialGradient(hx + flip * 3, y - 6, 0, hx + flip * 3, y - 6, 14);
  eyeGlow.addColorStop(0, 'rgba(255,176,46,' + (dark > 0.3 ? 0.9 : 0.25) + ')');
  eyeGlow.addColorStop(1, 'rgba(255,176,46,0)');
  ctx.fillStyle = eyeGlow;
  disc(ctx, hx + flip * 3, y - 6, 14);
  ctx.fill();
  ctx.fillStyle = '#ffb02e';
  disc(ctx, hx + flip * 3, y - 6, 2.6);
  ctx.fill();
  // Health bar while hurt.
  if (wolf.health < WOLF_HEALTH) {
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(x - 18, y - 30, 36, 5);
    ctx.fillStyle = '#e5484d';
    ctx.fillRect(x - 17, y - 29, 34 * (wolf.health / WOLF_HEALTH), 3);
  }
  // A white flash of teeth when lunging.
  if (wolf.state === 'attack') {
    ctx.strokeStyle = 'rgba(255,255,255,0.8)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(hx + flip * 10, y - 8);
    ctx.lineTo(hx + flip * 22, y - 12);
    ctx.stroke();
  }
}

function drawSwingArc(ctx, player) {
  if (player.swingAnim <= 0) return;
  const p = 1 - player.swingAnim;
  const a0 = player.swingAngle - 1.1 + p * 1.6;
  ctx.strokeStyle = 'rgba(255,255,255,' + (0.85 * (1 - p)).toFixed(2) + ')';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(player.x, player.y, 62, a0, a0 + 0.9);
  ctx.stroke();
}

// ---------------------------------------------------------------------------
// Night darkness
// ---------------------------------------------------------------------------

// The darkness is painted on a spare canvas and the light holes are
// punched out of it, so the world underneath survives untouched.
let nightCanvas = null;

// Cut one round hole out of the darkness on the spare canvas. `inner`
// is where the hole starts opening; `stops` are [position, darkness]
// pairs, so a fire's hole and the traveller's halo can share this.
function punchHole(nctx, sx, sy, radius, inner, stops) {
  const g = nctx.createRadialGradient(sx, sy, inner, sx, sy, radius);
  for (const [at, alpha] of stops) {
    g.addColorStop(at, 'rgba(0,0,0,' + alpha + ')');
  }
  nctx.fillStyle = g;
  nctx.beginPath();
  nctx.arc(sx, sy, radius, 0, Math.PI * 2);
  nctx.fill();
}

function drawNight(ctx, world, player, dark) {
  if (dark <= 0.01) return;
  if (!nightCanvas) {
    nightCanvas = document.createElement('canvas');
    nightCanvas.width = VIEW_W;
    nightCanvas.height = VIEW_H;
  }
  const nctx = nightCanvas.getContext('2d');
  nctx.clearRect(0, 0, VIEW_W, VIEW_H);
  nctx.globalCompositeOperation = 'source-over';
  nctx.fillStyle = 'rgba(8,12,24,' + (dark * 0.82).toFixed(3) + ')';
  nctx.fillRect(0, 0, VIEW_W, VIEW_H);
  nctx.globalCompositeOperation = 'destination-out';
  for (const f of world.campfires) {
    const sx = f.x - ctx._camX;
    const sy = f.y - ctx._camY;
    const flick = Math.sin(performance.now() / 130 + f.x) * 8;
    punchHole(nctx, sx, sy, FIRE_GLOW_RADIUS + flick, 20, [
      [0, 0.97],
      [0.5, 0.7],
      [1, 0],
    ]);
  }
  // A small halo around the traveller so they are never lost in the dark.
  const px = player.x - ctx._camX;
  const py = player.y - ctx._camY;
  punchHole(nctx, px, py, 110, 10, [
    [0, 0.55],
    [1, 0],
  ]);

  ctx.drawImage(nightCanvas, 0, 0);

  // Warm screen-space glow so each fire pops at night.
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const f of world.campfires) {
    const sx = f.x - ctx._camX;
    const sy = f.y - ctx._camY;
    const flick = Math.sin(performance.now() / 130 + f.x) * 10;
    const wg = ctx.createRadialGradient(sx, sy, 8, sx, sy, 190 + flick);
    wg.addColorStop(0, 'rgba(255,150,50,0.30)');
    wg.addColorStop(0.5, 'rgba(255,120,40,0.12)');
    wg.addColorStop(1, 'rgba(255,120,40,0)');
    ctx.fillStyle = wg;
    ctx.beginPath();
    ctx.arc(sx, sy, 190 + flick, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

// ---------------------------------------------------------------------------
// HUD and panels (screen space)
// ---------------------------------------------------------------------------

// A labelled bar: dark backing, coloured fill, white text on top.
function bar(ctx, opts) {
  const { x, y, w, h, frac, fill, label, icon } = opts;
  ctx.fillStyle = 'rgba(10,14,10,0.55)';
  roundedPath(ctx, x, y, w, h, 6);
  ctx.fill();
  const inner = Math.max(0, Math.min(1, frac));
  if (inner > 0) {
    ctx.fillStyle = fill;
    roundedPath(ctx, x + 2, y + 2, (w - 4) * inner, h - 4, 4);
    ctx.fill();
  }
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 13px sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(icon + ' ' + label, x + 8, y + h / 2 + 0.5);
}

// A centred pill of text: dark backing sized to the text.
function pill(ctx, text, cx, y, h, font, fg, bg) {
  ctx.font = font;
  const w = ctx.measureText(text).width + 28;
  ctx.fillStyle = bg;
  roundedPath(ctx, cx - w / 2, y, w, h, 8);
  ctx.fill();
  ctx.fillStyle = fg;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, cx, y + h / 2 + 1);
}

export function drawHUD(ctx, game) {
  const { player, world } = game;
  const dark = darkness(world);

  // Top-left: health and hunger bars.
  bar(ctx, {
    x: 16,
    y: 14,
    w: 240,
    h: 24,
    frac: player.health / MAX_HEALTH,
    fill: '#d94848',
    label: Math.ceil(player.health) + ' / ' + MAX_HEALTH,
    icon: '♥',
  });
  bar(ctx, {
    x: 16,
    y: 44,
    w: 240,
    h: 24,
    frac: player.hunger / MAX_HUNGER,
    fill: '#e8a33d',
    label: Math.ceil(player.hunger) + ' / ' + MAX_HUNGER,
    icon: '🍖',
  });

  // Top-centre: day and time dial.
  const night = isNight(world);
  const t = cycleTime(world);
  const frac = night ? (t - DAY_SECONDS) / NIGHT_SECONDS : t / DAY_SECONDS;
  ctx.fillStyle = 'rgba(10,14,10,0.55)';
  roundedPath(ctx, VIEW_W / 2 - 130, 14, 260, 78, 10);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 20px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('Day ' + world.day + ' — ' + (night ? 'Night' : 'Day'), VIEW_W / 2, 32);
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  roundedPath(ctx, VIEW_W / 2 - 105, 50, 210, 8, 4);
  ctx.fill();
  ctx.fillStyle = night ? '#8fa8d8' : '#ffd23e';
  roundedPath(ctx, VIEW_W / 2 - 105, 50, 210 * clamp(frac, 0, 1), 8, 4);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = '13px sans-serif';
  ctx.fillText(night ? '☾ wolves hunt tonight' : '☀ gather before dark', VIEW_W / 2, 74);

  // Top-right: score.
  ctx.fillStyle = 'rgba(10,14,10,0.55)';
  roundedPath(ctx, VIEW_W - 236, 14, 220, 54, 10);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 17px sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText('Score  ' + game.score, VIEW_W - 32, 32);
  ctx.font = '13px sans-serif';
  ctx.fillStyle = '#ffd9a0';
  ctx.fillText('Wolves driven off: ' + player.wolvesDrivenOff, VIEW_W - 32, 54);

  // Toast line, fading out.
  if (game.toast && game.toastTimer > 0) {
    ctx.globalAlpha = Math.min(1, game.toastTimer);
    pill(ctx, game.toast, VIEW_W / 2, VIEW_H - 118, 32, '15px sans-serif', '#fff', 'rgba(10,14,10,0.65)');
    ctx.globalAlpha = 1;
  }

  // Context hint, e.g. "Press E to pick berries".
  if (game.hint) {
    pill(ctx, game.hint, VIEW_W / 2, VIEW_H - 160, 28, '14px sans-serif', '#ffe9b0', 'rgba(10,14,10,0.6)');
  }

  drawInventory(ctx, player);
  drawControlsHint(ctx);
}

const SLOT_ICONS = { wood: '🪵', stone: '🪨', berry: '🫐', cooked: '🍲' };

function drawInventory(ctx, player) {
  const slotW = 74;
  const slotH = 62;
  const gap = 8;
  const total = SLOTS.length * slotW + (SLOTS.length - 1) * gap;
  const x0 = VIEW_W / 2 - total / 2;
  const y0 = VIEW_H - slotH - 14;
  for (let i = 0; i < SLOTS.length; i++) {
    const slot = SLOTS[i];
    const x = x0 + i * (slotW + gap);
    const selected = player.selected === i;
    ctx.fillStyle = selected ? 'rgba(255,210,62,0.9)' : 'rgba(10,14,10,0.6)';
    roundedPath(ctx, x, y0, slotW, slotH, 9);
    ctx.fill();
    ctx.fillStyle = selected ? '#20180a' : '#fff';
    ctx.font = '24px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(SLOT_ICONS[slot.id] || '?', x + slotW / 2, y0 + 22);
    ctx.font = (selected ? 'bold ' : '') + '12px sans-serif';
    ctx.fillText(slot.label, x + slotW / 2, y0 + 44);
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText('×' + (player.inv[slot.id] || 0), x + slotW - 7, y0 + 15);
    ctx.textAlign = 'center';
    ctx.font = '11px sans-serif';
    ctx.fillStyle = selected ? '#20180a' : 'rgba(255,255,255,0.65)';
    ctx.fillText('[' + (i + 1) + ']', x + slotW / 2, y0 + 56);
  }
}

function drawControlsHint(ctx) {
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.font = '12px sans-serif';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  ctx.fillText('WASD move · Click chop / mine / attack · E pick up · Q eat · C craft · R restart', VIEW_W - 14, VIEW_H - 8);
}

export function drawCraftPanel(ctx, game) {
  const { player, world } = game;
  const w = 460;
  const h = 46 + RECIPES.length * 74;
  const x = VIEW_W / 2 - w / 2;
  const y = VIEW_H / 2 - h / 2;
  ctx.fillStyle = 'rgba(8,12,10,0.88)';
  roundedPath(ctx, x, y, w, h, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,210,62,0.7)';
  ctx.lineWidth = 2;
  roundedPath(ctx, x, y, w, h, 12);
  ctx.stroke();
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 19px sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('Crafting  —  press C to close', x + 20, y + 26);
  for (let i = 0; i < RECIPES.length; i++) {
    const recipe = RECIPES[i];
    const ry = y + 46 + i * 74;
    // Grey out recipes the traveller cannot afford yet.
    let afford = true;
    for (const k of Object.keys(recipe.cost)) {
      if ((player.inv[k] || 0) < recipe.cost[k]) afford = false;
    }
    if (recipe.needsFire && !world.campfires.length) afford = false;
    ctx.fillStyle = afford ? 'rgba(255,255,255,0.10)' : 'rgba(255,255,255,0.04)';
    roundedPath(ctx, x + 14, ry, w - 28, 62, 8);
    ctx.fill();
    ctx.fillStyle = afford ? '#fff' : '#9aa0a8';
    ctx.font = 'bold 16px sans-serif';
    ctx.fillText('[' + (i + 1) + ']  ' + recipe.name, x + 28, ry + 20);
    ctx.font = '13px sans-serif';
    ctx.fillStyle = afford ? '#d8e2d0' : '#7c828a';
    // Trim the description so it stays clear of the "needs campfire" tag.
    let desc = recipe.blurb;
    const tagW = recipe.needsFire ? 110 : 0;
    const maxDescW = w - 28 - 14 - tagW;
    while (desc.length > 4 && ctx.measureText(desc).width > maxDescW) {
      desc = desc.slice(0, -4) + '…';
    }
    ctx.fillText(desc, x + 28, ry + 42);
    ctx.textAlign = 'right';
    ctx.fillStyle = afford ? '#ffd23e' : '#8a6a5a';
    ctx.font = 'bold 13px sans-serif';
    ctx.fillText(costText(recipe), x + w - 28, ry + 20);
    ctx.textAlign = 'left';
    if (recipe.needsFire) {
      ctx.fillStyle = '#ffb08a';
      ctx.font = '12px sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText('needs campfire', x + w - 28, ry + 42);
      ctx.textAlign = 'left';
    }
  }
}

// One centred line of an overlay screen: [text, y, font, colour].
function overlayLines(ctx, lines) {
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const [text, y, font, colour] of lines) {
    ctx.fillStyle = colour;
    ctx.font = font;
    ctx.fillText(text, VIEW_W / 2, y);
  }
}

export function drawTitle(ctx, game) {
  ctx.fillStyle = 'rgba(6,10,8,0.55)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  overlayLines(ctx, [
    ['Emberfall Vale', 190, 'bold 64px Georgia, serif', '#ffd23e'],
    ['A tiny survival game — gather by day, endure the night.', 246, '20px Georgia, serif', '#fff'],
    ['WASD / arrows — move        Mouse click — chop, mine, attack', 310, '16px sans-serif', '#e8e2d0'],
    ['E — pick berries / gather        Q — eat        C — craft', 338, '16px sans-serif', '#e8e2d0'],
    ['1–4 — choose inventory slot        R — restart after death', 366, '16px sans-serif', '#e8e2d0'],
    ['', 394, '16px sans-serif', '#e8e2d0'],
    ['Chop trees for wood, break rocks for stone, pick berries to eat.', 422, '16px sans-serif', '#e8e2d0'],
    ['Build a campfire to hold the wolves back — and a shelter to rest.', 450, '16px sans-serif', '#e8e2d0'],
    ['Survive as many days as you can. Your score is days + wolves driven off.', 478, '16px sans-serif', '#e8e2d0'],
  ]);
  const pulse = 0.65 + Math.sin(performance.now() / 350) * 0.35;
  ctx.globalAlpha = pulse;
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 22px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('Press ENTER to begin', VIEW_W / 2, 560);
  ctx.globalAlpha = 1;
}

export function drawDeath(ctx, game) {
  ctx.fillStyle = 'rgba(10,4,4,0.72)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const dayWord = game.world.day === 1 ? ' day' : ' days';
  overlayLines(ctx, [
    ['The vale claims another', 250, 'bold 56px Georgia, serif', '#ff6b5e'],
    ['You survived ' + game.world.day + dayWord + ' in Emberfall Vale.', 320, '22px sans-serif', '#fff'],
    ['Wolves driven off: ' + game.player.wolvesDrivenOff, 356, '22px sans-serif', '#fff'],
    ['Final score: ' + game.score, 404, 'bold 24px sans-serif', '#ffd23e'],
  ]);
  const pulse = 0.65 + Math.sin(performance.now() / 350) * 0.35;
  ctx.globalAlpha = pulse;
  ctx.fillStyle = '#e8e2d0';
  ctx.font = '18px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('Press R to try again', VIEW_W / 2, 470);
  ctx.globalAlpha = 1;
}

// ---------------------------------------------------------------------------
// One frame, top to bottom.
// ---------------------------------------------------------------------------

export function render(ctx, game) {
  const { world, player, pack } = game;
  const dark = darkness(world);
  const cam = cameraFor(player);
  ctx._camX = cam.x;
  ctx._camY = cam.y;

  ctx.save();
  ctx.clearRect(0, 0, VIEW_W, VIEW_H);
  ctx.translate(-cam.x, -cam.y);

  drawGround(ctx, world, cam, dark);

  // Everything standing in the world, drawn back to front by its y.
  const drawables = [];
  const queue = (y, fn) => drawables.push([y, fn]);
  for (const t of world.trees) queue(t.y, () => drawTree(ctx, t, dark, world.time));
  for (const r of world.rocks) queue(r.y, () => drawRock(ctx, r, dark));
  for (const b of world.bushes) queue(b.y, () => drawBush(ctx, b, dark));
  for (const f of world.campfires) queue(f.y, () => drawCampfire(ctx, f, dark, world.time));
  for (const s of world.shelters) queue(s.y, () => drawShelter(ctx, s, dark));
  for (const w of pack.wolves) queue(w.y, () => drawWolf(ctx, w, dark, world.time));
  queue(player.y, () => drawPlayer(ctx, player, dark));
  drawables.sort((a, b) => a[0] - b[0]);
  for (const [, fn] of drawables) fn();
  drawSwingArc(ctx, player);

  ctx.restore();

  // Night veil and firelight, in screen space.
  drawNight(ctx, world, player, dark);

  // Screen-space UI.
  if (game.state === 'title') {
    drawTitle(ctx, game);
    return;
  }
  drawHUD(ctx, game);
  if (game.state === 'craft') drawCraftPanel(ctx, game);
  if (player.dead || game.state === 'dead') drawDeath(ctx, game);
}
