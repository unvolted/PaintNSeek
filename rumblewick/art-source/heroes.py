"""Maud, Otto and Pim. Skinned, about 1.8 to 2 m tall, facing +z, left side is +x."""
import math
from lib import *
S, C, PI = math.sin, math.cos, math.pi

def oval(rx, ry, n=8): return [(rx * C(2 * PI * k / n), ry * S(2 * PI * k / n)) for k in range(n)]
def arc_grin(w, h, t, n=5):
    a = [(w * (2 * k / n - 1), -h * (1 - (2 * k / n - 1) ** 2)) for k in range(n + 1)]; return a + [(x, y - t) for x, y in reversed(a)]

BIPED = lambda hip, sh, head, armx, legx, elbow, knee: {
    'root': (None, (0, hip, 0)), 'chest': ('root', (0, hip + .12, 0)), 'head': ('chest', (0, head, 0)),
    'armL': ('chest', (armx, sh, 0)), 'foreL': ('armL', (armx + .1, elbow, .02)), 'armR': ('chest', (-armx, sh, 0)), 'foreR': ('armR', (-armx - .1, elbow, .02)),
    'legL': ('root', (legx, hip - .04, 0)), 'shinL': ('legL', (legx, knee, .01)), 'legR': ('root', (-legx, hip - .04, 0)), 'shinR': ('legR', (-legx, knee, .01))}

def cycle(length, n, fn): return (length, [(length * i / n, *fn(2 * PI * i / n)) for i in range(n)], True)

