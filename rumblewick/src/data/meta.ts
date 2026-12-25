import type { StatKey } from './stats';

/** Permanent progress. Cogs are earned in every run and spent in the workshop. */
export const EARN = { perMinute: 5, per100Kills: 4, perLevel: 1, perElite: 2, boss: 90, endlessPerMinute: 12, firstBoss: 100 };
export function cogsFor(r: { minutes: number; kills: number; level: number; elites: number; boss: boolean; firstBoss: boolean; endlessMinutes: number }) {
  return Math.round(r.minutes * EARN.perMinute + (r.kills / 100) * EARN.per100Kills + r.level * EARN.perLevel + r.elites * EARN.perElite + r.endlessMinutes * EARN.endlessPerMinute + (r.boss ? EARN.boss : 0) + (r.firstBoss ? EARN.firstBoss : 0));
}
/** Bought once per rank. Cost of rank n (from 0) = cost * grow^n. */
export interface PerkDef { id: string; name: string; text: string; icon: string; ranks: number; cost: number; grow: number; stat?: StatKey; per: number }
export const PERKS: PerkDef[] = [
  { id: 'might', name: 'Better Elbows', text: '+5% damage', icon: 'damage', ranks: 5, cost: 40, grow: 1.6, stat: 'damage', per: 0.05 },
  { id: 'heart', name: 'Thick Cardigan', text: '+10 max health', icon: 'heart', ranks: 5, cost: 35, grow: 1.55, stat: 'maxHp', per: 10 },
  { id: 'haste', name: 'Second Coffee', text: '+4% attack speed', icon: 'attackSpeed', ranks: 5, cost: 45, grow: 1.6, stat: 'attackSpeed', per: 0.04 },
  { id: 'legs', name: 'Morning Walks', text: '+3% move speed', icon: 'moveSpeed', ranks: 4, cost: 45, grow: 1.6, stat: 'moveSpeed', per: 0.03 },
  { id: 'reach', name: 'Longer Arms', text: '+0.6 m pickup range', icon: 'pickup', ranks: 4, cost: 30, grow: 1.6, stat: 'pickup', per: 0.6 },
  { id: 'fortune', name: 'Found Penny', text: '+8% luck', icon: 'luck', ranks: 5, cost: 50, grow: 1.6, stat: 'luck', per: 0.08 },
  { id: 'purse', name: 'Pocket Change', text: 'Start with 15 coins', icon: 'coins', ranks: 3, cost: 35, grow: 1.8, per: 15 },
  { id: 'reroll', name: 'Change of Mind', text: 'One reroll per run', icon: 'reroll', ranks: 4, cost: 60, grow: 1.7, per: 1 },
];
export const perkCost = (p: PerkDef, rank: number) => Math.round((p.cost * Math.pow(p.grow, rank)) / 5) * 5;
export const MAPS = [
  { id: 'harbor' as const, name: 'Harbor Town', text: 'Steep cobbled streets, canals and rooftops. Old Tock keeps the hour here.', cost: 0, boss: 'Old Tock' },
  { id: 'greenhouse' as const, name: 'Overgrown Greenhouse', text: 'Giant leaves, glass bridges and long drops. The Baroness practises at night.', cost: 200, boss: 'Baroness Forte' },
];
export type MapId = (typeof MAPS)[number]['id'];
