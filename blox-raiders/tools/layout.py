"""Planning model of the Backrooms map (phase 0). Not game code.

Rooms are nodes, connections are edges. Coordinates are studs, origin at the south-west corner.
Levels: L = lower (-20), M = main (0), U = upper (+20).
Run `python3 layout.py` to test the layout rules and redraw docs/map.png.
"""
import itertools, math, sys
import networkx as nx

SIZE = 1024          # 32 modules of 32 studs
RUN = 20             # studs per second, from the movement table
Z = {"L": -20, "M": 0, "U": 20}

# id: (zone, level, x, y)
R = {}
def add(zone, level, **rooms):
    for k, (x, y) in rooms.items():
        R[k] = (zone, level, x, y)

# Lobby: twelve outer pockets (spawns) and four corner junctions that let players rotate without the centre
add("Lobby", "M", S1=(240, 960), S2=(512, 960), S3=(784, 960), S4=(960, 784), S5=(960, 512), S6=(960, 240),
    S7=(784, 64), S8=(512, 64), S9=(240, 64), S10=(64, 240), S11=(64, 512), S12=(64, 784),
    JNE=(800, 800), JSE=(816, 208), JSW=(208, 224), JNW=(224, 800))
add("Lobby", "U", GNW=(208, 864), GSE=(848, 144))
add("Cubicles", "M", C1=(368, 832), C2=(528, 848), C3=(672, 816), C4=(432, 704), C5=(608, 704))
add("Cubicles", "U", CU1=(400, 800), CU2=(560, 768), CU3=(688, 752))
add("Storage", "M", T1=(832, 656), T2=(848, 512), T3=(848, 384), T4=(704, 592), T5=(704, 432))
add("Storage", "U", TU1=(784, 624), TU2=(800, 480), TU3=(720, 352))
add("Flooded", "M", F1=(656, 208), F2=(512, 192), F3=(320, 208), F4=(592, 320), F5=(416, 320))
add("Flooded", "U", FU1=(608, 256), FU2=(448, 256))
add("Blackout", "M", B1=(192, 384), B2=(176, 512), B3=(176, 656), B4=(320, 432), B5=(320, 592))
add("Blackout", "U", BU1=(240, 464), BU2=(256, 624))
add("Manager", "M", M1=(512, 592), M2=(592, 480), M3=(432, 480))
add("Manager", "U", MU1=(512, 560), MU2=(544, 448))
add("Tunnels", "L", P1=(512, 752), P2=(736, 688), P3=(784, 448), P4=(624, 176), P5=(400, 224),
    P6=(240, 400), P7=(256, 656), P8=(512, 512), P9=(640, 560), P10=(400, 416))

# two-way links on one level
walk = """S1-S2 S2-S3 S3-S4 S4-S5 S5-S6 S6-S7 S7-S8 S8-S9 S9-S10 S10-S11 S11-S12 S12-S1
S1-JNW S12-JNW S3-JNE S4-JNE S6-JSE S7-JSE S9-JSW S10-JSW
S1-C1 S2-C2 S3-C3 S4-T1 S5-T2 S6-T3 S7-F1 S8-F2 S9-F3 S10-B1 S11-B2 S12-B3
C1-C2 C2-C3 C1-C4 C2-C4 C2-C5 C3-C5 C4-C5 JNW-C1 JNE-C3
T1-T2 T2-T3 T1-T4 T2-T4 T2-T5 T3-T5 T4-T5 JNE-T1 JSE-T3
F1-F2 F2-F3 F1-F4 F2-F4 F2-F5 F3-F5 F4-F5 JSE-F1 JSW-F3
B1-B2 B2-B3 B1-B4 B2-B4 B2-B5 B3-B5 B4-B5 JSW-B1 JNW-B3
C5-T4 T5-F4 F5-B4 B5-C4 M1-M2 M2-M3 M3-M1
CU1-CU2 CU2-CU3 TU1-TU2 TU2-TU3 FU1-FU2 BU1-BU2 MU1-MU2
CU3-TU1 TU3-FU1 FU2-BU1 BU2-CU1 GNW-CU1 GSE-FU1
P1-P2 P2-P3 P3-P4 P4-P5 P5-P6 P6-P7 P7-P1 P1-P8 P8-P9 P9-P3 P8-P10 P10-P5 P9-P2 P10-P6"""
# key card doors into the Manager's Office: four on the main level, two on the galleries, one from the tunnels
locked = "C5-M1 T5-M2 B4-M3 F4-M2 CU2-MU1 TU2-MU2 P9-M2"
# two-way vertical links: stairs, ramps, ladders and shelf climbs
climb = """C1-CU1 C3-CU3 C5-CU2 T1-TU1 T2-TU2 T3-TU3 F4-FU1 F3-FU2 B2-BU1 B5-BU2 JNW-GNW JSE-GSE M1-MU1 M3-MU2
C4-P1 T4-P2 T3-P3 F1-P4 F3-P5 B1-P6 B3-P7"""
# one-way drops: ceiling breaks and floor pits
drop = "CU3>T1 TU3>F1 BU1>B4 MU2>M2 C2>P1 T2>P3 F2>P4 B2>P6 GNW>S1 GSE>S7 M3>P8 CU2>C4"

