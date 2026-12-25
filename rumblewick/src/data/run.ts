/** Pacing, economy and spawn timeline of a run. */
export const RUN = {
  timer: 600,
  weaponSlots: 4,
  passiveSlots: 6,
  weaponLevelCap: 30,
  invuln: 0.45,
  /** Damage taken = raw * armorK / (armorK + armor). */
  armorK: 40,
  lifeStealCap: 9, // health per second
  xp: { base: 5, linear: 4.2, power: 0.42, exponent: 1.95 },
  gems: { cap: 420, big: 10, huge: 50 },
  pickupSpeed: 13, pickupAccel: 60,
  heal: 22,
  itemPopup: 3.2,
};
export const xpNeed = (level: number) => Math.round(RUN.xp.base + RUN.xp.linear * (level - 1) + RUN.xp.power * Math.pow(level - 1, RUN.xp.exponent));

export const CHOICE = {
  /** Base weights for Dusty, Polished, Gilded, Impossible, and the extra weight per 100% luck. */
  rarity: [68, 24, 7, 1], rarityLuck: [-12, 26, 16, 7],
  /** Passive bonus multiplier by rarity. */
  passiveMult: [1, 1.5, 2.1, 3],
  /** Extra weapon damage (share of base damage) granted by a weapon upgrade, by rarity. */
  weaponBonus: [0.06, 0.14, 0.26, 0.45],
  weightNewWeapon: 1.5, weightOwnedWeapon: 1.7, weightPassive: 1,
  /** Chance that a full set of choices contains a weapon while slots remain. */
  overwind: 0.16,
};

export const SPAWN = {
  cap: 500, endlessCap: 600,
  ringMin: 24, ringMax: 38, recycle: 62,
  /** Target number of living enemies at each minute mark. */
  target: [12, 34, 60, 90, 125, 165, 215, 275, 345, 420, 500],
  /** Spawns per second at each minute mark. */
  rate: [2.6, 4.5, 6.5, 8.5, 11, 14, 17, 21, 25, 30, 34],
  /** Health and damage multiplier: 1 + a*m + b*m^2. */
  hp: [0.34, 0.115], dmg: [0.06, 0.006], speed: [0.012, 0],
  eliteEvery: [75, 34], // seconds between elites at the start and at the end
  eliteFirst: 80,
  /** Rush events: many enemies of one type arrive together. */
  rushes: [
    { at: 120, type: 'teapot', count: 45 },
    { at: 240, type: 'umbrella', count: 45 },
    { at: 360, type: 'candlestick', count: 28 },
    { at: 450, type: 'wardrobe', count: 12 },
    { at: 540, type: 'teapot', count: 110 },
  ],
  endless: { hpGrow: 1.42, dmgGrow: 1.16, rate: 40, speedAdd: 0.05, speedMax: 1.6 }, // per 30 s after midnight's end
};

export const CHEST = { base: 22, grow: 1.23, rarity: [56, 30, 12, 2], rarityLuck: [-14, 14, 18, 8] };

export const SHRINES = {
  bell: { name: 'Cracked Bell', verb: 'Ring it', text: 'Calls an elite ambush. Beat it for an item.', elites: 3, minions: 22 },
  sundial: { name: 'Borrowed Sundial', verb: 'Sell an hour', text: 'Lose 45 seconds. Gain two levels.', cost: 45, levels: 2 },
  kettle: { name: 'Hungry Kettle', verb: 'Feed it', text: 'Costs half your health. Gain 18% damage for the run.', hpShare: 0.5, damage: 0.18 },
  barometer: { name: 'Cursed Barometer', verb: 'Tap the glass', text: 'Enemies get 20% tougher. Gain 25% more XP and coins.', curse: 0.2, gain: 0.25 },
  wishing: { name: 'Doubtful Well', verb: 'Throw it all in', text: 'Bet all your coins. Half the time they come back doubled.', chance: 0.5, mult: 2.2, min: 20 },
} as const;
export type ShrineId = keyof typeof SHRINES;

export const URN = { coins: [2, 6], healChance: 0.16, magnetChance: 0.05 };

export const FEEL = {
  hitStop: 0.045, hitStopScale: 0.08, hitStopGap: 0.32,
  comboWindow: 0.55, comboMax: 16,
};
