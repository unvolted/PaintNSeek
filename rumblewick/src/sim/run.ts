import type RAPIER from '@dimforge/rapier3d-compat';
import { Rng } from '../core/rng';
import { clamp } from '../core/math';
import { TICK } from '../core/loop';
import { BASE_STATS, PASSIVES, STAT_CAPS, type Mods, type Rarity, type StatKey, type Stats } from '../data/stats';
import { CHEST, CHOICE, FEEL, RUN, SHRINES, SPAWN, URN, xpNeed, type ShrineId } from '../data/run';
import { ENEMIES, ENEMY_TUNING as ET, EN, MIX, type EnemyId } from '../data/enemies';
import { ITEMS, IT, ITEM_TUNING as TT } from '../data/items';
import { heroById, type HeroDef } from '../data/heroes';
import { weaponById, type WeaponId, WEAPON_FX } from '../data/weapons';
import { MOVE } from '../data/movement';
import { buildPhysics, LevelQuery, type LevelDef, type Spot } from '../world/level';
import { baseMods, Player, type Intent } from './player';
import { E, Events } from './events';
import { Enemies } from './enemies';
import { FoeShots, Foe, Loot, Pickups, Shots, Teles, Zone, Zones } from './pools';
import { levelWeapon, makeWeapon, tickShots, tickWeapon, tickZones, fire, type Weapon } from './weapons';
import { passiveAmount, rollChoices, rollRarity, type Choice } from './upgrades';
import { Boss, spawnBoss } from './bosses';

export interface RunOptions {
  def: LevelDef; map: 'harbor' | 'greenhouse' | 'test'; hero: string; seed: number;
  /** Permanent bonuses from the unlock shop. */
  meta?: Mods; startCoins?: number; rerolls?: number;
  weapons?: Iterable<WeaponId>;
}
export interface Chest extends Spot { open: boolean }
export interface Shrine extends Spot { id: ShrineId; used: boolean }
export interface Near { kind: 'chest' | 'shrine' | 'gate'; i: number; title: string; verb: string; text: string; cost: number; ok: boolean }
/** Slot index used for damage that comes from items instead of weapons. */
export const ITEM_SLOT = 4;

export class Run {
  readonly def: LevelDef; readonly q: LevelQuery; readonly world: RAPIER.World;
  readonly rng: Rng; readonly hero: HeroDef; readonly player: Player; readonly ev = new Events();
  readonly en: Enemies; readonly shots = new Shots(); readonly foes = new FoeShots(); readonly loot = new Pickups();
  readonly zones = new Zones(); readonly teles = new Teles();
  readonly unlockedWeapons: Set<WeaponId>;
  weapons: Weapon[] = [];
  passives = new Map<string, { level: number; amount: number }>();
  items = new Uint8Array(ITEMS.length);
  stats: Stats = { ...BASE_STATS };
  state: 'play' | 'won' | 'dead' = 'play';
  choices: Choice[] | null = null;
  pending = 0; rerolls: number;
  tickNo = 0; time = 0;
  /** Seconds left before the night ends. */
  clock = RUN.timer;
  endless = false; endlessTime = 0;
  /** Seconds since the run ended, for the outro. */
  over = 0;
  hp = BASE_STATS.maxHp; level = 1; xp = 0; coins: number;
  kills = 0; eliteKills = 0; chestsOpened = 0; shrinesUsed = 0; coinsEarned = 0; damageTaken = 0; healed = 0; bestHit = 0;
  itemDamage = 0; distance = 0;
  curse = 0; gain = 0; shrineDamage = 0;
  hpMul = 1; dmgMul = 1; speedMul = 1;
  /** Final damage multiplier and attack speed for this tick. */
  power = 1; haste = 1;
  enemyTime = 1;
  chests: Chest[]; shrines: Shrine[]; urns: (Spot & { broken: boolean })[];
  gate: Spot & { state: 'idle' | 'fight' | 'done' };
  arena = { on: false, x: 0, y: 0, z: 0, r: 0 };
  boss: Boss | null = null;
  near: Near | null = null;
  bossKilled = false;
  /** Debug switch used by the test tools. */
  god = false;
  spawning = true;
  spawnTarget = 0;

  private invuln = 0; private stealBudget = 0; private spawnAcc = 0; private eliteT = SPAWN.eliteFirst; private rush = 0;
  private hourglassCd = 0; private hourglassT = 0; private sockDist = 0; private solesT = 0; private attacks = 0; private echo = false;
  private useHeld = false; private meta: Mods; private bellWave = 0;
  private combo = 0; private comboT = 0;

