// Embervale — entry point. Wires the canvas, the input and the loop, owns
// the game object the other modules read, and runs the staged screenshot
// scenes when the page opens with ?shot=<name>.
import { createWorld, stepWorld, phaseOf, nearestStructure } from './world.js';
import { createPlayer, stepPlayer, eat, tryBuild, tryCraftAxe, aimTarget } from './player.js';
import { stepWolves, spawnNightWolves, wolvesForNight } from './wolves.js';
import { createInput, pressed, endFrame } from './input.js';
import { drawGame } from './render.js';
import { playSfx, playAmbience, setFireLevel } from './audio.js';
import { stageShot } from './shots.js';
import { makeRng } from './random.js';
import { VIEW_W, WORLD_PX, RECIPES } from './config.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seedParam = Number(params.get('seed') ?? '20261130') || 20261130;

const input = createInput(canvas);

const game = {
  world: createWorld(seedParam),
  player: null,
  wolves: [],
  particles: [],
  screen: 'title',
  started: false,
  buildMode: false,
  buildChoice: 'campfire',
  toast: null,
  toastTimer: 0,
  aimLabel: null,
  time: 0,
  input,
  worldRng: makeRng(seedParam + 31),
  sfx(name) {
    playSfx(name);
  },
  showToast(msg) {
    game.toast = msg;
    game.toastTimer = 4;
  },
  spawnParticles(x, y, n, color) {
    for (let i = 0; i < n; i += 1) {
      const a = Math.random() * Math.PI * 2;
      const sp = 40 + Math.random() * 90;
      game.particles.push({
        x,
        y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - 30,
        life: 0.5 + Math.random() * 0.4,
        maxLife: 0.9,
        color,
        size: 3 + Math.random() * 3,
      });
    }
  },
  /** A fresh resource of the same kind, elsewhere in the valley. */
  spawnReplacement(kind, rng) {
    for (let tries = 0; tries < 40; tries += 1) {
      const x = rng.range(80, WORLD_PX - 80);
      const y = rng.range(80, WORLD_PX - 80);
      if (game.world.isWaterTile(Math.floor(x / 32), Math.floor(y / 32))) continue;
      let crowded = false;
      for (const r of game.world.resources) {
        if (Math.hypot(x - r.x, y - r.y) < 50) {
          crowded = true;
          break;
        }
      }
      if (crowded) continue;
      return {
        kind,
        x,
        y,
        hp: kind === 'mushroom' || kind === 'flax' ? 1 : 3,
        maxHp: 1,
        radius: 14,
        variant: rng.int(0, 2),
        sway: rng.range(0, Math.PI * 2),
        berries: 0,
        regrow: 0,
        shake: 0,
        dead: false,
      };
    }
    return null;
  },
};
game.player = createPlayer(game.world);

let lastPhase = phaseOf(game.world.time);
let ambienceTimer = 6;
let nightSpawned = false;

function resetGame() {
  game.world = createWorld(seedParam);
  game.player = createPlayer(game.world);
  game.wolves = [];
  game.particles = [];
  game.screen = 'title';
  game.started = false;
  game.buildMode = false;
  game.buildChoice = 'campfire';
  game.toast = null;
  game.toastTimer = 0;
  lastPhase = phaseOf(game.world.time);
  nightSpawned = false;
}

/** The logical view: 1280 wide, as tall as the window's aspect allows. */
function viewSize() {
  const w = canvas.clientWidth || window.innerWidth;
  const h = canvas.clientHeight || window.innerHeight;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  const scale = (w / VIEW_W) * dpr;
  return { w: canvas.width / scale, h: canvas.height / scale, scale };
}

function resize() {
  const view = viewSize();
  ctx.setTransform(view.scale, 0, 0, view.scale, 0, 0);
  return view;
}

let view = resize();
window.addEventListener('resize', () => {
  view = resize();
});

function updateMouseWorld() {
  const scale = view.scale;
  const rect = canvas.getBoundingClientRect();
  const mx = (input.mouseX / rect.width) * canvas.width / scale;
  const my = (input.mouseY / rect.height) * canvas.height / scale;
  // Camera offset: the world is drawn translated so the player is centred.
  const camX = Math.max(view.w / 2, Math.min(2048 - view.w / 2, game.player.x));
  const camY = Math.max(view.h / 2, Math.min(2048 - view.h / 2, game.player.y));
  input.mouseWorld.x = mx - (view.w / 2 - camX);
  input.mouseWorld.y = my - (view.h / 2 - camY);
}

