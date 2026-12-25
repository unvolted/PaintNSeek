"""Overgrown Greenhouse. Plants are larger than people."""
import json, math, os, random
from lib import *
from heroes import oval
from harbor import SH
S, C, PI = math.sin, math.cos, math.pi

def blade(m, pts, w, mat, back=None, fold=.25, yaw=0, pos=(0, 0, 0), s=1):
    """Long leaf along a curve in the zy plane. pts = [(z, y)...], w = half widths."""
    v = []; f = []
    for i, ((z, y), k) in enumerate(zip(pts, w)): v += [(-k, y + k * fold, z), (0, y, z), (k, y + k * fold, z)]
    for i in range(len(pts) - 1): a = i * 3; f += [(a, a + 3, a + 4, a + 1), (a + 1, a + 4, a + 5, a + 2)]
    m.sheet(v, f, mat, pos, (0, yaw, 0), s, back=back)

def rib(name):
    """Iron rib of the glass hull; stands at the edge and leans in towards +z."""
    m = Mesh(); P = [(0, 0, 0), (0, 7, .1), (0, 12, 1.2), (0, 16.5, 4.2), (0, 19.5, 9), (0, 21, 15)]; m.tube(P, [.32, .28, .26, .24, .2, .16], 5, 'tealL'); m.lathe([(.7, 0), (.7, 1.3), (.45, 1.5)], 6, ['stone', 'stoneL'])
    for y, z in ((5, .3), (9.5, .7)): m.tube([(-5, y, z), (5, y, z)], .09, 4, 'tealL')
    m.tube([(-5, 14.6, 2.8), (5, 14.6, 2.8)], .09, 4, 'tealL'); m.tube([(-5, 18.2, 6.6), (5, 18.2, 6.6)], .08, 4, 'tealL')
    m.tube([(0, 4, .2), (.5, 5.2, .5), (0, 6.6, .3), (-.5, 5.4, .5), (0, 4, .2)], .06, 4, 'brass', cap=False); return static(name, m)
def pane(name):
    """10 m of brick base and glass between two ribs."""
    m = Mesh(); m.box((10, 1.2, .7), 'terraD', base=True); m.box((10.1, .16, .9), 'stoneL', (0, 1.2, 0), base=True)
    P = [(1.36, 0), (7, .1), (12, 1.2), (16.5, 4.2), (19.5, 9)]; v = [p for y, z in P for p in ((-5, y, z), (5, y, z))]; m.add(v, [(i * 2, i * 2 + 1, i * 2 + 3, i * 2 + 2) for i in range(4)], 'glass', sheet=True)
    for x in (-2.5, 0, 2.5): m.tube([(x, 1.36, .02), (x, 7, .12), (x, 12, 1.22), (x, 16.5, 4.22)], .05, 3, 'tealL')
    return static(name, m)
def ivy(name):
    m = Mesh(); r = random.Random(4); m.tube([(0, 0, 0), (.5, 1.6, .1), (-.2, 3.2, .1), (.4, 5, .1)], .07, 4, 'leafD'); m.tube([(0, 0, 0), (-1.0, 1.4, .1), (-1.4, 3, .1)], .06, 4, 'leafD')
    for i in range(22): x, y = r.uniform(-1.7, 1.2), r.uniform(.2, 5.2); q = r.uniform(.3, .55); a = r.uniform(-.5, .5); m.sheet([(0, q, .12), (q * .8, .1, .2), (0, -q, .3), (-q * .8, .1, .2)], [(0, 3, 2, 1)], ('leaf', 'leafD', 'leafL')[i % 3], (x, y, .1), (0, 0, a))
    return static(name, m)
def pot(r, h, col, rim):
    def f(name): m = Mesh(); m.lathe([(r * .74, 0), (r * .9, h - .75), (r * 1.0, h - .72), (r, h), (r * .88, h), (r * .86, h - .12), (0, h - .1)], 11, [col, rim, rim, rim, col, 'woodD']); m.lathe([(r * .835, h * .35), (r * .86, h * .36), (r * .885, h * .46), (r * .85, h * .47)], 11, 'cream'); return static(name, m)
    return f