  constructor(readonly opt: RunOptions) {
    this.def = opt.def; this.q = new LevelQuery(opt.def); this.world = buildPhysics(opt.def);
    this.rng = new Rng(opt.seed ^ 0x5eed); this.hero = heroById(opt.hero); this.meta = opt.meta ?? {};
    this.coins = opt.startCoins ?? 0; this.rerolls = opt.rerolls ?? 0;
    this.unlockedWeapons = new Set(opt.weapons ?? ['bees', 'anchor', 'letters', 'foghorn']);
    this.unlockedWeapons.add(this.hero.weapon);
    this.en = new Enemies(this.def.half);
    this.player = new Player(this.world, this.def, {
      jump: (air) => this.ev.push(E.Jump, this.player.x, this.player.y, this.player.z, air ? 1 : 0),
      land: (fall, v) => this.landed(fall, v),
      slide: (on) => this.ev.push(on ? E.SlideOn : E.SlideOff, this.player.x, this.player.y, this.player.z),
      splash: () => this.ev.push(E.Splash, this.player.x, this.player.y, this.player.z),
    });
    const ids = Object.keys(SHRINES) as ShrineId[], order = this.rng.shuffle([...ids]);
    this.chests = this.def.chests.map((c) => ({ ...c, open: false }));
    this.shrines = this.def.shrines.map((s, i) => ({ ...s, id: order[i % order.length], used: false }));
    this.urns = this.def.urns.map((u) => ({ ...u, broken: false }));
    this.gate = { ...this.def.gate, state: 'idle' };
    this.weapons.push(makeWeapon(weaponById(this.hero.weapon), 0));
    this.recalc();
    this.hp = this.stats.maxHp;
  }

  get minute() { return this.time / 60; }

  // ---------------------------------------------------------------- stats
  recalc() {
    const s = { ...BASE_STATS } as Stats, before = this.stats.maxHp;
    const add = (m: Mods, n = 1) => { for (const k in m) s[k as StatKey] += m[k as StatKey]! * n; };
    add(this.hero.mods); add(this.meta);
    for (const [id, p] of this.passives) s[PASSIVES.find((x) => x.id === id)!.stat] += p.amount;
    ITEMS.forEach((it, i) => { if (this.items[i] && it.mods) add(it.mods, this.items[i]); });
    if (this.hero.attackSpeedPerLevel) s.attackSpeed += this.hero.attackSpeedPerLevel * (this.level - 1);
    s.damage += this.shrineDamage;
    s.xpGain += this.gain; s.coinGain += this.gain;
    const cups = this.items[IT.teacup];
    if (cups) { const n = Math.floor(this.kills / TT.teacup.kills) * cups; s.maxHp += n * TT.teacup.hp; s.damage += n * TT.teacup.damage; }
    if (this.items[IT.moon]) s.gravity *= Math.pow(TT.moon.gravity, Math.min(3, this.items[IT.moon]));
    for (const k in STAT_CAPS) s[k as StatKey] = Math.min(s[k as StatKey], STAT_CAPS[k as StatKey]!);
    s.maxHp = Math.max(20, s.maxHp); s.moveSpeed = Math.max(0.4, s.moveSpeed);
    this.stats = s;
    if (s.maxHp > before && this.tickNo) this.hp += s.maxHp - before;
    this.hp = Math.min(this.hp, s.maxHp);
    Object.assign(this.player.mods, baseMods(), this.hero.move, {
      run: s.moveSpeed, jump: s.jumpHeight, jumps: Math.round(s.jumps), gravity: s.gravity, glide: this.items[IT.cape] > 0,
    });
  }
  private refreshPower() {
    const s = this.stats, p = this.player, air = !p.grounded;
    let d = s.damage, h = s.attackSpeed;
    const sd = this.hero.speedDamage;
    if (sd) d *= 1 + clamp((p.speed - sd.from) * sd.per, 0, sd.max);
    if (this.items[IT.purse]) d *= 1 + Math.min(TT.purse.max, Math.floor(this.coins / TT.purse.per) * TT.purse.each) * this.items[IT.purse];
    if (air && this.items[IT.moon]) d *= 1 + TT.moon.airDamage * this.items[IT.moon];
    if (air && this.items[IT.cape]) h *= 1 + TT.cape.attackSpeed * this.items[IT.cape];
    this.power = d; this.haste = h;
  }

