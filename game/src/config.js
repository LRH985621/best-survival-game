// Emberfall Vale — every tunable number in one place.
//
// This file knows nothing about drawing, input, or sound. It only fixes
// the shape of the game: how big the valley is, how quickly the traveller
// walks and hungers, what a wolf can do, and what each thing costs.
// Rebalance by editing numbers here; no other module needs to change.

// --- The screen, and the valley beyond it ---------------------------------
export const VIEW_W = 1280;
export const VIEW_H = 720;

// The valley is bigger than one screen, so the camera follows the player.
export const WORLD_W = 2600;
export const WORLD_H = 1800;

// --- The day cycle ---------------------------------------------------------
// Day and night are measured in seconds of real play time.
export const DAY_SECONDS = 90;
export const NIGHT_SECONDS = 60;
export const CYCLE_SECONDS = DAY_SECONDS + NIGHT_SECONDS;

// --- The traveller ---------------------------------------------------------
export const PLAYER_SPEED = 230;
export const PLAYER_RADIUS = 18;
export const MAX_HEALTH = 100;
export const MAX_HUNGER = 100;
// Hunger lost each second while walking the vale.
export const HUNGER_PER_SECOND = 0.42;
// Health lost each second once the belly is empty.
export const STARVE_DAMAGE_PER_SECOND = 3;
// Health regained each second while resting beside a shelter.
export const SHELTER_HEAL_PER_SECOND = 1.5;
// Seconds between axe swings.
export const SWING_WAIT = 0.38;

// --- What the valley starts with -------------------------------------------
export const COUNT_TREES = 46;
export const COUNT_ROCKS = 26;
export const COUNT_BUSHES = 18;
export const COUNT_FLOWERS = 70;
export const COUNT_GRASS = 220;

// --- Gathering -------------------------------------------------------------
export const TREE_CHOPS = 3;
export const WOOD_PER_TREE = 3;
export const ROCK_STRIKES = 3;
export const STONE_PER_ROCK = 2;
export const BERRIES_PER_BUSH = 3;
// Days a picked bush needs before its berries come back.
export const BUSH_REGROW_DAYS = 1;
// How close the traveller must stand to pick berries.
export const PICKUP_RANGE = 90;
// Reach and width of one axe swing.
export const AXE_REACH = 78;
export const AXE_ARC = 1.1;

// --- Wolves ----------------------------------------------------------------
export const WOLF_SPEED = 150;
export const WOLF_SPEED_AT_NIGHT = 175;
export const WOLF_HEALTH = 50;
export const WOLF_BITE = 8;
export const WOLF_BITE_WAIT = 1.1;
export const WOLF_BITE_RANGE = 46;
// Distance from a world edge where a wolf may appear.
export const WOLF_EDGE = 60;
// A wolf will not come closer than this to a traveller in firelight...
export const FIRE_SCARE_RADIUS = 300;
// ...and a fire's warmth only reaches this far.
export const FIRE_HOLD_RADIUS = 250;

// --- Fire and shelter ------------------------------------------------------
export const FIRE_GLOW_RADIUS = 280;
export const FIRE_WARM_RADIUS = 320;
export const SHELTER_HEAL_RADIUS = 130;
export const CAMPFIRE_RECIPE = { wood: 5, stone: 3 };
export const SHELTER_RECIPE = { wood: 10, stone: 2 };
export const ROAST_RECIPE = { berry: 1 };

// --- Food ------------------------------------------------------------------
export const BERRY_FOOD = 14;
export const ROASTED_FOOD = 26;
export const ROASTED_HEAL = 6;

// --- Inventory -------------------------------------------------------------
// The satchel, in the order the bar at the bottom shows it. `edible`
// marks the things the traveller can eat with Q.
function slot(id, label, edible) {
  return { id, label, edible };
}

export const SLOTS = [
  slot('wood', 'Wood', false),
  slot('stone', 'Stone', false),
  slot('berry', 'Berries', true),
  slot('cooked', 'Cooked', true),
];

// --- Crafting --------------------------------------------------------------
// The crafting panel lists these in order. `needsFire` means the recipe
// only works while the traveller stands near a lit campfire.
function recipe(id, name, blurb, cost, needsFire) {
  const r = { id, name, blurb, cost };
  if (needsFire) r.needsFire = true;
  return r;
}

export const RECIPES = [
  recipe(
    'campfire',
    'Campfire',
    'Light and warmth. Wolves will not cross its glow.',
    CAMPFIRE_RECIPE,
  ),
  recipe(
    'shelter',
    'Log Shelter',
    'A roof of logs. Rest nearby to slowly recover health.',
    SHELTER_RECIPE,
  ),
  recipe(
    'cooked',
    'Cooked Berries',
    'Roast berries at a campfire. Restores much more hunger.',
    ROAST_RECIPE,
    true,
  ),
];

// --- Palette ---------------------------------------------------------------
// The valley's colours, day on the left of each blend, night on the right.
// Render mixes between the two as darkness falls.
export const PALETTE = {
  berry: '#d43d5c',
  dirt: '#8a6b46',
  flame: '#ff9a2e',
  flameCore: '#ffd23e',
  grassDay: '#5d8a4a',
  grassNight: '#1d2f22',
  pineDay: '#2f6b2a',
  pineNight: '#16381c',
  shirt: '#c96f2e',
  skin: '#e8b98a',
  stone: '#8d8d94',
  stoneDark: '#5c5c62',
  trousers: '#3d4a63',
  trunk: '#6b4a2f',
  wolf: '#6e6e78',
  wolfDark: '#3c3c44',
};