def biped_clips(low=.42, skate=False, sag=0.0):
    def idle(a):
        s, c = S(a), C(a)
        return {'chest': (.03 * s, .05 * c, 0), 'head': (-.05 * s, .1 * S(a + 1), .05 * c), 'armL': (.05 * s, 0, .16 + .05 * s), 'armR': (-.05 * s, 0, -.16 - .05 * s), 'foreL': (-.35, 0, 0), 'foreR': (-.45, 0, 0)}, {'root': (0, -.012 + .012 * s, 0)}
    def run(a):
        s, c = S(a), C(a); k = lambda p: .22 + 1.15 * max(0, C(p))
        return {'root': (.12, .1 * s, 0), 'chest': (.1, -.22 * s, .05 * c), 'head': (-.16, .1 * s, -.06 * c), 'legL': (-1.0 * s - .1, 0, 0), 'shinL': (k(a), 0, 0), 'legR': (1.0 * s - .1, 0, 0), 'shinR': (k(a + PI), 0, 0),
                'armL': (1.05 * s, 0, .22), 'armR': (-1.05 * s, 0, -.22), 'foreL': (-1.1, 0, 0), 'foreR': (-1.1, 0, 0)}, {'root': (0, .1 * abs(c) - .03, 0)}
    def roll(a):
        s, c = S(a), C(a); l, r = max(0, s), max(0, -s)
        return {'root': (.28, .12 * s, -.1 * s), 'chest': (.16, -.2 * s, -.06 * s), 'head': (-.34, .08 * s, .1 * s), 'legL': (-.45 + .95 * l, 0, .38 * l), 'shinL': (.5 - .2 * l, 0, 0), 'legR': (-.45 + .95 * r, 0, -.38 * r), 'shinR': (.5 - .2 * r, 0, 0),
                'armL': (.8 * s + .2, 0, .5), 'armR': (-.8 * s + .2, 0, -.5), 'foreL': (-.6, 0, 0), 'foreR': (-.6, 0, 0)}, {'root': (.07 * s, -.05, 0)}
    J = lambda k: ({'root': (.06 * k, 0, 0), 'chest': (.12 * k, 0, 0), 'head': (-.22 * k, 0, 0), 'legL': (-1.15 * k, 0, .08), 'shinL': (1.35 * k, 0, 0), 'legR': (-.35 * k, 0, -.08), 'shinR': (.95 * k, 0, 0),
                    'armL': (-.6 * k, 0, 1.75 * k), 'armR': (-.3 * k, 0, -1.9 * k), 'foreL': (-.4 * k, 0, 0), 'foreR': (-.3 * k, 0, 0)}, {'root': (0, .02 * k, 0)})
    def slide(a):
        s = S(a) * .05
        if skate: return {'root': (.5 + s, .25, 0), 'chest': (.3, -.1, 0), 'head': (-.75, 0, s), 'legL': (-1.75, 0, .12), 'shinL': (1.55, 0, 0), 'legR': (-.35, 0, -.22), 'shinR': (.55, 0, 0), 'armL': (1.2, 0, .35), 'armR': (1.35, 0, -.35), 'foreL': (-.1, 0, 0), 'foreR': (-.1, 0, 0)}, {'root': (0, -low, .1)}
        return {'root': (-.62 + s, .3, .12), 'chest': (.12, -.2, 0), 'head': (.38, 0, s * 2), 'legL': (-.95, 0, .12), 'shinL': (.12, 0, 0), 'legR': (-1.15, 0, -.2), 'shinR': (1.1, 0, 0), 'armL': (.5, 0, 1.5 + s * 3), 'armR': (.9, 0, -.55), 'foreL': (-.5, 0, 0), 'foreR': (-.3, 0, 0)}, {'root': (0, -low, -.1)}
    H = lambda k: ({'root': (-.2 * k, .25 * k, 0), 'chest': (-.35 * k, .2 * k, 0), 'head': (.35 * k, 0, .25 * k), 'armL': (-.5 * k, 0, 1.1 * k), 'armR': (-.4 * k, 0, -1.2 * k), 'legL': (-.4 * k, 0, 0), 'shinL': (.4 * k, 0, 0), 'legR': (.15 * k, 0, 0), 'shinR': (.3 * k, 0, 0)}, {'root': (0, -.05 * k, -.08 * k)})
    D = [(0, {}, {}), (.18, {'root': (.25, .5, 0), 'chest': (.3, 0, 0), 'head': (.4, 0, .3), 'armL': (-1, 0, 1.6), 'armR': (-1, 0, -1.6), 'legL': (-.5, 0, 0), 'shinL': (.9, 0, 0), 'shinR': (.5, 0, 0)}, {'root': (0, .1, 0)}),
         (.55, {'root': (-1.1, 1.2, .1), 'chest': (-.2, 0, 0), 'head': (.2, 0, .2), 'armL': (-.6, 0, 1.9), 'armR': (-.4, 0, -1.8), 'legL': (-.9, 0, .2), 'legR': (-.5, 0, -.2), 'shinL': (.4, 0, 0)}, {'root': (0, -.25, -.2)}),
         (.72, {'root': (-1.52, 1.25, 0), 'head': (.1, 0, -.2), 'armL': (-.1, 0, 1.5), 'armR': (-.1, 0, -1.5), 'legL': (-.2, 0, .25), 'legR': (.1, 0, -.25)}, {'root': (0, -.52 + sag, -.35)}),
         (.84, {'root': (-1.4, 1.25, .05), 'head': (.25, 0, -.1), 'armL': (-.3, 0, 1.4), 'armR': (-.3, 0, -1.4), 'legL': (-.6, 0, .25), 'legR': (-.2, 0, -.25)}, {'root': (0, -.42 + sag, -.35)}),
         (1.1, {'root': (-1.54, 1.25, 0), 'head': (.1, 0, -.35), 'armL': (0, 0, 1.6), 'armR': (0, 0, -1.6), 'legL': (.02, 0, .3), 'legR': (.02, 0, -.3)}, {'root': (0, -.55 + sag, -.35)})]
    return {'idle': cycle(2.2, 8, idle), 'run': cycle(.62 if skate else .52, 8, roll if skate else run), 'jump': (.34, [(0, *J(.1)), (.12, *J(.75)), (.34, *J(1))], False), 'slide': cycle(.5, 4, slide),
            'hit': (.24, [(0, *H(0)), (.06, *H(1)), (.24, *H(0))], False), 'death': (1.1, D, False)}

