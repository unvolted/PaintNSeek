# RUMBLEWICK plan

A 3D survivor roguelike for desktop browsers. At midnight the household objects of a crooked harbor town wake up and swarm the streets. The player survives, grows strong, and breaks the Great Clock before dawn.

## Architecture

| Layer | Folder | Rule |
|---|---|---|
| Data | `src/data` | Every balance value lives here. No logic. |
| Simulation | `src/sim`, `src/world` | Runs at a fixed 60 Hz. Never imports Three.js or the DOM, so it also runs in Node for tests and balance bots. |
| Rendering | `src/render` | Reads simulation state, interpolates, never writes to it. |
| UI | `src/ui` | DOM overlay. Sends commands to the game shell. |
| Shell | `src/game.ts`, `src/main.ts` | State machine: menu, select, run, results. |

Main decisions:

- **Enemies, projectiles and pickups are typed arrays**, drawn with one `InstancedMesh` per kind. A spatial hash is rebuilt every tick with a counting sort.
- **The world is a list of analytic solids** (terrain, boxes, wedges, gables, cylinders). Each solid builds a Rapier collider for the player and rasterizes into a column-span grid. Enemies, spawn logic, the minimap and the reachability check all read that grid, so they cannot disagree with the collision world.
- **Enemies climb.** If a wall is in the way they scale it. No path finding is needed and rooftops are never a safe camping place.
- **The player** uses a Rapier kinematic character controller with a velocity model written for this game.
- **Models** are flat-colored Blender meshes built by script. The loader bakes material colors into vertex colors, so each model is one draw call.
- **Shadows**: one static shadow map for the world, drawn once per run. Moving things use blob shadows.
- **Boss fights** happen in a flat plaza closed by a ring of fog, so that ground telegraphs are always readable.

## Phases

1. Setup, movement and camera in a gray test map
2. One hero, one weapon, one enemy, XP and upgrades
3. Performance test with 500 enemies
4. Reference research, art bible and Blender models
5. All weapons, passives, items, enemies and bosses
6. Both maps, chests, shrines, boss gate and timer
7. Audio
8. UI, unlocks and saving
9. Balance, bug fixing and polish

`docs/progress.md` records what was tested after each phase, what works and what does not.

## Decisions that need the owner

- ElevenLabs generation costs credits. `docs/audio-plan.md` lists every sound and its cost. Nothing is generated before approval.