def planter(name):
    m = Mesh(); m.box((7.8, 1.0, 2.8), 'wood', base=True); m.box((8, .18, 3.0), 'woodL', (0, .95, 0), base=True); m.box((7.4, .06, 2.4), 'woodD', (0, 1.12, 0), base=True)
    for x in (-3.6, -1.2, 1.2, 3.6):
        for s in (1, -1): m.box((.22, 1.0, .12), 'woodD', (x, 0, 1.42 * s), base=True)
    return static(name, m)
def mushroom(name):
    """Cap top at y = 4, radius 2.5."""
    m = Mesh(); m.tube([(.2, -.3, 0), (0, 1.2, .1), (-.1, 2.4, 0), (0, 3.4, 0)], [.75, .5, .45, .55], 8, 'cream'); m.lathe([(.55, 3.0), (1.9, 3.05), (2.55, 3.3), (2.5, 3.65), (1.9, 3.94), (0, 4.0)], 11, ['linen', 'linen', 'red', 'red', 'red'])
    for a, r, k in ((.4, 1.4, .34), (1.7, 1.8, .24), (2.8, 1.2, .3), (3.9, 1.75, .28), (5.2, 1.5, .36)): m.cyl(k, .06, 7, 'cream', (r * S(a), 3.94 - .05 * r * r * .35, r * C(a)), (.12 * C(a) * r, 0, -.12 * S(a) * r))
    m.lathe([(.7, 2.5), (.85, 2.35), (.6, 2.75)], 8, 'cream'); m.tube([(.9, -.2, .7), (1.0, .7, .8)], [.18, .14], 6, 'cream'); m.lathe([(.5, .65), (.45, .9), (0, 1.05)], 7, 'red', (1.0, 0, .8)); return static(name, m)
def stem(name):
    """Climbable giant plant. Leaf positions follow src/world/shapes.json."""
    q = SH['stem']; m = Mesh(); H = q['h']; m.tube([(0, -.6, 0), (0, 1.0, 0), (.12, 5, .1), (-.1, 9, 0), (.1, 13, -.1), (0, H, 0)], [1.8, 1.25, 1.12, 1.0, .85, .5], 7, ['leafD', 'leaf', 'leafD', 'leaf', 'leafD'])
    for k in range(4): a = 2 * PI * k / 4 + .4; m.tube([(.9 * S(a), .9, .9 * C(a)), (2.0 * S(a), .3, 2.0 * C(a)), (3.0 * S(a), -.3, 3.0 * C(a))], [.4, .3, .15], 5, 'leafD')
    for i in range(q['leaves']):
        a = i * q['turn']; y = q['first'] + i * q['rise']; r = q['leaf'] * 1.12; c = q['out']
        with m.push((c * S(a), y, c * C(a)), (0, a, 0)):
            pts = [(r * S(t) * (.92 if j % 2 else 1.06), 0, r * C(t)) for j, t in enumerate(2 * PI * j / 8 for j in range(8))]; pts[0] = (0, .12, r * 1.25); m.sheet([(0, -.06, 0)] + pts, [(0, 1 + j, 1 + (j + 1) % 8) for j in range(8)], 'leafL' if i % 2 else 'leaf', back='leafD'); m.tube([(0, -.9, -c * .8), (0, -.25, -.7), (0, -.08, .3)], [.2, .14, .05], 5, 'leafD')
    for k in range(7): a = 2 * PI * k / 7; blade(m, [(0, H - .3), (1.8, H + 1.2), (3.8, H + .9), (5.2, H - .8)], [.25, .9, .75, .05], 'leaf' if k % 2 else 'leafL', back='leafD', yaw=a)
    return static(name, m)
def leafplat(name):
    """Walkable leaf: 2.4 m half width, 3 m half length, top at y = 0; the stalk goes down 8 m."""
    m = Mesh(); zs = [(-3.0, .5), (-1.8, 1.9), (0, 2.4), (1.6, 1.9), (3.2, .15)]; v, f = [], []
    for z, w in zs: v += [(-w, .1, z), (-w * .5, -.04, z), (0, -.1, z), (w * .5, -.04, z), (w, .1, z)]
    for i in range(4): f += [(i * 5 + j, i * 5 + j + 5, i * 5 + j + 6, i * 5 + j + 1) for j in range(4)]
    m.sheet(v, f, ['leaf', 'leafL', 'leafL', 'leaf'] * 4, back='leafD'); m.tube([(0, -.12, 2.9), (0, -.2, 0), (0, -.35, -2.6), (0, -1.2, -3.6), (0, -4, -3.9), (0, -8.5, -3.6)], [.05, .12, .2, .3, .34, .42], 6, 'leafD')
    for z in (-1.4, .1, 1.4):
        for s in (1, -1): m.tube([(0, -.08, z), (1.5 * s, .02, z + .6)], [.06, .02], 3, 'leafD')
    return static(name, m)
