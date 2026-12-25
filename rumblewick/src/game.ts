import { Loop } from './core/loop';
import { Input } from './core/input';
import { lerp } from './core/math';
import { FEEL } from './data/run';
import { PERKS, cogsFor, type MapId } from './data/meta';
import type { Mods } from './data/stats';
import { ENEMIES } from './data/enemies';
import { SHRINES } from './data/run';
import { CameraRig } from './render/camera';
import { Stage } from './render/stage';
import { RunView } from './render/runView';
import type { Models } from './render/models';
import { MenuScene } from './render/menuScene';
import { SaveStore } from './save/save';
import { Run } from './sim/run';
import { E } from './sim/events';
import { buildMap } from './world/maps';
import type { WeaponId } from './data/weapons';
import { Sound, type TrackId } from './audio/audio';
import { Hud } from './ui/hud';
import { h } from './ui/dom';
import { menuScreen, pauseScreen, resultsScreen, selectScreen, settingsScreen, unlockScreen, upgradeScreen } from './ui/screens';

type Mode = 'menu' | 'select' | 'unlocks' | 'run' | 'results';

/** Owns the state machine and connects simulation, rendering, input and UI. */
export class Game {
  readonly store = new SaveStore();
  readonly input: Input; readonly rig = new CameraRig(); readonly sound = new Sound(); readonly loop: Loop;
  mode: Mode = 'menu'; paused = false;
  run: Run | null = null; view: RunView | null = null; hud: Hud | null = null;
  /** Test hook: when set, it supplies the player's intent instead of the keyboard. */
  autopilot: ((r: Run) => { x: number; z: number; jump: boolean; slide: boolean; use?: boolean }) | null = null;
  private ui: HTMLElement; private screen: HTMLElement | null = null; private overlay: HTMLElement | null = null; private menu: MenuScene;
  private it = { x: 0, z: 0, jump: false, slide: false, use: false };
  private stop = 0; private stopGap = 0; private quit = false; private shownChoices: unknown = null;
  private last: { hero: string; map: MapId } = { hero: 'maud', map: 'harbor' };

  constructor(readonly stage: Stage, readonly models: Models) {
    this.ui = document.getElementById('ui')!;
    this.input = new Input(stage.renderer.domElement);
    this.input.onUnlock = () => this.pause();
    this.input.onKey = (c) => this.key(c);
    stage.onResize = (a) => { this.rig.cam.aspect = a; this.rig.cam.updateProjectionMatrix(); this.menu?.resize(a); };
    this.menu = new MenuScene(models, stage.scene);
    this.loop = new Loop(() => this.tick(), (a, dt) => this.frame(a, dt));
    this.applySettings(); stage.resize();
    let hovered: Element | null = null;
    addEventListener('rw-buy', () => this.sound.play('ui_buy'));
    this.ui.addEventListener('pointerover', (e) => { const b = (e.target as Element).closest('button'); if (b && b !== hovered && !b.disabled) this.sound.play('ui_hover'); hovered = b; });
    this.ui.addEventListener('click', (e) => { const b = (e.target as Element).closest('button'); if (b) this.sound.play('ui_click'); });
    addEventListener('visibilitychange', () => { if (document.hidden) this.pause(); });
    this.go('menu'); this.loop.start();
  }

