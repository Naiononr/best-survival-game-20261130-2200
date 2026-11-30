# Embervale — a survival game

[![make.fun](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/c/best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/Naiononr/best-survival-game-20261130-2200/rank.svg)](https://make.fun/c/best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/Naiononr/best-survival-game-20261130-2200/reward.svg)](https://make.fun/c/best-survival-game-20261130-2200)

**Gather by day. Build before dark. Survive the night.** Embervale is a
complete 2D survival game that plays offline in a desktop browser from its
own static files — no network, no build step, no libraries. It is an entry
in the [make.fun "Make the best survival game" competition](https://make.fun/c/best-survival-game-20261130-2200).

You are Wren, a ranger alone in a valley that does not want you. Chop pines
for wood, crack rock for stone, pick sunberries and mooncap mushrooms, and
gather wildflax fibre — then raise a campfire, a thornwall, a lean-to and
torches before the light goes. At night the gloomfangs come out of the
trees: they fear firelight and will not cross a thornwall, but out in the
open they hunt. Eat, stay warm, mend your wounds by the fire — and live to
see the dawn of Day 4.

## Play

Open `game/index.html` in desktop Chrome (or serve `game/` with any static
server — `node serve.ts` opens it at http://localhost:8080).

- **Move:** WASD / arrow keys, Shift to sprint (costs stamina).
- **Gather & fight:** click on a tree, rock, bush, mushroom or flax — or on
  a gloomfang — to swing your axe. A stone axe (craft with `5`) fells trees
  and cracks rock in one swing.
- **Eat:** `E` eats the best food in your satchel (roast haunch first).
- **Build:** `B` opens the build menu, `1–4` choose campfire, torch,
  thornwall or lean-to, then click the ground to place it.
- **Cook:** stand by a campfire with raw wolf meat and it roasts itself.
- **Win:** survive until the dawn of Day 4. **Lose:** health, hunger or
  warmth reaching zero.

## The valley

- **Day and night:** a 3-minute cycle — dawn, day, dusk, night. Nights are
  cold: warmth drains in the open and only fire, torchlight or a lean-to
  holds it back. Rain sometimes falls and makes you hungrier.
- **Body:** health, hunger and warmth, each readable at a glance. Eat to
  heal; a lean-to doubles the mending.
- **Crafting:** campfire (warmth, light, cooking, keeps wolves at bay),
  torch (a small light), thornwall (wolves will not cross it), lean-to
  (shelter and rest), stone axe (one-swing gathering).
- **Threat:** gloomfangs spawn at the valley's edge each night, circle your
  firelight, pace your walls, and bite when they can reach you. Slay one
  for wolf meat and a pelt; roast the meat by the fire.
- **Sound:** every effect is synthesized with the Web Audio API — chops,
  pickups, growls, the fire's crackle, birds by day and crickets by night.
  No audio files.

## How it is built

- `game/src/world.js` — the valley: seeded terrain, pond and path, the
  things that grow and lie in it, the day clock and the weather.
- `game/src/player.js` — the ranger: movement, the body (health, hunger,
  warmth, stamina), the satchel, gathering, eating, cooking and building.
- `game/src/wolves.js` — the gloomfangs: night spawning, the hunt, the fear
  of firelight, the wall they will not cross.
- `game/src/render.js` — canvas drawing: terrain painted once, trees, rocks
  and buildings, the ranger and the wolves, night lighting with holes cut
  at every fire, and the HUD.
- `game/src/shots.js` — the staged screenshot scenes: each one sets the
  valley to a real moment of play from a fixed seed, so the screenshots are
  renders of the game itself.
- `game/src/audio.js` — every sound synthesized with the Web Audio API.
- `game/src/input.js` — keyboard and mouse, with edge-triggered keys so a
  quick tap is never lost between frames.
- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to
  `/output` and writes `dossier.json` with the vendored make.fun library.

## Screenshots

The four screenshots under `screenshots/` are real renders of the game's own
code, staged by `game/src/shots.js` (`?shot=dawn|gather|night|build`):

1. `1-dawn.jpg` — the cover: morning light, the ranger by a fresh campfire.
2. `2-gather.jpg` — midday: chopping a pine by the pond, satchel filling.
3. `3-night.jpg` — night: the campfire burning, gloomfangs at the fire's edge.
4. `4-build.jpg` — dusk: a finished camp — fire, thornwall, lean-to, torch —
   as the first wolf of the night pads in.

## License

MIT — see [LICENSE](LICENSE).