def maud(name):
    m = Mesh(); bones = BIPED(.66, 1.17, 1.3, .27, .14, .93, .36)
    for sd, sx in (('L', 1), ('R', -1)):
        x = .14 * sx
        m.bone = 'leg' + sd; m.lathe([(.1, .3), (.125, .42), (.14, .66)], 7, 'linen', (x, 0, 0))
        m.bone = 'shin' + sd; m.lathe([(.12, .1), (.115, .3), (.145, .34), (.15, .38), (.1, .4)], 7, ['wood', 'wood', 'woodD', 'woodD'], (x, 0, 0)); m.cbox((.25, .15, .4), 'wood', (x, 0, .06), cut=.05, base=True, top=.92); m.box((.26, .05, .42), 'woodD', (x, .0, .06), base=True)
        m.bone = 'arm' + sd; m.tube([(.2 * sx, 1.18, 0), (.31 * sx, 1.1, 0), (.37 * sx, .92, .02)], [.1, .11, .105], 7, 'cream')
        m.bone = 'fore' + sd; m.tube([(.36 * sx, .97, .015), (.385 * sx, .88, .03), (.4 * sx, .74, .05)], [.12, .15, .095], 7, 'honey'); m.ball(.105, 7, 4, 'honey', (.405 * sx, .67, .06)); m.tube([(.36 * sx, .7, .1), (.32 * sx, .64, .16)], [.045, .035], 5, 'honey')
    m.bone = 'root'; m.lathe([(.37, .5), (.36, .56), (.29, .8)], 10, ['linen', 'cream'])
    m.bone = 'chest'; m.lathe([(.29, .79), (.3, .88), (.27, 1.08), (.17, 1.22), (.1, 1.25)], 10, 'cream'); m.lathe([(.3, .77), (.325, .79), (.325, .85), (.3, .87)], 10, 'wood')
    m.box((.09, .1, .04), 'brass', (0, .81, .32)); m.box((.14, .15, .05), 'linen', (.17, .67, .3), (.05, .5, 0)); m.box((.16, .04, .06), 'strawD', (.17, .74, .31), (.05, .5, 0))
    for y in (.93, 1.03): m.ball(.022, 5, 3, 'wood', (0, y, .3 - (y - .9) * .15))
    m.lathe([(.3, 1.14), (.29, 1.18), (.17, 1.31), (.15, 1.3)], 10, 'linen')                                                         # tucked-in veil collar
    # skep hive on the back
    with m.push((0, .72, -.36), (.1, 0, 0)):
        m.lathe([(.2, 0), (.235, .05), (.215, .1), (.24, .15), (.21, .2), (.225, .25), (.18, .3), (.18, .35), (.1, .4), (0, .43)], 9, ['straw', 'straw', 'strawD', 'straw', 'strawD', 'straw', 'strawD', 'straw', 'straw']); m.prism(oval(.055, .06, 7), .05, 'ink', (0, .09, -.23))
    for sx in (1, -1): m.tube([(.15 * sx, 1.2, .1), (.19 * sx, 1.0, .25), (.2 * sx, .85, .26)], .025, 4, 'woodD')
    # smoker can in the right hand
    m.bone = 'foreR'
    with m.push((-.41, .62, .2), (.35, 0, 0)): m.lathe([(.085, -.12), (.085, .08), (.05, .16), (.02, .2)], 7, 'copper'); m.tube([(0, .14, 0), (0, .2, .06), (0, .2, .14)], [.04, .035, .025], 5, 'copperD'); m.box((.13, .18, .07), 'woodD', (0, -.02, -.12))
    # lantern head
    m.bone = 'head'; m.lathe([(.12, 1.27), (.25, 1.3), (.27, 1.35), (.27, 1.4), (.22, 1.43)], 8, 'iron', ph=PI / 8)
    m.lathe([(.2, 1.42), (.245, 1.48), (.255, 1.62), (.235, 1.76), (.18, 1.82)], 8, ['flame~0.9', 'flame~1.15', 'flame~1.15', 'flame~0.9'], ph=PI / 8)
    for a in (.72, PI / 2, PI - .6, PI + .6, 3 * PI / 2, -.72): m.box((.03, .42, .035), 'iron', (.262 * S(a), 1.4, .262 * C(a)), (0, a, 0), base=True)
    for sx in (1, -1): m.prism(oval(.034, .068, 8), .03, 'ink', (.082 * sx, 1.635, .238)); m.prism(oval(.011, .018, 5), .012, 'white~0.8', (.082 * sx + .012, 1.66, .256))
    m.prism(arc_grin(.05, .035, .018), .02, 'ink', (0, 1.555, .243))
    m.lathe([(.2, 1.8), (.27, 1.82), (.2, 1.88)], 8, 'iron', ph=PI / 8)
    with m.push((0, 1.86, 0), (-.1, 0, .09)):
        m.lathe([(.2, .0), (.42, -.055), (.53, -.05), (.52, -.015), (.4, .0), (.25, .05), (.235, .2), (.2, .24), (0, .255)], 12, ['strawD', 'strawD', 'straw', 'straw', 'straw', 'coral', 'straw', 'straw'])
        m.tube([(-.09, .22, 0), (-.08, .34, 0), (0, .39, 0), (.08, .34, 0), (.09, .22, 0)], .02, 5, 'iron')
        m.ball(.05, 6, 4, 'honey', (.3, .07, .22), s=(1, .9, 1.35), rot=(0, .7, 0)); m.ball(.04, 5, 3, 'ink', (.34, .075, .27))                # a bee having a rest
        for sx in (1, -1): m.sheet([(0, 0, 0), (.09 * sx, .05, -.03), (.07 * sx, .04, -.09)], [(0, 1, 2)], 'white', (.3, .1, .22))
    clips = biped_clips(low=.36); return rigged(name, m, bones, clips), clips