  // ---------------------------------------------------------------- screens
  private show(el: HTMLElement | null) { this.screen?.remove(); this.screen = el; if (el) this.ui.append(el); }
  private over(el: HTMLElement | null) { this.overlay?.remove(); this.overlay = el; if (el) { this.ui.append(el); el.querySelector<HTMLElement>('.btn.main,.card')?.focus({ preventScroll: true }); } }
  go(to: Mode | 'settings' | 'play' | 'back') {
    if (to === 'settings') { this.over(settingsScreen(this.store, () => this.applySettings(), () => this.over(this.mode === 'run' && this.paused ? this.pauseOverlay() : null))); return; }
    if (to === 'play' || to === 'back' || to === 'run' || to === 'results') return;
    this.endRun(); this.over(null); this.mode = to; this.sound.music('menu'); this.sound.muffle(false); this.menu.show(to === 'select' ? 'select' : 'menu', this.store.data.lastHero);
    const g = (t: Parameters<Game['go']>[0]) => this.go(t);
    if (to === 'menu') this.show(menuScreen(this.store, g));
    else if (to === 'select') this.show(selectScreen(this.store, g, (hero, map) => void this.start(hero, map), (id) => this.menu.hero(id)));
    else this.show(unlockScreen(this.store, g));
  }
  private key(c: string) {
    if (this.mode === 'run' && this.run) {
      if (this.run.choices && this.overlay?.classList.contains('upgrade')) { const n = ['Digit1', 'Digit2', 'Digit3'].indexOf(c); if (n >= 0) this.choose(n); if (c === 'KeyR') this.reroll(); return; }
      if (c === 'Escape' || c === 'KeyP') { if (this.overlay?.classList.contains('settings')) this.over(this.pauseOverlay()); else if (this.paused) this.resume(); else this.pause(); }
    } else if (c === 'Escape') { if (this.overlay) this.over(null); else if (this.mode !== 'menu' && this.mode !== 'results') this.go('menu'); }
  }
  private pauseOverlay() { return pauseScreen(this.run!, { resume: () => this.resume(), settings: () => this.go('settings'), quit: () => { this.quit = true; this.finish(); } }); }
  pause() { if (this.mode !== 'run' || !this.run || this.paused || this.run.choices || this.run.state !== 'play') return; this.paused = true; this.input.capture(false); this.over(this.pauseOverlay()); }
  resume() { this.paused = false; this.over(null); this.input.clearHits(); this.input.capture(true); }

  // ---------------------------------------------------------------- run
  async start(hero: string, map: MapId, seed = (Math.random() * 2 ** 31) | 0) {
    const s = this.store.data; s.lastHero = hero; s.lastMap = map; this.store.write(); this.last = { hero, map };
    this.endRun(); this.over(null); this.show(h('section.screen.loading', {}, h('h2.title', {}, 'Winding the clocks')));
    await new Promise((r) => setTimeout(r, 40)); // let the message paint
    const meta: Mods = {}; for (const p of PERKS) if (p.stat && s.perks[p.id]) meta[p.stat] = p.per * s.perks[p.id];
    const perk = (id: string) => (s.perks[id] ?? 0) * PERKS.find((p) => p.id === id)!.per;
    this.begin(new Run({ def: buildMap(map, seed), map, hero, seed, meta, startCoins: perk('purse'), rerolls: perk('reroll'), weapons: s.weapons as WeaponId[] }));
  }
  /** Attach view and HUD to a prepared run. */
  begin(run: Run) {
    if (this.run) this.endRun();
    this.over(null); this.menu.show(null); this.run = run; const q = this.store.data.settings;
    this.view = new RunView(run, this.models, this.stage.scene, this.rig, { flashes: q.flashes, numbers: q.numbers, shadows: q.quality !== 'low' });
    this.view.numbers.enabled = q.numbers; this.stage.renderer.shadowMap.needsUpdate = true;
    this.hud = new Hud(run); this.show(this.hud.root); this.rig.reset(run.player.yaw);
    this.mode = 'run'; this.paused = false; this.quit = false; this.stop = 0; this.shownChoices = null; this.input.clearHits(); this.input.capture(true);
    this.sound.music(this.track()); this.sound.muffle(false);
    this.hud.banner(run.opt.map === 'greenhouse' ? 'Overgrown Greenhouse' : 'Harbor Town', 'Find the boss gate before dawn', 3.5);
  }
  private track(): TrackId | null { const r = this.run!; return r.state === 'won' ? null : r.boss ? 'boss' : r.endless ? 'endless' : r.opt.map === 'greenhouse' ? 'greenhouse' : 'harbor'; }
  private endRun() { this.sound.slideAt(0); this.view?.dispose(); this.run?.dispose(); this.view = null; this.run = null; this.hud = null; this.paused = false; this.input.capture(false); this.loop.timeScale = 1; }
  private choose(i: number) { if (!this.run?.choices) return; this.run.choose(i); this.over(null); this.shownChoices = null; if (!this.run.pending) this.input.capture(true); }
  private reroll() { if (this.run?.reroll()) this.showChoices(); }
  private showChoices() { this.shownChoices = this.run!.choices; this.over(upgradeScreen(this.run!, (i) => this.choose(i), () => this.reroll())); }
  private finish() {
    const r = this.run!; if (this.mode !== 'run') return;
    const s = this.store.data, win = r.state === 'won', kind = r.opt.map === 'greenhouse' ? 'piano' : 'clock', firstBoss = win && !s.bosses.includes(kind);
    const cogs = cogsFor({ minutes: (r.time - r.endlessTime) / 60, kills: r.kills, level: r.level, elites: r.eliteKills, boss: win, firstBoss, endlessMinutes: r.endlessTime / 60 });
    const o = { win, cogs, firstBoss, quit: this.quit, bestTime: r.time > s.bestTime, bestKills: r.kills > s.bestKills, saved: true };
    s.cogs += cogs; s.earned += cogs; s.runs++; if (win) { s.wins++; if (firstBoss) s.bosses.push(kind); } s.bestTime = Math.max(s.bestTime, r.time); s.bestKills = Math.max(s.bestKills, r.kills);
    o.saved = this.store.write();
    this.mode = 'results'; this.sound.music('menu'); this.sound.muffle(false); this.sound.slideAt(0); this.input.capture(false); this.show(null);
    this.over(resultsScreen(r, o, this.store, { again: () => void this.start(this.last.hero, this.last.map), menu: () => this.go('menu'), shop: () => this.go('unlocks') }));
  }

