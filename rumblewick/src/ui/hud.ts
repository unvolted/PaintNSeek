import type { Run } from '../sim/run';
import { ITEMS } from '../data/items';
import { xpNeed } from '../data/run';
import { h, time, clear } from './dom';
import { icon } from './icons';
import { MiniMap } from './minimap';

/** In-run overlay. Only touches the DOM when a value changed. */
export class Hud {
  readonly root: HTMLElement; readonly map: MiniMap;
  private el: Record<string, HTMLElement> = {}; private last: Record<string, string | number> = {};
  private toasts: HTMLElement; private hurtT = 0; private vign: HTMLElement;
  constructor(private run: Run) {
    const q = <T extends HTMLElement>(k: string, e: T) => ((this.el[k] = e), e);
    this.map = new MiniMap(run);
    this.root = h('div.hud', {},
      (this.vign = h('div.vignette')),
      h('div.xp', {}, q('xpFill', h('div.xp-fill')), q('level', h('div.xp-level'))),
      h('div.clock', {}, q('timer', h('div.clock-face')), q('phase', h('div.clock-note'))),
      q('boss', h('div.boss', { hidden: true }, q('bossName', h('div.boss-name')), h('div.boss-bar', {}, q('bossLag', h('div.boss-lag')), q('bossFill', h('div.boss-fill')), h('div.boss-mark')), q('beats', h('div.beats', {}, h('i'), h('i'), h('i'), h('i'))))),
      h('div.tally', {}, h('div.tally-row', {}, h('span', { html: icon('coin') }), q('coins', h('b')), q('chest', h('small'))), h('div.tally-row', {}, h('span', { html: icon('skull') }), q('kills', h('b')))),
      h('div.vitals', {},
        q('gear', h('div.gear')),
        h('div.hp', {}, h('span', { html: icon('heart') }), h('div.hp-bar', {}, q('hpLag', h('div.hp-lag')), q('hpFill', h('div.hp-fill')), q('hpText', h('div.hp-text'))))),
      h('div.right', {}, this.map.root, q('items', h('div.items'))),
      q('prompt', h('div.prompt', { hidden: true })),
      (this.toasts = h('div.toasts')),
      q('banner', h('div.banner', { hidden: true })),
    );
  }
  private set(k: string, v: string | number, f: (e: HTMLElement) => void) { if (this.last[k] !== v) { this.last[k] = v; f(this.el[k]); } }
  private text(k: string, v: string) { this.set(k, v, (e) => (e.textContent = v)); }
  private width(k: string, v: number) { const p = Math.round(Math.max(0, Math.min(1, v)) * 1000) / 10; this.set(k, p, (e) => (e.style.transform = `scaleX(${p / 100})`)); }

  update(dt: number, yaw: number) {
    const r = this.run, need = xpNeed(r.level);
    this.width('xpFill', r.xp / need); this.text('level', 'Level ' + r.level);
    this.text('timer', r.endless ? '+' + time(r.endlessTime) : time(r.clock));
    const note = r.endless ? 'Dawn never came' : r.boss ? '' : r.clock < 60 ? 'Break the clock now' : 'until dawn';
    this.set('phase', note, (e) => { e.textContent = note; e.parentElement!.classList.toggle('late', r.endless || r.clock < 60); });
    this.text('coins', String(Math.floor(r.coins))); this.text('kills', String(r.kills));
    const cost = r.chestCost; this.set('chest', cost + (r.coins >= cost ? 'y' : 'n'), (e) => { e.textContent = `chest ${cost}`; e.classList.toggle('ready', r.coins >= cost); });
    this.width('hpFill', r.hp / r.stats.maxHp); this.width('hpLag', r.hp / r.stats.maxHp); this.text('hpText', `${Math.ceil(r.hp)} / ${Math.round(r.stats.maxHp)}`);
    this.gear(); this.items();
    if (r.boss) {
      this.set('boss', 1, (e) => { e.hidden = false; e.classList.toggle('music', r.boss!.kind === 'piano'); }); this.text('bossName', r.boss.name);
      this.width('bossFill', r.boss.hp); this.width('bossLag', r.boss.hp);
      if (r.boss.kind === 'piano') this.set('beats', r.boss.beatNo & 3, (e) => [...e.children].forEach((c, i) => c.classList.toggle('on', i === (r.boss!.beatNo & 3))));
    } else this.set('boss', 0, (e) => (e.hidden = true));
    const n = r.near;
    this.set('prompt', n ? n.title + n.i + n.ok + n.cost : '', (e) => {
      e.hidden = !n; if (!n) return;
      clear(e); e.classList.toggle('no', !n.ok);
      e.append(h('kbd', {}, 'E'), h('div', {}, h('b', {}, `${n.verb}${n.cost ? ` for ${n.cost} coins` : ''}`), h('p', {}, h('em', {}, n.title), ' ' + (n.ok || n.kind !== 'chest' ? n.text : `You need ${n.cost - Math.floor(r.coins)} more coins.`))));
    });
    if (this.hurtT > 0) { this.hurtT -= dt; this.vign.style.opacity = String(Math.max(0, this.hurtT * 2.2)); }
    else { const low = r.hp / r.stats.maxHp; this.vign.style.opacity = low < 0.3 && r.state === 'play' ? String((0.3 - low) * 2.4) : '0'; }
    this.map.draw(yaw, dt);
  }
  private gear() {
    const r = this.run, sig = r.weapons.map((w) => w.def.id + w.level).join() + [...r.passives].map(([k, v]) => k + v.level).join();
    this.set('gear', sig, (e) => {
      clear(e);
      e.append(h('div.gear-row', {}, ...r.weapons.map((w) => h('div.slot.weapon', { title: w.def.name }, h('span', { html: icon(w.def.id) }), h('i', {}, String(w.level))))),
        h('div.gear-row.small', {}, ...[...r.passives].map(([id, p]) => h('div.slot', {}, h('span', { html: icon(id) }), h('i', {}, String(p.level))))));
    });
  }
  private items() {
    const r = this.run, sig = Array.from(r.items).join('');
    this.set('items', sig, (e) => { clear(e); ITEMS.forEach((it, i) => { if (r.items[i]) e.append(h(`div.item.r${it.rarity}`, { title: it.name }, h('span', { html: icon(it.id) }), r.items[i] > 1 ? h('i', {}, String(r.items[i])) : null)); }); });
  }
  hurt() { this.hurtT = 0.38; }
  toastItem(i: number) {
    const it = ITEMS[i], t = h(`div.toast.r${it.rarity}`, {}, h('span', { html: icon(it.id) }), h('div', {}, h('b', {}, it.name), h('p', {}, it.text)));
    this.toasts.append(t); setTimeout(() => t.classList.add('out'), 3600); setTimeout(() => t.remove(), 4100);
    while (this.toasts.children.length > 3) this.toasts.firstChild!.remove();
  }
  private bt = 0;
  banner(title: string, sub = '', secs = 3) {
    const e = this.el.banner; clearTimeout(this.bt); clear(e); e.hidden = false; e.classList.remove('go'); void e.offsetWidth; e.classList.add('go');
    e.append(h('b', {}, title)); if (sub) e.append(h('span', {}, sub)); this.bt = window.setTimeout(() => (e.hidden = true), secs * 1000);
  }
}
