type Child = Node | string | null | undefined | false;
/** Tiny element builder: h('div.card', {onclick}, ...children). Strings are inserted as text. */
export function h<K extends keyof HTMLElementTagNameMap>(spec: K | `${K}.${string}`, attrs: Record<string, unknown> = {}, ...kids: Child[]): HTMLElementTagNameMap[K] {
  const [tag, ...cls] = spec.split('.');
  const el = document.createElement(tag) as HTMLElementTagNameMap[K];
  if (cls.length) el.className = cls.join(' ');
  for (const k in attrs) {
    const v = attrs[k];
    if (v === undefined || v === false) continue;
    if (k === 'html') el.innerHTML = v as string; // only for our own icon markup
    else if (k.startsWith('on')) (el as unknown as Record<string, unknown>)[k] = v;
    else el.setAttribute(k, v === true ? '' : String(v));
  }
  for (const c of kids) if (c) el.append(c);
  return el;
}
export const clear = (el: HTMLElement) => { el.textContent = ''; return el; };
export const time = (s: number) => { s = Math.max(0, Math.floor(s)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
export const short = (n: number) => (n < 1000 ? String(Math.round(n)) : n < 1e6 ? (n / 1000).toFixed(n < 1e4 ? 1 : 0) + 'k' : (n / 1e6).toFixed(1) + 'm');
