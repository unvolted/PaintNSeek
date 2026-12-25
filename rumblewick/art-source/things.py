"""Projectiles, pickups and interactive objects."""
import math
from lib import *
from heroes import oval
S, C, PI = math.sin, math.cos, math.pi

def letter(n):
    m = Mesh(); m.box((.62, .05, .42), 'letter'); m.prism([(-.3, 0), (.3, 0), (0, -.24)], .02, 'linen', (0, .035, -.19), (-PI / 2, 0, 0)); m.cyl(.065, .03, 7, 'coral~0.3', (0, .035, .03)); m.box((.1, .01, .1), 'teal', (.23, -.03, -.12)); return static(n, m)
def ladle(n):
    m = Mesh()
    with m.push((-.35, -.05, 0)): m.lathe([(0, -.2), (.2, -.14), (.32, .02), (.34, .1), (.27, .08), (.16, -.06), (0, -.1)], 10, ['silverD', 'silver', 'silver', 'white', 'silverD', 'silverD'])
    m.tube([(-.06, .04, 0), (.35, .1, 0), (.8, .1, 0), (.98, .04, 0), (.95, -.06, 0)], [.05, .05, .045, .04, .03], 6, ['silver', 'wood', 'silver', 'silver']); return static(n, m)
def brick(n):
    m = Mesh(); m.cbox((.52, .3, .32), 'coral~0.25', cut=.05); m.box((.54, .06, .34), 'linen', (0, .02, 0)); m.lathe([(0, 0), (.09, .05), (0, .28)], 5, 'ember~1.6', (.1, .13, 0)); m.lathe([(0, 0), (.07, .05), (0, .2)], 5, 'flame~1.6', (-.12, .13, .06)); return static(n, m)
def bee(n):
    m = Mesh(); m.lathe([(0, -.24), (.09, -.18), (.16, -.06), (.17, .06), (.12, .16), (0, .2)], 7, ['ink', 'honey~0.3', 'ink', 'honey~0.3', 'honey~0.3'], rot=(PI / 2, 0, 0)); m.ball(.11, 6, 4, 'honey~0.3', (0, .02, .22))
    for sx in (1, -1): m.ball(.045, 5, 3, 'ink', (.07 * sx, .05, .29)); m.sheet([(.05 * sx, .12, .02), (.36 * sx, .2, .1), (.4 * sx, .2, -.08), (.2 * sx, .16, -.14)], [(0, 1, 2, 3)], 'white~0.4@1')
    m.lathe([(.03, 0), (0, -.12)], 4, 'ink', (0, 0, -.2), (PI / 2, 0, 0)); return static(n, m)
def anchor(n):
    m = Mesh(); m.tube([(0, 0, -.15), (0, 0, .78)], .06, 6, 'iron'); m.tube([(-.32, 0, .05), (.32, 0, .05)], .045, 5, 'brass')
    for sx in (1, -1): m.tube([(0, 0, .82), (.26 * sx, 0, .76), (.46 * sx, 0, .5)], [.08, .07, .05], 6, 'iron'); m.prism([(-.12, -.05), (.12, -.05), (0, .2)], .06, 'silverD', (.46 * sx, 0, .46), (-PI / 2, 0, 0))
    m.tube([(.0, 0, -.12), (.1, 0, -.22), (0, 0, -.32), (-.1, 0, -.22), (0, 0, -.12)], .03, 4, 'brass', cap=False); return static(n, m)
def kite(n):
    m = Mesh(); a, b, c, d, o = (0, .75, 0), (.55, .12, 0), (0, -.8, 0), (-.55, .12, 0), (0, .12, .14)
    m.sheet([a, b, c, d, o], [(0, 4, 1), (1, 4, 2), (2, 4, 3), (3, 4, 0)], ['violet~0.5', 'lilac~0.5', 'violet~0.5', 'lilac~0.5'], back='violet~0.4')
    m.tube([a, c], .02, 4, 'woodD'); P = [(0, -.8, 0), (.1, -1.05, .05), (-.08, -1.3, .05), (.08, -1.55, 0)]; m.tube(P, .015, 3, 'cream')
    for p in P[1:]: m.prism([(-.1, .06), (0, 0), (-.1, -.06), (.1, -.06), (0, 0), (.1, .06)], .02, 'coral~0.4', p)
    return static(n, m)
