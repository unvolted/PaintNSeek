# Progress log

The development container has no GPU. Browser runs there use a software renderer, so the frame rates seen in it say nothing about real hardware. Simulation cost, draw calls and triangle counts are measured instead.

## Phase 1: setup, movement, camera

Tested with `tests/movement.test.ts` (8 tests) and in Chromium on the gray test map (`?map=test`).

Works: run, variable jump, coyote time, jump buffering, air control, slope slide with momentum, ramp launches, stairs, roofs, water skimming, ball-swept camera. No console errors.

Does not: no hero model yet, only a capsule.