  // ---------------------------------------------------------------- queries
  /** Closest enemy to a point. `shot` skips targets that projectile already hit. */
  nearest(x: number, y: number, z: number, range: number, shot = -1): number {
    const en = this.en, n = en.near(x, z, range), o = en.hash.out;
    let best = -1, bd = range * range;
    for (let k = 0; k < n; k++) {
      const i = o[k];
      if (!en.alive[i]) continue;
      const dx = en.x[i] - x, dz = en.z[i] - z, dy = en.y[i] - y, reach = en.r[i];
      let d = dx * dx + dz * dz + dy * dy * 1.5;
      if (reach > 1.5) { const l = Math.max(0, Math.sqrt(d) - reach); d = l * l; }
      if (d < bd && (shot < 0 || !this.shots.wasHit(shot, i * 65536 + en.gen[i]))) { bd = d; best = i; }
    }
    return best;
  }
  randomNear(x: number, y: number, z: number, range: number): number {
    const en = this.en, n = en.near(x, z, range), o = en.hash.out;
    for (let t = 0; t < 12 && n; t++) {
      const i = o[this.rng.int(0, n - 1)];
      if (en.alive[i] && Math.hypot(en.x[i] - x, en.z[i] - z) < range && Math.abs(en.y[i] - y) < 10) return i;
    }
    return -1;
  }
  /** Of a few random enemies in range, the one with the most neighbours. */
  crowded(x: number, y: number, z: number, range: number, r: number): number {
    let best = -1, bn = -1;
    const en = this.en;
    if (en.boss >= 0 && this.rng.chance(0.5) && Math.hypot(en.x[en.boss] - x, en.z[en.boss] - z) < range) return en.boss;
    for (let t = 0; t < 5; t++) {
      const i = this.randomNear(x, y, z, range);
      if (i < 0) break;
      const n = en.near(en.x[i], en.z[i], r);
      if (n > bn) { bn = n; best = i; }
    }
    return best;
  }

  // ---------------------------------------------------------------- damage
  slowEnemy(i: number, amount: number, time: number) {
    const en = this.en;
    if (en.alive[i] === 2) return;
    if (en.elite[i]) amount *= 0.6;
    en.slow[i] = Math.max(en.slow[i], amount); en.slowT[i] = Math.max(en.slowT[i], time);
  }
  /** Applies one hit from the player's side. kx,kz need not be normalised. */
  hit(i: number, dmg: number, slot: number, kx: number, kz: number, knock: number) {
    const en = this.en, s = this.stats;
    if (!en.alive[i] || (en.alive[i] === 2 && (!this.boss || this.boss.shielded))) return;
    let crit = 0;
    if (s.crit > 0 && this.rng.next() < s.crit) { crit = 1; dmg *= s.critDamage + Math.max(0, s.crit - 1); }
    dmg *= this.rng.range(0.92, 1.08);
    const real = Math.min(dmg, en.hp[i]);
    en.hp[i] -= dmg; en.flash[i] = ET.flashTime;
    if (dmg > this.bestHit) this.bestHit = dmg;
    if (slot < ITEM_SLOT) this.weapons[slot].dealt += real; else this.itemDamage += real;
    const d = ENEMIES[en.type[i]], l = Math.hypot(kx, kz);
    if (knock && l > 0.001 && d.push) {
      const k = (knock * s.knockback * d.push * (en.elite[i] ? ET.elite.push : 1)) / l;
      en.kx[i] = clamp(en.kx[i] + kx * k, -26, 26); en.kz[i] = clamp(en.kz[i] + kz * k, -26, 26);
    }
    this.ev.push(E.Hit, en.x[i], en.y[i] + en.h[i] * 0.75, en.z[i], dmg, crit, slot, en.type[i]);
    if (s.lifeSteal > 0 && this.stealBudget >= 1 && this.rng.next() < s.lifeSteal) { this.stealBudget -= 1; this.heal(1, true); }
    if (en.hp[i] <= 0) this.kill(i, slot);
  }
  private kill(i: number, slot: number) {
    const en = this.en, type = en.type[i], d = ENEMIES[type], x = en.x[i], y = en.y[i], z = en.z[i], elite = en.elite[i];
    if (en.alive[i] === 2) { this.bossDown(x, y, z, type); return; }
    this.ev.push(E.Kill, x, y + en.h[i] * 0.5, z, type, elite, Math.atan2(en.kx[i], en.kz[i]));
    en.remove(i);
    this.kills++;
    if (slot < ITEM_SLOT) this.weapons[slot].kills++;
    this.loot.drop(this, Loot.Xp, x, y, z, elite ? ET.elite.xp + d.xp * 2 : d.xp);
    if (this.rng.next() < d.coin * 0.45) this.loot.drop(this, Loot.Coin, x, y, z, 1);
    if (this.rng.next() < 0.0035) this.loot.drop(this, Loot.Tea, x, y, z, RUN.heal);
    if (elite) {
      this.eliteKills++;
      for (let k = 0; k < ET.elite.coins; k++) this.loot.drop(this, Loot.Coin, x, y, z, 1);
      if (this.rng.next() < ET.elite.itemChance * (1 + this.stats.luck * 0.5)) this.giveItem();
      if (this.bellWave > 0 && --this.bellWave === 0) { this.giveItem(); this.ev.push(E.Shrine, x, y, z, 1); }
    }
    if (d.id === 'wardrobe') this.broodAt(x, y, z, ET.wardrobe.onDeath);
    const jam = this.items[IT.jam];
    if (jam && this.rng.next() < TT.jam.chance + TT.jam.chancePer * (jam - 1))
      this.zones.add(Zone.Jam, ITEM_SLOT, x, this.q.floorAt(x, z, y, 0.5), z, TT.jam.radius * Math.sqrt(this.stats.area), TT.jam.life * this.stats.duration, TT.jam.damage * this.power * jam * (1 + this.minute * 0.12));
    if (this.items[IT.teacup] && this.kills % TT.teacup.kills === 0) this.recalc();
  }
  /** Area damage around a point. fx selects the visual. */
  blast(x: number, y: number, z: number, r: number, dmg: number, slot: number, knock: number, fx = 0) {
    this.ev.push(E.Blast, x, y, z, r, fx);
    const en = this.en, n = en.near(x, z, r), ids = Array.from(en.hash.out.subarray(0, n));
    for (const i of ids) if (en.alive[i] && en.touches(i, x, z, r, y - 2.5, y + 3.5)) this.hit(i, dmg, slot, en.x[i] - x, en.z[i] - z, knock);
  }
  /** Lightning from a point to enemy i, then onward to the closest fresh targets. */
  chain(x: number, y: number, z: number, i: number, jumps: number, reach: number, dmg: number, slot: number, knock: number) {
    const en = this.en, done: number[] = [];
    for (let k = 0; k <= jumps && i >= 0; k++) {
      const ex = en.x[i], ey = en.y[i] + en.h[i] * 0.6, ez = en.z[i];
      this.ev.push(E.Bolt, x, y, z, ex, ey, ez, k);
      done.push(i);
      this.hit(i, dmg, slot, ex - x, ez - z, knock);
      x = ex; y = ey; z = ez;
      const n = en.near(x, z, reach), o = en.hash.out;
      let bd = reach * reach; i = -1;
      for (let j = 0; j < n; j++) {
        const e = o[j];
        if (!en.alive[e] || done.includes(e)) continue;
        const d = (en.x[e] - x) ** 2 + (en.z[e] - z) ** 2 + (en.y[e] - y) ** 2;
        if (d < bd) { bd = d; i = e; }
      }
    }
  }

