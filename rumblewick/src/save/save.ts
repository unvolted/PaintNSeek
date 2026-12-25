import { HEROES } from '../data/heroes';
import { MAPS, PERKS } from '../data/meta';
import { WEAPONS } from '../data/weapons';

export interface Settings { music: number; sfx: number; sensitivity: number; invertY: boolean; shake: number; flashes: boolean; numbers: boolean; quality: 'low' | 'medium' | 'high'; fov: number }
export interface SaveData {
  v: 1; cogs: number; earned: number;
  heroes: string[]; weapons: string[]; maps: string[]; perks: Record<string, number>;
  runs: number; wins: number; bestTime: number; bestKills: number; bosses: string[];
  lastHero: string; lastMap: string; settings: Settings;
}
export const KEY = 'rumblewick.save';
export const DEFAULT_SETTINGS: Settings = { music: 0.6, sfx: 0.8, sensitivity: 1, invertY: false, shake: 1, flashes: true, numbers: true, quality: 'high', fov: 68 };
export const freshSave = (): SaveData => ({
  v: 1, cogs: 0, earned: 0, heroes: HEROES.filter((h) => !h.cost).map((h) => h.id), weapons: WEAPONS.filter((w) => !w.cost).map((w) => w.id), maps: MAPS.filter((m) => !m.cost).map((m) => m.id),
  perks: {}, runs: 0, wins: 0, bestTime: 0, bestKills: 0, bosses: [], lastHero: 'maud', lastMap: 'harbor', settings: { ...DEFAULT_SETTINGS },
});

const num = (v: unknown, d: number, lo = 0, hi = 1e12) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d);
const list = (v: unknown, known: string[], base: string[]) => [...new Set([...base, ...(Array.isArray(v) ? v.filter((x): x is string => known.includes(x as string)) : [])])];

/** Repairs whatever was stored: unknown ids are dropped, bad numbers fall back to defaults. */
export function sanitize(raw: unknown): SaveData {
  const f = freshSave();
  if (!raw || typeof raw !== 'object') return f;
  const r = raw as Record<string, unknown>, s = (r.settings && typeof r.settings === 'object' ? r.settings : {}) as Record<string, unknown>, d = DEFAULT_SETTINGS, perks: Record<string, number> = {};
  for (const p of PERKS) { const n = Math.floor(num((r.perks as Record<string, unknown>)?.[p.id], 0, 0, p.ranks)); if (n) perks[p.id] = n; }
  const heroes = list(r.heroes, HEROES.map((h) => h.id), f.heroes), maps = list(r.maps, MAPS.map((m) => m.id), f.maps);
  return {
    v: 1, cogs: Math.floor(num(r.cogs, 0)), earned: Math.floor(num(r.earned, 0)), heroes, maps, weapons: list(r.weapons, WEAPONS.map((w) => w.id), f.weapons), perks,
    runs: Math.floor(num(r.runs, 0)), wins: Math.floor(num(r.wins, 0)), bestTime: num(r.bestTime, 0), bestKills: Math.floor(num(r.bestKills, 0)), bosses: list(r.bosses, ['clock', 'piano'], []),
    lastHero: heroes.includes(r.lastHero as string) ? (r.lastHero as string) : 'maud', lastMap: maps.includes(r.lastMap as string) ? (r.lastMap as string) : 'harbor',
    settings: {
      music: num(s.music, d.music, 0, 1), sfx: num(s.sfx, d.sfx, 0, 1), sensitivity: num(s.sensitivity, d.sensitivity, 0.2, 3), invertY: s.invertY === true, shake: num(s.shake, d.shake, 0, 1),
      flashes: s.flashes !== false, numbers: s.numbers !== false, quality: ['low', 'medium', 'high'].includes(s.quality as string) ? (s.quality as Settings['quality']) : d.quality, fov: num(s.fov, d.fov, 55, 95),
    },
  };
}

/** localStorage wrapper that never throws. `ok` turns false when saving is impossible. */
export class SaveStore {
  data: SaveData; ok = true; recovered = false;
  constructor(private storage: Pick<Storage, 'getItem' | 'setItem'> | null = SaveStore.find()) {
    this.data = freshSave();
    if (!storage) { this.ok = false; return; }
    let text: string | null = null;
    try { text = storage.getItem(KEY); } catch { this.ok = false; return; }
    if (!text) return;
    try { this.data = sanitize(JSON.parse(text)); }
    catch {
      this.recovered = true;
      try { storage.setItem(KEY + '.broken', text); } catch { /* the copy is only a courtesy */ }
    }
  }
  private static find(): Storage | null { try { return globalThis.localStorage ?? null; } catch { return null; } }
  write(): boolean {
    try { if (!this.storage) throw new Error('no storage'); this.storage.setItem(KEY, JSON.stringify(this.data)); this.ok = true; } catch { this.ok = false; }
    return this.ok;
  }
  reset() { const s = this.data.settings; this.data = freshSave(); this.data.settings = s; this.write(); }
}
