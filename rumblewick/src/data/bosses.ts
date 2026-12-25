export const BOSS = {
  /** Boss health multiplier per minute on the clock. */
  hpPerMinute: 0.13,
  intro: 2.4,
  phase2At: 0.5, phasePause: 1.6, phase2Haste: 1.28,
  clock: {
    gap: [1.5, 1.0], // rest between attacks in phase 1 and 2
    sweep: { r: 10, half: 0.95, tell: 0.95, dmg: 26 },
    stomp: { r: 5.2, tell: 1.15, dmg: 32, waveR: 24, waveTime: 1.7, waveW: 0.7, waveDmg: 18 },
    gears: { n: 5, spread: 0.36, len: 26, w: 0.9, tell: 0.95, speed: 17, dmg: 20 },
    hands: { steps: 9, every: 0.26, tell: 0.85, len: 26, w: 1.15, dmg: 24 },
    chimes: { n: 7, every: 0.42, tell: 0.95, r: 3.3, dmg: 24 },
    summon: 9,
  },
  piano: {
    beat: 0.5, // seconds; every attack lands on a beat
    rest: [3, 2], // beats
    keys: { lanes: 9, w: 2.9, len: 52, dmg: 26, strikes: [3, 5, 7] },
    scale: { n: 8, r: 3.6, tell: 2, dmg: 24 },
    chord: { waves: 3, r: 26, time: 3, w: 0.7, dmg: 20 },
    charge: { count: 4, w: 2.8, len: 24, dmg: 34 },
    notes: { volleys: 4, n: 12, speed: 9, dmg: 16, life: 3.2 },
    summon: 7,
  },
};
