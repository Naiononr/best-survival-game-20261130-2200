// Tuning and shared constants for Embervale. Everything the other modules
// need to agree on — world size, the day clock, the player's body, the
// recipes — lives here so a balance tweak is one edit.

// World and view
export const TILE = 32;
export const WORLD_TILES = 64;
export const WORLD_PX = WORLD_TILES * TILE; // 2048
export const VIEW_W = 1280;
export const VIEW_H = 720;

// The day clock: one full cycle, in seconds. Dawn, day, dusk, night.
export const DAY_LENGTH = 180;
export const PHASES = [
  { name: 'dawn', from: 0.0, to: 0.08 },
  { name: 'day', from: 0.08, to: 0.58 },
  { name: 'dusk', from: 0.58, to: 0.66 },
  { name: 'night', from: 0.66, to: 1.0 },
];
export const WIN_DAY = 4; // survive until the dawn of day 4

// Player
export const PLAYER_RADIUS = 14;
export const WALK_SPEED = 165;
export const SPRINT_SPEED = 245;
export const INTERACT_RANGE = 96;
export const SWING_TIME = 0.34; // seconds per axe swing
export const AXE_DAMAGE = 25;

// Body: hunger drains over ~4 minutes, warmth over ~90 s of open night.
export const HUNGER_DRAIN = 100 / 250;
export const WARMTH_NIGHT_DRAIN = 100 / 95;
export const WARMTH_DAY_REGEN = 100 / 60;
export const HP_REGEN_RATE = 1.6; // per second, while fed and warm
export const STARVE_DAMAGE = 2.2; // hp per second at 0 hunger
export const FREEZE_DAMAGE = 3.0; // hp per second at 0 warmth

// Wolves
export const WOLF_HP = 50;
export const WOLF_SPEED = 132;
export const WOLF_NIGHT_SPEED = 158;
export const WOLF_BITE = 7;
export const WOLF_BITE_COOLDOWN = 1.5;
export const WOLF_SPAWN_EDGE = 60; // px inside the world edge

// What a swing yields, and what a tree or rock can take.
export const RESOURCE_HP = { tree: 3, rock: 3, bush: 1, mushroom: 1, flax: 1 };
export const RESOURCE_YIELD = {
  tree: { wood: 2 },
  rock: { stone: 2 },
  bush: { berry: 3 },
  mushroom: { mushroom: 2 },
  flax: { fiber: 2 },
};

// Food: what eating restores.
export const FOOD = {
  berry: { hunger: 16, hp: 0 },
  mushroom: { hunger: 11, hp: 0 },
  meat: { hunger: 14, hp: -4 },
  cooked: { hunger: 42, hp: 6 },
};

// Buildables and crafting. Cost is a map of resource -> count.
export const RECIPES = {
  campfire: {
    name: 'Campfire',
    key: '1',
    cost: { wood: 5, stone: 3 },
    light: 260,
    warmth: 300,
    blurb: 'Warmth, light and a place to cook. Wolves keep their distance.',
  },
  torch: {
    name: 'Torch',
    key: '2',
    cost: { wood: 2, fiber: 1 },
    light: 170,
    warmth: 130,
    blurb: 'A stake of burning pine. Pushes the dark back a little.',
  },
  wall: {
    name: 'Thornwall',
    key: '3',
    cost: { wood: 4 },
    light: 0,
    warmth: 0,
    blurb: 'A low fence of lashed thorns. Wolves will not cross it.',
  },
  shelter: {
    name: 'Lean-to',
    key: '4',
    cost: { wood: 8, fiber: 4 },
    light: 0,
    warmth: 200,
    blurb: 'A roof of boughs. Resting here mends you through the night.',
  },
  axe: {
    name: 'Stone Axe',
    key: '5',
    cost: { wood: 2, stone: 2 },
    light: 0,
    warmth: 0,
    blurb: 'A sharper edge: one swing instead of three on trees and rock.',
  },
};

// Cooking: standing by a campfire turns raw meat into a roast.
export const COOK_TIME = 2.5;

// Colours used by more than one module.
export const COLORS = {
  grassLight: '#7fae56',
  grassDark: '#6b9a48',
  dirt: '#8a6b46',
  water: '#3f7fa8',
  waterDeep: '#2f6a92',
  sand: '#c9b078',
  pine: '#2e6b34',
  pineDark: '#245628',
  oak: '#4d8a3a',
  rock: '#8d8d94',
  berry: '#c94f6d',
  night: '#0a1226',
};
