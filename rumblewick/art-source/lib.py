"""Small modelling kit for Rumblewick. Everything is written in game space: y up, +z forward, metres.
Blender space is (x, -z, y), so the glTF exporter returns the original coordinates."""
import math, os, random
import bpy, bmesh
import addon_utils
from mathutils import Matrix, Vector, Euler

addon_utils.enable('io_scene_gltf2')
HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '..', 'public', 'models')
PAL = dict(
    ink='#26202e', iron='#45445a', slate='#4f6480', slateD='#3c4c66', stone='#8f8c99', stoneD='#6a6779', stoneL='#aeaab4', cream='#efe0bd', linen='#d6c496', straw='#e3b45c', strawD='#b98a3e',
    wood='#8f5c3d', woodD='#5e3a30', woodL='#b98256', brass='#e0a63f', brassD='#a87432', copper='#c06f42', copperD='#8c4c33', teal='#3f8f92', tealD='#2b6470', tealL='#83c9c0', coral='#d9583b',
    red='#b04a5a', plum='#6b456b', plumD='#48304e', moss='#5f7f45', leaf='#4f9a58', leafL='#93c763', leafD='#2f6a4a', terra='#c56b45', terraD='#94492f', ember='#ff8a3c', flame='#ffd46b',
    white='#f7f0e2', pink='#e08fa4', skin='#e2a98a', honey='#f2b447', blue='#4a6fa5', blueD='#2f4a78', violet='#8f7bd6', mint='#6fe3c4', gold='#ffc93d', wax='#f3e6c8', window='#ffce72', shell='#c9824f',
    snail='#9fb08a', snailD='#7a8d6c', glass='#a9dccf', silver='#c9ced1', silverD='#8e97a0', letter='#f0e4c8', navy='#2e3a5c', lilac='#c4b5e6', black='#1b1722', ivory='#fbf3df')

def b(v): return Vector((v[0], -v[2], v[1]))
def xf(pos=(0, 0, 0), rot=(0, 0, 0), s=1):
    sc = (s, s, s) if isinstance(s, (int, float)) else s
    return Matrix.Translation(Vector(pos)) @ Euler(rot, 'XYZ').to_matrix().to_4x4() @ Matrix.Diagonal((*sc, 1))

