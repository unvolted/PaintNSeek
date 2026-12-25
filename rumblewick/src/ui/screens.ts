import type { Run } from '../sim/run';
import type { SaveStore, Settings } from '../save/save';
import { HEROES, type HeroDef } from '../data/heroes';
import { MAPS, PERKS, perkCost, type MapId } from '../data/meta';
import { WEAPONS, weaponById, type WeaponDef } from '../data/weapons';
import { ITEMS } from '../data/items';
import { PASSIVES, RARITIES, STAT_INFO, formatStat, type StatKey } from '../data/stats';
import type { Choice } from '../sim/upgrades';
import { clear, h, short, time } from './dom';
import { icon } from './icons';

export type Go = (to: 'menu' | 'select' | 'unlocks' | 'settings' | 'play' | 'back') => void;
const btn = (label: string, on: () => void, cls = '') => h(`button.btn${cls ? '.' + cls : ''}` as 'button', { type: 'button', onclick: on }, label);
const cogs = (n: number) => h('span.cogs', {}, h('span', { html: icon('cog') }), h('b', {}, short(n)));

export function menuScreen(store: SaveStore, go: Go): HTMLElement {
  const s = store.data;
  return h('section.screen.menu', {},
    h('div.menu-left', {},
      h('h1.logo', { 'aria-label': 'Rumblewick' }, ...[...'Rumblewick'].map((c, i) => h('span', { style: `--i:${i}` }, c))),
      h('p.tagline', {}, 'It is midnight. The teapots are awake.'),
      h('nav.menu-nav', {}, btn('Go outside', () => go('select'), 'main'), btn('Workshop', () => go('unlocks')), btn('Settings', () => go('settings'))),
      h('div.menu-foot', {}, cogs(s.cogs), s.runs ? h('span', {}, `${s.runs} ${s.runs === 1 ? 'night' : 'nights'} out, ${s.wins} won`) : h('span', {}, 'First night? Walk with WASD, look with the mouse, hold Shift to slide.')),
      store.recovered ? h('p.warn', {}, 'Your save file was damaged, so a new one was started. The old one was kept in browser storage.') : null,
      store.ok ? null : h('p.warn', {}, 'This browser is blocking storage. Progress will be lost when you close the page.')));
}

export function selectScreen(store: SaveStore, go: Go, start: (hero: string, map: MapId) => void, preview: (hero: string) => void): HTMLElement {
  const s = store.data; let hero = s.lastHero, map = s.lastMap as MapId;
  const info = h('div.hero-info'), heroes = h('div.pick-row'), maps = h('div.map-row');
  const buy = (cost: number, list: string[], id: string) => { if (s.cogs < cost || list.includes(id)) return false; s.cogs -= cost; list.push(id); store.write(); dispatchEvent(new Event('rw-buy')); return true; };
  const goBtn = btn('Start the night', () => start(hero, map), 'main'), purse = h('div.purse');
  const draw = () => {
    clear(purse).append(cogs(s.cogs));
    clear(heroes).append(...HEROES.map((d) => { const own = s.heroes.includes(d.id); return h(`button.pick${hero === d.id ? '.on' : ''}${own ? '' : '.locked'}` as 'button', { type: 'button', onclick: () => { hero = d.id; preview(hero); draw(); } }, h('span', { html: icon(own ? d.weapon : 'lock') }), h('b', {}, d.name), h('small', {}, d.title)); }));
    const d = HEROES.find((x) => x.id === hero)!, own = s.heroes.includes(hero), w = weaponById(d.weapon);
    clear(info).append(h('h2', {}, d.name), h('p.blurb', {}, d.blurb), h('p.trait', {}, d.traitText), h('div.starts', {}, h('span', { html: icon(w.id) }), h('div', {}, h('b', {}, w.name), h('p', {}, w.desc))),
      own ? '' : btn(`Unlock ${d.name} for ${d.cost} cogs`, () => { if (buy(d.cost, s.heroes, d.id)) draw(); }, s.cogs >= d.cost ? 'buy' : 'cant'));
    clear(maps).append(...MAPS.map((m) => { const o = s.maps.includes(m.id); return h(`button.mapcard.${m.id}${map === m.id ? '.on' : ''}${o ? '' : '.locked'}` as 'button', { type: 'button', onclick: () => { if (!o && !buy(m.cost, s.maps, m.id)) { flash(m.id); return; } map = m.id; draw(); }, 'data-id': m.id }, h('div.mapart'), h('b', {}, m.name), h('p', {}, o ? m.text : `Unlock for ${m.cost} cogs. You have ${s.cogs}.`)); }));
    const ready = own && s.maps.includes(map); goBtn.toggleAttribute('disabled', !ready); goBtn.textContent = own ? 'Start the night' : `${d.name} is locked`;
  };
  const flash = (id: string) => { const e = maps.querySelector(`[data-id=${id}]`); e?.classList.remove('nope'); void (e as HTMLElement)?.offsetWidth; e?.classList.add('nope'); };
  draw(); preview(hero);
  return h('section.screen.select', {}, h('header', {}, btn('Back', () => go('menu'), 'quiet'), h('h2.title', {}, 'Who goes out tonight?'), purse), h('div.select-left', {}, heroes, info), h('div.select-right', {}, h('h3', {}, 'Where'), maps, goBtn));
}

