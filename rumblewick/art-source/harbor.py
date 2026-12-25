"""Harbor Town. Footprints come from src/world/shapes.json, which the map generator reads as well."""
import json, math, os
from lib import *
from heroes import oval
S, C, PI = math.sin, math.cos, math.pi
SH = json.load(open(os.path.join(HERE, '..', 'src', 'world', 'shapes.json')))

def window(m, x, y, z, yaw, lit=True, w=.7, h=.95, shut='teal'):
    with m.push((x, y, z), (0, yaw, 0)):
        m.box((w + .2, h + .2, .1), 'woodD'); m.box((w, h, .08), 'window~1.0' if lit else 'slateD', (0, 0, .04)); m.box((.07, h, .05), 'woodD', (0, 0, .08))
        if shut:
            for sx in (1, -1): m.box((w * .5, h + .12, .06), shut, ((w * .78 + .1) * sx, 0, .06), (0, -.25 * sx, 0))

def house(kind, wins, shut, sign=None, door='coral', trim='wood'):
    def f(name):
        q = SH[kind]; hx, hz, h, R, ox, oz = q['hx'], q['hz'], q['h'], q['ridge'], q['ox'], q['oz']; m = Mesh()
        mid = h * .5; W = lambda k, y, g=0: [(-hx * k - g, y, hz * k + g), (hx * k + g, y, hz * k + g), (hx * k + g, y, -hz * k - g), (-hx * k - g, y, -hz * k - g)]
        m.loft([W(.95, -.6), W(.95, .5)], 'stone', cap=False); m.loft([W(.92, .5), W(.92, mid)], 'cream', cap=False); m.loft([W(.98, mid), W(.98, h)], 'white', cap=False); m.loft([W(.985, mid - .1), W(.985, mid + .12)], trim)
        m.prism([(-hz * .98, h), (hz * .98, h), (0, R - .25)], hx * 1.95, 'white', rot=(0, PI / 2, 0))
        for sx in (1, -1):                                                           # timber frame on the upper floor
            for sz in (1, -1): m.box((.2, h - mid, .2), trim, (hx * .97 * sx, mid, hz * .97 * sz), base=True)
            m.box((.14, (R - h) * .8, .2), trim, (hx * .98 * sx, h, 0), base=True); m.box((.14, .18, hz * 1.8), trim, (hx * .985 * sx, h, 0))
        for x, y, side, lit in wins:
            if side == 'f': window(m, x, y, hz * (.98 if y > mid else .92), 0, lit, shut=shut)
            elif side == 'b': window(m, x, y, -hz * (.98 if y > mid else .92), PI, lit, shut=None)
            else: window(m, hx * (.98 if y > mid else .92) * side, y, x, PI / 2 * side, lit, shut=None)
        # door, step and lamp
        dx = -hx * .3; m.box((1.25, 2.15, .14), 'woodD', (dx, .1, hz * .93), base=True); m.box((.95, 1.95, .14), door, (dx, .12, hz * .93 + .06), base=True); m.ball(.06, 4, 3, 'brass', (dx + .32, 1.05, hz * .93 + .15)); m.box((1.5, .16, .7), 'stoneL', (dx, 0, hz * .93 + .35), base=True)
        m.sheet([(dx - .85, 2.75, hz * .9), (dx + .85, 2.75, hz * .9), (dx + .95, 2.4, hz * .9 + .85), (dx - .95, 2.4, hz * .9 + .85)], [(0, 3, 2, 1)], 'slate', back='woodD')
        # roof: two crooked slabs whose top follows the collision shape
        X, Z = hx + ox, hz + oz; n = 4
        for sz in (1, -1):
            top = [(-X + 2 * X * i / n, R, 0) for i in range(n + 1)] + [(-X + 2 * X * i / n, h, Z * sz) for i in range(n + 1)]; bot = [(x, y - .24, z - .05 * sz) for x, y, z in top]; N = n + 1
            v = top + bot; f = [(i, i + 1, N + i + 1, N + i) for i in range(n)] + [(2 * N + i, 2 * N + i + 1, 3 * N + i + 1, 3 * N + i) for i in range(n)] + [(N + i, N + i + 1, 3 * N + i + 1, 3 * N + i) for i in range(n)] + [(i, i + 1, 2 * N + i + 1, 2 * N + i) for i in range(n)] + [(0, N, 3 * N, 2 * N), (n, N + n, 3 * N + n, 2 * N + n)]
            m.add(v, f, [('slate', 'slateD')[i % 2] for i in range(n)] + ['woodD'] * (3 * n + 2))
            for k in (.33, .66): y = R + (h - R) * k; m.box((2 * X - .05, .07, .16), 'slateD', (0, y + .02, Z * k * sz), (math.atan2(R - h, Z) * sz, 0, 0))
        m.box((2 * X + .1, .2, .34), 'slateD', (0, R, 0))
        cx, cz, cr, ct = q['chimney']; m.box((cr * 2, ct - h, cr * 2), 'coral' if kind != 'house_l' else 'stone', (cx, h, cz), base=True); m.box((cr * 2.5, .22, cr * 2.5), 'stoneD', (cx, ct - .22, cz), base=True); m.lathe([(.16, 0), (.2, .1), (.15, .5)], 6, 'terra', (cx, ct, cz))
        if sign:
            m.box((.08, .08, 1.0), 'iron', (hx * .55, 3.0, hz * .92 + .5)); m.prism([(-.5, 0), (.5, 0), (.5, .6), (0, .75), (-.5, .6)], .1, 'teal', (hx * .55, 2.2, hz * .92 + .6), (0, PI / 2, 0)); sign(m, hx * .55, 2.52, hz * .92 + .6)
        m.bend(lambda x, y, z: (x + .07 * S(y * .8 + hx), y, z + .06 * S(y * .7))); return static(name, m)
    return f
