import { CHOICE, RUN } from '../data/run';
import { PASSIVES, STAT_INFO, type Rarity } from '../data/stats';
import { WEAPONS, weaponById, type WeaponId } from '../data/weapons';
import type { Run } from './run';

export type Choice =
  | { kind: 'weapon'; id: WeaponId; rarity: Rarity; level: number; title: string; text: string }
  | { kind: 'passive'; id: string; rarity: Rarity; level: number; title: string; text: string }
  | { kind: 'coins' | 'heal'; id: string; rarity: Rarity; level: number; title: string; text: string };

export function rollRarity(run: Run, base: readonly number[], perLuck: readonly number[]): Rarity {
  const l = run.stats.luck;
  return run.rng.weighted(base.map((b, i) => Math.max(0.5, b + perLuck[i] * l))) as Rarity;
}

export function passiveAmount(id: string, rarity: Rarity): number {
  const p = PASSIVES.find((x) => x.id === id)!;
  // Whole-number stats cannot grow by fractions, so only the top rarity gives more.
  return p.whole ? (rarity === 3 ? 2 : 1) : p.per * CHOICE.passiveMult[rarity];
}
export function passiveText(id: string, rarity: Rarity): string {
  const p = PASSIVES.find((x) => x.id === id)!, a = passiveAmount(id, rarity);
  if (p.whole) return `+${a} ${p.desc.toLowerCase()}`;
  if (p.stat === 'pickup') return `+${a.toFixed(1)} m ${p.desc.toLowerCase()}`;
  return `+${Math.round(a * 100)}% ${p.desc.toLowerCase()}`;
}
export function weaponUpgradeText(id: WeaponId, next: number): string {
  const w = weaponById(id);
  return next <= w.levels.length + 1 ? w.levels[next - 2].text : `Overwound: ${Math.round(CHOICE.overwind * 100)}% more base damage`;
}

/** Three distinct choices. Always returns three. */
export function rollChoices(run: Run): Choice[] {
  const pool: { c: Choice; w: number }[] = [];
  const have = new Map(run.weapons.map((w) => [w.def.id, w]));
  for (const w of WEAPONS) {
    const own = have.get(w.id), rarity = rollRarity(run, CHOICE.rarity, CHOICE.rarityLuck);
    if (own) {
      if (own.level < RUN.weaponLevelCap)
        pool.push({ w: CHOICE.weightOwnedWeapon * (own.level > w.levels.length ? 0.55 : 1), c: { kind: 'weapon', id: w.id, rarity, level: own.level + 1, title: w.name, text: weaponUpgradeText(w.id, own.level + 1) } });
    } else if (run.weapons.length < RUN.weaponSlots && run.unlockedWeapons.has(w.id))
      pool.push({ w: CHOICE.weightNewWeapon, c: { kind: 'weapon', id: w.id, rarity: 0, level: 1, title: w.name, text: w.desc } });
  }
  for (const p of PASSIVES) {
    const lv = run.passives.get(p.id)?.level ?? 0;
    if (lv >= p.max || (!lv && run.passives.size >= RUN.passiveSlots)) continue;
    const rarity = rollRarity(run, CHOICE.rarity, CHOICE.rarityLuck);
    pool.push({ w: CHOICE.weightPassive * (p.whole ? 0.6 : 1), c: { kind: 'passive', id: p.id, rarity, level: lv + 1, title: p.name, text: passiveText(p.id, rarity) } });
  }
  const out: Choice[] = [];
  while (out.length < 3 && pool.length) out.push(pool.splice(run.rng.weighted(pool.map((x) => x.w)), 1)[0].c);
  if (out.length < 3) out.push({ kind: 'coins', id: 'coins', rarity: 1, level: 0, title: 'Loose Change', text: '+40 coins' });
  if (out.length < 3) out.push({ kind: 'heal', id: 'heal', rarity: 1, level: 0, title: 'Strong Tea', text: 'Restore half your health' });
  while (out.length < 3) out.push({ kind: 'coins', id: 'coins2', rarity: 0, level: 0, title: 'Lost Penny', text: '+15 coins' });
  return out;
}
export const statName = (id: string) => STAT_INFO[PASSIVES.find((p) => p.id === id)!.stat].name;