export function upgradeScreen(run: Run, choose: (i: number) => void, reroll: () => void): HTMLElement {
  const card = (c: Choice, i: number) => {
    const isNew = c.kind === 'weapon' ? c.level === 1 : c.kind === 'passive' && c.level === 1;
    const tag = c.kind === 'weapon' ? (isNew ? 'New weapon' : `Weapon, level ${c.level}`) : c.kind === 'passive' ? (isNew ? 'New passive' : `Passive, level ${c.level}`) : 'Treat';
    const bonus = c.kind === 'weapon' && !isNew ? `${['+6%', '+14%', '+26%', '+45%'][c.rarity]} base damage` : '';
    return h(`button.card.r${c.rarity}` as 'button', { type: 'button', style: `--i:${i}`, onclick: () => choose(i) }, h('span.hole'), h('span.rar', {}, RARITIES[c.rarity]), h('span.art', { html: icon(c.id) }), h('b', {}, c.title), h('small', {}, tag), h('p', {}, c.text), bonus ? h('p.bonus', {}, bonus) : null, h('kbd', {}, String(i + 1)));
  };
  return h('section.screen.overlay.upgrade', {}, h('h2.title', {}, `Level ${run.level - run.pending + 1}`), h('p.sub', {}, run.pending > 1 ? `Choose one. ${run.pending - 1} more after this.` : 'Choose one'), h('div.cards', {}, ...run.choices!.map(card)),
    run.rerolls > 0 ? btn(`Reroll (${run.rerolls} left)`, reroll, 'quiet') : null);
}

function buildPanel(run: Run): HTMLElement {
  const keys: StatKey[] = ['maxHp', 'regen', 'armor', 'lifeSteal', 'damage', 'attackSpeed', 'projectiles', 'area', 'crit', 'critDamage', 'knockback', 'duration', 'moveSpeed', 'jumps', 'jumpHeight', 'pickup', 'luck', 'coinGain', 'xpGain'];
  const total = run.weapons.reduce((a, w) => a + w.dealt, run.itemDamage) || 1;
  const row = (id: string, name: string, lv: string, v: number) => h('div.dmg', {}, h('span', { html: icon(id) }), h('div', {}, h('div.dmg-top', {}, h('b', {}, name), h('small', {}, lv), h('i', {}, short(v))), h('div.dmg-bar', {}, h('div', { style: `width:${(v / total) * 100}%` }))));
  return h('div.build', {},
    h('div.panel', {}, h('h3', {}, 'Weapons'), ...run.weapons.map((w) => row(w.def.id, w.def.name, 'level ' + w.level, w.dealt)), run.itemDamage ? row('boots', 'Items', '', run.itemDamage) : null,
      h('h3', {}, 'Passives'), run.passives.size ? h('div.mini', {}, ...[...run.passives].map(([id, p]) => h('span.chip', {}, h('span', { html: icon(id) }), `${PASSIVES.find((x) => x.id === id)!.name} ${p.level}`))) : h('p.empty', {}, 'None yet. Level up to choose some.'),
      h('h3', {}, 'Items'), run.items.some((n) => n > 0) ? h('div.itemlist', {}, ...ITEMS.map((it, i) => (run.items[i] ? h(`div.itemrow.r${it.rarity}`, {}, h('span', { html: icon(it.id) }), h('div', {}, h('b', {}, it.name + (run.items[i] > 1 ? ` ×${run.items[i]}` : '')), h('p', {}, it.text))) : null))) : h('p.empty', {}, 'None yet. Chests hold them.')),
    h('div.panel.stats', {}, h('h3', {}, 'Stats'), h('dl', {}, ...keys.flatMap((k) => [h('dt', {}, STAT_INFO[k].name), h('dd', {}, formatStat(k, run.stats[k]))]))));
}

