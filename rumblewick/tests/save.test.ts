import { expect, test } from 'vitest';
import { freshSave, KEY, sanitize, SaveStore } from '../src/save/save';
import { cogsFor, MAPS, PERKS, perkCost } from '../src/data/meta';
import { HEROES } from '../src/data/heroes';
import { WEAPONS } from '../src/data/weapons';

const box = (init: Record<string, string> = {}) => { const m = new Map(Object.entries(init)); return { m, getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) }; };
test('progress survives a reload', () => {
  const b = box(), a = new SaveStore(b); a.data.cogs = 77; a.data.heroes.push('pim'); a.data.perks.might = 2; a.data.settings.music = 0.25; a.data.bosses.push('clock'); expect(a.write()).toBe(true);
  const c = new SaveStore(b); expect(c.data).toEqual(a.data); expect(c.ok).toBe(true); expect(c.recovered).toBe(false);
});
test('a damaged save is replaced and kept as a copy', () => {
  const b = box({ [KEY]: '{"cogs": 5' }), s = new SaveStore(b); expect(s.recovered).toBe(true); expect(s.data).toEqual(freshSave()); expect(b.m.get(KEY + '.broken')).toBe('{"cogs": 5');
});
test('wrong values are repaired', () => {
  const d = sanitize({ cogs: -4, heroes: ['pim', 'nobody', 3], weapons: 'x', perks: { might: 99, ghost: 4, heart: 'a' }, lastHero: 'otto', lastMap: 'moon', settings: { music: 9, fov: 'wide', quality: 'ultra' } });
  expect(d.cogs).toBe(0); expect(d.heroes.sort()).toEqual(['maud', 'pim']); expect(d.weapons.length).toBe(4); expect(d.perks).toEqual({ might: 5 }); expect(d.lastHero).toBe('maud'); expect(d.lastMap).toBe('harbor');
  expect(d.settings).toMatchObject({ music: 1, fov: 68, quality: 'high' }); for (const x of [null, 5, 'a', []]) expect(sanitize(x).v).toBe(1);
});
test('blocked and full storage never throw', () => {
  const boom = () => { throw new Error('denied'); };
  const a = new SaveStore({ getItem: boom, setItem: boom }); expect(a.ok).toBe(false); expect(a.write()).toBe(false); expect(a.data).toEqual(freshSave());
  const full = new SaveStore({ getItem: () => null, setItem: boom }); expect(full.write()).toBe(false); expect(new SaveStore(null).ok).toBe(false);
});
test('something can be unlocked after the first few nights', () => {
  const night = cogsFor({ minutes: 4, kills: 500, level: 14, elites: 2, boss: false, firstBoss: false, endlessMinutes: 0 }), win = cogsFor({ minutes: 9, kills: 2500, level: 34, elites: 10, boss: true, firstBoss: true, endlessMinutes: 0 });
  const big = [...HEROES, ...WEAPONS, ...MAPS].map((x) => x.cost).filter(Boolean);
  expect(night).toBeGreaterThanOrEqual(Math.min(...PERKS.map((p) => p.cost))); expect(win).toBeGreaterThan(Math.min(...big));
  for (const p of PERKS) for (let r = 1; r < p.ranks; r++) expect(perkCost(p, r)).toBeGreaterThan(perkCost(p, r - 1));
});
