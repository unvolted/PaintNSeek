# RUMBLEWICK

3D survivor roguelike. TypeScript, Vite, Three.js, Rapier. Lives in `rumblewick/`; the rest of the repository is a separate game (PaintNSeek) and must not be changed from here.

## Commands

```
npm run dev        # dev server on :5173
npm run build      # type check + production build
npm test           # vitest: simulation, map reachability, data checks
npm run balance    # headless bot runs, prints win rate and power curve
npm run perf       # simulation cost with 500 enemies
npm run models     # rebuild every GLB, .blend and review render (BPY_PYTHON=python with the bpy module)
npm run audio:synth     # rebuild the built-in synthesized audio (free)
python3 tools/audio/plan.py   # rewrite docs/audio-plan.md from src/data/audio.json
node tools/play.mjs     # drive the built game in Chromium, save screenshots, fail on console errors
```

`?debug=1` exposes `window.__rw` (game, run, helpers), used by `tools/play.mjs`.

## Rules

- All balance numbers go in `src/data`. Simulation code reads them.
- `src/sim`, `src/world` and `src/data` never import Three.js or touch the DOM.
- Randomness in the simulation goes through `Rng`. `Math.random` is only for cosmetic effects.
- No allocation per enemy per tick. Use the typed arrays and pools.
- A new solid type needs both a Rapier collider and a `column()` function in `src/world/solids.ts`.
- Names, models, icons and audio must be original. References are studied, never copied (`docs/references.md`).
- Style, palette and triangle budgets: `docs/art-bible.md`. The build script fails when a model exceeds its budget.
- Never commit `.env` or place an API key in client code. Audio is generated ahead of time and shipped as files.
- Paid generation (ElevenLabs) needs the owner's approval first.
