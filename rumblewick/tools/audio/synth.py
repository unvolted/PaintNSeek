"""Free, offline stand-in audio. Every sound in src/data/audio.json is synthesized from oscillators and noise.

  python3 tools/audio/synth.py && python3 tools/audio/master.py"""
import json, os, wave, zlib
from concurrent.futures import ProcessPoolExecutor
import numpy as np
SR = 44100; HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.join(HERE, '..', '..'); RAW = os.path.join(ROOT, 'audio-raw')
DATA = json.load(open(os.path.join(ROOT, 'src', 'data', 'audio.json')))
TAU = 2 * np.pi
T = lambda s: np.arange(int(s * SR)) / SR
def env(t, a, d): return np.minimum(1, t / max(a, 1e-4)) * np.exp(-np.maximum(0, t - a) / d)
def sweep(t, f0, f1, k): return np.sin(TAU * np.cumsum(f1 + (f0 - f1) * np.exp(-t / k)) / SR)
def band(n, lo, hi, r):
    """Noise between two frequencies."""
    f = np.fft.rfftfreq(n, 1 / SR); s = np.fft.rfft(r.standard_normal(n)); s *= 1 / (1 + (lo / np.maximum(f, 1)) ** 4) / (1 + (f / hi) ** 4); x = np.fft.irfft(s, n); return x / (np.abs(x).max() + 1e-9)
def modes(t, fs, ds, amps=None): return sum((amps[i] if amps else 1 / (i + 1)) * np.sin(TAU * f * t + i) * np.exp(-t / d) for i, (f, d) in enumerate(zip(fs, ds)))
def bell(t, f, d=.6): return modes(t, [f, f * 2.01, f * 2.76, f * 5.4], [d, d * .6, d * .4, d * .15], [1, .5, .35, .2])
def at(out, x, s, g=1.0): i = int(s * SR); n = min(len(x), len(out) - i); out[i:i + n] += x[:n] * g if n > 0 else 0
def horn(t, f): v = f * (1 + .004 * np.sin(TAU * 5 * t)); p = TAU * np.cumsum(v) / SR; return sum(np.sin(p * k) / k ** 1.1 for k in range(1, 9))