function step(dt) {
  game.time += dt;
  const { world, player } = game;

  if (game.screen === 'title') {
    // The valley idles behind the title: the clock runs, nothing hunts.
    stepWorld(world, dt);
    if (input.clicked) {
      game.screen = 'play';
      game.started = true;
      playSfx('dawn');
      input.clicked = false;
    }
    return;
  }
  if (game.screen === 'over' || game.screen === 'won') {
    stepWorld(world, dt * 0.25);
    if (pressed(input, 'KeyR') || input.clicked) {
      resetGame();
      input.clicked = false;
    }
    return;
  }

  // --- play ---
  updateMouseWorld();

  // Build menu keys.
  if (pressed(input, 'KeyB')) {
    game.buildMode = !game.buildMode;
    if (game.buildMode) game.buildChoice = 'campfire';
  }
  if (game.buildMode) {
    for (const [id, r] of Object.entries(RECIPES)) {
      if (pressed(input, `Digit${r.key}`)) game.buildChoice = id;
    }
    if (pressed(input, 'Escape') || pressed(input, 'KeyQ')) game.buildMode = false;
  }
  if (pressed(input, 'KeyE')) {
    const order = ['cooked', 'berry', 'mushroom', 'meat'];
    for (const kind of order) {
      if ((player.inv[kind] ?? 0) > 0) {
        const line = eat(player, kind, game);
        if (line) game.showToast(line);
        break;
      }
    }
  }
  if (pressed(input, 'Digit5')) {
    const line = tryCraftAxe(player, game);
    game.showToast(line);
  }
  if (pressed(input, 'KeyR')) resetGame();

  // A click while building places the chosen building.
  if (game.buildMode && input.clicked) {
    const line = tryBuild(player, world, game, game.buildChoice, input.mouseWorld.x, input.mouseWorld.y);
    game.showToast(line);
    input.clicked = false;
  } else if (input.clicked) {
    input.clicked = false;
  }

  // Aim label: what the axe would hit.
  if (player.swing <= 0) {
    game.aimLabel = aimLabelFor();
  }

  stepWorld(world, dt);

  // Nightfall spawns the pack; dawn sends it home.
  const phase = phaseOf(world.time);
  if (phase !== lastPhase) {
    if (phase === 'night' && !nightSpawned) {
      nightSpawned = true;
      const pack = spawnNightWolves(world, player, game.worldRng, wolvesForNight(world.day));
      game.wolves.push(...pack);
      playSfx('night');
      game.showToast(`Night ${world.day} — the gloomfangs are out`);
    }
    if (phase === 'dawn') {
      nightSpawned = false;
      playSfx('dawn');
      if (world.day >= 4) {
        game.screen = 'won';
        playSfx('win');
      } else {
        game.showToast(`Dawn of Day ${world.day} — you made it through the night`);
      }
    }
    lastPhase = phase;
  }

  const fate = stepPlayer(player, world, input, dt, game);
  if (fate === 'dead') {
    game.screen = 'over';
    playSfx('lose');
    setFireLevel(0);
    return;
  }
  if (fate === 'won') {
    game.screen = 'won';
    playSfx('win');
    return;
  }

  const wolfFate = stepWolves(game.wolves, world, player, dt, game);
  if (wolfFate === 'dead') {
    game.screen = 'over';
    playSfx('lose');
    setFireLevel(0);
    return;
  }
  game.wolves = game.wolves.filter((w) => w.hp > 0);

  // Particles.
  for (const p of game.particles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 160 * dt;
    p.life -= dt;
  }
  game.particles = game.particles.filter((p) => p.life > 0);

  // Fire crackle near a campfire; ambience on a slow timer.
  const fire = nearestStructure(world, player.x, player.y, ['campfire'], 420);
  setFireLevel(fire ? Math.max(0, 1 - Math.hypot(player.x - fire.x, player.y - fire.y) / 420) : 0);
  ambienceTimer -= dt;
  if (ambienceTimer <= 0) {
    ambienceTimer = 5 + Math.random() * 7;
    playAmbience(phase === 'night');
  }

  if (game.toastTimer > 0) game.toastTimer -= dt;
}

// Aim label helper, kept small so the step stays readable.
function aimLabelFor() {
  const t = aimTarget(game.player, game.world, game.wolves, input.mouseWorld);
  if (!t) return null;
  if (t.type === 'wolf') return 'Gloomfang — click to strike';
  const names = { tree: 'pine', rock: 'rock', bush: 'sunberry bush', mushroom: 'mooncap', flax: 'wildflax' };
  const verbs = { tree: 'Chop', rock: 'Mine', bush: 'Pick', mushroom: 'Pick', flax: 'Gather' };
  const kind = t.resource.kind;
  return `${verbs[kind]} ${names[kind]} — click`;
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  try {
    step(dt);
  } catch (err) {
    // One bad frame must never freeze the game: log it and keep playing.
    console.error('Embervale step error:', err);
  }
  endFrame(input);
  drawGame(ctx, game, view);
  requestAnimationFrame(frame);
}

// Staged screenshot mode: build the scene, draw one frame, flag readiness.
if (shotName) {
  stageShot(shotName, game);
  view = resize();
  drawGame(ctx, game, view);
  window.__shotReady = true;
  window.__game = game;
} else {
  window.__game = game;
  requestAnimationFrame(frame);
}
