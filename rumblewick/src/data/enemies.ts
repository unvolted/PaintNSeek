export type EnemyId = 'teapot' | 'coatrack' | 'umbrella' | 'wardrobe' | 'candlestick' | 'slipper' | 'clock' | 'piano';
export interface EnemyDef {
  id: EnemyId; name: string;
  hp: number; speed: number; damage: number;
  radius: number; height: number;
  xp: number; coin: number; // coin = drop chance
  /** Knockback multiplier. */
  push: number; climb: number;
  move: 'hop' | 'walk' | 'fly' | 'shoot' | 'boss';
  color: string;
}
export const ENEMIES: EnemyDef[] = [
  { id: 'teapot', name: 'Hopping Teapot', hp: 13, speed: 4.3, damage: 6, radius: 0.55, height: 1.1, xp: 1, coin: 0.3, push: 1, climb: 6, move: 'hop', color: '#5fa3a8' },
  { id: 'coatrack', name: 'Coat Rack', hp: 40, speed: 2.9, damage: 12, radius: 0.6, height: 2.7, xp: 3, coin: 0.4, push: 0.6, climb: 4, move: 'walk', color: '#8a5a3c' },
  { id: 'umbrella', name: 'Stray Umbrella', hp: 18, speed: 5.4, damage: 7, radius: 0.65, height: 1.2, xp: 2, coin: 0.3, push: 1.5, climb: 20, move: 'fly', color: '#b04a5a' },
  { id: 'wardrobe', name: 'Wardrobe', hp: 210, speed: 2.1, damage: 18, radius: 1.1, height: 2.6, xp: 12, coin: 1, push: 0.15, climb: 3, move: 'walk', color: '#7a4a2e' },
  { id: 'candlestick', name: 'Candlestick', hp: 26, speed: 3.6, damage: 7, radius: 0.5, height: 1.7, xp: 3, coin: 0.4, push: 0.9, climb: 5, move: 'shoot', color: '#e0a13c' },
  { id: 'slipper', name: 'Loose Slipper', hp: 8, speed: 6, damage: 5, radius: 0.4, height: 0.6, xp: 1, coin: 0.08, push: 1.4, climb: 7, move: 'hop', color: '#b04a5a' },
  { id: 'clock', name: 'Old Tock', hp: 19000, speed: 4.4, damage: 26, radius: 2.1, height: 7, xp: 0, coin: 0, push: 0, climb: 9, move: 'boss', color: '#f2b447' },
  { id: 'piano', name: 'Baroness Forte', hp: 21000, speed: 3.4, damage: 26, radius: 2.5, height: 4, xp: 0, coin: 0, push: 0, climb: 9, move: 'boss', color: '#d9583b' },
];
export const EN: Record<EnemyId, number> = Object.fromEntries(ENEMIES.map((e, i) => [e.id, i])) as Record<EnemyId, number>;

export const ENEMY_TUNING = {
  accel: 9, separation: 7, knockDecay: 6, gravity: 30, flashTime: 0.12,
  contactPad: 0.12,
  hopLift: 0.55,
  umbrellaHover: 1.5, umbrellaBob: 0.35, umbrellaDive: 1.35,
  candle: { keep: 11, slack: 2.5, cooldown: 3.1, windup: 0.55, shotSpeed: 8.5, shotLife: 3.2, shotRadius: 0.35 },
  wardrobe: { every: 7.5, count: 3, onDeath: 4, open: 0.8 },
  elite: { hp: 7, damage: 1.5, scale: 1.45, speed: 1.12, push: 0.35, xp: 14, coins: 8, itemChance: 0.22, extraShots: 2 },
};

/** Spawn weights over time, linearly interpolated between the minute marks. */
export const MIX: Record<'harbor' | 'greenhouse', { min: number; w: Partial<Record<EnemyId, number>> }[]> = {
  harbor: [
    { min: 0, w: { teapot: 1 } },
    { min: 1, w: { teapot: 1, coatrack: 0.12 } },
    { min: 2.5, w: { teapot: 1, coatrack: 0.35, umbrella: 0.25 } },
    { min: 4, w: { teapot: 1, coatrack: 0.4, umbrella: 0.45, candlestick: 0.15 } },
    { min: 6, w: { teapot: 0.9, coatrack: 0.5, umbrella: 0.55, candlestick: 0.25, wardrobe: 0.07 } },
    { min: 10, w: { teapot: 0.8, coatrack: 0.6, umbrella: 0.6, candlestick: 0.3, wardrobe: 0.16 } },
  ],
  greenhouse: [
    { min: 0, w: { teapot: 1, umbrella: 0.15 } },
    { min: 1, w: { teapot: 0.9, umbrella: 0.4 } },
    { min: 2.5, w: { teapot: 0.9, umbrella: 0.6, candlestick: 0.2 } },
    { min: 4, w: { teapot: 0.8, umbrella: 0.7, candlestick: 0.35, wardrobe: 0.03 } },
    { min: 6, w: { teapot: 0.8, umbrella: 0.7, candlestick: 0.4, coatrack: 0.3, wardrobe: 0.1 } },
    { min: 10, w: { teapot: 0.7, umbrella: 0.8, candlestick: 0.45, coatrack: 0.5, wardrobe: 0.2 } },
  ],
};