def fx(name, i, sec):
    r = np.random.default_rng(zlib.crc32(name.encode()) + i); t = T(sec); n = len(t); q = 1 + (i - 1) * .07 + r.uniform(-.02, .02); o = np.zeros(n)
    N = lambda lo, hi: band(n, lo, hi, r)
    crumbs = lambda m, lo, hi, d0, span, g=.5: [at(o, modes(T(.09), [r.uniform(lo, hi), r.uniform(lo, hi) * 1.7], [.018, .01]), d0 + r.uniform(0, span) ** 1.3, g * r.uniform(.3, 1)) for _ in range(m)]
    if name == 'jump': o = sweep(t, 220 * q, 620 * q, .09) * env(t, .008, .07) + .25 * N(900, 4000) * env(t, .004, .03)
    elif name == 'land': o = sweep(t, 170 * q, 55, .04) * env(t, .002, .07) + .5 * N(300, 2600) * env(t, .002, .035)
    elif name == 'slide': o = N(500, 2600) * (1 + .22 * np.sin(TAU * 9 * t / 1.0 * 1) * .6) + .4 * N(120, 420)
    elif name == 'splash': o = N(500, 5000) * env(t, .02, .16) + sum(sweep(t, 500 + 300 * k, 1500 + 200 * k, .05) * env(np.maximum(0, t - .1 * k), .01, .04) * (t > .1 * k) * .3 for k in range(4))
    elif name == 'w_bees': f = 210 * q * (1 + .08 * np.sin(TAU * 6 * t)); p = TAU * np.cumsum(f) / SR; o = (np.sign(np.sin(p)) * .4 + np.sin(p * 1.51) * .5 + np.sin(p * 2.02) * .4) * np.sin(np.pi * t / sec) ** 1.5
    elif name == 'w_anchor': o = N(120, 900) * np.sin(np.pi * np.minimum(1, t / (sec * .7))) ** 2 * 1.2; crumbs(7, 1400, 3400, .05, .5, .35)
    elif name == 'w_letters': o = N(1600, 7500) * env(t, .012, .035) + .3 * N(500, 1500) * env(np.maximum(0, t - .05), .01, .03) * (t > .05)
    elif name == 'w_foghorn': o = (horn(t, 92 * q) + .7 * horn(t, 138.5 * q)) * np.minimum(1, t / .05) * np.minimum(1, (sec - t) / .35).clip(0)
    elif name == 'w_soap': o = .5 * N(700, 3500) * env(t, .05, .07); [at(o, sweep(T(.07), 500 * r.uniform(.8, 2), 1700 * r.uniform(.8, 1.6), .03) * env(T(.07), .004, .018), r.uniform(.05, .4), .6) for _ in range(6)]
    elif name == 'w_mortar': o = sweep(t, 330 * q, 70, .035) * env(t, .002, .12) + .5 * N(200, 1500) * env(t, .01, .1)
    elif name == 'w_kite': o = N(1500, 9000) * (r.random(n // 220 + 1) > .45).repeat(220)[:n] * env(t, .002, .1) + .8 * N(60, 400) * env(t, .02, .16) + .3 * np.sign(np.sin(TAU * 120 * t)) * env(t, .001, .05)
    elif name == 'w_ladle': o = N(500, 2600) * (.5 + .5 * np.sin(TAU * 13 * q * t)) * np.sin(np.pi * t / sec) ** 1.5 + .25 * bell(t, 1250 * q, .25)
    elif name == 'boom': o = sweep(t, 150 * q, 38, .08) * env(t, .003, .22) * 1.3 + N(80, 1800) * env(t, .004, .13); crumbs(9, 700, 2400, .08, .5, .25)
    elif name == 'hit': o = modes(t, [410 * q, 930 * q, 1630 * q], [.028, .02, .012]) + .35 * N(900, 5000) * env(t, .001, .012)
    elif name == 'crit': o = .8 * modes(t, [1450 * q, 2630 * q, 4100 * q], [.1, .06, .04]) + N(1200, 8000) * env(t, .001, .02) + .6 * sweep(t, 240, 90, .02) * env(t, .001, .05)
    elif name == 'death': o = .6 * N(700, 5000) * env(t, .002, .04) + .5 * sweep(t, 300 * q, 120, .05) * env(t, .002, .06); crumbs(10, 1100, 4600, .02, .3, .7)
    elif name == 'elite': o = bell(t, 220, .6) + .5 * horn(t, 55) * env(t, .1, .4)
    elif name == 'shoot': o = N(200, 1700) * env(t, .03, .07) + .5 * sweep(t, 260 * q, 520 * q, .08) * env(t, .02, .05)
    elif name == 'hurt': o = sweep(t, 260 * q, 80, .06) * env(t, .002, .11) + .5 * N(200, 1200) * env(t, .002, .05); crumbs(5, 900, 2300, .04, .2, .4)
    elif name == 'heal': [at(o, bell(T(.6), f, .22), s, .6) for f, s in ((523, 0), (659, .09), (784, .18))]
    elif name == 'xp': o = modes(t, [1046 * (1 + .002 * i), 2093, 3950], [.09, .05, .02], [1, .35, .15])
    elif name == 'coin': o = modes(t, [2350 * q, 3170 * q, 5400 * q], [.09, .12, .04], [.6, 1, .3]) * (1 + .4 * (t > .045))
    elif name == 'level': [at(o, bell(T(.9), 523.25 * 2 ** (k / 12), .35), .07 * j, .55) for j, k in enumerate((0, 4, 7, 12, 16, 19, 24))]; crumbs(8, 2200, 2600, 0, .4, .2)
    elif name == 'chest': f = 240 + 130 * np.sin(TAU * 2.3 * t) + 60 * t; o = .35 * np.sign(np.sin(TAU * np.cumsum(f) / SR)) * env(t, .08, .16) * (N(300, 1200) * .5 + .5); crumbs(3, 700, 900, 0, .1, .8); [at(o, bell(T(.8), 784 * 2 ** (k / 12), .3), .45 + .07 * j, .45) for j, k in enumerate((0, 5, 9, 12))]
    elif name == 'item': [at(o, bell(T(.8), f, .32), s, .7) for f, s in ((659, 0), (988, .13))]; crumbs(4, 2400, 2700, 0, .1, .3)
    elif name == 'shrine': o = modes(t, [146.8, 293.1, 441, 590.5, 886], [1.1, .9, .7, .5, .3], [1, .7, .5, .35, .25]) * np.minimum(1, t / .03) * (1 + .25 * np.sin(TAU * 3.1 * t)); [at(o, modes(T(.05), [2100, 3300], [.01, .008]), .14 * k, .25) for k in range(10)]
    elif name == 'smash': o = N(500, 4200) * env(t, .001, .05) + .5 * sweep(t, 420 * q, 170, .03) * env(t, .001, .05); crumbs(14, 900, 3600, .02, .4, .8)
    elif name == 'boss_warn': [at(o, bell(T(2.4), 98, 1.0) + .5 * bell(T(2.4), 147, .8), s, 1) for s in (.5, 1.5, 2.5)]; o += .5 * N(30, 180) * np.sin(np.pi * t / sec); [at(o, modes(T(.08), [700, 1150], [.02, .015]), .13 * k, .35) for k in range(28)]
    elif name == 'slam': o = sweep(t, 120 * q, 32, .09) * env(t, .003, .26) * 1.4 + .7 * N(60, 900) * env(t, .003, .1); crumbs(5, 400, 1200, .06, .25, .3)
    elif name == 'roar': o = sum(np.sin(TAU * f * t * (1 - .05 * t)) for f in (55, 58.3, 82.4, 87.3, 116.5, 233, 247)) * env(t, .02, .7) * .4 + .5 * N(200, 3000) * env(t, .01, .15); crumbs(14, 900, 3400, 0, 1.0, .5)
    elif name == 'boss_dead': o = .9 * N(50, 1600) * env(t, .01, .4) + sweep(t, 160, 35, .3) * env(t, .01, .6); crumbs(34, 700, 3800, .05, 1.8, .7); at(o, bell(T(2.0), 98, .9), .9, .9)
    elif name == 'beat': o = modes(t, [980, 1610], [.03, .016])
    elif name == 'rush': crumbs(60, 1300, 4200, 0, 1.4, .5); o *= .3 + t / sec; o += .5 * N(80, 400) * (t / sec) ** 2 * np.minimum(1, (sec - t) / .15)
    elif name == 'endless': o = bell(t, 82.4, 1.4) + .6 * bell(t, 87.3, 1.2) + .35 * N(200, 900) * np.sin(np.pi * t / sec) ** 2
    elif name == 'revive': k = 1.0; x = bell(T(k), 392, .4)[::-1]; at(o, x, 0, .8); at(o, bell(T(.8), 784, .4) + bell(T(.8), 1175, .3), k, 1)
    elif name == 'player_death': crumbs(12, 1500, 4200, .1, .5, .6); [at(o, modes(T(.08), [900 - 45 * k, 1500 - 70 * k], [.02, .015]), s, .6) for k, s in enumerate(np.cumsum([.4, .16, .19, .23, .28, .35, .4]))]; o += sweep(t, 220, 45, .5) * env(t, .02, .7) * .7
    elif name == 'ui_hover': o = modes(t, [1500], [.012])
    elif name == 'ui_click': o = modes(t, [1900, 3100], [.018, .012]) + .5 * sweep(t, 400, 180, .02) * env(t, .001, .03)
    elif name == 'ui_buy': [at(o, modes(T(.06), [2000, 3100], [.012, .01]), .07 * k, .6) for k in range(3)]; at(o, bell(T(.7), 1568, .3), .24, .8)
    else: raise KeyError(name)
    return o[:, None]

# ------------------------------------------------------------------ music
def pluck(f, s=1.0, bright=1.0):
    t = T(s); return sum(np.sin(TAU * f * k * (1 + .0004 * k * k) * t) * np.sin(np.pi * k * .19) / k ** (1.05 / bright) * np.exp(-t * (2.2 + .55 * k)) for k in range(1, 11)) * np.minimum(1, t / .002)
def reed(f, s):
    t = T(s + .06); a = np.minimum(1, t / .035) * np.minimum(1, (s + .06 - t) / .06).clip(0); trem = 1 + .1 * np.sin(TAU * 5.6 * t)
    return sum(np.sin(TAU * f * c * k * t + k * j) / k ** .95 * (1.25 if k % 2 else .7) for j, c in enumerate((1, 1.0055)) for k in range(1, 9) if f * k < 7000) * a * trem * .4
def bass(f, s, drive=1.6): t = T(s); p = TAU * f * t; x = np.sin(p) + .45 * np.sin(2 * p) * np.exp(-t * 6) + .25 * np.sin(3 * p) * np.exp(-t * 9); return np.tanh(x * drive) * np.minimum(1, t / .004) * np.exp(-t * 2.4) * np.minimum(1, (s - t) / .02).clip(0)
R0 = np.random.default_rng(7)
DR = {
    'tick': modes(T(.05), [3300, 5200, 7100], [.007, .005, .003]), 'tock': modes(T(.07), [1250, 2100, 3400], [.013, .009, .005]), 'wood': modes(T(.09), [760, 1320], [.024, .014]),
    'kick': sweep(T(.28), 170, 46, .032) * env(T(.28), .001, .11) * 1.3, 'snap': band(int(.16 * SR), 900, 6500, R0) * env(T(.16), .001, .035) + .4 * modes(T(.16), [330, 540], [.03, .02]),
    'ratch': np.concatenate([modes(T(.022), [2600, 4300], [.005, .003]) * (.5 + k / 12) for k in range(6)]), 'shake': band(int(.07 * SR), 4500, 11000, R0) * env(T(.07), .012, .015),
}
SCALES = dict(minor=[0, 2, 3, 5, 7, 8, 11], dorian=[0, 2, 3, 5, 7, 9, 10], phryg=[0, 1, 4, 5, 7, 8, 10], natural=[0, 2, 3, 5, 7, 8, 10])
hz = lambda m: 440 * 2 ** ((m - 69) / 12)

def track(name, seconds, bpm):
    cfg = {
        'menu': dict(root=57, scale='minor', beats=3, prog=[[0, 5, 3, 4], [0, 3, 6, 2], [5, 3, 1, 4], [0, 5, 4, 0]], drive=1.2, busy=.45, form='AABA'),
        'harbor': dict(root=50, scale='minor', beats=4, prog=[[0, 0, 5, 4], [0, 3, 6, 4], [5, 2, 3, 4], [0, 5, 3, 4]], drive=1.7, busy=.75, form='AABACA'),
        'greenhouse': dict(root=52, scale='dorian', beats=4, prog=[[0, 3, 0, 6], [0, 3, 4, 6], [2, 6, 3, 0], [5, 3, 1, 4]], drive=1.5, busy=.8, form='ABACAB'),
        'boss': dict(root=48, scale='minor', beats=4, prog=[[0, 0, 1, 4], [0, 5, 1, 4], [3, 3, 0, 4], [5, 6, 0, 0]], drive=2.4, busy=.9, form='AABACA'),
        'endless': dict(root=49, scale='phryg', beats=4, prog=[[0, 1, 0, 1], [0, 1, 3, 1], [3, 4, 0, 1], [5, 4, 1, 1]], drive=3.0, busy=1.0, form='ABACBA'),
    }[name]
    r = np.random.default_rng(zlib.crc32(name.encode()) + 3); B = 60 / bpm; nb = cfg['beats']; sc = SCALES[cfg['scale']]; bars = int(round(seconds / (B * nb) / 8)) * 8; total = int(round(bars * nb * B * SR)); L = np.zeros(total); Rr = np.zeros(total); dly = np.zeros((total, 2))
    def put(x, beat, g, pan=0.0, echo=0.0):
        i = int(round(beat * B * SR)) % total; m = len(x); idx = (i + np.arange(m)) % total; a = g * np.sqrt((1 - pan) / 2) * x; b = g * np.sqrt((1 + pan) / 2) * x; L[idx] += a; Rr[idx] += b
        if echo: dly[idx, 0] += a * echo; dly[idx, 1] += b * echo
    note = lambda d, o=0: cfg['root'] + sc[d % 7] + 12 * (d // 7) + 12 * o
    # One tune per section: two bars of rhythm, answered by a variation.
    def tune():
        cells = [[0, .5, 1, 2], [0, 1, 1.5, 2, 3], [0, .75, 1.5, 2, 2.5, 3], [0, .5, 1, 1.5, 2, 3], [0, 1.5, 2, 3, 3.5]] if nb == 4 else [[0, 1, 2], [0, 1.5, 2], [0, .5, 1, 2], [0, 2]]
        a, c = r.choice(len(cells), 2, replace=False); d = int(r.integers(7, 12)); out = []
        for bar in range(4):
            for q in cells[a if bar % 2 == 0 else c]:
                d = int(np.clip(d + r.choice([-2, -1, -1, 1, 1, 2, 3]), 5, 14)); out.append((bar * nb + q, d))
        return out
    tunes = {k: tune() for k in 'ABC'}; form = cfg['form']; sect = 8
    for bar in range(bars):
        s = form[(bar // sect) % len(form)]; pr = cfg['prog']['ABC'.index(s)] if (bar // 4) % 2 == 0 else cfg['prog'][3]; ch = pr[bar % 4]; b0 = bar * nb; inten = {'A': .85, 'B': 1.0, 'C': .7}[s]; last = bar % sect == sect - 1; intro = bar % sect == 0
        tri = [ch, ch + 2, ch + 4]
        # clockwork
        for k in range(nb * 4):
            q = k / 4
            if k % 2 == 0: put(DR['tick' if k % 4 == 0 else 'tock'], b0 + q, .3 if k % 4 == 0 else .2, .35 if k % 4 else -.35)
            elif name != 'menu' and r.random() < cfg['busy'] * .7: put(DR['tick'], b0 + q, .1, r.uniform(-.7, .7))
            if name != 'menu' and k % 4 == 2: put(DR['shake'], b0 + q, .22, .2)
        for q in ([0] if nb == 3 else [0, 2, 2.5] if s != 'C' else [0, 1.5]): put(DR['kick'], b0 + q, .85 * inten)
        for q in ([1, 2] if nb == 3 else [1, 3]): put(DR['wood' if nb == 3 else 'snap'], b0 + q, .3 if nb == 3 else .42 * inten, .1)
        if last: put(DR['ratch'], b0 + nb - 1, .5, -.2); put(DR['ratch'], b0 + nb - .5, .6, .2)
        # bass
        lo = note(ch, -1) - (12 if note(ch, -1) > cfg['root'] - 3 else 0)
        pat = [(0, 0, 1.4)] if nb == 3 else ([(0, 0, .9), (1, 0, .4), (1.5, 7, .45), (2, 0, .9), (3, 0, .4), (3.5, 12 if name != 'endless' else 1, .45)] if name != 'greenhouse' else [(0, 0, .7), (.75, 12, .3), (1.5, 0, .7), (2.5, 7, .4), (3, 10, .3), (3.5, 12, .3)])
        for q, o, d in pat: put(bass(hz(lo + o), d * B * 1.15, cfg['drive']), b0 + q, .62)
        # plucked strings
        if nb == 3:
            for q in (1, 2): [put(pluck(hz(note(d, 1)), .9), b0 + q, .22, -.3 + .3 * j, .3) for j, d in enumerate(tri)]
        else:
            arp = [tri[0], tri[1], tri[2], tri[1] + 7, tri[2], tri[0] + 7, tri[1], tri[2]]
            for k in range(8):
                if r.random() < .62 + .35 * inten: put(pluck(hz(note(arp[(k + bar) % 8], 1)), .55, 1.2), b0 + k / 2, .27, -.45 if k % 2 else .45, .3)
        # accordion: off-beat chords, then the tune
        for q in ([1, 2] if nb == 3 else [.5, 1.5, 2.5, 3.5]):
            for j, d in enumerate(tri): put(reed(hz(note(d, 1)), .3 * B if nb == 4 else .5 * B), b0 + q, .075 * inten, .5 - .12 * j, .1)
        if s != 'C' or bar % 8 >= 4:
            tn = tunes[s]; here = [(q, d) for q, d in tn if (bar % 4) * nb <= q < (bar % 4 + 1) * nb]; up = 7 if (bar // 8) % 3 == 2 else 0
            for k, (q, d) in enumerate(here):
                q -= (bar % 4) * nb; strong = q in (0, 2); d2 = min(tri + [x + 7 for x in tri] + [x + 14 for x in tri], key=lambda x: abs(x - d)) if strong else d
                nxt = here[k + 1][0] - (bar % 4) * nb if k + 1 < len(here) else nb; dur = min(nxt - q, 1.5) * .85
                if s == 'A': put(reed(hz(note(d2 - 7 + up, 2)), dur * B), b0 + q, .17, -.15, .35)
                else: put(pluck(hz(note(d2 - 7 + up, 2)), .8, 1.6), b0 + q, .42, .15, .45); put(reed(hz(note(d2 - 7, 1)), dur * B), b0 + q, .07, -.3, .2)
        if name in ('boss', 'endless') and bar % 4 == 0: put(bell(T(2.2), hz(note(ch, 0)), .9), b0, .3, 0, .3)
        if name == 'menu' and bar % 2: put(bell(T(1.2), hz(note(tri[bar % 3], 2)), .5), b0 + 1.5, .1, .5, .5)
    d = int(.75 * B * SR); x = np.stack([L, Rr], 1)
    for k in range(1, 4): x += np.roll(dly[:, ::-1] if k % 2 else dly, d * k, 0) * .45 ** k * 1.6
    return np.tanh(x / np.abs(x).max() * 1.7) * .8

def save(name, x, exact=False):
    p = os.path.join(RAW, name + '.wav'); x = x / (np.abs(x).max() + 1e-9) * .9
    with wave.open(p, 'wb') as w: w.setnchannels(x.shape[1]); w.setsampwidth(2); w.setframerate(SR); w.writeframes((x * 32767).astype('<i2').tobytes())
    if exact: open(p + '.exact', 'w').close()
def job(j):
    if j[0] == 'music': save('music_' + j[1], track(j[1], DATA['music'][j[1]]['seconds'], DATA['music'][j[1]]['bpm']), True)
    else: d = DATA['sfx'][j[1]]; save(f'{j[1]}_{j[2] + 1}', fx(j[1], j[2], d['seconds']))
if __name__ == '__main__':
    os.makedirs(RAW, exist_ok=True)
    with ProcessPoolExecutor(4) as ex: list(ex.map(job, [('music', m) for m in DATA['music']] + [('fx', n, i) for n, d in DATA['sfx'].items() for i in range(d['variants'])]))
