// The ranger: movement, the body (health, hunger, warmth, stamina), the
// satchel, gathering, eating, cooking and building. The player module owns
// the numbers; the renderer only reads them.
import {
  PLAYER_RADIUS,
  WALK_SPEED,
  SPRINT_SPEED,
  INTERACT_RANGE,
  SWING_TIME,
  AXE_DAMAGE,
  HUNGER_DRAIN,
  WARMTH_NIGHT_DRAIN,
  WARMTH_DAY_REGEN,
  HP_REGEN_RATE,
  STARVE_DAMAGE,
  FREEZE_DAMAGE,
  RESOURCE_YIELD,
  FOOD,
  COOK_TIME,
  RECIPES,
} from './config.js';
import { nearestResource, nearestStructure, solidAt, phaseOf } from './world.js';

export function createPlayer(world) {
  return {
    x: world.spawn.x,
    y: world.spawn.y,
    vx: 0,
    vy: 0,
    facing: 1, // -1 left, 1 right
    moving: false,
    sprinting: false,
    hp: 100,
    maxHp: 100,
    hunger: 100,
    warmth: 100,
    stamina: 100,
    inv: { wood: 0, stone: 0, fiber: 0, berry: 0, mushroom: 0, meat: 0, cooked: 0, pelt: 0 },
    hasAxe: false,
    swing: 0, // seconds left on the current axe swing
    swingTarget: null,
    hurtFlash: 0,
    eatFlash: 0,
    cooking: 0, // seconds of cooking left at a campfire
    daysSurvived: 0,
    kills: 0,
    gathered: 0,
    built: 0,
    bob: 0, // walk-cycle phase for the drawing
  };
}

/** Add items to the satchel; returns what was added, for the toast. */
export function give(player, items) {
  const added = {};
  for (const [kind, n] of Object.entries(items)) {
    player.inv[kind] = (player.inv[kind] ?? 0) + n;
    added[kind] = n;
  }
  return added;
}

/** Take items out; false when the satchel is short. */
export function take(player, cost) {
  for (const [kind, n] of Object.entries(cost)) {
    if ((player.inv[kind] ?? 0) < n) return false;
  }
  for (const [kind, n] of Object.entries(cost)) player.inv[kind] -= n;
  return true;
}

export function canAfford(player, cost) {
  return Object.entries(cost).every(([kind, n]) => (player.inv[kind] ?? 0) >= n);
}

function clampBody(player) {
  player.hp = Math.max(0, Math.min(player.maxHp, player.hp));
  player.hunger = Math.max(0, Math.min(100, player.hunger));
  player.warmth = Math.max(0, Math.min(100, player.warmth));
  player.stamina = Math.max(0, Math.min(100, player.stamina));
}

/** Hurt the player; returns true when that was the killing blow. */
export function hurtPlayer(player, amount, game) {
  if (player.hp <= 0) return true;
  player.hp -= amount;
  player.hurtFlash = 0.35;
  game.sfx('hurt');
  if (player.hp <= 0) {
    player.hp = 0;
    return true;
  }
  return false;
}

/** Eat one item of food; returns a short line for the toast, or null. */
export function eat(player, kind, game) {
  const food = FOOD[kind];
  if (!food || (player.inv[kind] ?? 0) <= 0) return null;
  player.inv[kind] -= 1;
  player.hunger = Math.min(100, player.hunger + food.hunger);
  player.hp = Math.min(player.maxHp, player.hp + food.hp);
  player.eatFlash = 0.4;
  game.sfx('eat');
  const names = { berry: 'sunberry', mushroom: 'mooncap', meat: 'raw wolf meat', cooked: 'roast haunch' };
  return `Ate a ${names[kind] ?? kind} (+${food.hunger} food)`;
}

/** The resource (or wolf) the axe is aimed at right now, if any. */
export function aimTarget(player, world, wolves, mouseWorld) {
  const dx = mouseWorld.x - player.x;
  const dy = mouseWorld.y - player.y;
  const d = Math.hypot(dx, dy);
  const reach = INTERACT_RANGE + 30;
  if (d < 4) return null;
  const ux = dx / d;
  const uy = dy / d;
  // Wolves first: a swing at a wolf is a fight, not a harvest.
  for (const w of wolves) {
    if (w.hp <= 0) continue;
    const wx = w.x - player.x;
    const wy = w.y - player.y;
    const wd = Math.hypot(wx, wy);
    if (wd < reach && wx * ux + wy * uy > wd * 0.55) return { type: 'wolf', wolf: w };
  }
  const res = nearestResource(world, player.x + ux * 40, player.y + uy * 40,
    ['tree', 'rock', 'bush', 'mushroom', 'flax'], INTERACT_RANGE);
  if (res) return { type: 'resource', resource: res };
  return null;
}