fish = lambda m, x, y, z: m.prism([(-.35, 0), (-.05, .15), (.2, .02), (.34, .14), (.34, -.14), (.2, -.02), (-.05, -.15)], .16, 'flame~0.5', (x, y, z), (0, PI / 2, 0))
mug = lambda m, x, y, z: (m.prism([(-.15, -.18), (.15, -.18), (.15, .18), (-.15, .18)], .16, 'flame~0.5', (x, y, z), (0, PI / 2, 0)), m.prism([(.15, -.1), (.28, -.1), (.28, .1), (.15, .1)], .14, 'cream', (x, y, z), (0, PI / 2, 0)))

def warehouse(name):
    q = SH['warehouse']; hx, hz, h = q['hx'], q['hz'], q['h']; m = Mesh(); m.box((2 * hx - .3, h - .1, 2 * hz - .3), 'terraD', (0, 0, 0), base=True); m.box((2 * hx - .1, 1.1, 2 * hz - .1), 'stoneD', (0, -.5, 0), base=True); m.box((2 * hx, .3, 2 * hz), 'stone', (0, h - .3, 0), base=True)
    for sx in (1, -1): m.box((.36, .5, 2 * hz), 'stoneD', ((hx - .18) * sx, h - .1, 0), base=True)
    for sz in (1, -1): m.box((2 * hx - .7, .5, .36), 'stoneD', (0, h - .1, (hz - .18) * sz), base=True)
    for x in (-3.4, 3.4):
        m.box((2.6, 3.0, .14), 'woodD', (x, .1, hz - .12), base=True)
        for s in (1, -1): m.box((1.14, 2.75, .14), 'teal', (x + .6 * s, .12, hz - .06), base=True); m.box((.16, 3.0, .08), 'cream', (x + .6 * s, 1.5, hz + .02), (0, 0, .36 * s))
    for x in (-5, -1.7, 1.7, 5): window(m, x, 4.1, hz - .15, 0, x > 0, .9, .8, None); window(m, x, 3.4, -hz + .15, PI, x < 0, .9, 1.1, None)
    for sx in (1, -1):
        for z in (-2.2, 1.4): window(m, (hx - .15) * sx, 3.2, z, PI / 2 * sx, z > 0, .9, 1.2, None)
    m.box((.3, .3, 2.6), 'woodD', (0, h - .75, hz + .7)); m.tube([(0, h - .9, hz + 1.7), (0, h - 2.3, hz + 1.7)], .04, 4, 'straw'); m.tube([(0, h - 2.3, hz + 1.7), (.16, h - 2.5, hz + 1.7), (0, h - 2.68, hz + 1.7), (-.14, h - 2.55, hz + 1.7)], .05, 4, 'iron'); return static(name, m)