def link(n): m = Mesh(); m.tube([(0, 0, -.16), (.075, 0, -.08), (.075, 0, .08), (0, 0, .16), (-.075, 0, .08), (-.075, 0, -.08), (0, 0, -.16)], .024, 3, 'silver', cap=False); return static(n, m)
def wax(n): m = Mesh(); m.ball(.22, 7, 5, 'ember~1.2'); m.lathe([(.16, 0), (.1, .22), (0, .42)], 6, 'flame~1.4', (0, 0, -.08), (-PI / 2, 0, 0)); return static(n, m)
def gear(n):
    m = Mesh(); pts = []
    for k in range(10):
        a = 2 * PI * k / 10
        for da, r in ((-.2, .68), (-.12, .92), (.12, .92), (.2, .68)): pts.append((r * C(a + da), r * S(a + da)))
    with m.push(rot=(0, PI / 2, 0)): m.prism(pts, .2, 'brass~0.25', side='brassD'); m.prism(oval(.42, .42, 8), .28, 'brassD'); m.prism(oval(.16, .16, 6), .34, 'coral~1')
    return static(n, m)
def note(n):
    m = Mesh(); m.ball(.2, 7, 4, 'ink', (-.08, -.12, 0), (0, 0, .4), s=(1.25, .85, 1)); m.box((.05, .62, .05), 'ink', (.14, .16, 0)); m.prism([(0, 0), (.24, -.16), (.2, -.34), (.12, -.2), (0, -.16)], .05, 'ink', (.14, .47, 0)); m.ball(.13, 6, 3, 'coral~1.5', (-.09, -.12, .13), s=(1.1, .8, .8)); m.ball(.13, 6, 3, 'coral~1.5', (-.09, -.12, -.13), s=(1.1, .8, .8)); return static(n, m)

def gems(col, r, k): 
    def f(n): m = Mesh(); m.lathe([(0, -r * 1.15), (r * .8, -r * .1), (r * .62, r * .45), (0, r * .75)], k, [col + '~0.55', col + '~0.9', 'white~0.8']); return static(n, m)
    return f
def coin(n): m = Mesh(); m.cyl(.24, .07, 9, 'gold~0.35', rot=(PI / 2, 0, 0), base=False); m.cyl(.16, .1, 5, 'brass~0.2', rot=(PI / 2, 0, 0), base=False); return static(n, m)
def tea(n):
    m = Mesh(); m.lathe([(.12, -.18), (.3, -.02), (.34, .16), (.28, .14), (0, .13)], 8, ['white~0.2', 'pink~0.3', 'white~0.2', 'ember~0.5']); m.cyl(.36, .04, 9, 'white~0.2', (0, -.22, 0)); m.tube([(.3, .1, 0), (.46, .06, 0), (.42, -.06, 0), (.26, -.06, 0)], .035, 4, 'white~0.2')
    m.prism([(-.05, 0), (.05, 0), (.05, .05), (.1, .05), (.1, .15), (.05, .15), (.05, .2), (-.05, .2), (-.05, .15), (-.1, .15), (-.1, .05), (-.05, .05)], .05, 'mint~0.9', (0, .28, 0)); return static(n, m)
def magnet(n):
    m = Mesh(); P = [(.24 * C(PI * k / 6), -.24 * S(PI * k / 6), 0) for k in range(7)]; m.tube([(.24, .2, 0)] + P + [(-.24, .2, 0)], .1, 5, 'coral~0.4'); 
    for sx in (1, -1): m.cyl(.11, .14, 5, 'silver~0.3', (.24 * sx, .2, 0))
    return static(n, m)

