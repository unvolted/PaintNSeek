/** Weapon tuning. A level's `add` values are summed onto `base`. */
export interface WeaponStats {
  damage: number; cooldown: number; count: number; area: number; speed: number;
  pierce: number; bounces: number; duration: number; knock: number;
}
export type WeaponId = 'bees' | 'anchor' | 'letters' | 'foghorn' | 'soap' | 'mortar' | 'kite' | 'ladle';
export interface WeaponDef {
  id: WeaponId; name: string; desc: string; color: string; cost: number;
  base: WeaponStats; levels: { text: string; add: Partial<WeaponStats> }[];
}
const B: WeaponStats = { damage: 10, cooldown: 1, count: 1, area: 1, speed: 1, pierce: 0, bounces: 0, duration: 1, knock: 1 };

export const WEAPONS: WeaponDef[] = [
  {
    id: 'bees', name: 'Bee Orbit', desc: 'Loyal bees circle you and sting whatever they touch.', color: '#f2b447', cost: 0,
    // cooldown = seconds between stings on the same enemy, area = orbit radius, speed = rad/s
    base: { ...B, damage: 13, cooldown: 0.42, count: 3, area: 2.8, speed: 4, knock: 4 },
    levels: [
      { text: 'One more bee', add: { count: 1 } },
      { text: 'Stings hurt 40% more', add: { damage: 5.2 } },
      { text: 'Two more bees, wider orbit', add: { count: 2, area: 0.5 } },
      { text: 'Bees fly 30% faster', add: { speed: 1, cooldown: -0.08 } },
      { text: 'Stings hurt 60% more', add: { damage: 11 } },
      { text: 'Two more bees', add: { count: 2 } },
      { text: 'Second ring of bees, further out', add: { count: 4, area: 0.4, damage: 4 } },
    ],
  },
  {
    id: 'anchor', name: 'Anchor Swing', desc: 'A wide, heavy swing that throws enemies back.', color: '#5fa3a8', cost: 0,
    // area = reach, duration = arc in radians
    base: { ...B, damage: 30, cooldown: 1.25, count: 1, area: 4, duration: 3.6, speed: 0.34, knock: 13 },
    levels: [
      { text: 'Reach up 15%', add: { area: 0.6 } },
      { text: 'Hits 40% harder', add: { damage: 12 } },
      { text: 'Swings 20% sooner', add: { cooldown: -0.27 } },
      { text: 'Full circle swing', add: { duration: 2.7 } },
      { text: 'Hits 50% harder, more knockback', add: { damage: 21, knock: 5 } },
      { text: 'A second anchor on the other side', add: { count: 1 } },
      { text: 'Longer chain, swings sooner', add: { area: 1.2, cooldown: -0.2 } },
    ],
  },
  {
    id: 'letters', name: 'Ricochet Letters', desc: 'Thrown mail that bounces between enemies.', color: '#e9dcc0', cost: 0,
    base: { ...B, damage: 14, cooldown: 0.95, count: 1, speed: 21, bounces: 2, duration: 2.2, knock: 3 },
    levels: [
      { text: 'One more letter', add: { count: 1 } },
      { text: 'Two more bounces', add: { bounces: 2 } },
      { text: 'Hits 45% harder', add: { damage: 6.5 } },
      { text: 'One more letter', add: { count: 1 } },
      { text: 'Thrown 25% sooner', add: { cooldown: -0.22 } },
      { text: 'Three more bounces', add: { bounces: 3 } },
      { text: 'Two more letters, registered mail damage', add: { count: 2, damage: 7 } },
    ],
  },
  {
    id: 'foghorn', name: 'Foghorn Blast', desc: 'A cone of sound that shoves and slows.', color: '#d9583b', cost: 0,
    // area = cone length, duration = half angle in radians
    base: { ...B, damage: 26, cooldown: 1.7, count: 1, area: 8.5, duration: 0.55, knock: 16 },
    levels: [
      { text: 'Hits 40% harder', add: { damage: 10.5 } },
      { text: 'Reaches 25% further', add: { area: 2.1 } },
      { text: 'Blasts 20% sooner', add: { cooldown: -0.38 } },
      { text: 'Wider cone', add: { duration: 0.25 } },
      { text: 'Also blasts behind you', add: { count: 1 } },
      { text: 'Hits 60% harder', add: { damage: 22 } },
      { text: 'Blasts sooner and wider', add: { cooldown: -0.35, duration: 0.2 } },
    ],
  },
  {
    id: 'soap', name: 'Soap Trail', desc: 'Leaves slippery suds that sting and slow. Slide over them for speed.', color: '#9fd8d2', cost: 120,
    // cooldown = metres between puddles expressed as seconds at run speed
    base: { ...B, damage: 5, cooldown: 0.32, count: 1, area: 1.5, duration: 3.4, knock: 0 },
    levels: [
      { text: 'Suds last 40% longer', add: { duration: 1.4 } },
      { text: 'Stings 50% more', add: { damage: 2.5 } },
      { text: 'Bigger puddles', add: { area: 0.45 } },
      { text: 'Stings 60% more', add: { damage: 3.5 } },
      { text: 'Puddles pop when they dry, hitting hard', add: { pierce: 1 } },
      { text: 'Bigger, longer suds', add: { area: 0.45, duration: 1.2 } },
      { text: 'Stings 80% more', add: { damage: 7 } },
    ],
  },
  {
    id: 'mortar', name: 'Chimney Mortar', desc: 'Lobs smoking bricks into the thickest crowd.', color: '#c4563a', cost: 160,
    base: { ...B, damage: 34, cooldown: 2.3, count: 1, area: 2.7, speed: 1.05, knock: 8 },
    levels: [
      { text: 'One more brick', add: { count: 1 } },
      { text: 'Blast 25% wider', add: { area: 0.7 } },
      { text: 'Hits 45% harder', add: { damage: 15 } },
      { text: 'One more brick', add: { count: 1 } },
      { text: 'Fires 25% sooner', add: { cooldown: -0.55 } },
      { text: 'Hot bricks leave embers behind', add: { pierce: 1 } },
      { text: 'Two more bricks, wider blast', add: { count: 2, area: 0.5 } },
    ],
  },
  {
    id: 'kite', name: 'Lightning Kite', desc: 'A kite on a wet string. Lightning jumps between targets.', color: '#8f7bd6', cost: 220,
    base: { ...B, damage: 19, cooldown: 1.5, count: 1, area: 13, bounces: 3, speed: 5.5, knock: 1 },
    levels: [
      { text: 'Two more jumps', add: { bounces: 2 } },
      { text: 'Hits 40% harder', add: { damage: 8 } },
      { text: 'Strikes 20% sooner', add: { cooldown: -0.3 } },
      { text: 'A second strike', add: { count: 1 } },
      { text: 'Longer jumps, two more of them', add: { speed: 2, bounces: 2 } },
      { text: 'Hits 60% harder', add: { damage: 15 } },
      { text: 'A third strike, sooner', add: { count: 1, cooldown: -0.25 } },
    ],
  },
  {
    id: 'ladle', name: 'Boomerang Ladle', desc: 'Flies out, cuts through everything, flies back.', color: '#c9ced1', cost: 140,
    base: { ...B, damage: 27, cooldown: 1.5, count: 1, area: 1.15, speed: 17, pierce: 999, duration: 0.62, knock: 4 },
    levels: [
      { text: 'Hits 40% harder', add: { damage: 9 } },
      { text: 'One more ladle', add: { count: 1 } },
      { text: 'Flies 30% further', add: { duration: 0.2 } },
      { text: 'Much bigger ladle', add: { area: 0.45 } },
      { text: 'One more ladle', add: { count: 1 } },
      { text: 'Hits 60% harder', add: { damage: 18 } },
      { text: 'Two more ladles, thrown sooner', add: { count: 2, cooldown: -0.4 } },
    ],
  },
];
export const weaponById = (id: WeaponId) => WEAPONS.find((w) => w.id === id)!;

/** Shared weapon constants that are not per level. */
export const WEAPON_FX = {
  maxTargetRange: 22,
  beeHeight: 0.95, beeRadius: 0.55, outerRing: 1.75,
  letterRadius: 0.45, letterSeek: 9, letterSpread: 0.16,
  anchorInner: 0,
  foghornSlow: 0.5, foghornSlowTime: 1.6,
  soapTick: 0.33, soapSlow: 0.55, soapSlideBoost: 9, soapPop: 3,
  mortarFlight: 0.95, mortarRange: 16, emberDamage: 0.22, emberTime: 2.6,
  kiteHeight: 5.2,
  slowDefault: 0.6,
};
