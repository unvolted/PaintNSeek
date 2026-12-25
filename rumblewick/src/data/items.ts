import type { Mods, Rarity } from './stats';

export interface ItemDef { id: string; name: string; rarity: Rarity; text: string; mods?: Mods; /** Changes how a build plays instead of raising a number. */ trick?: boolean }
export const ITEMS: ItemDef[] = [
  // Dusty
  { id: 'thimble', name: 'Dented Thimble', rarity: 0, text: '+4 armor', mods: { armor: 4 } },
  { id: 'biscuit', name: 'Warm Biscuit', rarity: 0, text: '+18 max health', mods: { maxHp: 18 } },
  { id: 'wheel', name: 'Squeaky Wheel', rarity: 0, text: '+5% move speed', mods: { moveSpeed: 0.05 } },
  { id: 'button', name: 'Brass Button', rarity: 0, text: '+5% crit chance', mods: { crit: 0.05 } },
  { id: 'stub', name: 'Candle Stub', rarity: 0, text: '+8% damage', mods: { damage: 0.08 } },
  { id: 'spring', name: 'Loose Spring', rarity: 0, text: '+8% jump power, +3% attack speed', mods: { jumpHeight: 0.08, attackSpeed: 0.03 } },
  { id: 'lint', name: 'Lint Magnet', rarity: 0, text: '+1 m pickup range', mods: { pickup: 1 } },
  { id: 'whistle', name: 'Penny Whistle', rarity: 0, text: '+12% coins', mods: { coinGain: 0.12 } },
  { id: 'porridge', name: 'Cold Porridge', rarity: 0, text: '+0.6 health per second', mods: { regen: 0.6 } },
  // Polished
  { id: 'boots', name: 'Lead Boots', rarity: 1, trick: true, text: 'Landing from a height releases a shockwave. The further the fall, the bigger the blast.' },
  { id: 'soles', name: 'Buttered Soles', rarity: 1, trick: true, text: 'Sliding rams enemies aside. Faster slides hit harder.' },
  { id: 'jam', name: 'Jam Jar', rarity: 1, trick: true, text: 'Defeated enemies may burst into sticky jam that slows and stings.' },
  { id: 'cape', name: 'Moth-Eaten Cape', rarity: 1, trick: true, text: 'Hold jump in the air to glide. Attack 35% faster while airborne.' },
  { id: 'barometer', name: 'Pocket Barometer', rarity: 1, text: '+10% attack speed', mods: { attackSpeed: 0.1 } },
  { id: 'seal', name: 'Wax Seal', rarity: 1, text: '+25% knockback, +8% area', mods: { knockback: 0.25, area: 0.08 } },
  { id: 'almanac', name: 'Rained-On Almanac', rarity: 1, text: '+10% XP', mods: { xpGain: 0.1 } },
  // Gilded
  { id: 'teacup', name: 'Hungry Teacup', rarity: 2, trick: true, text: 'Every 40 defeated enemies permanently add 2 max health and 1% damage for this run.' },
  { id: 'hourglass', name: 'Cracked Hourglass', rarity: 2, trick: true, text: 'When you are hit, enemies crawl for 2.5 seconds. Recharges in 14 seconds.' },
  { id: 'postmark', name: 'Twin Postmark', rarity: 2, trick: true, text: 'Weapons have a 15% chance to fire twice.' },
  { id: 'socks', name: 'Static Socks', rarity: 2, trick: true, text: 'Moving builds charge. Every 20 m a spark jumps to nearby enemies.' },
  { id: 'purse', name: 'Bottomless Purse', rarity: 2, trick: true, text: '+1% damage for every 10 coins you hold, up to 60%.' },
  // Impossible
  { id: 'moon', name: 'Pocket Moon', rarity: 3, trick: true, text: 'Much lower gravity, one more jump, and 50% more damage while airborne.', mods: { jumps: 1 } },
  { id: 'midnight', name: 'Second Midnight', rarity: 3, trick: true, text: 'Death is refused once. Come back at half health and flatten everything nearby.' },
  { id: 'metronome', name: 'Runaway Metronome', rarity: 3, trick: true, text: 'Every tenth attack makes all your weapons fire at once.' },
  { id: 'key', name: 'The Thirteenth Key', rarity: 3, trick: true, text: 'Chests hold one more item, but opening one wakes an ambush.' },
];
export const IT: Record<string, number> = Object.fromEntries(ITEMS.map((x, i) => [x.id, i]));

export const ITEM_TUNING = {
  boots: { minFall: 2.2, damage: 7, radius: 2.2, radiusPer: 0.42, maxRadius: 14, knock: 14 }, // damage per metre fallen, per stack
  soles: { damage: 1.7, radius: 1.25, every: 0.22, knock: 12 }, // damage per m/s, per stack
  jam: { chance: 0.13, chancePer: 0.07, radius: 2, life: 3.2, damage: 4 },
  cape: { attackSpeed: 0.35 },
  teacup: { kills: 40, hp: 2, damage: 0.01 },
  hourglass: { slow: 0.22, time: 2.5, cooldown: 14 },
  postmark: { chance: 0.15 },
  socks: { metres: 20, damage: 24, targets: 5, targetsPer: 2, range: 11 },
  purse: { per: 10, each: 0.01, max: 0.6 },
  moon: { gravity: 0.68, airDamage: 0.5 },
  midnight: { hp: 0.5, blast: 400, radius: 14 },
  metronome: { every: 10 },
  key: { ambush: 12 },
};
