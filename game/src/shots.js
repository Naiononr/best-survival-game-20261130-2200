// The staged screenshot scenes behind ?shot=dawn|gather|night|build. Each
// one sets the valley to a real moment of play — a fixed seed, a chosen time
// of day, a camp already half-built — then steps the simulation forward a
// few seconds, so the frame is what the game itself looks like and the same
// seed always gives the same frame. The cover is the dawn scene.
import { createWorld } from './world.js';
import { createPlayer, give } from './player.js';
import { createWolf } from './wolves.js';
import { makeRng } from './random.js';
import { stepWorld } from './world.js';
import { RECIPES } from './config.js';

function placeStructure(world, kind, x, y) {
  world.structures.push({ kind, x, y, light: RECIPES[kind].light, hp: 999 });
}

function findClearSpot(world, cx, cy, minDist) {
  const rng = makeRng(99);
  for (let tries = 0; tries < 60; tries += 1) {
    const x = cx + rng.range(-160, 160);
    const y = cy + rng.range(-140, 140);
    let ok = true;
    for (const r of world.resources) {
      if (!r.dead && Math.hypot(x - r.x, y - r.y) < 52) {
        ok = false;
        break;
      }
    }
    if (ok && Math.hypot(x - cx, y - cy) > minDist) return { x, y };
  }
  return { x: cx + 120, y: cy + 80 };
}

/**
 * Set the game to the named scene and return the screen to draw over it.
 * `game` is the live game object from main.js; this function rewrites its
 * world, player and wolves in place.
 */
export function stageShot(name, game) {
  const seed = 20261130;
  const world = createWorld(seed);
  const player = createPlayer(world);
  const rng = makeRng(seed + 7);
  game.world = world;
  game.player = player;
  game.wolves = [];
  game.particles = [];
  game.buildMode = false;
  game.buildChoice = null;
  game.toast = null;
  game.screen = 'play';
  game.started = true;

  if (name === 'gather') {
    // Midday: the ranger mid-swing at a pine, the satchel already filling.
    world.time = 0.3;
    world.day = 1;
    give(player, { wood: 6, stone: 4, fiber: 3, berry: 5, mushroom: 2 });
    const tree = world.resources.find((r) => r.kind === 'tree' && !r.dead && Math.hypot(r.x - player.x, r.y - player.y) < 420 && Math.hypot(r.x - player.x, r.y - player.y) > 120);
    if (tree) {
      player.x = tree.x - 60;
      player.y = tree.y + 30;
      player.facing = 1;
      player.swing = 0.2;
      player.swingTarget = { type: 'resource', resource: tree };
      tree.hp = 2;
      tree.shake = 1;
    }
    game.aimLabel = 'Chop pine — click to swing';
    game.toast = 'Gathered wood, stone and sunberries — build a campfire before dark';
    game.toastTimer = 6;
    return;
  }

  if (name === 'night') {
    // Night: the campfire burning, two gloomfangs pacing at the fire's edge.
    world.time = 0.78;
    world.day = 1;
    give(player, { wood: 8, stone: 6, fiber: 4, berry: 3, meat: 2, cooked: 1, pelt: 1 });
    player.hp = 82;
    player.hunger = 64;
    player.warmth = 71;
    placeStructure(world, 'campfire', player.x + 40, player.y - 60);
    placeStructure(world, 'torch', player.x - 130, player.y + 60);
    placeStructure(world, 'torch', player.x + 150, player.y + 90);
    const w1 = createWolf(player.x + 260, player.y - 120, rng);
    const w2 = createWolf(player.x - 280, player.y - 40, rng);
    w2.bob = 1.5;
    game.wolves = [w1, w2];
    game.toast = 'Gloomfangs circle the firelight…';
    game.toastTimer = 6;
    return;
  }

  if (name === 'build') {
    // Dusk: a finished camp — fire, thornwall, lean-to and torch — as the
    // light goes and the first wolf of the night pads in.
    world.time = 0.62;
    world.day = 2;
    give(player, { wood: 12, stone: 8, fiber: 6, berry: 6, mushroom: 3, cooked: 2, pelt: 2 });
    player.hp = 94;
    player.hunger = 78;
    player.warmth = 88;
    placeStructure(world, 'campfire', player.x, player.y - 40);
    placeStructure(world, 'shelter', player.x - 110, player.y + 70);
    placeStructure(world, 'torch', player.x + 120, player.y + 60);
    placeStructure(world, 'wall', player.x - 180, player.y - 90);
    placeStructure(world, 'wall', player.x - 60, player.y - 160);
    placeStructure(world, 'wall', player.x + 80, player.y - 160);
    placeStructure(world, 'wall', player.x + 190, player.y - 80);
    const spot = findClearSpot(world, player.x + 320, player.y - 180, 60);
    const w = createWolf(spot.x, spot.y, rng);
    game.wolves = [w];
    player.built = 6;
    player.gathered = 18;
    player.kills = 1;
    game.toast = 'Camp built before dark — fire, thornwall and lean-to';
    game.toastTimer = 6;
    return;
  }

  // Default: dawn, the cover. Morning light, the ranger by a fresh campfire,
  // pines and sunberry bushes around, the pond glinting behind.
  world.time = 0.06;
  world.day = 1;
  give(player, { wood: 4, stone: 2, fiber: 2, berry: 2 });
  placeStructure(world, 'campfire', player.x + 50, player.y - 50);
  player.facing = 1;
  game.toast = 'Day 1 — gather by day, build before dark, survive the night';
  game.toastTimer = 6;
  // Let the fire's first flames and the morning light settle for a moment.
  for (let i = 0; i < 30; i += 1) stepWorld(world, 1 / 30);
}