def otto(name):
    m = Mesh(); bones = BIPED(.72, 1.15, 1.32, .38, .19, .9, .42)
    for sd, sx in (('L', 1), ('R', -1)):
        x = .19 * sx
        m.bone = 'leg' + sd; m.lathe([(.15, .38), (.18, .46), (.165, .54), (.2, .62), (.19, .74)], 8, 'linen', (x, 0, 0)); m.cbox((.17, .17, .06), 'wood', (x, .44, .16), cut=.03)
        m.bone = 'shin' + sd; m.lathe([(.15, .2), (.17, .28), (.145, .35), (.165, .42), (.12, .46)], 8, 'linen', (x, 0, 0)); m.lathe([(.16, .16), (.17, .19), (.17, .25), (.15, .27)], 8, 'woodD', (x, 0, 0))
        m.cbox((.29, .17, .5), 'slate', (x, .1, .07), cut=.06, base=True, top=.88); m.box((.3, .05, .3), 'brass', (x, .19, .13), (.1, 0, 0)); m.box((.26, .035, .48), 'silverD', (x, .085, .07), base=True)
        for wx in (.1, -.1):
            for wz in (.22, -.1): m.cyl(.075, .07, 8, 'coral', (x + wx, .075, wz + .02), (0, 0, PI / 2), base=False); m.cyl(.03, .085, 5, 'brass', (x + wx, .075, wz + .02), (0, 0, PI / 2), base=False)
        m.bone = 'arm' + sd; m.tube([(.28 * sx, 1.18, 0), (.42 * sx, 1.1, 0), (.49 * sx, .9, .02)], [.13, .15, .135], 8, 'linen')
        m.bone = 'fore' + sd; m.tube([(.48 * sx, .95, .015), (.51 * sx, .84, .04), (.525 * sx, .72, .06)], [.15, .165, .12], 8, 'linen'); m.lathe([(.12, 0), (.135, .02), (.135, .06), (.12, .08)], 8, 'copperD', (.522 * sx, .68, .055)); m.ball(.125, 7, 4, 'ink', (.53 * sx, .6, .08), s=(.9, 1.1, 1)); m.tube([(.48 * sx, .63, .13), (.43 * sx, .56, .19)], [.055, .04], 5, 'ink')
    m.bone = 'root'; m.lathe([(.3, .58), (.39, .66), (.43, .82)], 10, 'linen')
    m.bone = 'chest'; m.lathe([(.43, .8), (.45, .92), (.41, 1.1), (.3, 1.2)], 10, 'linen'); m.lathe([(.435, .75), (.465, .77), (.465, .84), (.435, .86)], 10, 'woodD'); m.box((.13, .13, .05), 'brass', (0, .805, .455))
    m.tube([(.33, .8, -.3), (.42, .66, -.3)], [.05, .035], 5, 'wood'); m.box((.03, .13, .07), 'silver', (.36, .86, -.3), (0, 0, .4))                 # knife
    m.lathe([(.46, 1.1), (.47, 1.13), (.4, 1.2), (.29, 1.27), (.27, 1.31)], 12, ['brass', 'copper', 'copper', 'brass'])                          # bolted collar
    for k in range(8): a = 2 * PI * (k + .5) / 8; m.cyl(.03, .04, 5, 'brassD', (.44 * S(a), 1.13, .44 * C(a)), (.5 * C(a), 0, -.5 * S(a)))
    m.prism([(-.17, -.13), (0, -.19), (.17, -.13), (.17, .1), (-.17, .1)], .1, 'slateD', (0, .99, .47), (-.1, 0, 0)); m.prism(oval(.06, .06, 6), .03, 'brass', (0, .98, .53), (-.1, 0, 0))
    m.cbox((.36, .3, .16), 'slateD', (0, .97, -.45), cut=.05); m.tube([(.1, 1.1, -.44), (.18, 1.2, -.56), (.1, 1.3, -.6), (-.05, 1.36, -.52), (-.1, 1.5, -.36)], .05, 6, 'coral')
    m.bone = 'head'; m.lathe([(.27, 1.3), (.3, 1.32), (.3, 1.37), (.27, 1.38)], 12, 'brass'); m.ball(.375, 12, 7, 'copper', (0, 1.66, 0))
    for sx in (0, 1, -1):
        r = .2 if sx == 0 else .145; pos = (0, 1.67, .32) if sx == 0 else (.315 * sx, 1.72, .08); rot = (PI / 2, 0, 0) if sx == 0 else (PI / 2, 0, -sx * 1.32)
        m.lathe([(r * 1.12, -.05), (r * 1.18, .05), (r, .08), (r * .86, .07), (r * .86, .02), (0, .02)], 10, ['brass', 'brass', 'brass', 'brassD', 'ink' if sx == 0 else 'tealL~0.25'], pos, rot)
        if sx: m.box((.022, .3, .022), 'brass', (.40 * sx, 1.725, .1)); m.box((.022, .022, .28), 'brass', (.40 * sx, 1.725, .1))
    for sx in (1, -1): m.prism(oval(.052, .062, 8), .03, 'white~0.35', (.072 * sx, 1.7, .352)); m.prism(oval(.024, .03, 6), .02, 'ink', (.062 * sx, 1.695, .372)); m.box((.11, .028, .05), 'white', (.08 * sx, 1.785, .365), (0, 0, -.25 * sx))
    m.ball(.042, 6, 4, 'skin', (0, 1.65, .38))
    for sx in (1, -1): m.tube([(0, 1.605, .39), (.09 * sx, 1.6, .42), (.19 * sx, 1.555, .4), (.27 * sx, 1.6, .37)], [.045, .06, .045, .012], 5, 'white')      # moustache too large for the window
    m.cyl(.06, .09, 7, 'brass', (0, 2.0, 0)); m.cyl(.1, .03, 7, 'brassD', (0, 2.07, 0)); m.cyl(.05, .1, 6, 'brass', (-.14, 1.93, -.14), (-.5, 0, .5))
    clips = biped_clips(low=.34, skate=True, sag=.12); return rigged(name, m, bones, clips), clips