class Mesh:
    """Collects primitives. `bone` names the vertex group for skinned models."""
    def __init__(self): self.v, self.f, self.g, self.bone, self.stack = [], [], [], None, [Matrix.Identity(4)]
    def push(self, pos=(0, 0, 0), rot=(0, 0, 0), s=1): self.stack.append(self.stack[-1] @ xf(pos, rot, s)); return self
    def __enter__(self): return self
    def __exit__(self, *a): self.stack.pop()
    def add(self, verts, faces, mat, pos=(0, 0, 0), rot=(0, 0, 0), s=1, sheet=False, bone=None):
        m = self.stack[-1] @ xf(pos, rot, s); o = len(self.v)
        self.v += [m @ Vector(p) for p in verts]; self.g += [bone or self.bone] * len(verts)
        for i, f in enumerate(faces): self.f.append((tuple(o + k for k in f), mat[i] if isinstance(mat, list) else mat, sheet))
    # --- primitives
    def box(self, size, mat, pos=(0, 0, 0), rot=(0, 0, 0), top=(1, 1), base=False, bone=None):
        """Box standing on pos when base is set, otherwise centred. `top` scales the upper face."""
        x, y, z = (k / 2 for k in size); lo, hi = (0, 2 * y) if base else (-y, y)
        v = [(-x, lo, -z), (x, lo, -z), (x, lo, z), (-x, lo, z)] + [(-x * top[0], hi, -z * top[1]), (x * top[0], hi, -z * top[1]), (x * top[0], hi, z * top[1]), (-x * top[0], hi, z * top[1])]
        self.add(v, [(0, 1, 2, 3), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], mat, pos, rot, bone=bone)
    def cbox(self, size, mat, pos=(0, 0, 0), rot=(0, 0, 0), cut=0.12, top=1.0, base=False, bone=None):
        """Box with cut vertical and horizontal corners."""
        x, y, z = (k / 2 for k in size); lo = 0 if base else -y; c = cut
        def ring(h, ins, k): X, Z = (x - ins) * k, (z - ins) * k; return [(-X + c, h, -Z), (X - c, h, -Z), (X, h, -Z + c), (X, h, Z - c), (X - c, h, Z), (-X + c, h, Z), (-X, h, Z - c), (-X, h, -Z + c)]
        rs = [ring(lo, c * .6, 1), ring(lo + c * .6, 0, 1), ring(lo + 2 * y - c * .6, 0, top), ring(lo + 2 * y, c * .6, top)]
        self.loft(rs, mat, pos, rot, bone=bone)
    def loft(self, rings, mat, pos=(0, 0, 0), rot=(0, 0, 0), s=1, cap=True, bone=None):
        n = len(rings[0]); v = [p for r in rings for p in r]; f, ms = [], []
        pick = lambda i: mat[min(i, len(mat) - 1)] if isinstance(mat, list) else mat
        for i in range(len(rings) - 1):
            for k in range(n): f.append((i * n + k, i * n + (k + 1) % n, (i + 1) * n + (k + 1) % n, (i + 1) * n + k)); ms.append(pick(i))
        if cap: f += [tuple(range(n)), tuple((len(rings) - 1) * n + k for k in range(n))]; ms += [pick(0), pick(len(rings) - 2)]
        self.add(v, f, ms, pos, rot, s, bone=bone)
    def lathe(self, prof, n, mat, pos=(0, 0, 0), rot=(0, 0, 0), s=1, ph=0.0, bone=None):
        """Turned shape. prof = [(radius, y)...]; radius 0 closes to a point. mat may be a list, one per segment."""
        v, f, ms, prev = [], [], [], None
        pick = lambda i: mat[min(i, len(mat) - 1)] if isinstance(mat, list) else mat
        for i, (r, y) in enumerate(prof):
            if r <= 1e-5: cur = [len(v)]; v.append((0, y, 0))
            else: cur = list(range(len(v), len(v) + n)); v += [(r * math.sin(ph + 2 * math.pi * k / n), y, r * math.cos(ph + 2 * math.pi * k / n)) for k in range(n)]
            if prev:
                m = pick(i - 1)
                for k in range(n):
                    a, c = prev[k % len(prev)], prev[(k + 1) % len(prev)]; d, e = cur[k % len(cur)], cur[(k + 1) % len(cur)]
                    q = [a] + ([c] if c != a else []) + ([e] if e != d else []) + [d]; f.append(tuple(q)); ms.append(m)
            prev = cur
            if i == 0 and len(cur) > 1: f.append(tuple(cur)); ms.append(pick(0))
        if len(prev) > 1: f.append(tuple(prev)); ms.append(pick(len(prof) - 2))
        self.add(v, f, ms, pos, rot, s, bone=bone)
    def cyl(self, r, h, n, mat, pos=(0, 0, 0), rot=(0, 0, 0), r2=None, base=True, s=1, ph=0.0, bone=None):
        o = 0 if base else -h / 2; self.lathe([(r, o), (r if r2 is None else r2, o + h)], n, mat, pos, rot, s, ph, bone)
    def ball(self, r, n, rings, mat, pos=(0, 0, 0), rot=(0, 0, 0), s=1, bone=None):
        self.lathe([(r * math.sin(math.pi * i / rings) if 0 < i < rings else 0, -r * math.cos(math.pi * i / rings)) for i in range(rings + 1)], n, mat, pos, rot, s, bone=bone)
    def tube(self, pts, rad, n, mat, cap=True, bone=None, bones=None, pos=(0, 0, 0), rot=(0, 0, 0), s=1):
        """Bent tube through pts. rad is a number or one per point."""
        P = [Vector(p) for p in pts]; R = rad if isinstance(rad, (list, tuple)) else [rad] * len(P); rings = []; up = None
        for i, p in enumerate(P):
            d = (P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]).normalized()
            if up is None: up = Vector((0, 1, 0)) if abs(d.y) < .9 else Vector((0, 0, 1))
            u = d.cross(up).normalized(); up = u.cross(d).normalized()
            rings.append([tuple(p + (u * math.cos(2 * math.pi * k / n) + up * math.sin(2 * math.pi * k / n)) * R[i]) for k in range(n)])
        o = len(self.v); self.loft(rings, mat, pos, rot, s, cap, bone)
        if bones:
            for i, nme in enumerate(bones):
                for k in range(n): self.g[o + i * n + k] = nme
    def prism(self, poly, depth, mat, pos=(0, 0, 0), rot=(0, 0, 0), s=1, bone=None, side=None):
        """Extrudes an xy outline along z, centred."""
        n = len(poly); d = depth / 2; v = [(x, y, -d) for x, y in poly] + [(x, y, d) for x, y in poly]
        f = [tuple(range(n)), tuple(range(n, 2 * n))] + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]
        self.add(v, f, [mat, mat] + [side or mat] * n, pos, rot, s, bone=bone)
    def sheet(self, verts, faces, mat, pos=(0, 0, 0), rot=(0, 0, 0), s=1, back=None, bone=None):
        """Thin surface visible from both sides."""
        off = [Vector((0, 0, 0)) for _ in verts]; V = [Vector(p) for p in verts]
        for f in faces:
            n = (V[f[1]] - V[f[0]]).cross(V[f[2]] - V[f[0]]).normalized()
            for k in f: off[k] += n
        self.add(verts, faces, mat, pos, rot, s, True, bone); self.add([V[i] - (o.normalized() * .008 if o.length else o) for i, o in enumerate(off)], [tuple(reversed(f)) for f in faces], back or mat, pos, rot, s, True, bone)
    def bend(self, fn):
        """Applies fn(x, y, z) -> (x, y, z) to every vertex. Used to make things crooked."""
        self.v = [Vector(fn(p.x, p.y, p.z)) for p in self.v]; return self
    def jitter(self, k, seed=1):
        r = random.Random(seed); m = {}
        for i, p in enumerate(self.v):
            key = (round(p.x, 3), round(p.y, 3), round(p.z, 3))
            if key not in m: m[key] = Vector((r.uniform(-k, k), r.uniform(-k, k), r.uniform(-k, k)))
            self.v[i] = p + m[key]
        return self
    def tris(self): return sum(len(f) - 2 for f, _, _ in self.f)
    # --- to Blender
    def data(self, name, origin=(0, 0, 0)):
        me = bpy.data.meshes.new(name); O = Vector(origin); me.from_pydata([b(p - O) for p in self.v], [], [f for f, _, _ in self.f])
        slots = {}
        for i, (_, m, _) in enumerate(self.f):
            if m not in slots: slots[m] = len(slots); me.materials.append(material(m))
            me.polygons[i].material_index = slots[m]
        bm = bmesh.new(); bm.from_mesh(me); bm.faces.ensure_lookup_table()
        bmesh.ops.recalc_face_normals(bm, faces=[bm.faces[i] for i, (_, _, sh) in enumerate(self.f) if not sh]); bm.to_mesh(me); bm.free()
        me.validate(); return me