  // ---------------------------------------------------------------- player health
  heal(n: number, quiet = false) {
    const h = Math.min(n, this.stats.maxHp - this.hp);
    if (h <= 0) return;
    this.hp += h; this.healed += h;
    if (!quiet) this.ev.push(E.Heal, this.player.x, this.player.y, this.player.z, h);
  }
  hurt(raw: number, sx: number, sz: number) {
    if (this.invuln > 0 || this.god || this.state !== 'play') return;
    const dmg = (raw * RUN.armorK) / (RUN.armorK + Math.max(0, this.stats.armor));
    this.hp -= dmg; this.damageTaken += dmg; this.invuln = RUN.invuln;
    const p = this.player;
    this.ev.push(E.Hurt, p.x, p.y + 1, p.z, dmg, sx, sz);
    if (this.items[IT.hourglass] && this.hourglassCd <= 0) {
      this.hourglassCd = TT.hourglass.cooldown / this.items[IT.hourglass]; this.hourglassT = TT.hourglass.time;
      this.ev.push(E.Clock, p.x, p.y, p.z);
    }
    if (this.hp > 0) return;
    if (this.items[IT.midnight]) {
      this.items[IT.midnight]--;
      this.hp = this.stats.maxHp * TT.midnight.hp; this.invuln = 2.5;
      this.blast(p.x, p.y, p.z, TT.midnight.radius, TT.midnight.blast * this.power * (1 + this.minute * 0.4), ITEM_SLOT, 24, 3);
      this.ev.push(E.Revive, p.x, p.y, p.z);
      return;
    }
    this.hp = 0; this.state = 'dead'; this.choices = null; this.pending = 0;
    this.ev.push(E.Dead, p.x, p.y, p.z);
  }