def chest_base(m):
    m.box((1.3, .55, .85), 'wood', (0, .08, 0), base=True, top=(1.06, 1.06))
    for x in (-.52, 0, .52): m.box((.12, .58, .93), 'brass' if x else 'woodD', (x, .07, 0), base=True, top=(1.04, 1.05))
    for x in (-.55, .55):
        for z in (-.32, .32): m.ball(.09, 5, 3, 'ink', (x, .05, z))
def chest_lid(m, part=''):
    pr = [(.46 * C(PI * k / 5), .34 * S(PI * k / 5)) for k in range(6)]
    with m.push(rot=(0, PI / 2, 0)):
        m.prism(pr, 1.4, 'wood', side='woodL')
        for x in (-.52, .52): m.prism([(a * 1.05, b * 1.07) for a, b in pr], .12, 'brass', (0, 0, x))
def chest(n):
    m = Mesh(); chest_base(m)
    with m.push((0, .64, 0)): chest_lid(m)
    m.cbox((.24, .26, .1), 'brass', (0, .62, .48), cut=.04); m.prism(oval(.04, .06, 6), .04, 'ink', (0, .62, .54)); m.box((1.3, .03, .8), 'flame~1.2', (0, .635, .02)); return static(n, m)
def chest_open(n):
    m = Mesh(); chest_base(m); m.box((1.16, .04, .72), 'ink', (0, .62, 0))
    with m.push((0, .66, -.44), (-1.85, 0, 0)):
        with m.push((0, 0, .44)): chest_lid(m)
    return static(n, m)
def urn(n):
    m = Mesh(); m.lathe([(.2, 0), (.24, .05), (.36, .3), (.38, .5), (.26, .72), (.2, .8), (.27, .9), (.2, .88), (0, .7)], 8, ['blueD', 'white', 'blue', 'white', 'white', 'blueD', 'blueD', 'ink'])
    for sx in (1, -1): m.tube([(.24 * sx, .8, 0), (.42 * sx, .72, 0), (.36 * sx, .52, 0)], .035, 4, 'blueD')
    m.bend(lambda x, y, z: (x + .05 * S(y * 4), y, z)); return static(n, m)

def plinth(m, r=1.1): m.lathe([(r, 0), (r, .12), (r * .82, .14), (r * .8, .3), (r * .7, .32)], 8, ['stoneD', 'stone', 'stone', 'stoneL'], ph=PI / 8)
def shrine_bell(n):
    m = Mesh(); plinth(m)
    for sx in (1, -1): m.box((.2, 2.3, .26), 'wood', (.72 * sx, .3, 0), (0, 0, .05 * sx), base=True)
    m.box((2.0, .2, .32), 'woodD', (0, 2.65, 0)); m.prism([(-1.15, 0), (1.15, 0), (0, .5)], .5, 'slate', (0, 2.72, 0))
    m.lathe([(.12, 2.5), (.3, 2.4), (.36, 2.0), (.52, 1.55), (.56, 1.4), (.46, 1.42), (0, 1.9)], 10, ['brassD', 'brass', 'brass', 'brass', 'brassD', 'ink']); m.ball(.13, 6, 4, 'coral~0.9', (.06, 1.36, 0))
    m.prism([(0, 0), (.05, .16), (-.03, .3), (.05, .5), (.0, .5), (-.1, .3), (-.02, .16)], .05, 'ink', (.05, 1.5, .5), (-.2, 0, 0)); return static(n, m)
def shrine_sundial(n):
    m = Mesh(); plinth(m); m.lathe([(.3, .3), (.24, .5), (.2, .95), (.34, 1.1)], 8, 'stoneL')
    with m.push((0, 1.2, 0), (.35, 0, .06)):
        m.lathe([(.7, 0), (.85, .05), (.85, .14), (.74, .15), (0, .13)], 12, ['stone', 'brass', 'brass', 'stoneL']); m.prism([(0, 0), (.62, 0), (0, .62)], .07, 'violet~0.8', (0, .14, -.3), (0, PI / 2, 0))
        for k in range(8): a = 2 * PI * k / 8; m.box((.07, .03, .16), 'ink', (.6 * S(a), .15, .6 * C(a)), (0, a, 0))
    return static(n, m)