def pim(name):
    m = Mesh()
    bones = {'root': (None, (0, .2, 0)), 'tail': ('root', (0, .16, -.42)), 'neck': ('root', (0, .3, .3)), 'head': ('neck', (0, 1.0, .5)), 'eyeL': ('head', (.09, 1.3, .52)), 'eyeR': ('head', (-.09, 1.3, .52)), 'shell': ('root', (0, .42, -.12)), 'bag': ('shell', (.42, .95, -.1))}
    pts = [(-1.12, .05, .03, .03, 'tail'), (-.85, .11, .13, .1, 'tail'), (-.45, .17, .25, .17, 'tail'), (0, .2, .3, .2, 'root'), (.3, .25, .29, .23, 'root'), (.5, .45, .23, .2, 'neck'), (.54, .75, .18, .165, 'neck'), (.52, 1.0, .18, .17, 'head'), (.53, 1.18, .23, .2, 'head'), (.54, 1.32, .19, .16, 'head'), (.54, 1.4, .08, .07, 'head')]
    n = 9; rings, gs = [], []
    for i, (z, y, w, h, bn) in enumerate(pts):
        z0, y0 = pts[max(0, i - 1)][:2]; z1, y1 = pts[min(len(pts) - 1, i + 1)][:2]; L = math.hypot(z1 - z0, y1 - y0); uz, uy = -(y1 - y0) / L, (z1 - z0) / L
        rings.append([(w * C(2 * PI * k / n + PI / 2), max(.0, y + uy * h * S(2 * PI * k / n + PI / 2)), z + uz * h * S(2 * PI * k / n + PI / 2)) for k in range(n)]); gs += [bn] * n
    m.loft(rings, ['snail'] * 10); m.g[:] = gs
    # skirt of the foot
    m.bone = 'root'; m.lathe([(.36, 0), (.34, .06), (.2, .1)], 10, 'snailD', (0, 0, .12), s=(1, 1, 1.45))
    m.bone = 'tail'; m.lathe([(.26, 0), (.22, .06), (.1, .1)], 8, 'snailD', (0, 0, -.55), s=(1, 1, 1.9))
    # shell: one tube wound into a spiral
    m.bone = 'shell'; P, R, T = [], [], 25
    for i in range(T): u = i / (T - 1); a = -2.2 + u * 2.35 * 2 * PI; rr = .40 * (1 - u) ** .85; P.append((.02 * S(a), .86 + rr * C(a), -.18 - rr * S(a))); R.append(.055 + .215 * (1 - u) ** 1.0)
    base = len(m.f); m.tube(P, R, 8, 'shell')
    for i, (f, mt, sh) in enumerate(m.f[base:]):
        if i < (T - 1) * 8: m.f[base + i] = (f, ('shell', 'straw', 'shell', 'copperD')[(i // 8) % 4] if (i % 8) in (0, 3, 4, 7) else ('shell', 'copper')[(i // 8) % 2], sh)
    m.cbox((.42, .24, .34), 'woodL', (.02, 1.46, -.2), (0, .2, .06), cut=.02); m.box((.44, .035, .36), 'coral', (.02, 1.46, -.2), (0, .2, .06)); m.box((.05, .25, .36), 'coral', (.02, 1.46, -.2), (0, .2, .06))            # parcels
    m.cbox((.27, .17, .25), 'cream', (-.04, 1.66, -.18), (0, -.3, -.05), cut=.02); m.box((.28, .03, .26), 'teal', (-.04, 1.66, -.18), (0, -.3, -.05))
    m.tube([(.3, 1.3, -.2), (.33, 1.0, .02), (.3, .72, .2), (0, .56, .34), (-.3, .72, .2), (-.3, 1.05, -.05), (-.24, 1.3, -.2)], .028, 4, 'woodD')
    m.bone = 'bag'
    with m.push((.42, .72, -.08), (0, PI / 2, .1)):
        m.cbox((.44, .34, .17), 'wood', cut=.04); m.box((.46, .2, .05), 'woodD', (0, .1, .08), (-.12, 0, 0)); m.box((.07, .08, .03), 'brass', (0, .0, .12))
        for i, (x, r) in enumerate(((-.12, .15), (.02, -.1), (.13, .2))): m.box((.18, .24, .015), ('letter', 'white', 'letter')[i], (x, .22, -.02 + i * .02), (0, 0, r)); 
        m.box((.05, .05, .02), 'coral', (.02, .27, .0), (0, 0, -.1))
    # scarf, face, cap
    m.bone = 'neck'; m.lathe([(.2, 0), (.235, .04), (.235, .1), (.2, .14)], 9, 'coral', (0, .83, .53)); m.box((.12, .34, .04), 'coral', (.17, .72, .68), (-.25, .4, .15)); m.box((.13, .05, .045), 'cream', (.175, .63, .70), (-.25, .4, .15))
    m.bone = 'head'; m.prism(arc_grin(.085, .045, .022), .03, 'ink', (0, 1.13, .72), (.1, 0, 0))
    for sx in (1, -1): m.ball(.045, 6, 4, 'pink', (.14 * sx, 1.17, .67), s=(1, .7, .6))
    with m.push((0, 1.38, .5), (-.12, 0, -.08)):
        m.lathe([(.19, -.03), (.2, .04), (.26, .13), (.24, .17), (0, .19)], 10, ['coral', 'navy', 'navy', 'navy']); m.loft([[(-.17, 0, .12), (.17, 0, .12), (.17, .025, .12), (-.17, .025, .12)], [(-.12, -.05, .32), (.12, -.05, .32), (.12, -.03, .32), (-.12, -.03, .32)]], 'ink'); m.prism(oval(.05, .06, 6), .03, 'brass', (0, .07, .2), (-.35, 0, 0))
    for sd, sx in (('L', 1), ('R', -1)):
        m.bone = 'eye' + sd; m.tube([(.12 * sx, 1.22, .62), (.19 * sx, 1.42, .72), (.23 * sx, 1.62, .74)], [.05, .042, .045], 6, 'snail')
        m.ball(.115, 8, 6, 'white~0.15', (.24 * sx, 1.72, .74)); m.prism(oval(.05, .06, 8), .03, 'ink', (.225 * sx, 1.71, .845)); m.prism(oval(.015, .018, 5), .012, 'white~0.6', (.245 * sx, 1.735, .862))
        m.lathe([(.125, 0), (.11, .06), (.06, .11), (0, .125)], 8, 'snailD', (.24 * sx, 1.735, .735), (-.35, 0, -.12 * sx))
    def idle(a): s, c = S(a), C(a); return {'neck': (.05 * s, .08 * c, 0), 'head': (-.05 * s, .1 * c, .05 * s), 'eyeL': (.1 * s, 0, -.08 * c), 'eyeR': (-.1 * c, 0, .08 * s), 'tail': (.04 * s, 0, 0), 'shell': (.02 * c, 0, .02 * s), 'bag': (0, 0, .05 * s)}, {'shell': (0, .01 * s, 0)}
    def run(a): s, c = S(a), C(a); return {'root': (.05 * s, 0, 0), 'neck': (.32 + .3 * s, 0, .05 * c), 'head': (-.34 - .24 * s, 0, 0), 'eyeL': (-.25 * c - .15, 0, -.08), 'eyeR': (-.25 * c - .15, 0, .08), 'tail': (.22 * c, .1 * s, 0), 'shell': (-.1 * s, 0, .1 * c), 'bag': (.3 * s, 0, .12)}, {'neck': (0, 0, .07 * s), 'tail': (0, 0, .1 * c), 'shell': (0, .04 * abs(c), .03 * s)}
    J = lambda k: ({'root': (-.18 * k, 0, 0), 'neck': (-.12 * k, 0, 0), 'head': (.1 * k, 0, 0), 'eyeL': (.25 * k, 0, -.35 * k), 'eyeR': (.25 * k, 0, .35 * k), 'tail': (-.55 * k, 0, 0), 'shell': (.12 * k, 0, 0), 'bag': (0, 0, .7 * k)}, {'neck': (0, .1 * k, .03), 'shell': (0, .08 * k, 0)})
    def slide(a): s = S(a) * .05; return {'neck': (1.02 + s, 0, 0), 'head': (-.98, 0, s), 'eyeL': (-.95 + s * 2, 0, -.15), 'eyeR': (-.95 - s * 2, 0, .15), 'tail': (.08 + s, 0, 0), 'shell': (-.16, 0, s), 'bag': (.9, 0, .3)}, {'shell': (0, -.13, -.04), 'neck': (0, -.05, .02)}
    H = lambda k: ({'neck': (-.4 * k, 0, .15 * k), 'head': (.3 * k, 0, .2 * k), 'eyeL': (-.6 * k, 0, -.3 * k), 'eyeR': (-.6 * k, 0, .3 * k), 'shell': (.1 * k, 0, -.1 * k)}, {'neck': (0, -.1 * k, -.12 * k)})
    Dp = lambda k, rz, y: ({'neck': (-.35 * k, 0, 0), 'head': (.6 * k, 0, 0), 'eyeL': (-1.2 * k, 0, 0), 'eyeR': (-1.2 * k, 0, 0), 'tail': (-.5 * k, 0, 0), 'shell': (0, .4 * k, rz), 'bag': (0, 0, .8 * k)}, {'neck': (0, -.55 * k, -.6 * k), 'tail': (0, 0, .5 * k), 'shell': (.3 * k, y, 0)})
    clips = {'idle': cycle(2.4, 8, idle), 'run': cycle(.6, 8, run), 'jump': (.32, [(0, *J(.1)), (.14, *J(1.1)), (.32, *J(1))], False), 'slide': cycle(.4, 4, slide), 'hit': (.24, [(0, *H(0)), (.06, *H(1)), (.24, *H(0))], False),
             'death': (1.1, [(0, *Dp(0, 0, 0)), (.25, *Dp(.7, -.2, .25)), (.5, *Dp(1, .7, .05)), (.7, *Dp(1, 1.5, -.12)), (.85, *Dp(1, 1.25, -.05)), (1.1, *Dp(1, 1.42, -.12))], False)}
    return rigged(name, m, bones, clips), clips

MODELS = {'maud': ('hero', maud), 'otto': ('hero', otto), 'pim': ('hero', pim)}
