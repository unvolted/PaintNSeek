import { Run } from './sim/run';
import { Bot } from './sim/bot';
import { EN } from './data/enemies';
import { ITEMS, IT } from './data/items';
import { buildMap } from './world/maps';
import { testMap } from './world/testmap';
import { arenaMap } from './world/arena';
import type { Game } from './game';

/** Helpers for tools/play.mjs. Installed only with ?debug=1. */
export function install(game: Game) {
  const api = {
    game, Bot, EN, ITEMS, IT, buildMap, testMap,
    arena: (hero = 'maud', map: 'harbor' | 'greenhouse' = 'harbor') => game.begin(new Run({ def: arenaMap(), map, hero, seed: 7 })),
    test: (hero = 'maud') => game.begin(new Run({ def: testMap(), map: 'test', hero, seed: 7 })),
    map: (map: 'harbor' | 'greenhouse', seed = 1, hero = 'maud') => { game.begin(new Run({ def: buildMap(map, seed), map, hero, seed })); game.run!.spawning = false; },
    /** Fixed camera for overview pictures. Call without arguments to return to the player. */
    eye: (x?: number, y = 0, z = 0, lx = 0, ly = 0, lz = 0, fog = false) => { const rig = game.rig as unknown as { update?: unknown }; if (x === undefined) { delete rig.update; return; } rig.update = () => { const c = game.rig.cam; c.position.set(x, y, z); c.lookAt(lx, ly, lz); c.fov = 60; c.updateProjectionMatrix(); if (!fog) game.stage.scene.fog = null; }; },
    /** Advance the simulation without rendering. */
    skip: (secs: number, bossAt = 1e9) => { const r = game.run!, b = new Bot(r, bossAt); for (let i = 0; i < secs * 60 && r.state === 'play'; i++) { r.tick(b.step()); r.ev.n = 0; } return { t: r.time, lv: r.level, kills: r.kills, hp: r.hp, n: r.en.count }; },
    bot: (bossAt = 1e9) => { const b = new Bot(game.run!, bossAt); game.autopilot = () => b.step(); },
    manual: () => (game.autopilot = null),
    info: () => { const i = game.stage.renderer.info, r = game.run; return { calls: i.render.calls, tris: i.render.triangles, ms: game.loop.frameMs, enemies: r?.en.count, time: r?.time, hp: r?.hp, level: r?.level, kills: r?.kills, state: r?.state, mode: game.mode, geos: i.memory.geometries, tex: i.memory.textures }; },
  };
  (window as unknown as { __rw: typeof api }).__rw = api;
}