def shrine_kettle(n):
    m = Mesh(); plinth(m)
    for k in range(3): a = 2 * PI * k / 3; m.tube([(.5 * S(a), .3, .5 * C(a)), (.4 * S(a), .8, .4 * C(a))], .07, 5, 'ink')
    for k in range(5): a = 2 * PI * k / 5; m.lathe([(0, 0), (.13, .08), (0, .45)], 5, 'ember~1.4' if k % 2 else 'flame~1.5', (.22 * S(a), .3, .22 * C(a)))
    m.lathe([(.3, .72), (.72, .95), (.78, 1.25), (.6, 1.6), (.42, 1.72)], 10, 'iron'); m.lathe([(.44, 1.72), (.4, 1.8), (.14, 1.95), (.1, 2.02), (0, 2.05)], 10, ['brass', 'iron', 'iron', 'brass'])
    m.tube([(0, 1.05, .65), (0, 1.25, 1.0), (0, 1.62, 1.12)], [.2, .14, .1], 6, 'iron'); m.tube([(-.55, 1.6, 0), (-.5, 2.2, 0), (0, 2.45, 0), (.5, 2.2, 0), (.55, 1.6, 0)], .055, 5, 'brass')
    m.prism([(-.34, .02), (-.2, -.12), (0, -.05), (.2, -.12), (.34, .02), (.2, .12), (0, .05), (-.2, .12)], .08, 'ember~1.3', (0, 1.38, .72), (-.35, 0, 0), s=(.8, .8, 1)); return static(n, m)
def shrine_barometer(n):
    m = Mesh(); plinth(m); m.prism([(-.4, 0), (.4, 0), (.26, .5), (.2, 1.0), (.62, 1.3), (.72, 1.8), (.4, 2.3), (.16, 2.45), (0, 2.75), (-.16, 2.45), (-.4, 2.3), (-.72, 1.8), (-.62, 1.3), (-.2, 1.0), (-.26, .5)], .3, 'wood', (0, .3, 0), side='woodD')
    m.lathe([(.52, 0), (.54, .07), (.44, .1), (0, .07)], 12, ['brass', 'brass', 'ivory~0.5'], (0, 2.05, .13), (PI / 2, 0, 0)); m.prism([(-.04, -.1), (.04, -.1), (0, .38)], .03, 'coral~1', (0, 2.05, .25), (0, 0, .9)); m.ball(.05, 5, 3, 'ink', (0, 2.05, .25))
    m.box((.13, .8, .05), 'ivory~0.3', (0, 1.0, .16)); m.box((.06, .5, .04), 'coral~0.9', (0, .88, .19)); return static(n, m)
def shrine_wishing(n):
    m = Mesh(); m.lathe([(1.05, 0), (1.0, .8), (1.08, .84), (1.08, .98), (.8, .98), (.78, .5), (0, .5)], 10, ['stone', 'stoneD', 'stoneL', 'stoneL', 'stoneD', 'mint~0.9'])
    for sx in (1, -1): m.box((.15, 1.7, .15), 'woodD', (.92 * sx, .9, 0), base=True)
    m.tube([(-1.1, 2.0, 0), (1.1, 2.0, 0)], .07, 6, 'wood'); m.tube([(.0, 2.0, 0), (0, 1.35, 0)], .025, 4, 'straw'); m.lathe([(.14, 1.1), (.2, 1.38)], 7, 'copper')
    for s in (1, -1): m.sheet([(-1.25, 3.05, 0), (1.25, 3.05, 0), (1.3, 2.45, .85 * s), (-1.3, 2.45, .85 * s)], [(0, 3, 2, 1) if s > 0 else (0, 1, 2, 3)], 'coral', back='woodD')
    m.tube([(-1.27, 3.06, 0), (1.27, 3.06, 0)], .07, 5, 'woodD')
    for a in (.5, 2.2, 4): m.cyl(.09, .03, 6, 'gold~0.6', (.92 * S(a), .98, .92 * C(a)))
    return static(n, m)

