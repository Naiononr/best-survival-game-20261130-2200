// Embervale's valley: terrain, the things that grow and lie in it, the day
// clock and the weather. Everything here is data the player, the wolves and
// the renderer read; nothing here draws.
import {
  TILE,
  WORLD_TILES,
  WORLD_PX,
  DAY_LENGTH,
  PHASES,
  RESOURCE_HP,
} from './config.js';
import { makeRng, makeNoise, hashSeed } from './random.js';

// Tile kinds. 0 grass, 1 dirt path, 2 water, 3 sand shore.
export const T_GRASS = 0;
export const T_DIRT = 1;
export const T_WATER = 2;
export const T_SAND = 3;

const SPAWN = { x: WORLD_PX / 2, y: WORLD_PX / 2 };

function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

/** Where in the day we are: 'dawn' | 'day' | 'dusk' | 'night'. */
export function phaseOf(t) {
  for (const p of PHASES) {
    if (t >= p.from && t < p.to) return p.name;
  }
  return 'night';
}

/** 0..1 daylight: 1 at noon, 0 at midnight, ramping through dawn and dusk. */
export function daylightOf(t) {
  if (t < 0.08) return 0.25 + (t / 0.08) * 0.75;
  if (t < 0.58) return 1;
  if (t < 0.66) return 1 - ((t - 0.58) / 0.08) * 0.9;
  if (t < 0.92) return 0.1;
  return 0.1 + ((t - 0.92) / 0.08) * 0.15;
}

function makeResource(kind, x, y, rng) {
  return {
    kind,
    x,
    y,
    hp: RESOURCE_HP[kind],
    maxHp: RESOURCE_HP[kind],
    radius: kind === 'tree' ? 16 : kind === 'rock' ? 18 : 14,
    variant: rng.int(0, 2),
    sway: rng.range(0, Math.PI * 2),
    berries: kind === 'bush' ? 3 : 0,
    regrow: 0,
    shake: 0,
    dead: false,
  };
}

/** Build a fresh valley from a seed number. Deterministic: same seed, same valley. */
export function createWorld(seed) {
  const rng = makeRng(seed);
  const noise = makeNoise(seed);
  const tiles = new Uint8Array(WORLD_TILES * WORLD_TILES);

  // A pond in the north-west, with a sandy shore, from the noise field.
  const pondX = WORLD_TILES * 0.26;
  const pondY = WORLD_TILES * 0.24;
  const pondR = WORLD_TILES * 0.13;
  for (let ty = 0; ty < WORLD_TILES; ty += 1) {
    for (let tx = 0; tx < WORLD_TILES; tx += 1) {
      const n = noise(tx * 0.11, ty * 0.11);
      const d = dist(tx, ty, pondX, pondY) / pondR;
      if (d + n * 0.55 < 1) tiles[ty * WORLD_TILES + tx] = T_WATER;
      else if (d + n * 0.55 < 1.35) tiles[ty * WORLD_TILES + tx] = T_SAND;
      else tiles[ty * WORLD_TILES + tx] = T_GRASS;
    }
  }
  // A dirt path from the spawn clearing to the pond's shore.
  for (let i = 0; i < 26; i += 1) {
    const tx = Math.round(WORLD_TILES / 2 - i * 0.55);
    const ty = Math.round(WORLD_TILES / 2 - i * 0.75);
    if (tx >= 0 && ty >= 0 && tx < WORLD_TILES && ty < WORLD_TILES) {
      const idx = ty * WORLD_TILES + tx;
      if (tiles[idx] === T_GRASS) tiles[idx] = T_DIRT;
      if (tiles[idx + 1] === T_GRASS) tiles[idx + 1] = T_DIRT;
    }
  }

  const tileAt = (tx, ty) => {
    if (tx < 0 || ty < 0 || tx >= WORLD_TILES || ty >= WORLD_TILES) return T_GRASS;
    return tiles[ty * WORLD_TILES + tx];
  };
  const isWaterTile = (tx, ty) => tileAt(tx, ty) === T_WATER;

  const resources = [];
  const scatter = (kind, count, minSpawnDist) => {
    let placed = 0;
    let guard = 0;
    while (placed < count && guard < count * 40) {
      guard += 1;
      const x = rng.range(80, WORLD_PX - 80);
      const y = rng.range(80, WORLD_PX - 80);
      if (dist(x, y, SPAWN.x, SPAWN.y) < minSpawnDist) continue;
      const tx = Math.floor(x / TILE);
      const ty = Math.floor(y / TILE);
      if (tileAt(tx, ty) !== T_GRASS) continue;
      let crowded = false;
      for (const r of resources) {
        if (dist(x, y, r.x, r.y) < 46) {
          crowded = true;
          break;
        }
      }
      if (crowded) continue;
      resources.push(makeResource(kind, x, y, rng));
      placed += 1;
    }
  };
  scatter('tree', 150, 130);
  scatter('rock', 70, 110);
  scatter('bush', 55, 120);
  scatter('mushroom', 42, 110);
  scatter('flax', 48, 120);

  // Flowers are decoration only: colour dots the renderer draws.
  const flowers = [];
  for (let i = 0; i < 260; i += 1) {
    const x = rng.range(40, WORLD_PX - 40);
    const y = rng.range(40, WORLD_PX - 40);
    if (tileAt(Math.floor(x / TILE), Math.floor(y / TILE)) !== T_GRASS) continue;
    flowers.push({ x, y, color: rng.pick(['#e8e36a', '#d97ba8', '#f2f2f2', '#e08a4c']) });
  }

  // A few starter trees and a bush right by the spawn clearing.
  resources.push(makeResource('tree', SPAWN.x - 90, SPAWN.y - 70, rng));
  resources.push(makeResource('tree', SPAWN.x + 110, SPAWN.y - 40, rng));
  resources.push(makeResource('bush', SPAWN.x + 70, SPAWN.y + 90, rng));
  resources.push(makeResource('rock', SPAWN.x - 120, SPAWN.y + 60, rng));

  const world = {
    seed,
    tiles,
    tileAt,
    isWaterTile,
    resources,
    flowers,
    structures: [], // built things: {kind, x, y, light, hp}
    day: 1,
    time: 0.1, // start mid-morning of day 1
    rain: false,
    rainUntil: 0,
    clouds: [],
    elapsed: 0,
    spawn: { ...SPAWN },
  };
  for (let i = 0; i < 7; i += 1) {
    world.clouds.push({
      x: rng.range(0, WORLD_PX),
      y: rng.range(0, WORLD_PX),
      r: rng.range(90, 190),
      speed: rng.range(4, 10),
    });
  }
  return world;
}