lifts = {"Lift A": "CU1", "Lift B": "T3", "Lift C": "P4", "Lift D": "B3"}
hatches = {"Hatch 1": "P8", "Hatch 2": "TU1", "Hatch 3": "F5"}

SIDE = {"Lobby": 88, "Cubicles": 104, "Storage": 104, "Flooded": 104, "Blackout": 104, "Manager": 80, "Tunnels": 80}   # drawn room size
def side(n): return 66 if R[n][1] == "U" else SIDE[R[n][0]]
def pos(n): _, l, x, y = R[n]; return (x, y, Z[l])
def dist(a, b): return math.dist(pos(a), pos(b))
two = [(e.split("-")[0], e.split("-")[1], k) for s, k in ((walk, "walk"), (climb, "climb"), (locked, "locked")) for e in s.split()]
one = [tuple(e.split(">")) for e in drop.split()]

def graph(with_locked):
    g = nx.DiGraph(); g.add_nodes_from(R)
    for a, b, k in two:
        if k == "locked" and not with_locked: continue
        w = dist(a, b) * 1.25          # detours around walls and cover
        g.add_edge(a, b, w=w); g.add_edge(b, a, w=w)
    for a, b in one: g.add_edge(a, b, w=dist(a, b) * 1.25)
    return g

def check():
    ok = True
    def rule(name, good, info=""):
        nonlocal ok; ok &= bool(good); print(("PASS " if good else "FAIL ") + name + (" | " + str(info) if info else ""))
    print(len(R), "rooms:", {l: sum(r[1] == l for r in R.values()) for l in Z}, "|", len(two), "two-way links,", len(one), "one-way drops")
    for wl in (False, True):
        g = graph(wl); u = nx.Graph((a, b) for a, b, k in two if wl or k != "locked"); u.add_nodes_from(R)
        if not wl:                     # a locked office must be sealed, then the rest is tested without it
            office = {n for n in R if R[n][0] == "Manager"}
            rule("the locked office cannot be entered", not any(b in office and a not in office for a, b in g.edges))
            rule("a player inside the office can leave without a key", any(a in office and b not in office for a, b in g.edges))
            g.remove_nodes_from(office); u.remove_nodes_from(office)
        t = "doors open" if wl else "office locked"
        rule(f"[{t}] every room can reach every other room", nx.is_strongly_connected(g))
        rule(f"[{t}] no single room cuts the map in two", not list(nx.articulation_points(u)), list(nx.articulation_points(u)))
        rule(f"[{t}] every room has at least two two-way exits", min(d for _, d in u.degree()) >= 2, [n for n, d in u.degree() if d < 2])
    hit = [(a, b) for a, b in itertools.combinations(R, 2) if R[a][1] == R[b][1] and max(abs(R[a][2] - R[b][2]), abs(R[a][3] - R[b][3])) < (side(a) + side(b)) / 2]
    rule("no two rooms on one level overlap", not hit, hit)
    u = nx.Graph((a, b) for a, b, k in two if k != "locked")
    print("     mean two-way exits per room: %.1f" % (sum(d for _, d in u.degree()) / len(u)))
    sp = [f"S{i}" for i in range(1, 13)]
    m = min((round(dist(a, b)), a, b) for a, b in itertools.combinations(sp, 2)); rule("spawns are at least 150 studs apart", m[0] >= 150, m)
    m = min((round(dist(a, b)), a, l) for a in sp for l, b in lifts.items()); rule("no spawn is within 100 studs of a lift", m[0] >= 100, m)
    g = graph(False); times = {}
    for s in sp:
        d = nx.single_source_dijkstra_path_length(g, s, weight="w")
        times[s] = sorted((round(d[b] / RUN), l) for l, b in lifts.items())
        for l, b in lifts.items():
            if len(list(nx.node_disjoint_paths(g, s, b))) < 2: rule(f"{s} to {l} has two separate routes", False)
    rule("every spawn has two fully separate routes to all four lifts", ok)
    print("     run time to nearest lift: %d-%d s; to second lift: %d-%d s" % (min(t[0][0] for t in times.values()), max(t[0][0] for t in times.values()), min(t[1][0] for t in times.values()), max(t[1][0] for t in times.values())))
    # a lift must be approachable from two levels or by three routes
    for l, b in lifts.items():
        rule(f"{l} ({b}) has at least three approaches", g.in_degree(b) >= 3, g.in_degree(b))
    for z in ("Cubicles", "Storage", "Flooded", "Blackout"):
        v = [e for e in climb.split() if any(R[n][0] == z for n in e.split("-"))]
        rule(f"{z} links to levels above and below", any(R[n][1] == "U" for e in v for n in e.split("-")) and any(R[n][1] == "L" for e in v for n in e.split("-")), len(v))
    return ok

