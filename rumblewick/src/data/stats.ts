/** Every run-time stat. Percent-style stats are sums of bonuses applied as 1 + sum. */
export interface Stats {
  maxHp: number; regen: number; armor: number;
  damage: number; attackSpeed: number; projectiles: number; area: number;
  crit: number; critDamage: number; knockback: number; duration: number;
  moveSpeed: number; jumps: number; jumpHeight: number; gravity: number;
  pickup: number; luck: number; lifeSteal: number; coinGain: number; xpGain: number;
}
export type StatKey = keyof Stats;
export type Mods = Partial<Stats>;

export const BASE_STATS: Stats = {
  maxHp: 100, regen: 0.2, armor: 0,
  damage: 1, attackSpeed: 1, projectiles: 0, area: 1,
  crit: 0.05, critDamage: 2, knockback: 1, duration: 1,
  moveSpeed: 1, jumps: 1, jumpHeight: 1, gravity: 1,
  pickup: 3.4, luck: 0, lifeSteal: 0, coinGain: 1, xpGain: 1,
};
/** Hard limits that keep the simulation sane however strong the build gets. */
export const STAT_CAPS: Mods = { attackSpeed: 6, projectiles: 12, area: 4, moveSpeed: 2.2, jumps: 8, lifeSteal: 0.6, pickup: 30, jumpHeight: 1.8 };

export const STAT_INFO: Record<StatKey, { name: string; fmt: 'pct' | 'num' | 'flat1' | 'mult' }> = {
  maxHp: { name: 'Max health', fmt: 'num' }, regen: { name: 'Health per second', fmt: 'flat1' }, armor: { name: 'Armor', fmt: 'num' },
  damage: { name: 'Damage', fmt: 'mult' }, attackSpeed: { name: 'Attack speed', fmt: 'mult' }, projectiles: { name: 'Extra projectiles', fmt: 'num' },
  area: { name: 'Area', fmt: 'mult' }, crit: { name: 'Crit chance', fmt: 'pct' }, critDamage: { name: 'Crit damage', fmt: 'mult' },
  knockback: { name: 'Knockback', fmt: 'mult' }, duration: { name: 'Duration', fmt: 'mult' }, moveSpeed: { name: 'Move speed', fmt: 'mult' },
  jumps: { name: 'Jumps', fmt: 'num' }, jumpHeight: { name: 'Jump power', fmt: 'mult' }, gravity: { name: 'Gravity', fmt: 'mult' },
  pickup: { name: 'Pickup range', fmt: 'flat1' }, luck: { name: 'Luck', fmt: 'pct' }, lifeSteal: { name: 'Life steal', fmt: 'pct' },
  coinGain: { name: 'Coin gain', fmt: 'mult' }, xpGain: { name: 'XP gain', fmt: 'mult' },
};
export function formatStat(k: StatKey, v: number): string {
  switch (STAT_INFO[k].fmt) {
    case 'pct': return Math.round(v * 100) + '%';
    case 'mult': return '×' + v.toFixed(2);
    case 'flat1': return v.toFixed(1);
    default: return String(Math.round(v));
  }
}

export const RARITIES = ['Dusty', 'Polished', 'Gilded', 'Impossible'] as const;
export type Rarity = 0 | 1 | 2 | 3;

/** Passives. `per` is the bonus for one Dusty level; better rarities multiply it. */
export interface PassiveDef { id: string; name: string; stat: StatKey; per: number; desc: string; whole?: boolean; max: number }
export const PASSIVES: PassiveDef[] = [
  { id: 'damage', name: 'Heavy Hand', stat: 'damage', per: 0.1, desc: 'Damage', max: 20 },
  { id: 'attackSpeed', name: 'Quick Winding', stat: 'attackSpeed', per: 0.08, desc: 'Attack speed', max: 20 },
  { id: 'projectiles', name: 'Spare Parts', stat: 'projectiles', per: 1, desc: 'Projectile count', whole: true, max: 4 },
  { id: 'area', name: 'Wide Margins', stat: 'area', per: 0.09, desc: 'Area', max: 15 },
  { id: 'crit', name: 'Sharp Corners', stat: 'crit', per: 0.06, desc: 'Crit chance', max: 15 },
  { id: 'moveSpeed', name: 'Oiled Heels', stat: 'moveSpeed', per: 0.06, desc: 'Move speed', max: 10 },
  { id: 'jumps', name: 'Spring Ankles', stat: 'jumps', per: 1, desc: 'Jump count', whole: true, max: 3 },
  { id: 'pickup', name: 'Long Sleeves', stat: 'pickup', per: 0.9, desc: 'Pickup range', max: 10 },
  { id: 'luck', name: 'Crooked Horseshoe', stat: 'luck', per: 0.12, desc: 'Luck', max: 10 },
  { id: 'lifeSteal', name: 'Thirsty Spoon', stat: 'lifeSteal', per: 0.03, desc: 'Chance to heal on hit', max: 10 },
];