def lighthouse(name):
    q = SH['lighthouse']; r, h = q['r'], q['h']; m = Mesh(); m.lathe([(r + .25, -.6), (r + .1, .6), (r, .7), (r - .1, 3.6), (r - .25, 6.6), (r - .4, 9.6), (r - .5, h - .3)], 12, ['stone', 'stone', 'white', 'coral', 'white', 'coral'])
    for i in range(q['steps']):
        a = i * q['turn']; y = (i + 1) * h / q['steps']; c = (q['rin'] + q['rout']) / 2; m.box((q['rout'] - q['rin'] + .7, .16, 1.3), 'woodL' if i % 2 else 'wood', ((c - .35) * C(a), y - .08, -(c - .35) * S(a)), (0, a, 0))
    m.cyl(q['gallery'], .3, 14, 'stoneD', (0, h - .3, 0)) if False else None
    m.lathe([(r - .4, h - .7), (r + .9, h - .25), (r + .9, h)], 12, ['stoneD', 'stoneL'])
    m.lathe([(1.25, h), (1.25, h + .5), (1.0, h + .55), (1.0, h + 2.1), (1.45, h + 2.15), (1.2, h + 2.6), (.4, h + 3.4), (.12, h + 3.6), (.1, h + 4.1), (0, h + 4.3)], 10, ['iron', 'iron', 'flame~1.8', 'iron', 'coral', 'coral', 'coral', 'brass', 'brass'])
    m.box((1.1, 2.0, .3), 'teal', (0, .1, r + .05), base=True); return static(name, m)

def lamp(name):
    m = Mesh(); m.lathe([(.26, 0), (.28, .15), (.14, .3), (.09, .5), (.07, 2.0), (.1, 2.1), (.06, 2.2), (.055, 3.5)], 6, 'iron'); m.tube([(0, 3.4, 0), (.05, 3.75, .1), (.0, 3.95, .4), (-.02, 3.85, .65)], .045, 5, 'iron')
    with m.push((-.02, 3.05, .66), (0, 0, .06)): m.lathe([(.12, 0), (.17, .06)], 6, 'iron'); m.lathe([(.16, .06), (.26, .5)], 6, 'flame~1.9'); m.lathe([(.36, .5), (.2, .68), (.05, .8)], 6, 'iron')
    m.bend(lambda x, y, z: (x + .06 * S(y * 1.1), y, z)); return static(name, m)
def crate(name):
    m = Mesh(); m.box((1.14, 1.14, 1.14), 'woodL', (0, .03, 0), base=True)
    for x in (-.52, .52):
        for z in (-.52, .52): m.box((.17, 1.2, .17), 'wood', (x, 0, z), base=True)
    for y in (.0, 1.05):
        for s in (1, -1): m.box((.95, .15, .1), 'wood', (0, y, .56 * s), base=True); m.box((.1, .15, .95), 'wood', (.56 * s, y, 0), base=True)
    m.box((.12, 1.2, .06), 'wood', (0, .6, .57), (0, 0, .72)); m.box((.12, 1.2, .06), 'wood', (0, .6, -.57), (0, 0, .72)); return static(name, m)
def barrel(name): m = Mesh(); m.lathe([(.42, 0), (.5, .2), (.51, .3), (.55, .55), (.55, .65), (.51, .9), (.5, 1.0), (.43, 1.2), (.4, 1.14), (0, 1.12)], 9, ['wood', 'iron', 'wood', 'woodL', 'wood', 'iron', 'wood', 'woodD', 'woodD']); return static(name, m)
def boat(name):
    m = Mesh(); sec = lambda z, w, y0, y1: [(-w, y1, z), (-w * .7, y0, z), (w * .7, y0, z), (w, y1, z)]
    R = [(-2.5, .75, .1, .95), (-1.3, 1.05, -.15, .8), (.3, 1.1, -.2, .75), (1.7, .75, -.05, .9), (2.7, .08, .35, 1.25)]
    for sg, k, mt in ((0, 1, 'coral'), (1, .86, 'woodL')):
        rs = [sec(z * (1 if not sg else .95), w * k, y0 + .1 * sg, y1 + (.0 if sg else 0)) for z, w, y0, y1 in R]; v = [p for r in rs for p in r]; f = [(i * 4 + j, i * 4 + j + 1, i * 4 + j + 5, i * 4 + j + 4) for i in range(4) for j in range(3)]; f += [(0, 1, 2, 3)]
        m.sheet(v, f, mt)
    for sx in (1, -1): m.tube([(w * .95 * sx, y1 + .02, z) for z, w, _, y1 in R], .08, 5, 'cream')
    m.box((1.9, .1, .45), 'wood', (0, .5, -.9)); m.box((1.9, .1, .45), 'wood', (0, .5, .7)); m.lathe([(.09, 0), (.06, 3.0)], 5, 'woodD', (0, .1, .75)); m.tube([(0, 2.7, .7), (0, 1.3, -1.7)], .09, 5, 'linen')
    for sx in (1, -1): m.tube([(.6 * sx, .8, .4), (1.7 * sx, .55, -1.2)], .035, 4, 'woodL')
    return static(name, m)