/** A world from a seed word, for the screenshot stager. */
export function createWorldFromWord(word) {
  return createWorld(hashSeed(word));
}

/** True when a point is water, outside the valley, or inside a solid thing. */
export function solidAt(world, x, y, radius) {
  if (x < 24 || y < 24 || x > WORLD_PX - 24 || y > WORLD_PX - 24) return true;
  if (world.isWaterTile(Math.floor(x / TILE), Math.floor(y / TILE))) return true;
  for (const r of world.resources) {
    if (r.dead || r.kind === 'flax' || r.kind === 'mushroom') continue;
    if (dist(x, y, r.x, r.y) < r.radius * 0.7 + radius) return true;
  }
  for (const s of world.structures) {
    if (s.kind === 'wall' && dist(x, y, s.x, s.y) < 26 + radius) return true;
  }
  return false;
}

/** The nearest living resource of a kind within range, or null. */
export function nearestResource(world, x, y, kinds, range) {
  let best = null;
  let bestD = range;
  for (const r of world.resources) {
    if (r.dead || !kinds.includes(r.kind)) continue;
    const d = dist(x, y, r.x, r.y);
    if (d < bestD) {
      best = r;
      bestD = d;
    }
  }
  return best;
}

/** The nearest structure of a kind within range, or null. */
export function nearestStructure(world, x, y, kinds, range) {
  let best = null;
  let bestD = range;
  for (const s of world.structures) {
    if (!kinds.includes(s.kind)) continue;
    const d = dist(x, y, s.x, s.y);
    if (d < bestD) {
      best = s;
      bestD = d;
    }
  }
  return best;
}

/** Advance the clock, the weather and the berry regrowth. */
export function stepWorld(world, dt) {
  world.elapsed += dt;
  world.time += dt / DAY_LENGTH;
  if (world.time >= 1) {
    world.time -= 1;
    world.day += 1;
    // A new day may bring rain.
    const rng = makeRng(world.seed + world.day * 7919);
    world.rain = rng.chance(0.35);
    world.rainUntil = world.rain ? rng.range(40, 110) : 0;
  }
  if (world.rain) {
    world.rainUntil -= dt;
    if (world.rainUntil <= 0) world.rain = false;
  }
  for (const c of world.clouds) {
    c.x += c.speed * dt;
    if (c.x - c.r > WORLD_PX) c.x = -c.r;
  }
  for (const r of world.resources) {
    if (r.shake > 0) r.shake = Math.max(0, r.shake - dt * 3);
    if (r.kind === 'bush' && r.berries < 3) {
      r.regrow += dt;
      if (r.regrow > 45) {
        r.regrow = 0;
        r.berries += 1;
      }
    }
  }
}

/** Light sources right now: fires, torches and the player's own lantern. */
export function lightSources(world, player) {
  const out = [];
  for (const s of world.structures) {
    if (s.kind === 'campfire' || s.kind === 'torch') out.push({ x: s.x, y: s.y, r: s.light, flicker: s.kind === 'campfire' });
  }
  out.push({ x: player.x, y: player.y, r: 90, flicker: false });
  return out;
}
