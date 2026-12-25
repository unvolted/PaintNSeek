"""Common enemies. Drawn as instances; parts marked @1 and @2 move in the vertex shader (src/render/material.ts)."""
import math
from lib import *
from heroes import oval, arc_grin
S, C, PI = math.sin, math.cos, math.pi

def eye(m, x, y, z, r, tilt=0, mat='white', pup='ink', yaw=0.0, lid=None, part=''):
    with m.push((x, y, z), (0, yaw, 0)):
        m.prism(oval(r, r * 1.15, 7), r * .5, mat + part); m.prism(oval(r * .45, r * .55, 6), r * .3, pup + part, (0, -r * .1, r * .35))
        if lid: m.box((r * 2.5, r * .75, r * .9), lid + part, (0, r * .85, r * .1), (0, 0, tilt))

def teapot(name):
    m = Mesh()
    m.lathe([(.26, 0), (.3, .05), (.22, .11), (.4, .2), (.52, .38), (.53, .5), (.45, .68), (.36, .75)], 9, ['brass', 'brass', 'tealD', 'teal', 'teal', 'cream', 'teal'])
    m.lathe([(.36, .75), (.3, .74), (0, .6)], 9, 'ink')
    for k in range(9): a = 2 * PI * (k + .5) / 9; m.lathe([(.05, 0), (0, .1)], 3, 'white', (.34 * S(a), .74, .34 * C(a)), ph=a)
    m.tube([(0, .32, .42), (0, .36, .62), (0, .6, .74), (0, .82, .86)], [.15, .12, .08, .065], 6, 'teal'); m.lathe([(.08, 0), (.095, .05)], 6, 'brass', (0, .8, .85), (.45, 0, 0))
    m.tube([(0, .66, -.42), (0, .72, -.66), (0, .5, -.8), (0, .26, -.62), (0, .26, -.44)], .055, 5, 'tealD')
    for sx in (1, -1): eye(m, .23 * sx, .54, .455, .115, .38 * sx, yaw=.45 * sx, lid='tealD')
    m.lathe([(.38, .76), (.39, .8), (.28, .91), (.1, .96), (.06, .99), (.1, 1.05), (.06, 1.1), (0, 1.11)], 9, ['brass@1', 'teal@1', 'teal@1', 'teal@1', 'brass@1', 'brass@1', 'brass@1'])
    return static(name, m)

def coatrack(name):
    m = Mesh()
    for k in range(3): a = PI / 3 + 2 * PI * k / 3; m.tube([(.05 * S(a), .3, .05 * C(a)), (.32 * S(a), .26, .32 * C(a)), (.52 * S(a), .04, .52 * C(a))], [.06, .055, .05], 4, 'woodD'); m.ball(.07, 4, 2, 'brass', (.54 * S(a), .06, .54 * C(a)))
    m.lathe([(.1, .22), (.1, .35), (.06, .42), (.075, .9), (.065, 2.2)], 6, ['woodD', 'wood', 'wood', 'wood'])
    # a coat with nobody in it
    m.lathe([(.36, .72), (.33, .78), (.3, 1.3), (.36, 1.78), (.24, 2.0), (.08, 2.08)], 7, ['plumD', 'plum', 'plum', 'plum', 'plumD'], s=(1.15, 1, .85)); m.prism([(-.09, 2.0), (.09, 2.0), (.03, 1.2), (-.03, 1.2)], .04, 'ink', (0, .1, .37), (-.07, 0, 0))
    for i in range(3): m.ball(.04, 4, 2, 'brass', (.1, 1.75 - .2 * i, .3 - .02 * i))
    for sx in (1, -1): m.tube([(.34 * sx, 1.86, 0), (.62 * sx, 1.72, .12), (.72 * sx, 1.52, .36)], [.13, .12, .14], 5, 'plum'); m.lathe([(.15, 0), (.15, .06)], 5, 'plumD', (.725 * sx, 1.5, .37), (1.1, 0, -.35 * sx))
    for k in range(4):
        a = 2 * PI * k / 4 + .5; m.tube([(.05 * S(a), 2.2, .05 * C(a)), (.34 * S(a), 2.26, .34 * C(a)), (.42 * S(a), 2.44, .42 * C(a))], [.04, .036, .03], 4, 'wood@1'); m.ball(.06, 4, 2, 'brass@1', (.43 * S(a), 2.47, .43 * C(a)))
    # face under a hat
    m.ball(.2, 6, 4, 'ink', (0, 2.24, .02)); 
    for sx in (1, -1): m.prism([(-.06, -.03), (.06, -.05), (.05, .035)][::sx] if sx > 0 else [(.06, -.03), (-.06, -.05), (-.05, .035)], .04, 'flame~1.4', (.085 * sx, 2.25, .2))
    with m.push((0, 2.38, 0), (.08, 0, .14)): m.lathe([(.37, 0), (.36, .04), (.22, .06), (.2, .26), (.23, .32), (0, .3)], 7, ['iron', 'iron', 'coral', 'iron', 'iron'])
    m.bend(lambda x, y, z: (x + .05 * S(y * 1.6), y, z)); return static(name, m)