def bollard(name): m = Mesh(); m.lathe([(.26, 0), (.22, .1), (.18, .5), (.32, .62), (.3, .78), (0, .86)], 7, 'iron'); m.lathe([(.24, .16), (.3, .22), (.24, .34)], 7, 'straw'); return static(name, m)
def crane(name):
    m = Mesh(); m.cbox((2.6, .7, 2.6), 'stone', cut=.2, base=True); m.lathe([(.55, .7), (.5, 1.2), (.32, 1.3), (.28, 5.2)], 7, ['iron', 'brass', 'wood']); m.cbox((1.5, 1.4, 1.5), 'teal', (0, 2.4, -.4), cut=.12, base=True); m.box((1.7, .16, 1.8), 'slateD', (0, 3.85, -.4)); m.box((.8, .6, .05), 'window~1.0', (0, 3.2, .36))
    m.box((.34, .4, 7.4), 'wood', (0, 5.9, 2.4), (-.2, 0, 0)); m.tube([(0, 5.0, -.9), (0, 7.4, .2), (0, 6.6, 5.6)], .06, 5, 'iron'); m.box((.9, .8, .8), 'iron', (0, 5.0, -1.1)); m.tube([(0, 6.5, 5.7), (0, 3.2, 5.7)], .04, 4, 'straw')
    with m.push((0, 2.4, 5.7), (0, .4, .08)): m.box((1.1, .8, 1.1), 'woodL'); m.box((1.16, .14, 1.16), 'coral')
    return static(name, m)
def nets(name):
    m = Mesh()
    for sx in (1, -1): m.box((.12, 2.1, .12), 'wood', (1.3 * sx, 0, 0), (0, 0, .05 * sx), base=True)
    m.box((2.9, .1, .1), 'wood', (0, 2.0, 0))
    for i in range(7): x = -1.2 + .4 * i; m.box((.03, 1.5 - .2 * abs(3 - i) * .6, .03), 'tealL', (x, 1.95 - (1.5 - .12 * abs(3 - i)), .02), base=True)
    for k in range(4): m.tube([(-1.25, 1.65 - .32 * k, .02), (0, 1.5 - .36 * k, .04), (1.25, 1.65 - .32 * k, .02)], .018, 3, 'tealL')
    for i, c in enumerate(('coral', 'cream', 'coral')): m.ball(.13, 6, 4, c, (-.8 + .8 * i, .45, .08))
    return static(name, m)
def stall(name):
    """Market stall. The awning is a walkable plank: 3.4 x 2.6 m, 2.5 m high at the back and 2.1 m at the front."""
    m = Mesh(); m.box((3.0, .95, 1.1), 'wood', (0, 0, .4), base=True); m.box((3.2, .1, 1.3), 'woodL', (0, .95, .4), base=True)
    for sx in (1, -1): m.box((.12, 2.45, .12), 'woodD', (1.55 * sx, 0, -1.1), base=True); m.box((.12, 2.1, .12), 'woodD', (1.55 * sx, 0, 1.15), base=True)
    for i in range(6): x = -1.7 + 3.4 * i / 6; w = 3.4 / 6; c = ('teal', 'cream')[i % 2]; m.add([(x, 2.5, -1.3), (x + w, 2.5, -1.3), (x + w, 2.1, 1.3), (x, 2.1, 1.3), (x, 2.38, -1.3), (x + w, 2.38, -1.3), (x + w, 1.98, 1.3), (x, 1.98, 1.3)], [(0, 1, 2, 3), (4, 5, 6, 7), (0, 1, 5, 4), (3, 2, 6, 7), (0, 3, 7, 4), (1, 2, 6, 5)], c); m.prism([(0, .02), (w, .02), (w / 2, -.28)], .05, c, (x, 2.0, 1.3))
    for x, c in ((-1.05, 'coral'), (-.3, 'leafL'), (.45, 'honey'), (1.1, 'pink')):
        m.box((.62, .16, .7), 'woodD', (x, 1.05, .45), (.15, 0, 0), base=True)
        for dx, dz in ((-.16, .15), (.16, .15), (0, -.12)): m.ball(.14, 5, 3, c, (x + dx, 1.27, .45 + dz))
    m.lathe([(.1, 0), (.14, .22)], 5, 'flame~1.7', (0, 1.65, .8)); return static(name, m)
