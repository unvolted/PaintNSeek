import { readFileSync, readdirSync, statSync } from 'node:fs';
import { expect, test } from 'vitest';
import DATA from '../src/data/audio.json';
import LOOPS from '../src/audio/loops.json';
import { VoiceLimiter } from '../src/audio/audio';
import { WEAPONS } from '../src/data/weapons';

const defs = DATA.sfx as Record<string, { variants: number; loop?: boolean }>;
test('every planned sound ships, and nothing else does', () => {
  const want = [...Object.entries(defs).flatMap(([n, d]) => Array.from({ length: d.variants }, (_, i) => `${n}_${i + 1}.mp3`)), ...Object.keys(DATA.music).map((m) => `music_${m}.mp3`)].sort();
  expect(readdirSync('public/audio').filter((f) => f.endsWith('.mp3')).sort()).toEqual(want);
  for (const f of want) expect(statSync('public/audio/' + f).size).toBeGreaterThan(900);
  for (const w of WEAPONS) expect(defs['w_' + w.id]).toBeDefined();
  expect(Object.keys(LOOPS).sort()).toEqual(['slide_1', ...Object.keys(DATA.music).map((m) => 'music_' + m)].sort());
});
test('voices are limited per sound and in total', () => {
  const l = new VoiceLimiter(4); let t = 0; const ask = (n: string, v: number) => l.ask(n, (t += 0.2), 60, v).ok;
  expect(ask('hit', 0.2)).toBe(true); for (let i = 0; i < 3; i++) expect(ask('coin', 0.3)).toBe(true);
  expect(ask('jump', 0.1)).toBe(false); // full, and quieter than everything that plays
  expect(ask('hurt', 0.6)).toBe(true); // louder: takes the place of the quietest
  expect(l.count).toBe(4);
  const s = new VoiceLimiter(50); let n = 0; for (let i = 0; i < 40; i++) if (s.ask('hit', i * 0.05, 60, 0.3).ok) n++; expect(n).toBe(DATA.sfx.hit.cap);
});
test('the client holds no key and .env stays out of the repository', () => {
  expect(readFileSync('.gitignore', 'utf8').split('\n')).toContain('.env');
  const walk = (d: string): string[] => readdirSync(d, { withFileTypes: true }).flatMap((f) => (f.isDirectory() ? walk(d + '/' + f.name) : /\.(ts|json|css|html)$/.test(f.name) ? [d + '/' + f.name] : []));
  for (const f of [...walk('src'), 'index.html']) expect(readFileSync(f, 'utf8'), f).not.toMatch(/ELEVENLABS|xi-api-key|\bsk_[a-z0-9]{16}/i);
});