def soft_fern(name):
    m = Mesh()
    for k in range(9): a = 2 * PI * k / 9 + (k % 2) * .2; L = 1.0 if k % 2 else .75; blade(m, [(0, 0), (.7 * L, 1.5 * L), (1.7 * L, 2.0 * L), (2.6 * L, 1.3 * L)], [.08, .38, .3, .02], ('leaf', 'leafD', 'leafL')[k % 3], back='leafD', yaw=a)
    return static(name, m)
def soft_grass(name):
    m = Mesh(); r = random.Random(2)
    for k in range(11): a = r.uniform(0, 6.28); d = r.uniform(0, .4); L = r.uniform(.6, 1.25); blade(m, [(0, 0), (.12, L * .6), (.42, L)], [.08, .07, .01], ('leaf', 'moss', 'leafL')[k % 3], yaw=a, pos=(d * S(a), 0, d * C(a)))
    return static(name, m)
def soft_flower(name):
    m = Mesh(); m.tube([(0, 0, 0), (.15, 1.6, 0), (-.1, 3.0, .1), (.05, 4.2, .3)], [.13, .11, .1, .12], 6, 'leaf')
    for a, y in ((.5, 1.0), (3.4, 1.9)): blade(m, [(0, 0), (.7, .5), (1.5, .3)], [.05, .4, .02], 'leaf', back='leafD', yaw=a, pos=(0, y, 0))
    with m.push((.05, 4.25, .3), (.7, 0, 0)):
        for k in range(8): blade(m, [(.15, 0), (.8, .25), (1.45, -.05)], [.18, .42, .08], 'white' if k % 2 else 'pink', back='red', yaw=2 * PI * k / 8)
        m.lathe([(.4, 0), (.42, .12), (.25, .3), (0, .34)], 8, 'flame~0.7')
    return static(name, m)
def pitcher(name):
    m = Mesh(); m.tube([(0, 0, 0), (0, .3, .4), (0, 1.2, .5), (0, 2.4, .1), (0, 3.0, 0)], [.2, .55, .8, .6, .75], 9, ['leafL', 'leafL', 'pink', 'red'], cap=False); m.lathe([(.76, 2.98), (.9, 3.05), (.72, 3.14), (.5, 2.4), (0, 2.3)], 9, ['coral', 'coral', 'plumD', 'mint~0.7'])
    blade(m, [(-.7, 3.0), (-.7, 3.8), (.2, 4.3), (1.1, 4.0)], [.2, .7, .75, .1], 'leafL', back='red', fold=-.2); return static(name, m)
def lily(name):
    m = Mesh(); n = 11; r = 1.9; pts = [(r * S(.25 + (2 * PI - .5) * k / n), .06, r * C(.25 + (2 * PI - .5) * k / n)) for k in range(n + 1)]; m.sheet([(0, 0, 0)] + pts, [(0, 1 + k, 2 + k) for k in range(n)], 'leaf', back='leafD'); up = [(x * 1.06, .3, z * 1.06) for x, _, z in pts]; m.sheet(pts + up, [(k, k + 1, n + 2 + k, n + 1 + k) for k in range(n)], 'leafL', back='leafD')
    for k in range(6): blade(m, [(.05, 0), (.28, .3), (.42, .55)], [.08, .16, .02], 'pink', back='white', yaw=k * 1.05, pos=(.9, .1, -.7))
    m.ball(.1, 5, 3, 'flame~1', (.9, .22, -.7)); return static(name, m)
def gbridge(name):
    """2 m of glass bridge, top at y = 0, 2.8 m wide."""
    m = Mesh(); m.box((2.6, .1, 1.96), 'glass', (0, -.05, 0))
    for sx in (1, -1): m.box((.16, .3, 2.0), 'tealL', (1.36 * sx, -.1, 0)); m.tube([(1.38 * sx, .72, -1), (1.38 * sx, .72, 1)], .045, 4, 'brass'); m.box((.07, .75, .07), 'tealL', (1.38 * sx, 0, 0), base=True)
    m.box((2.7, .12, .12), 'tealL', (0, -.14, -.94)); m.tube([(-1.3, -.15, -.9), (1.3, -.15, .9)], .03, 3, 'brass'); return static(name, m)