def bridge(name):
    """Stone bridge, 4.4 m wide and 12 m long along z. Deck: flat 4 m middle at 1.1 m, ramps of 4 m."""
    m = Mesh(); prof = [(-6, 0), (-2, 1.1), (2, 1.1), (6, 0), (6, -1.2), (4.4, -1.2), (2.9, -.35), (1.2, .22), (-1.2, .22), (-2.9, -.35), (-4.4, -1.2), (-6, -1.2)]
    m.prism([(-z, y) for z, y in prof], 4.4, 'stoneL', rot=(0, PI / 2, 0), side='stone') 
    for sx in (1, -1):
        P = [(2.05 * sx, y + .0, z) for z, y in ((-6, 0), (-2, 1.1), (2, 1.1), (6, 0))]
        for (x, y0, z0), (_, y1, z1) in zip(P, P[1:]): m.add([(x - .18, y0, z0), (x + .18, y0, z0), (x + .18, y1, z1), (x - .18, y1, z1), (x - .18, y0 + .62, z0), (x + .18, y0 + .62, z0), (x + .18, y1 + .62, z1), (x - .18, y1 + .62, z1)], [(0, 1, 2, 3), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], 'stoneD')
        for z, y in ((-6, 0), (-2, 1.1), (2, 1.1), (6, 0)): m.box((.55, .95, .55), 'stone', (2.05 * sx, y, z * .97), base=True); m.lathe([(.3, 0), (0, .3)], 4, 'stoneL', (2.05 * sx, y + .95, z * .97), ph=PI / 4)
    for i in range(9): z = -5.4 + 1.35 * i; y = min(1.1, 1.1 * (6 - abs(z)) / 4); m.box((3.6, .05, .5), 'stone', (0, y + .0, z), (math.atan2(1.1, 4) * (1 if z > 2 else -1 if z < -2 else 0), 0, 0))
    return static(name, m)
def steps(name): m = Mesh(); [m.box((1, .3, .26), 'stoneL' if i % 2 else 'stone', (0, (i + 1) * .25 - .3, -.5 + .25 * i + .125), base=True) for i in range(4)]; return static(name, m)
def gangway(name):
    """2 m of plank bridge, top at y = 0."""
    m = Mesh()
    for sx in (1, -1): m.box((.16, .2, 2.0), 'woodD', (.85 * sx, -.22, 0))
    for i in range(5): m.box((2.1 + (.12 if i % 2 else 0), .12, .36), ('woodL', 'wood')[i % 2], (.03 * (i % 3 - 1), -.06, -.8 + .4 * i), (0, .03 * (i % 3 - 1), 0))
    return static(name, m)
def signpost(name):
    m = Mesh(); m.box((.16, 2.6, .16), 'woodD', base=True)
    for y, r, c, d in ((2.2, .5, 'teal', 1), (1.8, -1.9, 'coral', 1), (1.4, 2.4, 'cream', 1)): 
        with m.push((0, y, 0), (0, r, .06)): m.prism([(-.2, -.15), (.75, -.15), (1.0, 0), (.75, .15), (-.2, .15)], .08, c, (0, 0, .1)); m.box((.55, .05, .02), 'ink', (.3, 0, .15))
    return static(name, m)
def buoy(name): m = Mesh(); m.lathe([(.3, -.4), (.8, -.1), (.8, .2), (.45, .5), (.2, 1.6), (.12, 1.65)], 8, ['iron', 'coral', 'white', 'coral', 'iron']); m.lathe([(.14, 1.65), (.2, 1.9), (0, 2.1)], 6, 'flame~1.8'); return static(name, m)
def soft_tree(name):
    m = Mesh(); m.tube([(0, -.2, 0), (.08, .9, 0), (-.06, 1.8, .05), (.1, 2.6, 0)], [.26, .2, .16, .1], 6, 'wood')
    for x, y, z, r, c in ((0, 3.3, 0, 1.25, 'leafD'), (.8, 2.7, .3, .85, 'leaf'), (-.8, 2.8, -.2, .9, 'leaf'), (.1, 2.6, -.8, .75, 'leafD'), (.1, 4.2, .1, .7, 'leaf')): m.ball(r, 7, 4, c, (x, y, z), (0, x * 3, .2), s=(1, .85, 1))
    m.jitter(.07); return static(name, m)