def material(name):
    m = bpy.data.materials.get(name)
    if m: return m
    base = name.split('@')[0].split('~')[0]; h = PAL['glass' if base.startswith('glass') else base].lstrip('#')
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]; lin = [k / 12.92 if k <= .04045 else ((k + .055) / 1.055) ** 2.4 for k in c]
    m = bpy.data.materials.new(name); m.use_nodes = True; p = m.node_tree.nodes['Principled BSDF']
    p.inputs['Base Color'].default_value = (*lin, 1); p.inputs['Roughness'].default_value = .85; m.diffuse_color = (*lin, 1)
    if '~' in name: p.inputs['Emission Color'].default_value = (*lin, 1); p.inputs['Emission Strength'].default_value = float(name.split('~')[1].split('@')[0])
    if base.startswith('glass'): p.inputs['Alpha'].default_value = .4
    return m

def reset(): bpy.ops.wm.read_factory_settings(use_empty=True)
def obj(name, data, parent=None, pos=(0, 0, 0), yaw=0.0):
    o = bpy.data.objects.new(name, data); bpy.context.scene.collection.objects.link(o)
    o.location = b(pos); o.rotation_euler = (0, 0, yaw); o.parent = parent; return o

def static(name, m): obj(name, m.data('m_' + name)); return m.tris()

