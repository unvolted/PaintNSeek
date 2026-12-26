import RAPIER from '@dimforge/rapier3d-compat';
import { beforeAll, expect, test } from 'vitest';
import { Run } from '../src/sim/run';
import { Bot } from '../src/sim/bot';
import { noIntent } from '../src/sim/player';
import { EN } from '../src/data/enemies';
import { WEAPONS } from '../src/data/weapons';
import { ITEMS, IT } from '../src/data/items';
import { testMap } from '../src/world/testmap';
import { E } from '../src/sim/events';
import type { WeaponId } from '../src/data/weapons';

beforeAll(() => RAPIER.init());
const make = (hero = 'maud') => new Run({ def: testMap(), map: 'test', hero, seed: 7 });
const quiet = (hero?: string) => { const r = make(hero); r.spawning = false; r.weapons.length = 0; return r; };
const run = (r: Run, secs: number, it = {}) => { for (let i = 0; i < secs * 60; i++) { if (r.choices) r.choose(0); r.tick({ ...noIntent(), ...it }); } };

test('a bot survives the first two minutes, levels up and collects', () => {
  const r = make(), b = new Bot(r);
  for (let i = 0; i < 120 * 60 && r.state === 'play'; i++) { r.tick(b.step()); r.ev.n = 0; }
  expect(r.state).toBe('play');
  expect(r.level).toBeGreaterThan(5);
  expect(r.kills).toBeGreaterThan(50);
  expect(r.coins).toBeGreaterThan(5);
});

test.each(WEAPONS.map((w) => w.id))('weapon %s kills a crowd at every level', (id: WeaponId) => {
  const r = quiet(); r.god = true;
  r.addWeapon(id);
  for (let l = 1; l <= WEAPONS[0].levels.length + 2; l++) {
    const k = r.kills;
    for (let i = 0; i < 25; i++) { const a = i / 4; r.en.spawn(r, EN.teapot, r.player.x + Math.sin(a) * 6, r.player.y, r.player.z + Math.cos(a) * 6); }
    const x = r.player.x; // soap needs movement
    for (let i = 0; i < 6 * 60; i++) { if (r.choices) { r.choices = null; r.pending = 0; } r.tick({ ...noIntent(), x: i % 80 < 40 ? 0.6 : -0.6 }); }
    expect(Math.abs(r.player.x - x)).toBeLessThan(30);
    expect(r.kills - k).toBeGreaterThan(8);
    r.addWeapon(id);
  }
  expect(r.weapons[0].dealt).toBeGreaterThan(0);
});

