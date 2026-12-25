# Progress log

The development container has no GPU. Browser runs there use a software renderer, so the frame rates seen in it say nothing about real hardware. Simulation cost, draw calls and triangle counts are measured instead.

## Phase 1: setup, movement, camera

Tested with `tests/movement.test.ts` (8 tests) and in Chromium on the gray test map (`?map=test`).

Works: run, variable jump, coyote time, jump buffering, air control, slope slide with momentum, ramp launches, stairs, roofs, water skimming, ball-swept camera. No console errors.

Does not: no hero model yet, only a capsule.

## Phase 2: core loop

Tested with `tests/combat.test.ts` (headless bot, every weapon at every level, item tricks) and in Chromium.

Works: Maud with Bee Orbit, hopping teapots, XP, level-ups with three choices, HUD, minimap, damage numbers. The simulation already holds the rules for the other weapons, items and enemies, because they share the same stores.

Does not: enemies and heroes are plain shapes until phase 4.

## Phase 3: 500 enemies

`npm run perf` and `node tools/perf-browser.mjs` on a 4-core container CPU:

| Part of a frame | Mean | 95th percentile |
|---|---|---|
| Simulation tick, 500 enemies, four strong weapons | 0.5 ms | 1.1 ms |
| Scene update (instance matrices, effects) | 0.25 ms | 0.5 ms |
| Draw submission | 1.4 ms | 1.1 ms |

Main-thread work is far below the 16.7 ms budget. The GPU side could not be measured, because this container only has a software renderer.

## Phase 4: references, art bible, models

`npm run models` builds 79 models with Blender 5.3 as a Python module. Every model was rendered from the front, side and back, and the heroes were also rendered once per clip. Fixes after inspection: Maud's lantern bars crossed her eyes, the candlestick was redesigned as a one-eyed tripod, leaf and canopy surfaces flickered, the coat lapel floated, the letter flap pointed away from the envelope.

Works: three skinned heroes with six clips each, six enemies, two jointed bosses, all pickups, projectiles, shrines, buildings and plants. `tests/assets.test.ts` checks clips, joints and triangle budgets. Seen in Chromium on the test map without console problems.

Does not: harbor town photographs could not be downloaded, so that subject was studied from text (`docs/references.md`). Buildings and plants are not placed yet.