def umbrella(name):
    m = Mesh(); n = 8; top = (0, 1.16, 0); inner, rim = [], []
    for k in range(n): a = 2 * PI * k / n; inner.append((.36 * S(a), 1.03, .36 * C(a))); rim.append((.7 * S(a), .66, .7 * C(a)))
    for k in range(n):
        q = (k + 1) % n; a = 2 * PI * (k + .5) / n; mid = (.62 * S(a), .78, .62 * C(a)); mt = ('red@1', 'cream@1')[k % 2]; bk = 'plumD@1'
        m.sheet([top, inner[k], inner[q], rim[k], rim[q], mid], [(0, 1, 2), (1, 3, 5), (1, 5, 2), (2, 5, 4)], mt, back=bk)
        m.lathe([(.035, -.05), (.03, .02), (0, .04)], 4, 'brass@1', rim[k])
    m.lathe([(.06, 1.12), (.03, 1.2), (.03, 1.28), (0, 1.36)], 5, 'brass@1')
    m.tube([(0, 1.12, 0), (0, .55, 0), (0, .16, 0), (0, .04, .05), (0, .02, .16), (0, .1, .24), (0, .18, .24)], [.03, .03, .035, .045, .045, .045, .045], 5, ['iron', 'iron', 'wood', 'wood', 'wood', 'wood'])
    with m.push((0, .98, .5), (-.8, 0, 0)):
        for sx in (1, -1): eye(m, .15 * sx, 0, 0, .12, .4 * sx, lid='plumD', part='@1')
    m.prism([(-.16, 0), (-.08, -.09), (0, -.02), (.08, -.09), (.16, 0), (0, .05)], .03, 'ink@1', (0, .80, .665), (-.95, 0, 0))
    return static(name, m)

def wardrobe(name):
    m = Mesh()
    for sx in (1, -1):
        for z in (.34, -.34): m.lathe([(.08, 0), (.15, .1), (.09, .22)], 5, 'ink', (.8 * sx, 0, z))
    m.box((2.0, .4, 1.0), 'wood', (0, .2, 0), base=True); m.box((2.12, .08, 1.1), 'woodD', (0, .58, 0), base=True)
    for sx in (1, -1): m.box((.8, .22, .06), 'woodL', (.47 * sx, .41, .5)); m.ball(.05, 5, 3, 'brass', (.47 * sx, .41, .56))
    # carcass with an open front
    m.box((2.0, 1.62, .08), 'woodD', (0, .66, -.44), base=True); m.box((1.84, 1.6, .04), 'ink', (0, .67, -.38), base=True)
    for sx in (1, -1): m.box((.1, 1.62, .95), 'wood', (.95 * sx, .66, .02), base=True)
    m.box((2.0, .1, .96), 'wood', (0, 2.2, .02), base=True)
    for sx in (1, -1): m.prism([(-.17, 0), (.15, -.09), (.13, .1)] if sx > 0 else [(.17, 0), (-.15, -.09), (-.13, .1)], .05, 'flame~1.5', (.4 * sx, 1.72, .0))
    for i in range(5): x = -.72 + .34 * i; m.lathe([(.14, 0), (0, -.32)], 4, 'white', (x, 2.2, .3)); m.lathe([(.14, 0), (0, .28)], 4, 'white', (x + .12, .66, .3))
    m.sheet([(-.3, .7, .25), (.3, .7, .25), (.36, .66, .75), (-.36, .66, .75), (0, .52, 1.0)], [(0, 1, 2, 3), (3, 2, 4)], 'red')                                         # tongue of cloth
    # cornice as a heavy brow
    m.loft([[(-1.0, 2.28, .5), (1.0, 2.28, .5), (1.0, 2.28, -.48), (-1.0, 2.28, -.48)], [(-1.2, 2.45, .66), (1.2, 2.45, .66), (1.2, 2.45, -.52), (-1.2, 2.45, -.52)], [(-1.2, 2.53, .66), (1.2, 2.53, .66), (1.2, 2.53, -.52), (-1.2, 2.53, -.52)]], ['wood', 'woodD'])
    m.prism([(-.75, 0), (.75, 0), (.42, .16), (.2, .2), (0, .34), (-.2, .2), (-.42, .16)], .12, 'woodL', (0, 2.52, .55)); m.ball(.07, 6, 4, 'brass', (0, 2.68, .62))
    for part, sx in (('@1', -1), ('@2', 1)):
        c = .47 * sx; m.box((.88, 1.52, .09), 'wood' + part, (c, .7, .52), base=True); m.box((.62, .55, .05), 'woodL' + part, (c, 1.5, .575), base=True); m.box((.62, .5, .05), 'woodL' + part, (c, .82, .575), base=True)
        m.box((.42, .35, .04), 'woodD' + part, (c, 1.6, .6), base=True); m.box((.42, .3, .04), 'woodD' + part, (c, .92, .6), base=True); m.ball(.055, 5, 3, 'brass' + part, (.13 * sx, 1.42, .61))
    m.bend(lambda x, y, z: (x * (1 + .035 * (y - 1)) + .03 * y, y, z)); return static(name, m)