def gate(n):
    """A clock-face doorway, 5.4 m wide."""
    m = Mesh(); m.lathe([(3.5, 0), (3.5, .1), (3.2, .22)], 14, 'stoneD', s=(1, 1, .5))
    N = 14; ring = [(2.05 * S(2 * PI * k / N), 2.75 + 2.05 * C(2 * PI * k / N)) for k in range(N)]
    m.tube([(x, y, 0) for x, y in ring] + [(*ring[0], 0), (*ring[1], 0)], .34, 6, 'brass', cap=False)
    for k in range(12): a = 2 * PI * k / 12; m.box((.18, .55 if k % 3 == 0 else .34, .8), 'iron' if k % 3 else 'coral~0.4', (2.05 * S(a), 2.75 + 2.05 * C(a), 0), (0, 0, -a))
    for sx in (1, -1):
        m.box((.95, 1.0, 1.1), 'stone', (2.35 * sx, .1, 0), base=True, top=(.9, .9)); m.cbox((.66, 3.1, .72), 'wood', (2.55 * sx, 1.0, 0), cut=.1, base=True, top=.9); m.box((1.0, .35, 1.05), 'woodD', (2.5 * sx, 4.0, 0)); m.lathe([(.2, 0), (.34, .2), (.1, .5), (0, .75)], 6, 'brass', (2.5 * sx, 4.16, 0))
        m.lathe([(.3, 0), (.34, .1), (.2, .16)], 7, 'iron', (2.55 * sx, 2.3, .5)); m.cyl(.16, .4, 6, 'flame~1.6', (2.55 * sx, 2.44, .5)); m.lathe([(.26, 0), (0, .26)], 7, 'iron', (2.55 * sx, 2.84, .5))
    m.prism([(-1.7, 0), (1.7, 0), (1.3, .5), (.6, .6), (.35, 1.1), (-.35, 1.1), (-.6, .6), (-1.3, .5)], .7, 'wood', (0, 4.95, 0), side='woodD'); m.prism(oval(.3, .3, 8), .85, 'ivory~0.6', (0, 5.5, 0)); m.prism([(-.04, 0), (.04, 0), (0, .24)], .9, 'ink', (0, 5.5, 0), (0, 0, .5)); m.prism([(-.04, 0), (.04, 0), (0, .17)], .9, 'ink', (0, 5.5, 0), (0, 0, -1.3)); return static(n, m)
def gate_glow(n):
    """Spiral of light inside the doorway; drawn only while the gate can be used."""
    m = Mesh()
    with m.push((0, 2.75, 0)):
        m.prism([(1.75 * S(2 * PI * k / 14), 1.75 * C(2 * PI * k / 14)) for k in range(14)], .08, 'violet~0.7')
        for arm in range(3):
            P = [((1.65 - 1.5 * t) * S(arm * 2.094 + t * 4), (1.65 - 1.5 * t) * C(arm * 2.094 + t * 4), 0) for t in (0, .14, .28, .42, .56, .7, .85, 1)]; m.tube(P, [.1, .16, .17, .15, .13, .11, .08, .05], 4, 'flame~1.5', s=(1, 1, .8))
    return static(n, m)

SM = dict(letter=letter, ladle=ladle, brick=brick, bee=bee, anchor=anchor, kite=kite, link=link, wax=wax, gear=gear, note=note, gem=gems('mint', .22, 5), gem_big=gems('gold', .32, 6), gem_huge=gems('violet', .46, 7), coin=coin, tea=tea, magnet=magnet)
OB = dict(chest=chest, chest_open=chest_open, urn=urn, shrine_bell=shrine_bell, shrine_sundial=shrine_sundial, shrine_kettle=shrine_kettle, shrine_barometer=shrine_barometer, shrine_wishing=shrine_wishing, gate=gate, gate_glow=gate_glow)
MODELS = {k: ('small', f) for k, f in SM.items()} | {k: ('object', f) for k, f in OB.items()}