/** One axe swing lands on whatever the player aimed at. */
function landSwing(player, world, game) {
  const target = player.swingTarget;
  if (!target) return;
  if (target.type === 'wolf') {
    const w = target.wolf;
    if (w.hp > 0) {
      w.hp -= AXE_DAMAGE;
      w.flash = 0.25;
      const dx = w.x - player.x;
      const dy = w.y - player.y;
      const d = Math.hypot(dx, dy) || 1;
      w.x += (dx / d) * 26;
      w.y += (dy / d) * 26;
      game.spawnParticles(w.x, w.y, 6, '#c9c9d4');
      game.sfx('hit');
      if (w.hp <= 0) {
        player.kills += 1;
        give(player, { meat: 2, pelt: 1 });
        game.showToast('Gloomfang down — +2 wolf meat, +1 pelt');
        game.sfx('kill');
      }
    }
    return;
  }
  const r = target.resource;
  if (r.dead) return;
  r.shake = 1;
  r.hp -= player.hasAxe ? 3 : 1;
  game.spawnParticles(r.x, r.y - 10, 5, r.kind === 'tree' ? '#7a5a34' : r.kind === 'rock' ? '#9a9aa2' : '#c94f6d');
  game.sfx(r.kind === 'rock' ? 'mine' : 'chop');
  if (r.hp > 0) return;
  if (r.kind === 'bush') {
    const n = r.berries;
    r.berries = 0;
    r.regrow = 0;
    give(player, { berry: n });
    game.showToast(`Picked ${n} sunberries`);
  } else {
    give(player, RESOURCE_YIELD[r.kind]);
    player.gathered += 1;
    const names = { tree: 'wood', rock: 'stone', mushroom: 'mooncap', flax: 'fiber' };
    const got = RESOURCE_YIELD[r.kind];
    game.showToast(`+${got[names[r.kind]] ?? 2} ${names[r.kind]}`);
    if (r.kind !== 'mushroom' && r.kind !== 'flax') r.dead = true;
    if (r.kind === 'mushroom' || r.kind === 'flax') {
      // Small pickings vanish; the valley grows more.
      r.dead = true;
      if (game.worldRng) {
        const replacement = game.spawnReplacement(r.kind, game.worldRng);
        if (replacement) world.resources.push(replacement);
      }
    }
  }
  game.sfx('pickup');
}

/** Place a buildable at the mouse position, if the ground and satchel allow. */
export function tryBuild(player, world, game, kind, x, y) {
  const recipe = RECIPES[kind];
  if (!recipe) return 'Nothing to build.';
  if (!canAfford(player, recipe.cost)) {
    const missing = Object.entries(recipe.cost)
      .filter(([k, n]) => (player.inv[k] ?? 0) < n)
      .map(([k, n]) => `${n - (player.inv[k] ?? 0)} more ${k}`)
      .join(', ');
    return `Need ${missing} for a ${recipe.name}.`;
  }
  if (Math.hypot(x - player.x, y - player.y) > 170) return 'Too far to build there.';
  if (world.isWaterTile(Math.floor(x / 32), Math.floor(y / 32))) return 'Too wet to build there.';
  for (const s of world.structures) {
    if (Math.hypot(x - s.x, y - s.y) < 64) return 'Too close to another building.';
  }
  for (const r of world.resources) {
    if (!r.dead && Math.hypot(x - r.x, y - r.y) < 44) return 'Something is in the way.';
  }
  if (!take(player, recipe.cost)) return 'Not enough materials.';
  world.structures.push({ kind, x, y, light: recipe.light, hp: kind === 'wall' ? 60 : 999 });
  player.built += 1;
  game.sfx('build');
  game.spawnParticles(x, y, 10, '#d8c08a');
  return `Built a ${recipe.name}.`;
}

/** Craft the stone axe (the only hand-crafted item). */
export function tryCraftAxe(player, game) {
  if (player.hasAxe) return 'You already carry a stone axe.';
  if (!take(player, RECIPES.axe.cost)) return 'Need 2 wood and 2 stone for a stone axe.';
  player.hasAxe = true;
  game.sfx('craft');
  return 'Crafted a stone axe — one swing fells trees and cracks rock.';
}