def candlestick(name):
    m = Mesh()
    for k in range(3): a = 2 * PI * k / 3; m.tube([(.06 * S(a), .3, .06 * C(a)), (.3 * S(a), .3, .3 * C(a)), (.42 * S(a), .06, .42 * C(a))], [.08, .07, .05], 5, 'brass'); m.lathe([(.1, 0), (.09, .06), (0, .1)], 5, 'brassD', (.44 * S(a), 0, .44 * C(a)))
    m.lathe([(.05, .18), (.13, .28), (.07, .4), (.07, .52), (.15, .6), (.08, .74)], 7, ['brassD', 'brass', 'brass', 'brass', 'brass'])
    m.lathe([(.1, .74), (.34, .82), (.35, .89), (.15, .85)], 9, ['brass', 'brassD', 'brass'])
    # a slumped candle with one eye
    m.lathe([(.23, .84), (.21, .96), (.19, 1.2), (.2, 1.3), (.13, 1.38), (.05, 1.34)], 8, ['white', 'wax', 'wax', 'wax', 'linen'])
    for a, y, l in ((.75, 1.31, .22), (1.5, 1.32, .36), (2.6, 1.32, .44), (3.9, 1.32, .36), (5.0, 1.3, .3), (-.72, 1.31, .16)): m.tube([(.19 * S(a), y, .19 * C(a)), (.21 * S(a), y - l, .21 * C(a))], [.035, .055], 4, 'white')
    m.cyl(.02, .12, 4, 'ink', (0, 1.33, 0)); eye(m, 0, 1.12, .2, .125, .16, lid='linen'); m.prism(oval(.06, .035, 6), .04, 'ink', (.03, .93, .215), (0, 0, .2))
    m.lathe([(0, 1.4), (.1, 1.48), (.11, 1.55), (.06, 1.68), (0, 1.86)], 6, ['ember~1.5@1', 'ember~1.5@1', 'flame~1.7@1', 'flame~1.7@1']); return static(name, m)

def slipper(name):
    m = Mesh(); sole = [(.1, -.42), (.17, -.2), (.15, .02), (.23, .28), (.17, .5), (-.02, .56), (-.18, .46), (-.2, .2), (-.14, -.05), (-.14, -.3), (-.05, -.44)]
    lay = lambda y, k: [(x * k, y, z * k) for x, z in sole]
    m.loft([lay(0, .96), lay(.03, 1), lay(.08, 1)], ['woodD', 'wood']); m.loft([lay(.08, .9), lay(.1, .88)], 'pink')
    m.sheet([(0, .11, .05), (.08, .11, .3), (-.06, .11, .32), (.02, .12, .62)], [(0, 1, 2), (2, 1, 3)], 'coral')
    # toe cap, hinged at the heel
    rs = []
    for z, w, h in ((-.02, .17, .2), (.14, .2, .23), (.34, .2, .18), (.5, .12, .1)): rs.append([(w * C(PI * k / 5), .1 + h * S(PI * k / 5), z) for k in range(6)])
    v = [p for r in rs for p in r] + [(0, .1, .58)]; f = [(i * 6 + k, i * 6 + k + 1, (i + 1) * 6 + k + 1, (i + 1) * 6 + k) for i in range(3) for k in range(5)] + [(18 + k, 19 + k, 24) for k in range(5)]
    m.sheet(v, f, 'red@1', back='plumD@1')
    for k in range(6): a = PI * k / 5; m.ball(.055, 4, 3, 'cream@1', (.17 * C(a), .1 + .2 * S(a), -.03))
    for i in range(5): x = -.13 + .065 * i; m.lathe([(.035, 0), (0, -.075)], 3, 'white@1', (x, .115, .5 - abs(x) * .7)); m.lathe([(.035, 0), (0, .07)], 3, 'white', (x + .03, .09, .47 - abs(x) * .7))
    m.ball(.075, 5, 4, 'cream@1', (0, .33, .2))
    for sx in (1, -1): eye(m, .09 * sx, .36, .05, .075, .4 * sx, lid='plumD', part='@1')
    return static(name, m)

def crown(name):
    m = Mesh(); n = 6; o, i2 = [], []
    for k in range(n * 2): a = PI * k / n; h = .3 if k % 2 == 0 else .14; r = .3 if k % 2 else .33; o.append((r * S(a), h, r * C(a))); i2.append((.28 * S(a), 0, .28 * C(a)))
    N = 2 * n; m.sheet(i2 + o, [(k, (k + 1) % N, N + (k + 1) % N, N + k) for k in range(N)], 'gold~0.8', back='brassD~0.4')
    for k in range(n): a = 2 * PI * k / n; m.ball(.05, 4, 3, 'coral~0.7', (.33 * S(a), .32, .33 * C(a)))
    return static(name, m)

MODELS = {n: ('enemy', f) for n, f in dict(teapot=teapot, coatrack=coatrack, umbrella=umbrella, wardrobe=wardrobe, candlestick=candlestick, slipper=slipper).items()} | {'crown': ('small', crown)}