  // ---------------------------------------------------------------- loot, levels
  collect(kind: Loot, value: number, x: number, y: number, z: number) {
    if (kind <= Loot.XpHuge) {
      this.combo = this.comboT > 0 ? this.combo + 1 : 0; this.comboT = FEEL.comboWindow;
      this.ev.push(E.Xp, x, y, z, value, this.combo);
      this.addXp(value * this.stats.xpGain);
    } else if (kind === Loot.Coin) { this.addCoins(value); this.ev.push(E.Coin, x, y, z, value); }
    else if (kind === Loot.Tea) this.heal(value);
    else { this.loot.pullAll(); this.ev.push(E.Magnet, x, y, z); }
  }
  addCoins(n: number) { n *= this.stats.coinGain; this.coins += n; this.coinsEarned += n; }
  addXp(n: number) {
    this.xp += n;
    while (this.xp >= xpNeed(this.level)) { this.xp -= xpNeed(this.level); this.gainLevel(); }
  }
  gainLevel() {
    this.level++; this.pending++;
    if (this.hero.attackSpeedPerLevel) this.recalc();
    this.ev.push(E.LevelUp, this.player.x, this.player.y, this.player.z, this.level);
  }
  reroll(): boolean { if (!this.choices || this.rerolls <= 0) return false; this.rerolls--; this.choices = rollChoices(this); return true; }
  choose(k: number) {
    const c = this.choices?.[k];
    if (!c) return;
    if (c.kind === 'weapon') this.addWeapon(c.id, c.rarity);
    else if (c.kind === 'passive') {
      const p = this.passives.get(c.id) ?? { level: 0, amount: 0 };
      p.level++; p.amount += passiveAmount(c.id, c.rarity); this.passives.set(c.id, p); this.recalc();
    } else if (c.kind === 'coins') this.addCoins(c.id === 'coins' ? 40 : 15);
    else this.heal(this.stats.maxHp * 0.5);
    this.choices = null; this.pending--; this.invuln = Math.max(this.invuln, 0.5);
  }
  addWeapon(id: WeaponId, rarity: Rarity = 0) {
    const own = this.weapons.find((w) => w.def.id === id);
    if (own) levelWeapon(own, CHOICE.weaponBonus[rarity]);
    else if (this.weapons.length < RUN.weaponSlots) this.weapons.push(makeWeapon(weaponById(id), this.weapons.length));
  }
  giveItem(i = -1): number {
    if (i < 0) {
      const r = rollRarity(this, CHEST.rarity, CHEST.rarityLuck);
      i = ITEMS.indexOf(this.rng.pick(ITEMS.filter((x) => x.rarity === r)));
    }
    this.items[i]++;
    this.recalc();
    this.ev.push(E.Item, this.player.x, this.player.y, this.player.z, i);
    return i;
  }
  weaponFired(w: Weapon) {
    if (this.echo) return;
    this.attacks++;
    this.echo = true;
    if (w.def.id !== 'bees' && w.def.id !== 'soap' && this.items[IT.postmark] && this.rng.next() < TT.postmark.chance * this.items[IT.postmark]) fire(this, w);
    const met = this.items[IT.metronome];
    if (met && this.attacks % Math.max(3, Math.round(TT.metronome.every / met)) === 0) {
      for (const o of this.weapons) if (o !== w) fire(this, o);
      this.ev.push(E.Beat, this.player.x, this.player.y, this.player.z, 9);
    }
    this.echo = false;
  }

  // ---------------------------------------------------------------- item movement tricks
  private landed(fall: number, v: number) {
    const p = this.player;
    this.ev.push(E.Land, p.x, p.y, p.z, fall, v);
    const n = this.items[IT.boots], B = TT.boots;
    if (n && fall >= B.minFall)
      this.blast(p.x, p.y, p.z, Math.min(B.maxRadius, B.radius + fall * B.radiusPer) * Math.sqrt(this.stats.area), fall * B.damage * n * this.power * (1 + this.minute * 0.15), ITEM_SLOT, B.knock, 4);
  }
  private tricks(dt: number) {
    const p = this.player, moved = p.speed * dt;
    this.distance += moved;
    this.solesT -= dt;
    const soles = this.items[IT.soles];
    if (soles && p.sliding && p.speed > 6 && this.solesT <= 0) {
      const S = TT.soles, en = this.en, n = en.near(p.x, p.z, S.radius), ids = Array.from(en.hash.out.subarray(0, n));
      let any = false;
      for (const i of ids) if (en.alive[i] && en.touches(i, p.x, p.z, S.radius, p.y - 0.5, p.y + 2)) {
        any = true;
        this.hit(i, p.speed * S.damage * soles * this.power * (1 + this.minute * 0.15), ITEM_SLOT, en.x[i] - p.x + p.vx * 0.05, en.z[i] - p.z + p.vz * 0.05, S.knock);
      }
      if (any) { this.solesT = S.every; this.invuln = Math.max(this.invuln, 0.15); }
    }
    const socks = this.items[IT.socks];
    if (socks) {
      this.sockDist += moved;
      if (this.sockDist >= TT.socks.metres) {
        const i = this.nearest(p.x, p.y, p.z, TT.socks.range);
        if (i >= 0) {
          this.sockDist = 0;
          this.chain(p.x, p.y + 0.4, p.z, i, TT.socks.targets + TT.socks.targetsPer * (socks - 1) - 1, 6, TT.socks.damage * this.power * (1 + this.minute * 0.12), ITEM_SLOT, 3);
        } else this.sockDist = TT.socks.metres;
      }
    }
    // Sliding over your own suds is quick.
    if (p.sliding && p.speed < 24) {
      const zo = this.zones;
      for (let i = 0; i < zo.n; i++)
        if (zo.kind[i] === Zone.Soap && Math.abs(zo.y[i] - p.y) < 1 && (zo.x[i] - p.x) ** 2 + (zo.z[i] - p.z) ** 2 < zo.r[i] ** 2) {
          const k = 1 + (WEAPON_FX.soapSlideBoost * dt) / Math.max(4, p.speed); p.vx *= k; p.vz *= k; break;
        }
    }
  }

