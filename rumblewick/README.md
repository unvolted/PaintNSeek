# Rumblewick

A 3D survivor roguelike for desktop browsers. At midnight the household objects of a crooked harbor town come alive. Survive, grow absurdly strong, and break the Great Clock before dawn.

## Play

```bash
npm install
npm run dev
```

Open http://localhost:5173 and click the page once so the browser allows sound. `npm run build` writes a static site to `dist/`.

| Input | Action |
|---|---|
| W A S D, mouse | Move, look |
| Space | Jump. Jumping out of a slide keeps its speed |
| Shift | Slide. Slopes make it faster |
| E | Open chests, use shrines, wake the boss |
| 1 2 3, R | Choose an upgrade, reroll |
| Esc | Pause |

Weapons fire on their own. A night lasts ten minutes. Beat the boss at the gate (red square on the map) before it ends, or the waves never stop. Cogs from every night buy heroes, weapons, a second map and permanent perks.

## Content

Three heroes, eight weapons with eight designed levels each, ten passives, 25 items in four rarities, six enemy types with elite versions, two bosses, five shrines, and two maps that are generated from a seed and checked for reachability.

## Work on it

`CLAUDE.md` lists the commands and rules, `PLAN.md` the architecture, `docs/progress.md` what was tested in each phase. Models are built by the Blender scripts in `art-source/`. Audio is currently synthesized by `tools/audio/synth.py`; `docs/audio-plan.md` describes the planned ElevenLabs version and its cost.