export function pauseScreen(run: Run, on: { resume(): void; settings(): void; quit(): void }): HTMLElement {
  let armed = false;
  const quit = btn('Give up this night', () => { if (armed) on.quit(); else { armed = true; quit.textContent = 'Really give up?'; } }, 'quiet');
  return h('section.screen.overlay.pause', {}, h('header', {}, h('h2.title', {}, 'Paused'), h('span.sub', {}, `${run.hero.name}, level ${run.level}, ${run.endless ? 'after midnight' : time(run.clock) + ' until dawn'}`)), buildPanel(run), h('footer', {}, btn('Keep going', on.resume, 'main'), btn('Settings', on.settings), quit));
}

export interface Outcome { win: boolean; cogs: number; firstBoss: boolean; bestTime: boolean; bestKills: boolean; quit: boolean; saved: boolean }
export function resultsScreen(run: Run, o: Outcome, store: SaveStore, on: { again(): void; menu(): void; shop(): void }): HTMLElement {
  const cheapest = [...HEROES.filter((x) => !store.data.heroes.includes(x.id)), ...WEAPONS.filter((x) => !store.data.weapons.includes(x.id)), ...MAPS.filter((x) => !store.data.maps.includes(x.id))].sort((a, b) => a.cost - b.cost)[0];
  const stat = (k: string, v: string, best = false) => h('div.rstat', {}, h('b', {}, v), h('span', {}, k), best ? h('em', {}, 'Best yet') : null);
  const title = o.win ? 'The clock is broken' : o.quit ? 'Home early' : run.endless ? 'The night won' : 'Tidied away';
  const sub = o.win ? (run.opt.map === 'greenhouse' ? 'The Baroness has played her last note. Dawn comes up green.' : 'Old Tock has stopped. Dawn is allowed to happen.') : o.quit ? 'The furniture is relieved.' : run.endless ? 'You outlived the dawn that never came.' : 'The household goods return to their shelves, very pleased with themselves.';
  return h(`section.screen.overlay.results${o.win ? '.win' : ''}` as 'section', {}, h('header', {}, h('h2.title', {}, title), h('p.sub', {}, sub)),
    h('div.rrow', {}, stat('survived', time(run.time), o.bestTime), stat('put back in cupboards', short(run.kills), o.bestKills), stat('level', String(run.level)), stat('biggest hit', short(run.bestHit)), stat('chests', String(run.chestsOpened))),
    h('div.payout', {}, h('span', { html: icon('cog') }), h('b', {}, `+${o.cogs} cogs`), h('span', {}, `${short(store.data.cogs)} in your pocket.${cheapest ? (cheapest.cost <= store.data.cogs ? ` You can unlock ${cheapest.name}.` : ` ${cheapest.name} costs ${cheapest.cost}.`) : ''}`), o.saved ? null : h('em.warn', {}, 'Could not save.')),
    buildPanel(run), h('footer', {}, btn('Go again', on.again, 'main'), btn('Workshop', on.shop, cheapest && cheapest.cost <= store.data.cogs ? 'buy' : ''), btn('Main menu', on.menu, 'quiet')));
}

