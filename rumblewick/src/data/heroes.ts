import type { Mods } from './stats';
import type { WeaponId } from './weapons';
import type { MoveMods } from '../sim/player';

export interface HeroDef {
  id: string; name: string; title: string; blurb: string; traitText: string;
  weapon: WeaponId; mods: Mods; move: Partial<MoveMods>;
  /** Attack speed gained per character level. */
  attackSpeedPerLevel?: number;
  /** Damage bonus per m/s above the threshold, with a limit. */
  speedDamage?: { from: number; per: number; max: number };
  cost: number;
}
export const HEROES: HeroDef[] = [
  {
    id: 'maud', name: 'Maud', title: 'Beekeeper', cost: 0,
    blurb: 'Her head is a lantern. The bees consider it a very good hive.',
    traitText: 'Gains 1.5% attack speed per level.',
    weapon: 'bees', mods: {}, move: {}, attackSpeedPerLevel: 0.015,
  },
  {
    id: 'otto', name: 'Otto', title: 'Retired diver', cost: 150,
    blurb: 'Forty years at the bottom of the sea. Now he wants to go fast.',
    traitText: 'Deals up to 120% more damage at high speed.',
    weapon: 'anchor', mods: { maxHp: 25, armor: 4, moveSpeed: 0.05 },
    move: { slideFriction: 0.7, slideBoost: 1.2 }, speedDamage: { from: 7, per: 0.075, max: 1.2 },
  },
  {
    id: 'pim', name: 'Pim', title: 'Mail snail', cost: 300,
    blurb: 'Rain, midnight, haunted furniture. The post arrives anyway.',
    traitText: 'Slow on foot, very fast when sliding. Has one extra letter.',
    weapon: 'letters', mods: { maxHp: -10, moveSpeed: -0.22, projectiles: 1, pickup: 1 },
    move: { slideFriction: 0.22, slideBoost: 2.4, slideSlope: 1.25 },
  },
];
export const heroById = (id: string) => HEROES.find((h) => h.id === id) ?? HEROES[0];