const count = (r: Run, t: E) => { let n = 0; r.ev.drain((k) => { if (k === t) n++; }); return n; };
test('Lead Boots: further falls make bigger blasts', () => {
  const dmg = (h: number) => {
    const r = quiet(); r.god = true; r.giveItem(IT.boots);
    const e = r.en.spawn(r, EN.wardrobe, 2, 0, 0); r.en.speed[e] = 0;
    r.player.teleport(0, h, 0); r.tick(noIntent());
    const hp = r.en.hp[e]; run(r, 1.5); return hp - r.en.hp[e];
  };
  expect(dmg(1.2)).toBe(0);
  const a = dmg(4), b = dmg(9);
  expect(a).toBeGreaterThan(10); expect(b).toBeGreaterThan(a * 1.7);
});
test('Second Midnight refuses death once', () => {
  const r = quiet(); r.giveItem(IT.midnight); run(r, 0.1);
  r.hurt(9999, 0, 0); expect(r.state).toBe('play'); expect(r.hp).toBeGreaterThan(0);
  run(r, 3); r.hurt(9999, 0, 0); expect(r.state).toBe('dead');
});
test('Cracked Hourglass slows enemies after a hit', () => {
  const r = quiet(); r.giveItem(IT.hourglass); run(r, 0.1); r.hurt(5, 0, 0); run(r, 0.1);
  expect(r.enemyTime).toBeLessThan(0.5); run(r, 3); expect(r.enemyTime).toBe(1);
});
test('Buttered Soles, Static Socks and Jam Jar deal damage without weapons', () => {
  for (const [id, it] of [['soles', { slide: true }], ['socks', {}], ['jam', {}]] as const) {
    const r = quiet(); r.god = true; for (let i = 0; i < 9; i++) r.giveItem(IT[id]);
    for (let i = 0; i < 40; i++) r.en.spawn(r, EN.teapot, -5 - (i % 5), 0, -6 + i * 0.3);
    if (id === 'jam') { r.addWeapon('bees'); }
    for (let i = 0; i < 300; i++) { r.choices = null; r.pending = 0; r.tick({ ...noIntent(), x: i % 60 < 40 ? -1 : 1, ...it }); }
    expect(r.itemDamage, id).toBeGreaterThan(20);
  }
});
test('Pocket Moon lowers gravity, Moth-Eaten Cape glides, Bottomless Purse scales with coins', () => {
  const air = (id?: string) => { const r = quiet(); if (id) r.giveItem(IT[id]); run(r, 0.2); r.player.teleport(0, 10, 0); let n = 0; run(r, 0.05); while (!r.player.grounded && n++ < 900) r.tick({ ...noIntent(), jump: n > 5 }); return n; };
  expect(air('moon')).toBeGreaterThan(air() * 1.1);
  expect(air('cape')).toBeGreaterThan(air() * 1.8);
  const r = quiet(); r.giveItem(IT.purse); run(r, 0.05); const p = r.power; r.coins = 300; run(r, 0.05); expect(r.power).toBeCloseTo(p * 1.3, 2);
});
test('Twin Postmark and Runaway Metronome add extra attacks', () => {
  const fires = (id?: string) => { const r = quiet(); r.god = true; r.addWeapon('foghorn'); r.addWeapon('kite'); if (id) for (let i = 0; i < 3; i++) r.giveItem(IT[id]); const e = r.en.spawn(r, EN.wardrobe, 4, 0, 0); r.en.hp[e] = 1e9; r.en.speed[e] = 0; r.en.timer[e] = 1e9; r.ev.n = 0; let n = 0; for (let i = 0; i < 1200; i++) { r.en.x[e] = 4; r.en.z[e] = 0; r.en.kx[e] = r.en.kz[e] = 0; r.tick(noIntent()); n += count(r, E.Fire); } return n; };
  const base = fires(); expect(fires('postmark')).toBeGreaterThan(base * 1.2); expect(fires('metronome')).toBeGreaterThan(base * 1.1);
});
test('Hungry Teacup grows with kills', () => {
  const r = quiet(); r.giveItem(IT.teacup); const hp = r.stats.maxHp; r.kills = 399; const e = r.en.spawn(r, EN.teapot, 3, 0, 0); r.tick(noIntent()); r.hit(e, 1e6, 4, 1, 0, 0);
  expect(r.stats.maxHp).toBe(hp + 20);
});
test('item list: 25 items, 4 rarities, at least 8 tricks', () => {
  expect(ITEMS.length).toBe(25); expect(new Set(ITEMS.map((i) => i.rarity)).size).toBe(4);
  expect(ITEMS.filter((i) => i.trick).length).toBeGreaterThanOrEqual(8); expect(new Set(ITEMS.map((i) => i.id)).size).toBe(25);
});
test('wardrobes release slippers, candlesticks shoot, umbrellas fly', () => {
  const r = quiet(); r.god = true;
  r.en.spawn(r, EN.wardrobe, 12, 0, 0); r.en.spawn(r, EN.candlestick, -9, 0, 0); const u = r.en.spawn(r, EN.umbrella, 0, 5, 15);
  let foes = 0, minY = 99; for (let i = 0; i < 600; i++) { r.tick(noIntent()); foes = Math.max(foes, r.foes.n); minY = Math.min(minY, r.en.y[u]); }
  expect(r.en.count).toBeGreaterThan(5); expect(foes).toBeGreaterThan(0); expect(minY).toBeGreaterThan(0.2);
});
test('enemies climb onto roofs to reach the player', () => {
  const r = quiet(); r.god = true; r.player.teleport(0, 4.1, 22);
  const e = r.en.spawn(r, EN.teapot, -14, 0, 22); run(r, 8);
  expect(r.en.y[e]).toBeGreaterThan(3.5);
});
