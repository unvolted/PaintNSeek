"""Builds every model. Usage: python art-source/build_all.py [names...] [--no-render]
Needs the `bpy` module (pip install bpy) or run it with `blender --background --python`."""
import os, subprocess, sys, time, glob
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
BUDGET = dict(hero=3000, boss=8000, enemy=600, small=220, object=900, building=900, prop=500)

def registry():
    import heroes, enemies, bosses, things, harbor, greenhouse
    r = {}
    for m in (heroes, enemies, bosses, things, harbor, greenhouse): r.update(m.MODELS)
    return r

def build(names, render):
    import bpy, lib
    reg = registry()
    for n in names:
        cls, fn = reg[n]; lib.reset(); res = fn(n); tris, clips = res if isinstance(res, tuple) else (res, None)
        if tris > BUDGET[cls]: raise SystemExit(f'{n}: {tris} triangles, budget for {cls} is {BUDGET[cls]}')
        os.makedirs(os.path.join(HERE, 'blend'), exist_ok=True); bpy.context.preferences.filepaths.save_version = 0
        lib.export(n, bool(clips)); bpy.ops.wm.save_as_mainfile(filepath=os.path.join(HERE, 'blend', n + '.blend'), compress=True)
        if render:
            os.makedirs(os.path.join(HERE, 'renders'), exist_ok=True); lib.views(n)
            if clips: bpy.ops.wm.open_mainfile(filepath=os.path.join(HERE, 'blend', n + '.blend')); lib.poses(n, clips)
        print(f'@@ {n:18s} {cls:9s} {tris:5d} / {BUDGET[cls]}', flush=True)

if __name__ == '__main__':
    args = [a for a in sys.argv[1:] if not a.startswith('--')]; render = '--no-render' not in sys.argv
    if '--worker' in sys.argv: build(args, render); sys.exit()
    t = time.time(); reg = registry(); names = args or list(reg); k = min(4, len(names)); ps = []
    for i in range(k): ps.append(subprocess.Popen([sys.executable, __file__, '--worker', *names[i::k], *([] if render else ['--no-render'])], stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True))
    bad = False; lines = []
    for p in ps:
        out, _ = p.communicate(); lines += [l[3:] for l in out.splitlines() if l.startswith('@@ ')]
        if p.returncode: bad = True; print(out[-1400:])
    print('\n'.join(sorted(lines)))
    if not args and not bad:
        ts = os.path.join(HERE, '..', 'src', 'render', 'modelList.ts')
        open(ts, 'w').write('/** Written by art-source/build_all.py. Every GLB in public/models. */\nexport const MODEL_NAMES = [\n' + ''.join(f"  '{n}',\n" for n in sorted(reg)) + '];\n')
    print(f'{len(lines)} of {len(names)} models in {time.time() - t:.0f} s'); sys.exit(1 if bad else 0)