def draw(path):
    import matplotlib; matplotlib.use("Agg")
    import matplotlib.pyplot as plt
    from matplotlib.patches import Rectangle, FancyArrowPatch
    col = {"Lobby": "#efe3b0", "Cubicles": "#c9d8b6", "Storage": "#e0c39a", "Flooded": "#a9cbd6", "Blackout": "#8d8a99", "Manager": "#d99a8b", "Tunnels": "#c7a58a"}
    name = {"Cubicles": "Cubicle Farm", "Storage": "Storage Rows", "Flooded": "Flooded Wing", "Blackout": "The Blackout", "Manager": "Manager's Office", "Tunnels": "Pipe Tunnels", "Lobby": "The Lobby"}
    fig, axs = plt.subplots(1, 3, figsize=(15, 6))
    for ax, (lv, title) in zip(axs, (("U", "Upper level (+20): catwalks and galleries"), ("M", "Main level (0): all spawns are here"), ("L", "Lower level (-20): Pipe Tunnels"))):
        ax.set_xlim(0, SIZE); ax.set_ylim(0, SIZE); ax.set_aspect("equal"); ax.set_xticks([]); ax.set_yticks([])
        ax.set_title(title, fontsize=12, loc="left"); ax.add_patch(Rectangle((0, 0), SIZE, SIZE, fc="#faf8f1", ec="#333"))
        if lv != "M":
            for n, (z, l, x, y) in R.items():
                if l == "M" and z != "Lobby": s = SIDE[z]; ax.add_patch(Rectangle((x - s/2, y - s/2), s, s, fc="#ece9df", ec="none"))
        for a, b, k in two:
            if R[a][1] == R[b][1] == lv:
                ax.plot([R[a][2], R[b][2]], [R[a][3], R[b][3]], color="#b3261e" if k == "locked" else "#555", lw=5 if k != "locked" else 3, alpha=.55 if k != "locked" else 1, ls="-" if k != "locked" else ":", zorder=2, solid_capstyle="round")
        for n, (z, l, x, y) in R.items():
            if l != lv: continue
            s = side(n)
            ax.add_patch(Rectangle((x - s/2, y - s/2), s, s, fc=col[z], ec="#333", lw=.9, zorder=3))
            up = any(n in e.split("-") and {R[q][1] for q in e.split("-")} in ({"M", "U"},) for e in climb.split())
            dn = any(n in e.split("-") and {R[q][1] for q in e.split("-")} in ({"M", "L"},) for e in climb.split())
            marks = []
            if up: marks.append("▲" if lv == "M" else "▼")
            if dn: marks.append("▼" if lv == "M" else "▲")
            if any(a == n for a, b in one): marks.append("○")
            dark = z == "Blackout"
            special = [k for k, v in {**lifts, **hatches}.items() if v == n]
            if n.startswith("S") and z == "Lobby":
                ax.text(x, y, n, ha="center", va="center", fontsize=8.5, color="#1f3d7a", fontweight="bold", zorder=5)
            if special:
                t = special[0]; L = t.startswith("Lift")
                ax.text(x, y + 4, t.replace("Lift ", "LIFT ").replace("Hatch ", "H"), ha="center", va="bottom", fontsize=8, fontweight="bold", color="white", zorder=6, bbox=dict(boxstyle="round,pad=.22", fc="#0b6e4f" if L else "#6a3fa0", ec="none"))
            if marks: ax.text(x, y - (22 if special or n.startswith("S") else 0), " ".join(marks), ha="center", va="center", fontsize=9, color="white" if dark else "#222", zorder=5)
    fig.legend(handles=[Rectangle((0, 0), 1, 1, fc=col[z], ec="#333") for z in name], labels=list(name.values()), loc="lower center", ncol=7, frameon=False, fontsize=10.5, bbox_to_anchor=(.5, .045))
    fig.text(.5, .018, "▲ way up    ▼ way down    ○ one-way drop (floor pit or ceiling break)    dotted red: key card door    S1-S12: spawns    H1-H3: hatches    grey blocks: main level rooms, for position    side: 1,024 studs", ha="center", fontsize=9.5)
    fig.subplots_adjust(left=.008, right=.992, top=.94, bottom=.1, wspace=.02); fig.savefig(path, dpi=170); print("wrote", path)

if __name__ == "__main__":
    good = check(); draw("../docs/map.png"); sys.exit(0 if good else 1)