  // ---------------------------------------------------------------- spawning
  private spot = { x: 0, y: 0, z: 0 };
  /** Finds free standing room on a ring around the player. */
  private ring(min: number = SPAWN.ringMin, max: number = SPAWN.ringMax): boolean {
    const p = this.player, lim = this.def.half - 4;
    for (let t = 0; t < 10; t++) {
      const a = this.rng.next() * Math.PI * 2, r = this.rng.range(min, max), x = p.x + Math.sin(a) * r, z = p.z + Math.cos(a) * r;
      if (Math.abs(x) > lim || Math.abs(z) > lim) continue;
      let y = this.q.floorAt(x, z, p.y + 4, 0);
      if (this.q.blockTop(x, z, y, 1.8, 0.05) > -Infinity) y = this.q.topAt(x, z);
      this.spot.x = x; this.spot.y = y; this.spot.z = z;
      return true;
    }
    return false;
  }
  spawnType(id: EnemyId, elite = false, min?: number, max?: number): number {
    if (!this.ring(min, max)) return -1;
    return this.en.spawn(this, EN[id], this.spot.x, this.spot.y + (id === 'umbrella' ? 4 : 0), this.spot.z, elite);
  }
  relocate(i: number) {
    const en = this.en;
    if (!this.ring()) return;
    en.x[i] = en.px[i] = this.spot.x; en.y[i] = en.py[i] = this.spot.y; en.z[i] = en.pz[i] = this.spot.z; en.kx[i] = en.kz[i] = 0;
  }
  brood(i: number, n: number) { this.broodAt(this.en.x[i], this.en.y[i], this.en.z[i], n); }
  private broodAt(x: number, y: number, z: number, n: number) {
    for (let k = 0; k < n && this.en.count < SPAWN.endlessCap; k++) {
      const a = this.rng.next() * 6.283, j = this.en.spawn(this, EN.slipper, x + Math.sin(a) * 0.8, y, z + Math.cos(a) * 0.8);
      if (j >= 0) { this.en.kx[j] = Math.sin(a) * 8; this.en.kz[j] = Math.cos(a) * 8; }
    }
  }
  private mix(): EnemyId {
    const m = MIX[this.opt.map === 'greenhouse' ? 'greenhouse' : 'harbor'], t = this.minute;
    let a = m[0], b = m[0];
    for (const e of m) { if (e.min <= t) a = b = e; else { b = e; break; } }
    const k = b.min > a.min ? (t - a.min) / (b.min - a.min) : 0, ids = Object.keys({ ...a.w, ...b.w }) as EnemyId[];
    return ids[this.rng.weighted(ids.map((i) => (a.w[i] ?? 0) * (1 - k) + (b.w[i] ?? 0) * k))];
  }
  private spawner(dt: number) {
    const m = Math.min(this.minute, 10), i = Math.min(9, Math.floor(m)), f = Math.min(1, m - i), at = (a: readonly number[]) => a[i] + (a[i + 1] - a[i]) * f;
    if (this.tickNo % 30 === 1) {
      const e = this.endless ? this.endlessTime / 30 : 0, X = SPAWN.endless;
      this.hpMul = (1 + SPAWN.hp[0] * m + SPAWN.hp[1] * m * m) * (1 + this.curse) * Math.pow(X.hpGrow, e);
      this.dmgMul = (1 + SPAWN.dmg[0] * m + SPAWN.dmg[1] * m * m) * (1 + this.curse * 0.5) * Math.pow(X.dmgGrow, e);
      this.speedMul = Math.min(X.speedMax, 1 + SPAWN.speed[0] * m + X.speedAdd * e);
    }
    let target = Math.min(SPAWN.cap, at(SPAWN.target)), rate = at(SPAWN.rate);
    if (this.endless) { target = SPAWN.endlessCap; rate = SPAWN.endless.rate * (1 + this.endlessTime / 90); }
    if (this.boss) { target *= 0.3; rate *= 0.4; }
    this.spawnTarget = target;
    this.spawnAcc = Math.min(20, this.spawnAcc + rate * dt);
    while (this.spawnAcc >= 1) { this.spawnAcc--; if (this.en.count < target) this.spawnType(this.mix()); }
    if (this.boss) return;
    this.eliteT -= dt;
    if (this.eliteT <= 0) {
      const [a, b] = SPAWN.eliteEvery;
      this.eliteT = this.endless ? 9 : a + ((b - a) * m) / 10;
      this.spawnType(this.mix(), true);
    }
    const r = SPAWN.rushes[this.rush];
    if (r && this.time >= r.at) {
      this.rush++;
      this.ev.push(E.Rush, 0, 0, 0, EN[r.type as EnemyId]);
      for (let k = 0; k < r.count && this.en.count < SPAWN.cap; k++) this.spawnType(r.type as EnemyId, false, 22, 30);
    }
  }
  enemyShoot(i: number, dist: number) {
    const en = this.en, p = this.player, c = ET.candle, n = en.elite[i] ? 1 + ET.elite.extraShots : 1;
    const y = en.y[i] + en.h[i] * 0.85, T = dist / c.shotSpeed, vy = (p.y + 0.9 - y) / Math.max(0.3, T);
    const a0 = Math.atan2(p.x + p.vx * T * 0.35 - en.x[i], p.z + p.vz * T * 0.35 - en.z[i]);
    for (let k = 0; k < n; k++) {
      const a = a0 + (k - (n - 1) / 2) * 0.28;
      this.foes.add(Foe.Wax, en.x[i], y, en.z[i], Math.sin(a) * c.shotSpeed, clamp(vy, -9, 9), Math.cos(a) * c.shotSpeed, c.shotLife, en.dmg[i], c.shotRadius);
    }
    this.ev.push(E.Shoot, en.x[i], y, en.z[i]);
  }