def nodes(tree):
    """tree: name -> (parent name or None, pivot relative to parent, yaw, Mesh or None). Meshes are written relative to their pivot."""
    made, n = {}, 0
    for name, (par, pos, yaw, m) in tree.items():
        made[name] = obj(name, m.data('m_' + name) if m else None, made.get(par), pos, yaw); n += m.tris() if m else 0
    return n

def rigged(name, m, bones, clips, fps=30):
    """bones: name -> (parent, joint position). All bones point up, so pose rotations are in game axes.
    clips: name -> (length in seconds, [(time, {bone: (rx, ry, rz)} , {bone: (x, y, z)}), ...], loop)"""
    sc = bpy.context.scene; sc.render.fps = fps
    arm = bpy.data.armatures.new('rig_' + name); ao = obj(name + '_rig', arm); bpy.context.view_layer.objects.active = ao; bpy.ops.object.mode_set(mode='EDIT')
    for bn, (par, p) in bones.items():
        e = arm.edit_bones.new(bn); e.head = b(p); e.tail = b((p[0], p[1] + .12, p[2])); e.roll = 0
        if par: e.parent = arm.edit_bones[par]
    bpy.ops.object.mode_set(mode='OBJECT')
    o = obj(name, m.data('m_' + name), ao)
    for i, g in enumerate(m.g):
        ws = g if isinstance(g, dict) else {g or next(iter(bones)): 1}
        for bn, w in ws.items(): (o.vertex_groups.get(bn) or o.vertex_groups.new(name=bn)).add([i], w, 'REPLACE')
    mod = o.modifiers.new('arm', 'ARMATURE'); mod.object = ao
    ad = ao.animation_data_create()
    for cn, (length, keys, loop) in clips.items():
        act = bpy.data.actions.new(cn); ad.action = act
        used = {k for _, r, *_ in keys for k in r} | {k for q in keys for k in (q[2] if len(q) > 2 else {})}
        ks = list(keys) + ([(length, *keys[0][1:])] if loop else [])
        for bn in bones:
            pb = ao.pose.bones[bn]; pb.rotation_mode = 'XYZ'
            if bn not in used: ks2 = [(0, {}, {})]
            else: ks2 = ks
            for q in ks2:
                pb.rotation_euler = q[1].get(bn, (0, 0, 0)); pb.location = (q[2] if len(q) > 2 else {}).get(bn, (0, 0, 0)); fr = q[0] * fps
                pb.keyframe_insert('rotation_euler', frame=fr); pb.keyframe_insert('location', frame=fr)
        ad.action = None
        tr = ad.nla_tracks.new(); tr.name = cn; st = tr.strips.new(cn, 0, act); st.name = cn; tr.mute = False
    for pb in ao.pose.bones: pb.rotation_euler = (0, 0, 0); pb.location = (0, 0, 0)
    return m.tris()

def export(name, anim=False):
    os.makedirs(OUT, exist_ok=True)
    bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, name + '.glb'), export_format='GLB', export_yup=True, export_apply=False, export_texcoords=False, export_tangents=False, export_animations=anim,
        export_animation_mode='NLA_TRACKS', export_force_sampling=True, export_optimize_animation_size=True, export_skins=True, export_morph=False, export_cameras=False, export_lights=False)

# --- review renders
def bounds():
    lo, hi = Vector((1e9,) * 3), Vector((-1e9,) * 3); bpy.context.view_layer.update()
    for o in bpy.context.scene.objects:
        if o.type == 'MESH':
            for v in o.data.vertices: p = o.matrix_world @ v.co; lo = Vector(map(min, lo, p)); hi = Vector(map(max, hi, p))
    return lo, hi

