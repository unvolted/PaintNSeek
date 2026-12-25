/** Original icon set, drawn as small SVGs on a 48x48 grid with one outline weight. */
const Y = '#f2b447', A = '#ffd98a', T = '#5fa3a8', R = '#d9583b', M = '#b04a5a', V = '#8f7bd6', C = '#e9dcc0', B = '#8a5a3c', S = '#c9ced1', G = '#8fbf6a', K = '#2a2030', W = '#fff6e0';
const p = (d: string, f = 'none', x = '') => `<path d="${d}" fill="${f}" ${x}/>`;
const c = (x: number, y: number, r: number, f = 'none', e = '') => `<circle cx="${x}" cy="${y}" r="${r}" fill="${f}" ${e}/>`;
const e = (x: number, y: number, rx: number, ry: number, f: string, t = '') => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${f}" ${t ? `transform="${t}"` : ''}/>`;
const thin = 'stroke-width="2"';

const ART: Record<string, string> = {
  // weapons
  bees: e(18, 15, 7, 10, W, 'rotate(-25 18 15)') + e(31, 14, 7, 10, W, 'rotate(25 31 14)') + e(24, 29, 15, 10.5, Y) + p('M20 19.5v19M28 19.2v19.5', 'none', 'stroke-width="4.5"') + c(35, 27, 1.6, K) + p('M9 29l-5 1'),
  anchor: c(24, 9, 5, S) + p('M24 14v26M15 20h18', 'none', 'stroke-width="6"') + p('M24 14v26M15 20h18', 'none', `stroke="${T}" stroke-width="2.5"`) + p('M6 28c1 9 8 15 18 15s17-6 18-15l-6 4-4-3c-1 5-4 7-8 7s-7-2-8-7l-4 3z', T),
  letters: p('M5 14l35-5 4 24-35 6z', C) + p('M5 14l21 13L40 9', 'none') + c(25, 26, 5, R) + p('M23 26l2 2 3-4', 'none', thin),
  foghorn: p('M6 21l8-2v12l-8-2z', B) + p('M14 18L33 7v34L14 32z', R) + p('M33 7c5 5 5 29 0 34', C) + p('M40 16l5-3M41 24h6M40 32l5 3'),
  soap: p('M8 26c0-6 5-8 16-8s16 2 16 8v6c0 6-5 8-16 8S8 38 8 32z', T) + p('M15 28c4-2 14-2 18 0') + c(15, 12, 6, W) + c(27, 9, 4, W) + c(36, 13, 3, W),
  mortar: p('M13 42l3-24h16l3 24z', R) + p('M13 13h22v6H13z', M) + p('M15 28h18M14 35h20M24 28v7M20 21v7M29 21v7M19 35v7M30 35v7', 'none', thin) + c(24, 7, 4, S) + c(31, 5, 3, S),
  kite: p('M27 4L42 18 24 34 10 15z', V) + p('M27 4l-3 30M10 15l32 3', 'none', thin) + p('M24 34c-6 4 2 6-5 10', 'none') + p('M12 25l-8 10h6l-3 9 10-12h-6l3-7z', Y),
  ladle: p('M30 5l5 2-9 24-5-2z', S) + p('M8 29c0 8 6 13 13 13s13-5 13-13z', S) + p('M12 33c2 4 5 5 9 5', 'none', thin) + p('M37 14c5 5 6 11 3 17M8 21c-2-5 0-10 4-14'),
  // passives
  damage: p('M12 24l-2-11 5-1 2 7-1-11 5-1 2 11 1-11 5 1 0 11 3-7 5 2-5 18c-2 7-14 9-18 2z', A) + p('M14 38h17v6H14z', R),
  attackSpeed: c(24, 26, 16, C) + p('M24 26V15M24 26l7 5') + p('M20 5h8v5h-8z', Y) + p('M3 17h7M2 25h5M4 33h5', 'none', thin),
  projectiles: p('M9 8h9v14l-4.500 6L9 22z', Y) + p('M20 14h9v14l-4.500 6L20 28z', R) + p('M31 20h9v14l-4.500 6L31 34z', T),
  area: c(24, 24, 18, 'none', 'stroke-dasharray="6 5"') + c(24, 24, 9, Y) + p('M24 6V1M24 47v-5M6 24H1M47 24h-5'),
  crit: p('M24 3l5 14 15-3-10 11 9 12-15-3-5 12-4-13-15 1 10-11L6 12l14 4z', R) + c(24, 24, 5, A),
  moveSpeed: p('M7 13c7 2 10 9 17 11 8 2 17 2 17 9v5H9c-3-8-4-16-2-25z', B) + p('M9 38h34v4H9z', Y) + p('M20 24l4-5M26 26l3-5', 'none', thin) + p('M2 20h4M1 28h4', 'none', thin),
  jumps: p('M13 41h22v4H13z', B) + p('M15 38l18-4-18-5 18-5-18-5 18-4', 'none', `stroke="${S}" stroke-width="4"`) + p('M24 2l8 9H16z', G),
  pickup: p('M9 6h9v19c0 4 2 6 6 6s6-2 6-6V6h9v19c0 10-6 16-15 16S9 35 9 25z', R) + p('M9 6h9v7H9zM30 6h9v7h-9z', S),
  luck: p('M10 41L7 24C6 12 13 5 24 5s18 7 17 19l-3 17h-9l3-17c1-6-3-10-8-10s-9 4-8 10l3 17z', S) + [[12, 22], [15, 13], [33, 13], [36, 22]].map(([x, y]) => c(x, y, 1.6, K)).join(''),
  lifeSteal: e(16, 14, 9, 11, S, 'rotate(-35 16 14)') + p('M22 22l18 20', 'none', 'stroke-width="7"') + p('M22 22l18 20', 'none', `stroke="${S}" stroke-width="3"`) + p('M15 9c4 4 6 7 3 10-3 3-8 0-7-4 0-3 3-3 4-6z', R),
  // items
  thimble: p('M13 40l4-27c1-8 13-8 14 0l4 27z', S) + p('M11 38h26v5H11z', S) + [[20, 18], [27, 18], [19, 25], [28, 25], [18, 32], [24, 31], [30, 32]].map(([x, y]) => c(x, y, 1.3, K, 'stroke="none"')).join('') + p('M28 11l4 5'),
  biscuit: c(24, 26, 16, '#d9a05b') + [[18, 21], [28, 19], [31, 29], [21, 32], [25, 26]].map(([x, y]) => c(x, y, 1.8, B, 'stroke="none"')).join('') + p('M15 7c2-3-1-4 1-6M24 6c2-3-1-4 1-5M33 8c2-3-1-4 1-6', 'none', thin),
  wheel: c(24, 24, 17, B) + c(24, 24, 12, C) + p('M24 12v24M12 24h24M16 16l16 16M32 16L16 32', 'none', thin) + c(24, 24, 4, Y),
  button: c(24, 24, 17, Y) + c(24, 24, 11, A) + [[20, 20], [28, 20], [20, 28], [28, 28]].map(([x, y]) => c(x, y, 2, K, 'stroke="none"')).join(''),
  stub: p('M15 24c0-3 18-3 18 0v18H15z', C) + p('M15 27c3 6 5 0 7 5 1 3 4 2 4-3') + p('M24 23v-4') + p('M24 4c6 6 6 14 0 15-6-1-6-9 0-15z', Y) + p('M9 42h30', 'none', 'stroke-width="4"'),
  spring: p('M10 40c8-2 28-2 28 0M12 34l24-5M12 27l24-5M12 20l24-5M36 29l-24-2M36 22l-24-2', 'none', `stroke="${K}" stroke-width="6"`) + p('M12 34l24-5M12 27l24-5M12 20l24-5M36 29l-24-2M36 22l-24-2', 'none', `stroke="${S}" stroke-width="3"`) + p('M36 15c6-3 2-9-4-8'),
  lint: c(24, 26, 14, '#a6a0b3') + p('M12 20c-6-4-6 3-9 0M36 19c6-6 7 1 10-2M18 38c-3 6-7 2-8 6M31 38c2 6 7 3 8 6M20 13c-2-5 3-5 1-10') + c(19, 24, 2, K, 'stroke="none"') + c(29, 24, 2, K, 'stroke="none"') + p('M20 31h8', 'none', thin),
  whistle: p('M4 17h24c10 0 16 6 16 13s-6 12-13 12-12-5-12-12v-3H4z', Y) + c(31, 30, 5, K) + p('M14 17v6M34 12l3-7M40 15l5-5', 'none'),
  porridge: p('M5 23h38c0 12-7 19-19 19S5 35 5 23z', T) + e(24, 23, 19, 6, C) + p('M30 22L41 5', 'none', 'stroke-width="6"') + p('M30 22L41 5', 'none', `stroke="${S}" stroke-width="2.500"`),
  boots: p('M12 5h15v19c5 3 15 3 15 11v5H12z', '#6d7480') + p('M10 38h33v6H10z', S) + p('M12 12h15M17 19h9M17 25h10', 'none', thin),
  soles: p('M20 4c9 0 10 9 9 17-1 7 4 12 1 18-3 7-14 7-16-1-2-7 1-11-1-18S11 4 20 4z', B) + p('M15 11c6-4 12 1 9 7-2 5 5 8 1 14-3 4-8 1-7-4 1-6-6-12-3-17z', A) + p('M36 12c4 2 4 6 1 8M39 26c4 2 4 6 1 8', 'none', thin),
  jam: p('M10 16h28v22c0 3-2 5-5 5H15c-3 0-5-2-5-5z', M) + p('M9 7h30v9H9z', C) + p('M15 24h18v11H15z', W) + c(24, 29, 3.500, R) + p('M39 30c5 1 2 8 5 9', 'none', `stroke="${M}" stroke-width="4"`),
  cape: p('M17 6h14l12 34-7-3-5 6-7-5-7 5-5-6-7 3z', V) + p('M17 6c0 7 14 7 14 0') + c(17, 25, 2.500, K, 'stroke="none"') + c(30, 31, 3, K, 'stroke="none"') + c(28, 19, 1.600, K, 'stroke="none"'),
  barometer: c(24, 24, 18, Y) + c(24, 24, 13, C) + p('M14 28a11 11 0 0120 0', 'none', thin) + p('M24 26l7-9', 'none', `stroke="${R}" stroke-width="3"`) + c(24, 26, 2.500, K),
  seal: p('M24 4l5 4 7-1 2 6 6 4-2 7 2 7-6 4-2 6-7-1-5 4-5-4-7 1-2-6-6-4 2-7-2-7 6-4 2-6 7 1z', R) + c(24, 24, 11, M) + p('M19 29V18l5 6 5-6v11', 'none'),
  almanac: p('M7 8h30c3 0 5 2 5 5v28H12c-3 0-5-2-5-5z', T) + p('M7 36c0-3 2-4 5-4h30') + p('M15 14h19v9H15z', C) + p('M38 3c4 5 4 8 0 9-4-1-4-4 0-9z', '#7fc4e6'),
  teacup: p('M7 15h29v13c0 8-5 13-14 13S7 36 7 28z', W) + p('M36 19c9-2 9 13-1 12') + p('M11 25l4 5 4-5 4 5 4-5 4 5 2-4', 'none') + c(16, 20, 1.800, K) + c(27, 20, 1.800, K) + p('M4 44h36', 'none', 'stroke-width="4"'),
  hourglass: p('M11 4h26v5H11zM11 39h26v5H11z', B) + p('M14 9h20c0 9-8 11-8 15s8 6 8 15H14c0-9 8-11 8-15s-8-6-8-15z', '#cfe9ea') + p('M17 39c0-6 14-6 14 0zM19 14h10l-5 7z', Y) + p('M29 27l-4 4 5 3', 'none', thin),
  postmark: c(19, 21, 14, C) + c(29, 29, 14, A) + c(29, 29, 9, 'none', thin) + p('M24 29h10M29 24v10', 'none') + p('M3 40h9M6 45h9', 'none', thin),
  socks: p('M14 4h13v19l12 8c5 4 0 12-6 10L15 34c-2-1-1-4-1-7z', T) + p('M14 4h13v7H14z', W) + p('M14 17h13', 'none', `stroke="${W}" stroke-width="3"`) + p('M41 8l-7 8h5l-3 8 9-10h-5l3-6z', Y),
  purse: p('M12 18h24c7 8 9 25-3 26H15C3 43 5 26 12 18z', B) + p('M11 13h26v6H11z', Y) + p('M20 13c0-8 8-8 8 0', 'none') + c(24, 31, 6, K),
  moon: p('M30 4c-13 1-22 10-21 22 1 11 11 19 22 18 5-1 9-3 12-7-12 2-21-5-22-15C20 14 24 8 30 4z', A) + c(17, 23, 2.200, Y) + c(21, 34, 3, Y) + p('M38 12l1.500 4 4 1.500-4 1.500-1.500 4-1.500-4-4-1.500 4-1.500z', W),
  midnight: c(24, 24, 19, K) + c(24, 24, 15, '#31405e') + p('M24 24V11M24 24V14', 'none', `stroke="${A}" stroke-width="4"`) + p('M12 33c3 5 8 7 12 7s9-2 12-7', 'none', `stroke="${R}" stroke-width="3"`) + p('M38 6l5-3M42 11l5 0', 'none'),
  metronome: p('M18 6h12l9 36H9z', B) + p('M19 12h10l5 20H14z', C) + p('M24 32L36 7', 'none', 'stroke-width="3"') + p('M29 13l7 4-3 5-6-4z', R) + p('M7 42h34', 'none', 'stroke-width="5"'),
  key: c(15, 15, 11, Y) + c(15, 15, 4.500, K) + p('M22 23l18 18', 'none', 'stroke-width="8"') + p('M22 23l18 18', 'none', `stroke="${Y}" stroke-width="4"`) + p('M33 33l5-5M38 39l6-6', 'none', 'stroke-width="5"') + p('M33 8h3v9M40 8c5-2 5 4 1 4 5 0 5 7-1 5', 'none', thin),
  // interface
  coin: c(24, 24, 18, Y) + c(24, 24, 12, A) + p('M24 16l6 8-6 8-6-8z', Y),
  cog: p('M20 3h8l1 6 5 2 5-4 6 6-4 5 2 5 6 1v8l-6 1-2 5 4 5-6 6-5-4-5 2-1 6h-8l-1-6-5-2-5 4-6-6 4-5-2-5-6-1v-8l6-1 2-5-4-5 6-6 5 4 5-2z', S) + c(24, 24, 7, K),
  skull: p('M8 22C8 11 15 5 24 5s16 6 16 17c0 6-3 9-6 11v8H14v-8c-3-2-6-5-6-11z', C) + c(17, 23, 4.500, K) + c(31, 23, 4.500, K) + p('M21 41v-6M27 41v-6', 'none', thin),
  heart: p('M24 42C8 31 4 24 5 16 7 6 19 5 24 14c5-9 17-8 19 2 1 8-3 15-19 26z', R) + p('M12 16c1-3 3-4 6-4', 'none', `stroke="${W}" stroke-width="3"`),
  clock: c(24, 25, 18, C) + p('M24 25V12M24 25l8 5') + c(24, 25, 2, K),
  coins: c(17, 29, 13, Y) + c(31, 19, 13, A) + p('M31 13l4 6-4 6-4-6z', Y), coins2: c(24, 24, 15, Y) + p('M24 17l5 7-5 7-5-7z', A),
  heal: p('M7 17h27v12c0 8-5 12-13 12S7 37 7 29z', R) + p('M34 20c9-1 8 12-1 11M13 11c2-3-1-4 1-7M21 11c2-3-1-4 1-7M29 11c2-3-1-4 1-7'),
  lock: p('M9 21h30v22H9z', Y) + p('M15 21v-7c0-12 18-12 18 0v7', 'none', 'stroke-width="5"') + c(24, 31, 3.500, K),
  reroll: p('M39 19C36 9 22 5 13 13M9 29c3 10 17 14 26 6', 'none', 'stroke-width="7"') + p('M39 19C36 9 22 5 13 13M9 29c3 10 17 14 26 6', 'none', `stroke="${A}" stroke-width="3"`) + p('M7 17l3-12 9 9zM41 31l-3 12-9-9z', Y),
  gate: p('M6 44V20C6 9 14 4 24 4s18 5 18 16v24h-9V21c0-6-4-9-9-9s-9 3-9 9v23z', S) + c(24, 26, 5, R) + p('M24 31v13', 'none'),
};
const cache = new Map<string, string>();
/** SVG markup for an icon id. */
export function icon(id: string, cls = ''): string {
  if (!cache.has(id)) cache.set(id, `viewBox="0 0 48 48" fill="none" stroke="${K}" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round">${ART[id] ?? ART.skull}</svg>`);
  return `<svg xmlns="http://www.w3.org/2000/svg" class="ic ${cls}" aria-hidden="true" ${cache.get(id)}`;
}
export const hasIcon = (id: string) => id in ART;