  // ---------------------------------------------------------------- interactables
  get chestCost() { return Math.round(CHEST.base * Math.pow(CHEST.grow, this.chestsOpened)); }
  private findNear() {
    const p = this.player, R = 2.6;
    this.near = null;
    const close = (s: Spot, r = R) => (s.x - p.x) ** 2 + (s.z - p.z) ** 2 < r * r && Math.abs(s.y - p.y) < 2.6;
    for (let i = 0; i < this.chests.length; i++)
      if (!this.chests[i].open && close(this.chests[i])) { const c = this.chestCost; this.near = { kind: 'chest', i, title: 'Locked Chest', verb: 'Open', text: 'Holds one random item.', cost: c, ok: this.coins >= c }; return; }
    for (let i = 0; i < this.shrines.length; i++) {
      const s = this.shrines[i];
      if (s.used || !close(s)) continue;
      const d = SHRINES[s.id];
      let ok = true;
      if (s.id === 'wishing') ok = this.coins >= SHRINES.wishing.min;
      if (s.id === 'sundial') ok = !this.endless && this.clock > SHRINES.sundial.cost + 20;
      this.near = { kind: 'shrine', i, title: d.name, verb: d.verb, text: d.text, cost: 0, ok };
      return;
    }
    if (this.gate.state === 'idle' && !this.endless && close(this.gate, 4.2)) {
      const b = this.opt.map === 'greenhouse' ? 'Baroness Forte' : 'Old Tock';
      this.near = { kind: 'gate', i: 0, title: 'The Boss Gate', verb: 'Wake ' + b, text: 'No way back until one of you is broken.', cost: 0, ok: true };
    }
  }
  use() {
    const n = this.near;
    if (!n || !n.ok || this.state !== 'play') return;
    if (n.kind === 'chest') {
      const c = this.chests[n.i];
      this.coins -= n.cost; c.open = true; this.chestsOpened++;
      this.ev.push(E.Chest, c.x, c.y, c.z);
      this.giveItem();
      const keys = this.items[IT.key];
      if (keys) { for (let k = 0; k < keys; k++) this.giveItem(); for (let k = 0; k < TT.key.ambush; k++) this.spawnType(this.mix(), false, 9, 14); }
    } else if (n.kind === 'shrine') {
      const s = this.shrines[n.i];
      s.used = true; this.shrinesUsed++;
      let good = 1;
      if (s.id === 'bell') {
        this.bellWave += SHRINES.bell.elites; good = 0;
        for (let k = 0; k < SHRINES.bell.elites; k++) this.spawnType(this.mix(), true, 11, 16);
        for (let k = 0; k < SHRINES.bell.minions; k++) this.spawnType(this.mix(), false, 12, 20);
      } else if (s.id === 'sundial') { this.clock -= SHRINES.sundial.cost; this.time += SHRINES.sundial.cost; for (let k = 0; k < SHRINES.sundial.levels; k++) this.gainLevel(); }
      else if (s.id === 'kettle') { this.hp = Math.max(1, this.hp * (1 - SHRINES.kettle.hpShare)); this.shrineDamage += SHRINES.kettle.damage; this.recalc(); }
      else if (s.id === 'barometer') { this.curse += SHRINES.barometer.curse; this.gain += SHRINES.barometer.gain; this.recalc(); }
      else if (this.rng.chance(SHRINES.wishing.chance)) this.coins = Math.round(this.coins * SHRINES.wishing.mult);
      else { this.coins = 0; good = 0; }
      this.ev.push(E.Shrine, s.x, s.y, s.z, good, 1, n.i);
    } else {
      this.gate.state = 'fight';
      this.arena = { on: true, x: this.gate.x, y: this.gate.y, z: this.gate.z, r: this.def.plazaR };
      this.boss = spawnBoss(this);
      this.ev.push(E.BossWarn, this.gate.x, this.gate.y, this.gate.z);
    }
    this.near = null;

  }
  private smashUrns() {
    const p = this.player;
    for (const u of this.urns) {
      if (u.broken || (u.x - p.x) ** 2 + (u.z - p.z) ** 2 > 1.7 || Math.abs(u.y - p.y) > 1.6) continue;
      u.broken = true;
      this.ev.push(E.Smash, u.x, u.y, u.z);
      const r = this.rng.next();
      if (r < URN.magnetChance) this.loot.drop(this, Loot.Magnet, u.x, u.y, u.z, 0);
      else if (r < URN.magnetChance + URN.healChance) this.loot.drop(this, Loot.Tea, u.x, u.y, u.z, RUN.heal);
      else for (let k = this.rng.int(URN.coins[0], URN.coins[1]); k > 0; k--) this.loot.drop(this, Loot.Coin, u.x, u.y, u.z, 1);
    }
  }
  private bossDown(x: number, y: number, z: number, type: number) {
    this.ev.push(E.BossDead, x, y, z, type);
    this.en.remove(this.en.boss); this.boss = null; this.bossKilled = true; this.gate.state = 'done'; this.arena.on = false;
    this.teles.n = 0; this.foes.n = 0; this.state = 'won'; this.choices = null; this.pending = 0;
    // Everything else falls apart with its master.
    const en = this.en;
    for (let i = 0; i < en.n; i++) if (en.alive[i] === 1) { this.ev.push(E.Kill, en.x[i], en.y[i] + 0.5, en.z[i], en.type[i], en.elite[i]); en.remove(i); this.kills++; }
    this.loot.pullAll();
  }
  private nightEnds() {
    this.clock = 0; this.endless = true;
    if (this.boss) { this.en.remove(this.en.boss); this.boss = null; this.teles.n = 0; this.foes.n = 0; }
    this.arena.on = false; this.gate.state = 'done';
    this.ev.push(E.Endless);
  }

