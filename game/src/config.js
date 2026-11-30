// Emberfall Vale — tuning knobs.
// One file holds every number that shapes how the game feels, so the
// balance can be adjusted without touching any other module.

export const VIEW_W = 1280;
export const VIEW_H = 720;

// The valley is larger than the screen; the camera trails the traveller.
export const WORLD_W = 2600;
export const WORLD_H = 1800;

// Length of one day and one night, in seconds of real play time.
export const DAY_SECONDS = 90;
export const NIGHT_SECONDS = 60;
export const CYCLE_SECONDS = DAY_SECONDS + NIGHT_SECONDS;

// --- The traveller ---------------------------------------------------------
export const PLAYER_SPEED = 230;
export const PLAYER_RADIUS = 18;
export const MAX_HEALTH = 100;
export const MAX_HUNGER = 100;
export const HUNGER_PER_SECOND = 0.42;
export const STARVE_DAMAGE_PER_SECOND = 3;
export const SHELTER_HEAL_PER_SECOND = 1.5;

// --- Gathering -------------------------------------------------------------
export const TREE_CHOPS = 3;
export const WOOD_PER_TREE = 3;
export const ROCK_STRIKES = 3;
export const STONE_PER_ROCK = 2;
export const BERRIES_PER_BUSH = 3;
export const BUSH_REGROW_DAYS = 1;
export const PICKUP_RANGE = 90;
export const AXE_REACH = 78;
export const AXE_ARC = 1.1;
export const SWING_WAIT = 0.38;

// --- Wolves ----------------------------------------------------------------
export const WOLF_SPEED = 150;
export const WOLF_SPEED_AT_NIGHT = 175;
export const WOLF_HEALTH = 50;
export const WOLF_BITE = 8;
export const WOLF_BITE_WAIT = 1.1;
export const WOLF_BITE_RANGE = 46;
export const WOLF_AXE_HIT = 25;
export const WOLF_EDGE = 60;
export const FIRE_HOLD_RADIUS = 250;
export const FIRE_SCARE_RADIUS = 300;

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

// Inventory, in the order the bar shows them. `edible` marks food.
export const SLOTS = [
  { id: 'wood', label: 'Wood', edible: false },
  { id: 'stone', label: 'Stone', edible: false },
  { id: 'berry', label: 'Berries', edible: true },
  { id: 'cooked', label: 'Cooked', edible: true },
];

// Recipes for the crafting panel, in panel order.
export const RECIPES = [
  {
    id: 'campfire',
    name: 'Campfire',
    blurb: 'Light and warmth. Wolves will not cross its glow.',
    cost: CAMPFIRE_RECIPE,
  },
  {
    id: 'shelter',
    name: 'Log Shelter',
    blurb: 'A roof of logs. Rest nearby to slowly recover health.',
    cost: SHELTER_RECIPE,
  },
  {
    id: 'cooked',
    name: 'Cooked Berries',
    blurb: 'Roast berries at a campfire. Restores much more hunger.',
    cost: ROAST_RECIPE,
    needsFire: true,
  },
];

// How much of each thing the valley starts with.
export const COUNT_TREES = 46;
export const COUNT_ROCKS = 26;
export const COUNT_BUSHES = 18;
export const COUNT_FLOWERS = 70;
export const COUNT_GRASS = 220;

// --- Palette ---------------------------------------------------------------
export const PALETTE = {
  grassDay: '#5d8a4a',
  grassNight: '#1d2f22',
  dirt: '#8a6b46',
  trunk: '#6b4a2f',
  pineDay: '#2f6b2a',
  pineNight: '#16381c',
  stone: '#8d8d94',
  stoneDark: '#5c5c62',
  berry: '#d43d5c',
  flame: '#ff9a2e',
  flameCore: '#ffd23e',
  wolf: '#6e6e78',
  wolfDark: '#3c3c44',
  shirt: '#c96f2e',
  skin: '#e8b98a',
  trousers: '#3d4a63',
};