/** One simulation step for the player. Returns 'dead' | 'won' | null. */
export function stepPlayer(player, world, input, dt, game) {
  const phase = phaseOf(world.time);
  const night = phase === 'night';
  const nearFire = nearestStructure(world, player.x, player.y, ['campfire', 'torch', 'shelter'], 300);
  const sheltered = nearestStructure(world, player.x, player.y, ['shelter'], 170);

  // --- movement ---
  let mx = 0;
  let my = 0;
  if (input.left) mx -= 1;
  if (input.right) mx += 1;
  if (input.up) my -= 1;
  if (input.down) my += 1;
  const moving = mx !== 0 || my !== 0;
  player.moving = moving;
  const wantSprint = input.sprint && player.stamina > 1 && moving;
  player.sprinting = wantSprint;
  const speed = wantSprint ? SPRINT_SPEED : WALK_SPEED;
  if (moving) {
    const len = Math.hypot(mx, my);
    const nx = player.x + (mx / len) * speed * dt;
    const ny = player.y + (my / len) * speed * dt;
    if (!solidAt(world, nx, player.y, PLAYER_RADIUS)) player.x = nx;
    if (!solidAt(world, player.x, ny, PLAYER_RADIUS)) player.y = ny;
    if (mx !== 0) player.facing = mx > 0 ? 1 : -1;
    player.bob += dt * (wantSprint ? 13 : 9);
    if (wantSprint) player.stamina -= 14 * dt;
  }
  player.stamina = Math.min(100, player.stamina + (moving && !wantSprint ? 6 : 11) * dt);

  // --- the body ---
  player.hunger -= HUNGER_DRAIN * dt * (wantSprint ? 1.5 : 1) * (world.rain ? 1.15 : 1);
  if (night) {
    if (nearFire) player.warmth = Math.min(100, player.warmth + 12 * dt);
    else player.warmth -= WARMTH_NIGHT_DRAIN * dt;
  } else {
    player.warmth = Math.min(100, player.warmth + WARMTH_DAY_REGEN * dt);
  }
  if (player.hunger <= 0) player.hp -= STARVE_DAMAGE * dt;
  if (player.warmth <= 0) player.hp -= FREEZE_DAMAGE * dt;
  if (player.hunger > 55 && player.warmth > 35 && player.hp > 0) {
    player.hp = Math.min(player.maxHp, player.hp + HP_REGEN_RATE * dt * (sheltered ? 2 : 1));
  }

  // --- cooking at a campfire ---
  const fire = nearestStructure(world, player.x, player.y, ['campfire'], 130);
  if (fire && (player.inv.meat ?? 0) > 0) {
    player.cooking += dt;
    if (player.cooking >= COOK_TIME) {
      player.cooking = 0;
      player.inv.meat -= 1;
      player.inv.cooked += 1;
      game.showToast('Cooked a roast haunch by the fire (+42 food)');
      game.sfx('cook');
    }
  } else {
    player.cooking = 0;
  }

  // --- the axe swing ---
  if (player.swing > 0) {
    player.swing -= dt;
    if (player.swing <= 0 && player.swingTarget) {
      landSwing(player, world, game);
      player.swingTarget = null;
    }
  }
  if (input.swing && player.swing <= 0 && player.hp > 0) {
    const target = aimTarget(player, world, game.wolves, input.mouseWorld);
    player.swing = SWING_TIME;
    player.swingTarget = target;
    if (target && target.type === 'resource') {
      const r = target.resource;
      if (r.kind === 'bush' && r.berries > 0) {
        // Berries are picked by hand, no swing needed.
        player.swing = 0;
        player.swingTarget = null;
        const n = r.berries;
        r.berries = 0;
        r.regrow = 0;
        give(player, { berry: n });
        player.gathered += 1;
        game.showToast(`Picked ${n} sunberries`);
        game.sfx('pickup');
      }
    }
    input.swing = false;
  }

  if (player.hurtFlash > 0) player.hurtFlash -= dt;
  if (player.eatFlash > 0) player.eatFlash -= dt;
  clampBody(player);

  // --- win and loss ---
  if (player.hp <= 0) return 'dead';
  if (world.day >= 4 && phase === 'dawn') return 'won';
  return null;
}