  // ---------------------------------------------------------------- tick
  tick(it: Intent & { use?: boolean }) {
    const dt = TICK;
    if (this.state !== 'play') {
      this.over += dt; this.time += dt;
      if (this.state === 'won') { it = { ...it, jump: false }; this.player.step(it, dt); this.loot.tick(this, dt); }
      else this.player.step({ x: 0, z: 0, jump: false, slide: false }, dt);
      if (this.state === 'dead') this.en.tick(this, dt);
      return;
    }
    if (this.choices) return;
    if (this.pending > 0) { this.choices = rollChoices(this); return; }
    this.tickNo++; this.time += dt;
    if (this.endless) this.endlessTime += dt;
    else if ((this.clock -= dt) <= 0) this.nightEnds();
    this.invuln -= dt; this.comboT -= dt; this.hourglassCd -= dt; this.hourglassT -= dt;
    this.enemyTime = this.hourglassT > 0 ? TT.hourglass.slow : 1;
    this.stealBudget = Math.min(RUN.lifeStealCap, this.stealBudget + RUN.lifeStealCap * dt);
    if (this.stats.regen > 0) this.heal(this.stats.regen * dt, true);

    this.player.step(it, dt);
    this.keepInArena();
    this.refreshPower();
    if (this.spawning) this.spawner(dt);
    this.en.tick(this, dt);
    this.boss?.tick(this, dt * (this.enemyTime < 1 ? 0.6 : 1));
    for (const w of this.weapons) tickWeapon(this, w, dt);
    tickShots(this, dt); tickZones(this, dt); this.tricks(dt);
    this.foes.tick(this, dt * this.enemyTime);
    this.teles.tick(this, dt);
    this.loot.tick(this, dt);
    this.smashUrns();
    this.findNear();
    if (it.use && !this.useHeld) this.use();
    this.useHeld = !!it.use;
  }
  private keepInArena() {
    const a = this.arena, p = this.player;
    if (!a.on) return;
    const dx = p.x - a.x, dz = p.z - a.z, d = Math.hypot(dx, dz), R = a.r - MOVE.radius;
    if (d <= R) return;
    const nx = dx / d, nz = dz / d;
    p.x = a.x + nx * R; p.z = a.z + nz * R;
    const out = p.vx * nx + p.vz * nz;
    if (out > 0) { p.vx -= nx * out * 1.3; p.vz -= nz * out * 1.3; }
    p.sync();
  }
  dispose() { this.player.dispose(); this.world.free(); }
}