def deck(name):
    """Iron platform 6 x 6 m, top at y = 0; legs reach 9 m down."""
    m = Mesh(); m.box((6, .2, 6), 'tealD', (0, -.1, 0)); m.box((5.4, .06, 5.4), 'tealL', (0, .0, 0)) ; m.box((5.1, .07, 5.1), 'teal', (0, .0, 0))
    for sx in (1, -1):
        for sz in (1, -1): m.tube([(2.7 * sx, -.1, 2.7 * sz), (2.7 * sx, -9, 2.7 * sz)], .16, 6, 'tealL'); m.tube([(2.7 * sx, -2, 2.7 * sz), (1.2 * sx, -.2, 2.7 * sz)], .07, 4, 'brass'); m.tube([(2.7 * sx, -2, 2.7 * sz), (2.7 * sx, -.2, 1.2 * sz)], .07, 4, 'brass'); m.ball(.2, 6, 4, 'brass', (2.8 * sx, .12, 2.8 * sz))
    return static(name, m)
def lantern(name):
    m = Mesh(); m.lathe([(.3, 0), (.32, .12), (.1, .3), (.07, 2.7)], 6, 'tealD'); m.tube([(0, 2.6, 0), (.0, 3.1, .15), (0, 3.1, .5)], .05, 5, 'tealD'); m.lathe([(0, 2.3), (.22, 2.42), (.27, 2.62), (.2, 2.84)], 7, 'mint~1.3', (0, 0, .5)); m.lathe([(.27, 2.82), (.1, 3.0), (.05, 3.1)], 7, 'brass', (0, 0, .5)); return static(name, m)
def can(name):
    """A watering can as big as a house: body radius 3, 5 m high. The spout is a ramp."""
    m = Mesh(); m.lathe([(3.0, 0), (3.0, .3), (2.85, .4), (2.6, 4.6), (2.75, 4.7), (2.75, 5.0), (2.4, 5.0), (2.3, 4.5), (0, 4.4)], 14, ['brass', 'brass', 'copper', 'brass', 'brass', 'brass', 'copperD', 'mint~0.3']); m.lathe([(2.78, 2.0), (2.84, 2.05), (2.8, 2.35), (2.7, 2.4)], 14, 'brassD')
    m.tube([(0, 1.0, 2.4), (0, 2.4, 4.8), (0, 5.4, 8.6)], [.9, .65, .45], 8, 'copper'); m.lathe([(.45, 0), (1.1, .8), (1.0, .95), (0, 1.1)], 9, ['brass', 'brass', 'brassD'], (0, 5.3, 8.5), (.9, 0, 0)); m.tube([(0, 3.6, -2.6), (0, 4.4, -4.6), (0, 2.8, -5.0), (0, 1.0, -2.8)], .28, 6, 'brass'); m.tube([(0, 4.8, 2.4), (0, 7.4, 1.2), (0, 7.4, -1.2), (0, 4.8, -2.4)], .24, 6, 'brass'); return static(name, m)
def bench(name):
    m = Mesh(); 
    for x in (-.9, .9): m.box((.1, .5, .7), 'iron', (x, 0, 0), base=True); m.box((.1, .7, .1), 'iron', (x, .5, -.32), (-.15, 0, 0), base=True)
    for z in (-.2, .05, .3): m.box((2.2, .07, .2), 'woodL', (0, .52, z))
    for y in (.75, 1.02): m.box((2.2, .2, .06), 'woodL', (0, y, -.38), (-.15, 0, 0))
    return static(name, m)

MODELS = {k: ('building', f) for k, f in dict(stem=stem, can=can, deck=deck).items()} | {k: ('prop', f) for k, f in dict(rib=rib, pane=pane, ivy=ivy, pot_l=pot(3, 3.6, 'terra', 'terraD'), pot_m=pot(1.9, 2.0, 'terra', 'terraD'), planter=planter, mushroom=mushroom, leafplat=leafplat, soft_fern=soft_fern, soft_grass=soft_grass, soft_flower=soft_flower, pitcher=pitcher, lily=lily, gbridge=gbridge, lantern=lantern, bench=bench).items()}
