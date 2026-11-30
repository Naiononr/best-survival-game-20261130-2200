// Gloomfangs: the night's threat. They spawn at the valley's edge after
// dusk, hunt the ranger, shy away from firelight, and will not cross a
// thornwall. By day they melt back into the trees.
import {
  WOLF_HP,
  WOLF_SPEED,
  WOLF_NIGHT_SPEED,
  WOLF_BITE,
  WOLF_BITE_COOLDOWN,
  WOLF_SPAWN_EDGE,
} from './config.js';
import { nearestStructure, phaseOf } from './world.js';
import { hurtPlayer } from './player.js';

function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

export function createWolf(x, y, rng) {
  return {
    x,
    y,
    hp: WOLF_HP,
    maxHp: WOLF_HP,
    speed: WOLF_SPEED,
    biteCooldown: 0,
    flash: 0,
    state: 'hunt', // hunt | flee | leaving
    howl: rng ? rng.range(0, 3) : 0,
    bob: rng ? rng.range(0, Math.PI * 2) : 0,
    growled: false,
  };
}

/** How many wolves the night should hold, growing with the days. */
export function wolvesForNight(day) {
  return Math.min(2 + day, 6);
}

/**
 * Spawn the night's wolves at the valley edge. Called once when dusk turns
 * to night; the stager calls it directly for its night scene.
 */
export function spawnNightWolves(world, player, rng, count) {
  const out = [];
  for (let i = 0; i < count; i += 1) {
    // Spawn on the far side of the player, so the threat arrives visibly.
    const angle = rng.range(0, Math.PI * 2);
    const d = rng.range(520, 720);
    let x = player.x + Math.cos(angle) * d;
    let y = player.y + Math.sin(angle) * d;
    x = Math.max(WOLF_SPAWN_EDGE, Math.min(2048 - WOLF_SPAWN_EDGE, x));
    y = Math.max(WOLF_SPAWN_EDGE, Math.min(2048 - WOLF_SPAWN_EDGE, y));
    out.push(createWolf(x, y, rng));
  }
  return out;
}

/** One simulation step for every wolf. Returns 'dead' when the player dies. */
export function stepWolves(wolves, world, player, dt, game) {
  const phase = phaseOf(world.time);
  const night = phase === 'night' || phase === 'dusk';
  for (const w of wolves) {
    if (w.hp <= 0) continue;
    if (w.flash > 0) w.flash -= dt;
    if (w.biteCooldown > 0) w.biteCooldown -= dt;
    w.bob += dt * 9;

    // Dawn sends the pack home.
    if (phase === 'dawn' || phase === 'day') {
      w.state = 'leaving';
    }

    const dPlayer = dist(w.x, w.y, player.x, player.y);
    const fire = nearestStructure(world, w.x, w.y, ['campfire', 'torch'], 240);
    const wall = nearestStructure(world, w.x, w.y, ['wall'], 40);

    if (w.state === 'leaving') {
      // Run for the nearest edge and fade out.
      const cx = 1024;
      const cy = 1024;
      const dx = w.x - cx;
      const dy = w.y - cy;
      const d = Math.hypot(dx, dy) || 1;
      w.x += (dx / d) * WOLF_SPEED * 1.4 * dt;
      w.y += (dy / d) * WOLF_SPEED * 1.4 * dt;
      if (w.x < 30 || w.y < 30 || w.x > 2018 || w.y > 2018) w.hp = 0;
      continue;
    }

    if (fire && dPlayer > 190) {
      // Firelight holds them: pace at its edge, waiting for an opening.
      const fx = fire.x;
      const fy = fire.y;
      const dFire = dist(w.x, w.y, fx, fy);
      const want = 250;
      const dx = w.x - fx;
      const dy = w.y - fy;
      const d = Math.hypot(dx, dy) || 1;
      const radial = dFire < want ? 1 : -0.4;
      const tx = (dx / d) * radial + (-dy / d) * 0.7;
      const ty = (dy / d) * radial + (dx / d) * 0.7;
      const tl = Math.hypot(tx, ty) || 1;
      w.x += (tx / tl) * WOLF_SPEED * 0.55 * dt;
      w.y += (ty / tl) * WOLF_SPEED * 0.55 * dt;
      if (!w.growled && dPlayer < 420) {
        w.growled = true;
        game.sfx('growl');
        game.showToast('Gloomfangs circle the firelight…');
      }
      continue;
    }

    if (wall && dPlayer < 320) {
      // A thornwall stops the charge: the wolf paces along it.
      const wx = wall.x;
      const wy = wall.y;
      const dx = w.x - wx;
      const dy = w.y - wy;
      const d = Math.hypot(dx, dy) || 1;
      w.x += (-dy / d) * WOLF_SPEED * 0.5 * dt;
      w.y += (dx / d) * WOLF_SPEED * 0.5 * dt;
      continue;
    }

    // The hunt: close in, then bite on a cooldown.
    const speed = night ? WOLF_NIGHT_SPEED : WOLF_SPEED;
    const dx = player.x - w.x;
    const dy = player.y - w.y;
    const d = Math.hypot(dx, dy) || 1;
    if (d > 26) {
      w.x += (dx / d) * speed * dt;
      w.y += (dy / d) * speed * dt;
    }
    if (d < 34 && w.biteCooldown <= 0 && player.hp > 0) {
      w.biteCooldown = WOLF_BITE_COOLDOWN;
      game.sfx('bite');
      if (hurtPlayer(player, WOLF_BITE, game)) return 'dead';
    }
  }
  return null;
}