  // ---------------------------------------------------------------- loop
  private tick() {
    const r = this.run; if (!r || this.mode !== 'run' || this.paused) return;
    if (this.autopilot) Object.assign(this.it, { use: false }, this.autopilot(r));
    else {
      const I = this.input, f = +I.down('KeyW', 'ArrowUp') - +I.down('KeyS', 'ArrowDown'), s = +I.down('KeyD', 'ArrowRight') - +I.down('KeyA', 'ArrowLeft'), sn = Math.sin(this.rig.yaw), cs = Math.cos(this.rig.yaw);
      this.it.x = sn * f - cs * s; this.it.z = cs * f + sn * s; this.it.jump = I.down('Space'); this.it.slide = I.down('ShiftLeft', 'ShiftRight'); this.it.use = I.down('KeyE');
    }
    r.tick(this.it);
    if (r.choices && this.shownChoices !== r.choices && !this.autopilot) { this.input.capture(false); this.showChoices(); }
    if (r.over > (r.state === 'won' ? 4 : 2.6)) this.finish();
  }
  private react(t: E, x: number, y: number, z: number, a: number, b: number, c: number, e: number) {
    this.view!.event(t, x, y, z, a, b, c, e); this.hear(t, x, z, a, b);
    const H = this.hud!, r = this.run!;
    switch (t) {
      case E.Hit: if (b && this.stopGap <= 0 && a > 12) { this.stop = FEEL.hitStop; this.stopGap = FEEL.hitStopGap; } break;
      case E.Hurt: H.hurt(); break;
      case E.Item: H.toastItem(a); break;
      case E.BossWarn: H.banner(r.boss?.name ?? '', r.opt.map === 'greenhouse' ? 'She keeps strict time' : 'It is later than you think', 3); break;
      case E.BossPhase: H.banner('Overwound', 'Faster now', 2); break;
      case E.BossDead: H.banner('Broken!', 'Dawn may begin', 4); this.stop = 0.25; break;
      case E.Endless: H.banner('Dawn did not come', 'The night keeps growing. Last as long as you can.', 4.5); break;
      case E.Rush: H.banner(`${ENEMIES[a].name} rush`, '', 2.2); break;
      case E.Revive: H.banner('Second Midnight', '', 2); break;
      case E.Shrine: if (b) { const s = r.shrines[c]; H.banner(SHRINES[s.id].name, s.id === 'wishing' ? (a ? 'The well pays out' : 'The well keeps it') : s.id === 'bell' ? 'Here they come' : 'It is done', 2.2); } break;
      case E.Dead: H.banner('Oh dear', '', 2.6); break;
    }
  }
  /** Sound for one simulation event. */
  private hear(t: E, x: number, z: number, a: number, b: number) {
    const S = this.sound, r = this.run!, at: [number, number] = [x, z];
    switch (t) {
      case E.Jump: S.play('jump', { rate: a ? 1.28 : 1 }); break;
      case E.Land: if (a > 0.6) S.play('land', { gain: Math.min(1.5, 0.45 + a * 0.13), rate: Math.max(0.75, 1.1 - a * 0.03) }); break;
      case E.Splash: S.play('splash'); break;
      case E.Fire: { const w = r.weapons[a]; if (w) S.play(`w_${w.def.id}`, { at }); break; }
      case E.Cone: S.play('w_foghorn'); break;
      case E.Bolt: S.play('w_kite', { at, gain: 0.8 }); break;
      case E.Blast: S.play('boom', { at, gain: Math.min(1.3, 0.5 + a * 0.12) }); break;
      case E.Hit: if (b) S.play('crit', { at }); else S.play('hit', { at }); break;
      case E.Kill: S.play('death', { at, gain: b ? 1.6 : 1, rate: b ? 0.75 : 1, jitter: 0.12 }); break;
      case E.Elite: S.play('elite', { at }); break;
      case E.Shoot: S.play('shoot', { at }); break;
      case E.Hurt: S.play('hurt'); break;
      case E.Heal: if (a >= 5) S.play('heal'); break;
      case E.Xp: S.play('xp', { rate: Math.pow(2, Math.min(FEEL.comboMax, b) / 12), jitter: 0 }); break;
      case E.Coin: S.play('coin'); break;
      case E.Magnet: S.play('item', { rate: 1.3 }); break;
      case E.LevelUp: S.play('level', { jitter: 0 }); break;
      case E.Chest: S.play('chest'); break;
      case E.Item: S.play('item', { jitter: 0 }); break;
      case E.Shrine: S.play('shrine'); break;
      case E.Smash: S.play('smash', { at }); break;
      case E.Rush: S.play('rush'); break;
      case E.BossWarn: S.play('boss_warn', { jitter: 0 }); break;
      case E.BossHere: case E.BossPhase: S.play('roar'); break;
      case E.Slam: S.play('slam', { at }); break;
      case E.Beat: S.play('beat', { rate: b === 0 && a === 0 ? 1.5 : 1, jitter: 0 }); break;
      case E.BossDead: S.play('boss_dead', { jitter: 0 }); break;
      case E.Endless: S.play('endless', { jitter: 0 }); break;
      case E.Revive: S.play('revive'); break;
      case E.Dead: S.play('player_death', { jitter: 0 }); break;
    }
  }
  private frame(alpha: number, dt: number) {
    const r = this.run, v = this.view;
    this.stage.adapt(this.loop.frameMs, dt); // resizing clears the canvas, so it must happen before drawing
    if (r && v && this.mode !== 'menu') {
      if (this.mode === 'run' && !this.paused && !r.choices) this.rig.look2d(this.input.dx, this.input.dy);
      const frozen = this.paused || !!r.choices || this.mode === 'results', d = frozen ? 0 : dt * this.loop.timeScale;
      this.stop -= dt; this.stopGap -= dt;
      this.loop.timeScale = this.stop > 0 ? FEEL.hitStopScale : r.state !== 'play' ? 0.55 : 1;
      const a = frozen ? 1 : alpha, p = r.player;
      this.sound.listen(p.x, p.z, this.rig.yaw);
      if (this.hud) r.ev.drain((...q) => this.react(...q));
      if (this.mode === 'run') { this.sound.music(this.track()); this.sound.muffle(frozen); this.sound.slideAt(!frozen && p.sliding && p.grounded ? p.speed : 0); }
      this.rig.update(dt, lerp(p.px, p.x, a), lerp(p.py, p.y, a), lerp(p.pz, p.z, a), frozen ? 9 : p.speed, r.world, p.collider, r.boss ? 1.35 : 1);
      v.update(a, d);
      if (this.mode === 'run') this.hud!.update(dt, this.rig.yaw);
      this.stage.render(this.rig.cam);
    } else { this.menu.update(dt); this.stage.render(this.menu.cam); }
    this.input.endFrame();
  }
  applySettings() {
    const s = this.store.data.settings, R = this.rig;
    R.sensitivity = s.sensitivity; R.invertY = s.invertY; R.shakeAmount = s.shake; R.fov = s.fov;
    this.stage.setMaxRatio(s.quality === 'low' ? 0.75 : s.quality === 'medium' ? 1 : Math.min(devicePixelRatio, 1.75));
    this.sound.volumes(s.music, s.sfx);
    if (this.view) { this.view.numbers.enabled = s.numbers; this.view.setFlashes(s.flashes); }
  }
}