def rail(name):
    """2 m of quay railing."""
    m = Mesh()
    for x in (-.98, 0): m.lathe([(.07, 0), (.05, .9), (.09, .95), (0, 1.05)], 5, 'iron', (x, 0, 0))
    m.tube([(-1, .85, 0), (0, .78, 0), (1, .85, 0)], .035, 4, 'straw'); m.tube([(-1, .5, 0), (0, .42, 0), (1, .5, 0)], .03, 4, 'straw'); return static(name, m)
def soft_laundry(name):
    """8 m washing line at y = 0."""
    m = Mesh(); P = [(-4 + 8 * i / 8, -.7 * S(PI * i / 8), 0) for i in range(9)]; m.tube(P, .025, 3, 'cream')
    for i, (c, w, h) in enumerate((('cream', .9, .9), ('coral', .6, 1.1), ('tealL', .8, .7), ('white', 1.0, 1.0), ('honey', .6, .8), ('red', .8, 1.0))): x = -3.1 + 1.2 * i; y = -.7 * S(PI * (x + 4) / 8); m.sheet([(x - w / 2, y, 0), (x + w / 2, y, 0), (x + w * .46, y - h, .12), (x - w * .5, y - h * .95, .1)], [(3, 2, 1, 0)], c)
    return static(name, m)
def fountain(name):
    m = Mesh(); m.lathe([(2.4, 0), (2.4, .55), (2.1, .6), (2.0, .4), (0, .4)], 10, ['stone', 'stoneL', 'stoneD', 'mint~0.35']); m.lathe([(.5, .4), (.35, .7), (.28, 1.6), (1.0, 1.9), (1.05, 2.05), (.9, 2.0), (0, 1.95)], 9, ['stoneD', 'stone', 'stone', 'stoneL', 'stoneL', 'mint~0.35'])
    m.tube([(0, 1.9, 0), (0, 2.4, .1), (.1, 2.9, 0), (0, 3.3, -.15), (0, 3.6, .1)], [.3, .34, .28, .2, .05], 7, 'teal'); m.prism([(-.5, 0), (0, .1), (.5, 0), (.35, .3), (0, .22), (-.35, .3)], .12, 'teal', (0, 3.55, .05), (0, .5, 0)); return static(name, m)

W_S = [(1.4, 1.5, 'f', 1), (-1.5, 3.2, 'f', 1), (1.4, 3.2, 'f', 0), (0, 3.2, 'b', 1), (0, 3.2, 1, 1), (.6, 1.5, -1, 1)]
W_M = [(1.6, 1.6, 'f', 1), (-2.4, 4.4, 'f', 1), (0, 4.4, 'f', 0), (2.4, 4.4, 'f', 1), (-2, 4.4, 'b', 1), (2, 1.6, 'b', 1), (0, 4.4, 1, 1), (-1, 1.6, -1, 0), (.9, 4.4, -1, 1)]
W_L = [(1.2, 1.7, 'f', 1), (3.4, 1.7, 'f', 0), (-3.4, 5.4, 'f', 1), (-1.1, 5.4, 'f', 0), (1.1, 5.4, 'f', 1), (-2.5, 5.4, 'b', 1), (0, 1.7, 'b', 1), (-1.6, 5.4, 1, 1), (1.6, 5.4, -1, 1)]
MODELS = {k: ('building', f) for k, f in dict(house_s=house('house_s', W_S, 'teal'), house_m=house('house_m', W_M, 'plum', fish, 'teal'), house_l=house('house_l', W_L, 'coral', mug, 'plum'), warehouse=warehouse, lighthouse=lighthouse, crane=crane, bridge=bridge, fountain=fountain).items()} | {k: ('prop', f) for k, f in dict(lamp=lamp, crate=crate, barrel=barrel, boat=boat, bollard=bollard, nets=nets, stall=stall, steps=steps, gangway=gangway, signpost=signpost, buoy=buoy, soft_tree=soft_tree, rail=rail, soft_laundry=soft_laundry).items()}
