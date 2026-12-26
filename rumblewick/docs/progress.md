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

## Phase 5: weapons, passives, items, enemies, bosses

`tests/bosses.test.ts` checks that both bosses use their whole move set, that no hit area appears with less than 0.3 s of warning, that they stay inside the arena, that a strong build defeats them, and that the end of the night removes them. `tests/combat.test.ts` covers all eight weapons at every level and the items that change play.

Works: all weapons, both bosses and all elites were also looked at in Chromium on a bare arena. Fixed on the way: starting a run while another was open leaked the old one, and leaving pointer lock from inside the game was mistaken for a pause request.

Does not: health and damage values are first guesses until phase 9.

## Phase 6: maps, chests, shrines, gate, timer

Both maps are generated from a seed. `src/world/reach.ts` builds a walk graph of every standing place and keeps only spots with a round trip between start, objective and boss gate. A layout that fails is replaced by the next variation.

Checked: `tests/maps.test.ts` (24 seeds per map, plaza flat and empty, same seed gives same level), `tests/walk.test.ts` (the real hero with real collision walks and jumps to every chest, shrine and gate on six seeds), `tests/game.test.ts` (a bot wins on both maps; without a boss kill the night turns endless and kills).

Fixed on the way: heroes could be wedged between a roof ramp and the house wall; thin parapets were invisible to the walk check; the canvas went blank for one frame whenever the resolution adapted.

Does not: a mortal bot rarely survives past minute five. That is a balance matter for phase 9.

## Phase 7: audio

`src/data/audio.json` lists 39 effects and 5 music tracks with prompts, volumes and limits. `docs/audio-plan.md` is written from it and gives the ElevenLabs cost. `npm run audio:synth` builds all 84 files offline from oscillators and noise.

Works: effects with three variations and pitch jitter, XP notes that rise with the pickup streak, a slide loop that follows speed, panning and distance, a limit of 26 voices, separate music and effects volume, music for the menu, both maps, the boss and the endless night. Checked in Chromium by reading the mixer state through a whole run: every file loaded, every track switched, no console problems.

Does not: the shipped audio is synthesized, not recorded or generated with ElevenLabs. Levels and spectra were measured, but nobody has listened to the mix.

## Phase 8: interface, unlocks, saving

Works: main menu, hero and map choice, upgrade cards, pause with full statistics, results, workshop, settings. Every screen was viewed in Chromium. The map cards show pictures taken from the game (`tools/cards.mjs`). `tests/save.test.ts` covers damaged, blocked and full storage. In the browser, purchases and settings survived a reload, a damaged save produced a notice and a fresh start, and the game stayed playable with storage blocked.

Fixed on the way: item notices covered the settings panel, and the reroll icon was too dark.

Does not: the game needs a keyboard and mouse. Touch and gamepads are not supported.

## Phase 9: balance, fixes, polish

Balance: the first four minutes are easier, the starting weapons hit harder, bosses last longer. With starting weapons and no perks, a bot that can die wins 6 of 24 nights (four per hero and map, seed 5000). Before tuning it won none.

`node tools/play.mjs` meets the game like a new player: real clicks and keys for the menus, movement, an upgrade, pause and settings, then bot-played nights with workshop purchases until a boss falls, an unlock, a reload and a new night. It passes without console problems. A bot run (hero set invulnerable) also beat the piano in the greenhouse in Chromium.

500 enemies, main-thread mean per call in Chromium: simulation tick 0.6 to 0.7 ms, scene update 0.4 ms, draw submission 3 to 5 ms, about 50 draw calls and 210,000 to 400,000 triangles.

Fixed on the way: enemies, particles and damage numbers near the lens covered the view. They now dissolve or shrink.

Does not: this machine has no graphics card, so 60 fps on a laptop has not been measured. Balance comes from a bot, not from human players. The owner decided to keep the synthesized audio, so no ElevenLabs audio was generated.
