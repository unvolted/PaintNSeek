// Headless bot runs: npm run balance [-- runs=8 boss=480 skill=1 maps=harbor,greenhouse heroes=maud,otto,pim meta=0 fresh=0]
import RAPIER from '@dimforge/rapier3d-compat';
import { Run } from '../src/sim/run';
import { Bot } from '../src/sim/bot';
import { buildMap } from '../src/world/maps';
import { PERKS, cogsFor, type MapId } from '../src/data/meta';
import type { Mods } from '../src/data/stats';
import { WEAPONS } from '../src/data/weapons';

const arg = (k: string, d: string) => process.argv.find((a) => a.startsWith(k + '='))?.slice(k.length + 1) ?? d;
const runs = +arg('runs', '4'), bossAt = +arg('boss', '480'), skill = +arg('skill', '1'), meta = +arg('meta', '0'), fresh = arg('fresh', '0') === '1', until = +arg('until', '900');
await RAPIER.init();
const mods: Mods = {}; if (meta) for (const p of PERKS) if (p.stat) mods[p.stat] = p.per * Math.round(p.ranks * meta);
const dps: Record<string, [number, number]> = {};
for (const map of arg('maps', 'harbor,greenhouse').split(',') as MapId[]) for (const hero of arg('heroes', 'maud,otto,pim').split(',')) {
  const out: string[] = []; let wins = 0, cogs = 0;
  for (let k = 0; k < runs; k++) {
    const seed = +arg('seed', '1000') + k * 37, r = new Run({ def: buildMap(map, seed), map, hero, seed, meta: mods, weapons: WEAPONS.filter((w) => !fresh || !w.cost).map((w) => w.id) }), b = new Bot(r, bossAt, skill), marks: string[] = []; let bossT = 0, next = 120;
    while ((r.state === 'play' || r.over < 0.1) && r.time < until) { r.tick(b.step()); r.ev.n = 0; if (r.boss) bossT += 1 / 60; if (r.time >= next) { marks.push(`${next / 60}m L${r.level} hp${Math.round(r.hp)} n${r.en.count}`); next += 120; } }
    const win = r.state === 'won' || r.bossKilled; if (win) wins++;
    const c = cogsFor({ minutes: r.time / 60, kills: r.kills, level: r.level, elites: r.eliteKills, boss: win, firstBoss: false, endlessMinutes: r.endlessTime / 60 }); cogs += c;
    for (const w of r.weapons) { const d = (dps[w.def.id] ??= [0, 0]); d[0] += w.dealt / r.time; d[1]++; }
    out.push(`  ${win ? 'WIN ' : r.state === 'dead' ? 'dead' : 'time'} ${(r.time / 60).toFixed(1)}m L${r.level} kills ${r.kills} chests ${r.chestsOpened} items ${r.items.reduce((a, n) => a + n, 0)} boss ${bossT.toFixed(0)}s cogs ${c} | ${marks.join(' | ')}`);
    r.dispose();
  }
  console.log(`${map} ${hero}: ${wins}/${runs} wins, ${(cogs / runs).toFixed(0)} cogs per run\n${out.join('\n')}`);
}
console.log('damage per second by weapon', Object.entries(dps).map(([k, [a, n]]) => `${k} ${(a / n).toFixed(0)} (${n})`).join(', '));