export function unlockScreen(store: SaveStore, go: Go): HTMLElement {
  const body = h('div.shop'), purse = h('div.purse');
  const draw = () => {
    const s = store.data, top = body.scrollTop; clear(purse).append(cogs(s.cogs));
    const pay = (c: number, f: () => void) => () => { if (s.cogs < c) return; s.cogs -= c; f(); store.write(); dispatchEvent(new Event('rw-buy')); draw(); };
    const tile = (ic: string, name: string, text: string, cost: number | null, act: () => void, pips = '') => h(`div.tile${cost === null ? '.owned' : ''}` as 'div', {}, h('span', { html: icon(ic) }), h('div', {}, h('b', {}, name), h('p', {}, text), pips ? h('i.pips', {}, pips) : null), cost === null ? h('span.have', {}, pips ? 'Full' : 'Yours') : btn(String(cost), act, s.cogs >= cost ? 'buy' : 'cant'));
    clear(body).append(
      h('h3', {}, 'Permanent perks'), h('div.tiles', {}, ...PERKS.map((p) => { const n = s.perks[p.id] ?? 0, full = n >= p.ranks, c = full ? null : perkCost(p, n); return tile(p.icon, p.name, p.text, c, pay(c ?? 0, () => (s.perks[p.id] = n + 1)), '●'.repeat(n) + '○'.repeat(p.ranks - n)); })),
      h('h3', {}, 'Weapons'), h('div.tiles', {}, ...WEAPONS.map((w: WeaponDef) => tile(w.id, w.name, w.desc, s.weapons.includes(w.id) ? null : w.cost, pay(w.cost, () => s.weapons.push(w.id))))),
      h('h3', {}, 'Heroes'), h('div.tiles', {}, ...HEROES.map((d: HeroDef) => tile(d.weapon, `${d.name}, ${d.title.toLowerCase()}`, d.traitText, s.heroes.includes(d.id) ? null : d.cost, pay(d.cost, () => s.heroes.push(d.id))))),
      h('h3', {}, 'Places'), h('div.tiles', {}, ...MAPS.map((m) => tile('gate', m.name, m.text, s.maps.includes(m.id) ? null : m.cost, pay(m.cost, () => s.maps.push(m.id))))));
    body.scrollTop = top;
  };
  draw();
  return h('section.screen.unlocks', {}, h('header', {}, btn('Back', () => go('menu'), 'quiet'), h('h2.title', {}, 'Workshop'), purse), body);
}

export function settingsScreen(store: SaveStore, apply: () => void, close: () => void): HTMLElement {
  const s = store.data.settings; let armed = false;
  const save = () => { apply(); store.write(); };
  const slide = (label: string, k: 'music' | 'sfx' | 'sensitivity' | 'shake' | 'fov', lo: number, hi: number, step: number, fmt: (v: number) => string) => {
    const out = h('output', {}, fmt(s[k])), id = 'set-' + k;
    const inp = h('input', { type: 'range', id, min: lo, max: hi, step, oninput: () => { s[k] = +inp.value; out.textContent = fmt(s[k]); save(); } }); inp.value = String(s[k]);
    return h('div.opt', {}, h('label', { for: id }, label), inp, out);
  };
  const flip = (label: string, k: 'invertY' | 'flashes' | 'numbers', note = '') => { const inp = h('input', { type: 'checkbox', id: 'set-' + k, onchange: () => { s[k] = inp.checked; save(); } }); inp.checked = s[k]; return h('div.opt', {}, h('label', { for: 'set-' + k }, label, note ? h('small', {}, note) : null), inp); };
  const q = h('select', { id: 'set-q', onchange: () => { s.quality = q.value as Settings['quality']; save(); } }, ...(['low', 'medium', 'high'] as const).map((v) => h('option', { value: v }, v[0].toUpperCase() + v.slice(1)))); q.value = s.quality;
  const pct = (v: number) => Math.round(v * 100) + '%';
  const wipe = btn('Erase all progress', () => { if (!armed) { armed = true; wipe.textContent = 'Erase everything? Click again'; return; } store.reset(); armed = false; wipe.textContent = 'Erased'; }, 'quiet');
  return h('section.screen.overlay.settings', {}, h('h2.title', {}, 'Settings'), h('div.opts', {},
    h('div.panel', {}, h('h3', {}, 'Sound'), slide('Music', 'music', 0, 1, 0.05, pct), slide('Effects', 'sfx', 0, 1, 0.05, pct), h('h3', {}, 'Comfort'), slide('Screen shake', 'shake', 0, 1, 0.1, pct), flip('Bright flashes', 'flashes', 'Turn off to soften hit flashes and rings'), flip('Damage numbers', 'numbers')),
    h('div.panel', {}, h('h3', {}, 'Camera'), slide('Mouse speed', 'sensitivity', 0.2, 3, 0.05, (v) => v.toFixed(2)), slide('Field of view', 'fov', 55, 95, 1, (v) => v + '°'), flip('Invert vertical look', 'invertY'), h('h3', {}, 'Picture'), h('div.opt', {}, h('label', { for: 'set-q' }, 'Quality', h('small', {}, 'Shadows change on the next run')), q),
      h('h3', {}, 'Keys'), h('p.keys', {}, h('kbd', {}, 'W A S D'), ' move ', h('kbd', {}, 'Space'), ' jump ', h('kbd', {}, 'Shift'), ' slide ', h('kbd', {}, 'E'), ' use ', h('kbd', {}, 'Esc'), ' pause'))),
    h('footer', {}, btn('Done', close, 'main'), wipe));
}