def stage(w, h, scale, cx, cz, px):
    s = bpy.context.scene; s.render.engine = 'CYCLES'; s.cycles.samples = 10; s.cycles.use_denoising = True; s.cycles.max_bounces = 3; s.render.threads_mode = 'FIXED'; s.render.threads = 1
    s.render.resolution_x, s.render.resolution_y = w, h; s.view_settings.view_transform = 'Standard'
    wd = bpy.data.worlds.new('w'); s.world = wd; wd.use_nodes = True; wd.node_tree.nodes['Background'].inputs[0].default_value = (.25, .32, .42, 1); wd.node_tree.nodes['Background'].inputs[1].default_value = .9
    l = bpy.data.lights.new('sun', 'SUN'); l.energy = 3; l.angle = .1; lo = bpy.data.objects.new('sun', l); lo.rotation_euler = (.75, .25, .5); s.collection.objects.link(lo)
    c = bpy.data.cameras.new('cam'); c.type = 'ORTHO'; c.ortho_scale = scale; c.clip_end = 1000; co = bpy.data.objects.new('cam', c); s.collection.objects.link(co)
    t = math.radians(15); co.rotation_euler = (math.pi / 2 - t, 0, 0); co.location = (cx, -200 * math.cos(t), cz + 200 * math.sin(t)); s.camera = co

def views(name):
    """Front, side and back in one picture."""
    lo, hi = bounds(); s = bpy.context.scene; W = max(math.hypot(max(abs(lo.x), abs(hi.x)), max(abs(lo.y), abs(hi.y))) * 1.75, (hi.z - lo.z) * .95) * 1.08
    col = bpy.data.collections.new('model')
    for o in list(s.collection.objects): s.collection.objects.unlink(o); col.objects.link(o)
    for i, a in enumerate((0, -math.pi / 2, math.pi)):
        e = bpy.data.objects.new(f'v{i}', None); e.instance_type = 'COLLECTION'; e.instance_collection = col; e.location = ((i - 1) * W, 0, 0); e.rotation_euler = (0, 0, a); s.collection.objects.link(e)
    stage(960, 340, W * 3, 0, (lo.z + hi.z) / 2, 320)
    s.render.filepath = os.path.join(HERE, 'renders', name + '.jpg'); s.render.image_settings.file_format = 'JPEG'; s.render.image_settings.quality = 88; bpy.ops.render.render(write_still=True)

def poses(name, clips):
    """One frame from the middle of every clip."""
    import numpy as np
    s = bpy.context.scene; ao = next(o for o in s.objects if o.type == 'ARMATURE'); lo, hi = bounds(); H = 2.9
    stage(260, 300, H, 0, 1.1, 0); ims = []
    s.camera.rotation_euler = (math.pi / 2 - .2, 0, .75); d = 200; s.camera.location = (d * math.sin(.75) * math.cos(.2), -d * math.cos(.75) * math.cos(.2), 1.0 + d * math.sin(.2))
    for tr in ao.animation_data.nla_tracks: tr.mute = True
    for tr in ao.animation_data.nla_tracks:
        tr.mute = False; L = clips[tr.name][0]
        for f in ((.25, .75) if tr.name == 'run' else (.96,) if tr.name in ('death',) else (.5,)):
            s.frame_set(int(L * f * 30)); s.render.filepath = os.path.join(HERE, 'renders', f'_{name}.png'); bpy.ops.render.render(write_still=True)
            im = bpy.data.images.load(s.render.filepath); a = np.empty(260 * 300 * 4, dtype=np.float32); im.pixels.foreach_get(a); ims.append(a.reshape(300, 260, 4)); bpy.data.images.remove(im)
        tr.mute = True
    os.remove(os.path.join(HERE, 'renders', f'_{name}.png')); a = np.concatenate(ims, axis=1); im = bpy.data.images.new('p', a.shape[1], 300); im.pixels.foreach_set(a.ravel()); im.filepath_raw = os.path.join(HERE, 'renders', name + '_clips.jpg'); im.file_format = 'JPEG'; im.save()
