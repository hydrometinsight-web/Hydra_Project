# -*- coding: utf-8 -*-
"""
Bakır hidrometalurji tesisi (öğütme - tank liçi - CCD - SX - EW) için parametrik yerleşim modeli.
Blender 4.1 - 4.5 (bpy). 1 Blender birimi = 1 metre. +X doğu, +Y kuzey, +Z yukarı.

Blender içinde :  Scripting sekmesi > Open > Run Script
Komut satırı   :  blender -b -P copper_sxew_layout.py -- --render tesis.png --samples 128
                  blender -b -P copper_sxew_layout.py -- --view plan --render plan.png
                  blender -b -P copper_sxew_layout.py -- --time day --render gunduz.png
                  blender -b -P copper_sxew_layout.py -- --check          (yalnızca çakışma raporu)
                  blender -b -P copper_sxew_layout.py -- --save tesis.blend

VARSAYIMLAR
 * Bu bir görselleştirme / ön yerleşim modelidir; tasarım, izin veya imalat belgesi değildir.
 * Kapasite, debi, basınç, tenör, hat numarası ve P&ID etiketi verilmemiştir. Boru çapları yalnızca
   görsel ölçektir (SERVICES tablosu), hidrolik hesap sonucu değildir.
 * Ekipman boyutları ve aralıklar CFG içindeki ön kabullerdir; proje standardı, yangın ve asit
   güvenliği çalışması (HAZOP, tehlikeli bölge sınıflandırması) ile doğrulanmalıdır.
 * Bund yüksekliği hacim hesabı değildir; en büyük tankın hacmine göre ayrıca kontrol edilmelidir.
 * Zemin düz, hakim rüzgâr batıdan doğuya kabul edilmiştir; yeraltı hatları gösterilmez.
"""
import bpy, math, random, sys, itertools
from math import pi, sin, cos
from mathutils import Vector, noise

# =====================================================================================
# 1. PARAMETRELER
# =====================================================================================
CFG = dict(
    seed=7,
    road_width=8.0, road_radius=13.0, road_clear=5.0,      # yol genişliği, iç dönüş yarıçapı, köprü altı serbest yükseklik
    pond_setback=7.0,                                      # havuz seddesi dış eteği - yol kenarı
    rail_h=1.1,                                            # korkuluk yüksekliği
    rack=dict(ew=(6.5, 8.5), ns=(7.5, 9.5), tray=2.1, bay=9.0),   # D-B ve K-G köprü katları (kotlar farklı: kesişmede çakışmaz)
    leach=dict(n=5, rows=2, R=6.0, H=13.0, pitch=14.0, step=0.6, bund=1.0),
    ccd=dict(n=6, R=13.0, leg=4.2, wall=3.2),
    sx=dict(settler=(20.0, 13.0, 2.0), mixer=5.6),
    ew=dict(halls=2, L=70.0, W=24.0, H=12.0),
    bund_h=1.1,
)
ROADS = [  # eksen çizgisi: (x0, y0, x1, y1)
    (-300, -26, 300, -26), (-138, 54, 164, 54), (-138, -84, 164, -84),
    (-138, -84, -138, 54), (-26, -84, -26, 54), (66, -84, 66, 54), (164, -84, 164, 54),
]
RACKS = {  # ad: eksen, sabit koordinat, başlangıç, bitiş, genişlik
    'R1': ('x', -17.0, -131, 74, 7.6),      # ana köprü
    'R2': ('y', 56.8, -22, 68, 7.0),        # liç - EW arası
    'R3': ('x', 15.0, 53, 144, 5.0),        # iki EW binası arası
    'R4': ('x', 63.5, -4, 158, 6.6),        # kuzey yardımcı tesisler
    'R5': ('y', -34.0, -22, 38, 5.0),       # CCD - liç arası
    'R6': ('x', -53.0, -128, 29, 8.0),      # SX - tank çiftliği
    'R7': ('y', -64.0, -57, -13, 5.6),      # SX - ana köprü
    'R8': ('y', -99.0, -93, -49, 5.0),      # havuz köprüsü
    'R9': ('y', 26.0, -57, -13, 4.6),       # tank çiftliği - ana köprü
    'R10': ('y', 73.0, -66, -13, 4.0),      # filtre binası
}
SERVICES = {  # sıra, tercih edilen kat (0 alt, 1 üst), görsel yarıçap, renk
    'acid':   (0, 0, .13, '#d8c23a'), 'slurry': (1, 0, .30, '#7a5534'), 'pls':    (2, 0, .34, '#1f6fae'),
    'raff':   (3, 0, .30, '#3f8f6a'), 'org':    (4, 1, .26, '#c8701f'), 'rich':   (5, 1, .28, '#174f9a'),
    'lean':   (6, 1, .28, '#6fa9d6'), 'water':  (7, 1, .24, '#4fb0b8'), 'steam':  (8, 1, .24, '#c9cccd'),
    'air':    (9, 1, .22, '#93a5ad'), 'fire':   (10, 1, .18, '#b3261c'),
}
ARGV = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
def arg(name, default=None):
    return ARGV[ARGV.index(name) + 1] if name in ARGV and ARGV.index(name) + 1 < len(ARGV) else default
random.seed(CFG['seed'])

# =====================================================================================
# 2. SAHNE, COLLECTION VE MALZEMELER
# =====================================================================================
COLLS = ['01_SITE', '02_ROADS', '03_DRAINAGE', '04_BUNDS', '05_BUILDINGS', '06_TANKS', '07_CCD', '08_SX', '09_EW',
         '10_FEED_GRINDING', '11_UTILITIES', '12_PONDS', '13_PIPE_RACKS', '14_PIPING', '15_ACCESS', '16_VEHICLES_PEOPLE', '17_LIGHTS_CAMERA']
C = {}
def reset():
    if bpy.app.background and '--keep' not in ARGV: bpy.ops.wm.read_factory_settings(use_empty=True)
    else:                                               # arayüzde: yalnızca bu scriptin eski çıktısını siler, kendi nesnelerinize dokunmaz
        for n in COLLS + ['PIPE_' + k for k in SERVICES]:
            c = bpy.data.collections.get(n)
            if c: [bpy.data.objects.remove(o, do_unlink=True) for o in list(c.objects)]; bpy.data.collections.remove(c)
        bpy.data.orphans_purge(do_recursive=True)
    s = bpy.context.scene; s.unit_settings.system = 'METRIC'
    for n in COLLS:
        C[n] = bpy.data.collections.new(n); s.collection.children.link(C[n])
    for n in SERVICES:
        C[n] = bpy.data.collections.new('PIPE_' + n); C['14_PIPING'].children.link(C[n])
    return s

M = {}
def rgb(h):
    f = lambda v: v / 12.92 if v <= .04045 else ((v + .055) / 1.055) ** 2.4
    return tuple(f(int(h[i:i + 2], 16) / 255) for i in (1, 3, 5)) + (1,)
def mat(name, col, metal=0., rough=.5, bump=.1, scale=1.5, stain=.2, emit=0., alpha_noise=1.):
    """Dünya koordinatlı, hafif lekeli malzeme; UV gerektirmez."""
    if name in M: return M[name]
    m = bpy.data.materials.new(name); m.use_nodes = True; t = m.node_tree; b = t.nodes['Principled BSDF']; L = t.links; N = t.nodes.new
    b.inputs['Metallic'].default_value = metal; b.inputs['Roughness'].default_value = rough; b.inputs['Base Color'].default_value = rgb(col)
    m.diffuse_color = rgb(col); M[name] = m
    if emit:
        b.inputs['Emission Color'].default_value = rgb(col); b.inputs['Emission Strength'].default_value = emit; return m
    g = N('ShaderNodeNewGeometry')
    def noi(sc, vec=(1, 1, 1), det=6):
        p = N('ShaderNodeMapping'); p.inputs['Scale'].default_value = vec; L.new(g.outputs['Position'], p.inputs[0])
        n = N('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = sc; n.inputs['Detail'].default_value = det; L.new(p.outputs[0], n.inputs['Vector']); return n.outputs[0]
    def rng(s, c, d):
        r = N('ShaderNodeMapRange'); L.new(s, r.inputs[0]); r.inputs[1].default_value = .32; r.inputs[2].default_value = .68; r.inputs[3].default_value = c; r.inputs[4].default_value = d; return r.outputs[0]
    def dark(c, f):
        x = N('ShaderNodeMix'); x.data_type = 'RGBA'; L.new(f, x.inputs[0]); x.inputs[6].default_value = tuple(v * .32 for v in rgb(col)[:3]) + (1,)
        if isinstance(c, tuple): x.inputs[7].default_value = c
        else: L.new(c, x.inputs[7])
        return x.outputs[2]
    if stain:
        c = dark(rgb(col), rng(noi(.32), 1 - stain, 1)); c = dark(c, rng(noi(1.3, (1, 1, .07)), 1 - stain * .8, 1)); L.new(c, b.inputs['Base Color'])
    L.new(rng(noi(1.7), max(.03, rough * .75), min(1, rough * 1.35)), b.inputs['Roughness'])
    if bump:
        q = N('ShaderNodeBump'); q.inputs['Strength'].default_value = bump; q.inputs['Distance'].default_value = .06; L.new(noi(scale), q.inputs['Height']); L.new(q.outputs[0], b.inputs['Normal'])
    return m
def materials():
    mat('conc', '#8f8c85', 0, .88, .35, 3, .3); mat('pad', '#87847c', 0, .9, .3, 2, .25); mat('asphalt', '#3d3e40', 0, .8, .5, 9, .2); mat('line', '#d2cfc2', 0, .7, .1, 5, .25)
    mat('gravel', '#7f7363', 0, .95, .8, 6, .3); mat('soil', '#a58a69', 0, .95, .9, 1.2, .38); mat('drain', '#26282a', 0, .7, .2, 5, .1)
    mat('steel', '#a9adb0', 1, .36, .05, 6, .12); mat('frame', '#59646c', .3, .5, .05, 4, .12); mat('dark', '#33383d', .3, .55, .1, 8, .12); mat('grate', '#474d52', .5, .6, .4, 14, .1)
    mat('yellow', '#d39a12', 0, .45, .05, 4, .1); mat('green', '#5d8f1c', 0, .4, .05, 4, .1); mat('orange', '#b4761f', 0, .45, .05, 4, .12); mat('red', '#a4281b', 0, .45, .05, 4, .1)
    mat('tank', '#c9cbc6', 0, .42, .05, 2, .22); mat('white', '#d9dad5', 0, .33, .03, 2, .1); mat('frp', '#a9aca2', 0, .55, .1, 3, .3); mat('ss', '#b9bdbf', 1, .28, .04, 5, .08)
    mat('clad', '#9aa3a8', .35, .45, .03, 2, .22); mat('roof', '#4d5a66', .35, .5, .03, 2, .18); mat('wall', '#c7c4bb', 0, .7, .08, 2, .12); mat('glass', '#1b2733', 0, .08, 0, 1, 0)
    mat('window', '#ffd59a', emit=5); mat('lamp', '#ffe3b5', emit=60); mat('beacon', '#ff2a12', emit=60)
    mat('ore', '#8c7a65', 0, .95, 1, 2.5, .4); mat('cake', '#a08a6c', 0, .95, .8, 2.5, .3); mat('slurry_s', '#5a4a36', 0, .22, .5, 1.2, .2); mat('org_s', '#a8561c', 0, .08, .08, .8, .1)
    mat('clear0', '#3f7f8c', 0, .04, .08, 1.5, .1); mat('clear1', '#4a8f96', 0, .04, .08, 1.5, .1); mat('clear2', '#6fa7a6', 0, .04, .08, 1.5, .1); mat('elyte', '#1b5f8c', 0, .05, .08, 1.5, .1)
    mat('pls_w', '#1a66a8', 0, .035, .10, .5, .05); mat('raf_w', '#2f8a78', 0, .035, .10, .5, .05); mat('evt_w', '#28606e', 0, .035, .10, .5, .05); mat('liner', '#17191c', 0, .45, .1, 3, .1)
    mat('copper', '#c0714a', 1, .36, .2, 5, .2); mat('lead', '#55595c', .6, .55, .1, 5, .1); mat('mill', '#a34a2c', .1, .45, .1, 3, .2); mat('belt', '#1d1e20', 0, .9, .2, 5, .1)
    mat('press', '#2f6b4f', .1, .42, .05, 4, .1); mat('cloth', '#d8dde0', 0, .6, .05, 4, .06); mat('porcelain', '#7a4a33', 0, .3, 0, 1, 0); mat('rubber', '#1b1b1c', 0, .9, .1, 6, 0)
    mat('hivis', '#e06a12', 0, .8, 0, 1, 0); mat('hivis2', '#c9d11a', 0, .8, 0, 1, 0); mat('trouser', '#26303d', 0, .9, 0, 1, 0); mat('truck_y', '#c98a12', 0, .4, .04, 3, .15)
    for n, (_, _, _, c) in SERVICES.items(): mat('p_' + n, c, .8 if n == 'steam' else 0, .36, .03, 3, .12)

# =====================================================================================
# 3. GEOMETRİ: her ekipman tek nesne, malzemeleri slotlarda
# =====================================================================================
class Part:
    def __init__(s, name): s.name, s.v, s.f, s.m, s.slots = name, [], [], [], {}
    def add(s, vs, fs, m):
        o = len(s.v); s.v += [tuple(p) for p in vs]; i = s.slots.setdefault(m, len(s.slots)); s.f += [tuple(k + o for k in q) for q in fs]; s.m += [i] * len(fs)
    def box(s, x, y, z, w, d, h, m, rz=0.):
        c, q = cos(rz), sin(rz); P = [(a * w / 2, b * d / 2, e * h) for e in (0, 1) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
        s.add([(x + c * a - q * b, y + q * a + c * b, z + e) for a, b, e in P], [(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], m)
    def rod(s, a, b, r, m, n=12, r2=None, cap=True):
        a, b = Vector(a), Vector(b); d = (b - a).normalized(); u = d.orthogonal().normalized(); w = d.cross(u); r2 = r if r2 is None else r2
        vs = [p + (u * cos(k * 2 * pi / n) + w * sin(k * 2 * pi / n)) * t for p, t in ((a, r), (b, r2)) for k in range(n)]
        s.add(vs, [(k, (k + 1) % n, n + (k + 1) % n, n + k) for k in range(n)] + ([tuple(range(n))[::-1], tuple(range(n, 2 * n))] if cap else []), m)
    def cyl(s, x, y, z, r, h, m, r2=None, n=64): s.rod((x, y, z), (x, y, z + h), r, m, n, r2)
    def tube(s, pts, r, m, n=12, bend=2.0):
        P = [Vector(p) for p in pts]; Q = [P[0]]
        for a, b, d in zip(P, P[1:], P[2:]):
            k = min(r * bend, (a - b).length * .45, (d - b).length * .45); u, w = b + (a - b).normalized() * k, b + (d - b).normalized() * k
            Q += [u * (1 - t) ** 2 + b * 2 * t * (1 - t) + w * t * t for t in (0, .25, .5, .75, 1)]
        Q.append(P[-1]); t0 = (Q[1] - Q[0]).normalized(); u = t0.orthogonal().normalized(); vs = []
        for i, p in enumerate(Q):
            t = ((Q[i + 1] - p).normalized() if i < len(Q) - 1 else Vector()) + ((p - Q[i - 1]).normalized() if i else Vector()); t.normalize()
            u = (u - t * u.dot(t)).normalized(); w = t.cross(u); vs += [p + (u * cos(k * 2 * pi / n) + w * sin(k * 2 * pi / n)) * r for k in range(n)]
        L = len(Q); s.add(vs, [(i * n + k, i * n + (k + 1) % n, (i + 1) * n + (k + 1) % n, (i + 1) * n + k) for i in range(L - 1) for k in range(n)] + [tuple(range(n))[::-1], tuple(range((L - 1) * n, L * n))], m)
    def lathe(s, x, y, prof, m, n=64):
        k = len(prof); s.add([(x + r * cos(a * 2 * pi / n), y + r * sin(a * 2 * pi / n), z) for a in range(n) for r, z in prof], [(a * k + i, ((a + 1) % n) * k + i, ((a + 1) % n) * k + i + 1, a * k + i + 1) for a in range(n) for i in range(k - 1)], m)
    def ring(s, x, y, z, R, r, m, n=64): s.lathe(x, y, [(R - r, z - r), (R + r, z - r), (R + r, z + r), (R - r, z + r), (R - r, z - r)], m, n)
    def shell(s, x, y, z, R, h, t, m, n=72): s.lathe(x, y, [(R, z), (R, z + h), (R - t, z + h), (R - t, z)], m, n)
    def rail(s, pts, closed=False, h=None, step=2.0):
        """Korkuluk: iki yatay boru, dikmeler ve ayak bandı."""
        h = h or CFG['rail_h']; P = [Vector(p) for p in pts] + ([Vector(pts[0])] if closed else [])
        for a, b in zip(P, P[1:]):
            L = (b - a).length
            if L < .05: continue
            for k in (h, h * .55): s.rod(a + Vector((0, 0, k)), b + Vector((0, 0, k)), .035, 'yellow', 6, cap=False)
            s.rod(a + Vector((0, 0, .08)), b + Vector((0, 0, .08)), .05, 'yellow', 4, cap=False); n = max(1, round(L / step))
            for i in range(n + 1): p = a.lerp(b, i / n); s.rod(p, p + Vector((0, 0, h)), .035, 'yellow', 6, cap=False)
    def deck(s, x, y, z, w, d, sides='NSEW'):
        """Izgara platform + korkuluk."""
        s.box(x, y, z - .12, w, d, .12, 'grate'); a, b = w / 2, d / 2
        E = {'S': ((-a, -b), (a, -b)), 'N': ((-a, b), (a, b)), 'W': ((-a, -b), (-a, b)), 'E': ((a, -b), (a, b))}
        for k in sides: p, q = E[k]; s.rail([(x + p[0], y + p[1], z), (x + q[0], y + q[1], z)])
    def ladder(s, x, y, z0, z1, rz=0.):
        c, q = cos(rz), sin(rz); f = lambda t, z: (x + c * t, y + q * t, z)
        for t in (-.25, .25): s.rod(f(t, z0), f(t, z1 + 1.1), .035, 'yellow', 6)
        for i in range(int((z1 - z0) / .3)): s.rod(f(-.25, z0 + .3 * i + .2), f(.25, z0 + .3 * i + .2), .02, 'yellow', 5, cap=False)
        for i in range(int((z1 - z0 - 2.2) / .9) + 1 if z1 - z0 > 3 else 0):      # sırt koruma kafesi
            z = z0 + 2.2 + .9 * i; s.tube([(x + c * .4 * cos(a) + q * .8 * sin(a), y + q * .4 * cos(a) - c * .8 * sin(a), z) for a in [k * pi / 6 for k in range(7)]], .02, 'yellow', 5)
    def stairs(s, x, y, z0, z1, L=4.2, w=1.1, flights=None):
        """Çift kollu çelik merdiven kulesi, sahanlık ve korkulukla."""
        n = flights or max(2, round((z1 - z0) / 2.7)); H = z1 - z0
        for a in (0, L):
            for b in (0, 2 * w + .2): s.box(x + a, y + b, z0, .16, .16, H + 1.1, 'frame')
        for i in range(n):
            a, b = z0 + H * i / n, z0 + H * (i + 1) / n; e, f = ((x + L, x) if i % 2 == 0 else (x, x + L)); yy = y + (w / 2 if i % 2 == 0 else 1.5 * w + .2)
            for q in (-w / 2, w / 2): s.rod((e, yy + q, a), (f, yy + q, b), .07, 'frame', 4); s.rod((e, yy + q, a + 1.05), (f, yy + q, b + 1.05), .03, 'yellow', 6)
            k = max(6, int((b - a) / .2))
            for t in range(1, k): s.box(e + (f - e) * t / k, yy, a + (b - a) * t / k, .28, w, .04, 'grate')
            s.box(f + (.45 if f > x else -.45), y + w + .1, b - .08, .9, 2 * w + .2, .08, 'grate')
    def corr(s, p0, p1, up, m, pitch=.6, dep=.09):
        p0, p1, up = Vector(p0), Vector(p1), Vector(up); n = max(2, int((p1 - p0).length / pitch)); d = (p1 - p0) / n; nn = d.cross(up).normalized() * dep; vs = []
        for i in range(n):
            for t, o in ((0, 0), (.35, 0), (.5, 1), (.85, 1)): q = p0 + d * (i + t) + nn * o; vs += [q, q + up]
        vs += [p1, p1 + up]; s.add(vs, [(2 * i, 2 * i + 2, 2 * i + 3, 2 * i + 1) for i in range(len(vs) // 2 - 1)], m)
    def agitator(s, x, y, z, k=1.0):
        s.cyl(x, y, z, .55 * k, .3 * k, 'dark', n=20); s.cyl(x, y, z + .3 * k, .4 * k, .55 * k, 'steel', n=20); s.cyl(x, y, z + .85 * k, .45 * k, 1.2 * k, 'green', n=20); s.cyl(x, y, z + 2.05 * k, .4 * k, .18 * k, 'dark', n=20)
    def windows(s, x0, x1, y, z, n, w=1.6, h=1.3, lit=.7):
        for i in range(n): s.box(x0 + (x1 - x0) * (i + .5) / n, y, z, w, .12, h, 'window' if random.random() < lit else 'glass')
    def pump(s, x, y, z=0., rz=0.):
        c, q = cos(rz), sin(rz); P = lambda a, b, h: (x + c * a - q * b, y + q * a + c * b, z + h)
        s.box(x, y, z, 3.4, 1.5, .3, 'conc', rz); s.rod(P(.1, 0, 1.0), P(1.4, 0, 1.0), .48, 'green', 18); s.rod(P(-.9, 0, 1.0), P(-.35, 0, 1.0), .62, 'dark', 20); s.rod(P(-1.6, 0, 1.0), P(-.9, 0, 1.0), .28, 'steel', 14)
    def build(s, coll, loc=(0, 0, 0), rz=0.):
        me = bpy.data.meshes.new(s.name); me.from_pydata(s.v, [], s.f)
        for m in s.slots: me.materials.append(M[m])
        me.polygons.foreach_set('material_index', s.m); me.polygons.foreach_set('use_smooth', [True] * len(s.f)); me.update(); me.set_sharp_from_angle(angle=.62)
        return place(me, s.name, coll, loc, rz)
def place(me, name, coll, loc=(0, 0, 0), rz=0.):
    o = bpy.data.objects.new(name, me); o.location = loc; o.rotation_euler = (0, 0, rz); C[coll].objects.link(o); return o
def copies(part, coll, spots):
    """Aynı mesh verisini paylaşan kopyalar (x, y, z, rz)."""
    a = part.build(coll, spots[0][:3], spots[0][3]); a.name = part.name + '_1'
    for i, p in enumerate(spots[1:]): place(a.data, f'{part.name}_{i + 2}', coll, p[:3], p[3])

EQ, RD, LINES, LAMPS, NOZ = [], [], [], [], {}
def eq(n, x, y, w, d, h, z=0.): EQ.append((n, x - w / 2, y - d / 2, x + w / 2, y + d / 2, z, z + h))
def bund(name, x, y, w, d, h=None, m='conc'):
    """Asit dayanımlı kaplama taban, beton perde, köşe toplama çukuru ve aşma merdivenleri."""
    h = h or CFG['bund_h']; p = Part('BUND_' + name); p.box(x, y, 0, w, d, .15, 'pad')
    for q in (-1, 1): p.box(x, y + q * d / 2, 0, w + .35, .35, h + .15, m); p.box(x + q * w / 2, y, 0, .35, d, h + .15, m)
    p.box(x + w / 2 - 1.6, y - d / 2 + 1.6, .15, 1.8, 1.8, .03, 'drain'); p.box(x, y - d / 2 + .6, .15, w - 4, .3, .02, 'drain')
    for sx, sy in ((-1, -1), (1, 1)):
        a, b = x + sx * (w / 2 - 3.5), y + sy * d / 2; p.box(a, b, h + .15, 1.2, 2.0, .1, 'grate')
        for k in range(3): p.box(a, b + (1.15 + .3 * k), h - .15 - .33 * k, 1.1, .3, .06, 'grate'); p.box(a, b - (1.15 + .3 * k), h - .15 - .33 * k, 1.1, .3, .06, 'grate')
        for q in (-.6, .6): p.rail([(a + q, b - 1, h + .25), (a + q, b + 1, h + .25)])
    p.build('04_BUNDS')

# =====================================================================================
# 4. SAHA: yollar, drenaj, havuzlar
# =====================================================================================
def roads():
    w, R = CFG['road_width'], CFG['road_radius']; p = Part('ROADS'); k = Part('ROAD_MARKINGS'); d = Part('DRAIN_CHANNELS')
    for i, (x0, y0, x1, y1) in enumerate(ROADS):
        ew = y0 == y1; L = abs(x1 - x0) + abs(y1 - y0); cx, cy = (x0 + x1) / 2, (y0 + y1) / 2; z = .16 if ew else .15
        p.box(cx, cy, 0, L if ew else w, w if ew else L, z, 'asphalt'); RD.append((min(x0, x1) - (0 if ew else w / 2), min(y0, y1) - (w / 2 if ew else 0), max(x0, x1) + (0 if ew else w / 2), max(y0, y1) + (w / 2 if ew else 0)))
        n = int(L / 6)
        for j in range(n):
            t = (j + .5) / n; x, y = x0 + (x1 - x0) * t, y0 + (y1 - y0) * t
            if not any((a == b_ and abs(x - a) < w / 2 + 1 and b0 <= y <= b1) if not ew_ else (abs(y - b0) < w / 2 + 1 and a <= x <= b_) for a, b0, b_, b1 in [r for r in ROADS if (r[1] == r[3]) != ew] for ew_ in [b0 == b1]): k.box(x, y, z, 2.6 if ew else .16, .16 if ew else 2.6, .012, 'line')
    ews, nss = [r for r in ROADS if r[1] == r[3]], [r for r in ROADS if r[0] == r[2]]
    for a in ews:                                       # dönüş yarıçapına uygun köşe dolguları
        for b in nss:
            X, Y = b[0], a[1]
            if not (a[0] - 1 <= X <= a[2] + 1 and b[1] - 1 <= Y <= b[3] + 1): continue
            for sx in (-1, 1):
                for sy in (-1, 1):
                    if (sx < 0 and X <= a[0] + 1) or (sx > 0 and X >= a[2] - 1) or (sy < 0 and Y <= b[1] + 1) or (sy > 0 and Y >= b[3] - 1): continue
                    c = (X + sx * (w / 2 + R * .55), Y + sy * (w / 2 + R * .55)); r = R * .55; o = (X + sx * w / 2, Y + sy * w / 2); arc = [(c[0] - sx * r * cos(t), c[1] - sy * r * sin(t)) for t in [j * pi / 16 for j in range(9)]]
                    vs = [(*o, .145)] + [(*q, .145) for q in arc]; f = tuple(range(len(vs))); p.add(vs, [f if sx * sy < 0 else f[::-1]], 'asphalt')
    for x0, y0, x1, y1 in ROADS:                        # yağmur suyu kanalları: yolun iki yanında ızgaralı
        if abs(x0) > 200: x0, x1 = -134, 160
        for q in (-1, 1):
            o = q * (w / 2 + .9)
            if y0 == y1: d.box((x0 + x1) / 2, y0 + o, .02, abs(x1 - x0) - 18, .6, .06, 'drain')
            else: d.box(x0 + o, (y0 + y1) / 2, .02, .6, abs(y1 - y0) - 18, .06, 'drain')
    p.build('02_ROADS'); k.build('02_ROADS'); d.build('03_DRAINAGE')

def pond(name, x, y, w, d, water):
    """Geomembranlı havuz: su payı, 3 m sedde tepesi, çit, dış etekte toplama kanalı."""
    p = Part('POND_' + name); q = lambda a, b, z: [(x + s * (w / 2 + a), y + t * (d / 2 + b), z) for s, t in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    vs = q(-4, -4, -1.2) + q(0, 0, 1.7) + q(3, 3, 1.7) + q(6.4, 6.4, -.1); p.add(vs, [(4 * k + i, 4 * k + (i + 1) % 4, 4 * k + 4 + (i + 1) % 4, 4 * k + 4 + i) for k in (0,) for i in range(4)], 'liner')
    p.add(vs, [(4 * k + i, 4 * k + (i + 1) % 4, 4 * k + 4 + (i + 1) % 4, 4 * k + 4 + i) for k in (1, 2) for i in range(4)], 'gravel'); p.box(x, y, .3, w - 1.2, d - 1.2, .2, water)
    a = [(x + s * (w / 2 + 2.6), y + t * (d / 2 + 2.6), 1.7) for s, t in ((-1, -1), (1, -1), (1, 1), (-1, 1))]; p.rail(a, True, step=3)
    for s in (-1, 1): p.box(x, y + s * (d / 2 + 7.3), .0, w + 14, .7, .07, 'drain'); p.box(x + s * (w / 2 + 7.3), y, .0, .7, d + 14, .07, 'drain')
    p.build('12_PONDS')
def barge(name, x, y):
    p = Part('BARGE_' + name); p.box(x, y, .35, 7, 4.6, .8, 'yellow'); p.pump(x - 1.4, y + .6, 1.15, pi / 2); p.pump(x + 1.4, y + .6, 1.15, pi / 2); p.rail([(x - 3.3, y - 2.1, 1.15), (x + 3.3, y - 2.1, 1.15), (x + 3.3, y + 2.1, 1.15)]); p.build('12_PONDS')

# =====================================================================================
# 5. EKİPMAN KÜTÜPHANESİ
# =====================================================================================
def cone_tank(name, R, H, m='tank'):
    p = Part(name); p.cyl(0, 0, 0, R + .5, .45, 'conc', n=72); p.cyl(0, 0, .45, R, H, m, n=96); p.cyl(0, 0, H + .45, R + .08, R * .22, m, .5, 96)
    for q in (.25, .5, .75, 1): p.ring(0, 0, .45 + H * q, R + .03, .05, 'steel')
    n = 40; f = lambda i, e=0: (-2.5 + i * 2.6 / n, .5 + H * i / n + e)                       # spiral merdiven
    for i in range(n): a, z = f(i); p.box((R + .55) * cos(a), (R + .55) * sin(a), z, 1.05, .32, .05, 'grate', a)
    for r in (R + 1.08,): p.tube([(r * cos(f(i)[0]), r * sin(f(i)[0]), f(i)[1] + 1.05) for i in range(n + 1)], .035, 'yellow', 6); p.tube([(r * cos(f(i)[0]), r * sin(f(i)[0]), f(i)[1] + .55) for i in range(n + 1)], .03, 'yellow', 6)
    for i in range(0, n + 1, 3): a, z = f(i); p.rod((R * cos(a) + 1.08 * cos(a), R * sin(a) + 1.08 * sin(a), z), ((R + 1.08) * cos(a), (R + 1.08) * sin(a), z + 1.05), .03, 'yellow', 5)
    p.rail([((R - .2) * cos(k * pi / 12), (R - .2) * sin(k * pi / 12), H + .5) for k in range(24)], True)
    p.rod((0, -R - .35, 1.6), (0, -R + .1, 1.6), .45, 'steel', 20); p.cyl(0, 0, H + .4 + R * .22, .35, .7, 'steel', n=16); p.cyl(R * .5, 0, H + .4 + R * .1, .25, .9, 'steel', n=14); return p
def leach_tank(R, H):
    p = Part('LEACH_TANK'); p.shell(0, 0, 0, R, H, .08, 'tank', 96); p.cyl(0, 0, .1, R - .08, H - 1.0, 'slurry_s', n=72)
    for q in (.02, .33, .66, 1): p.ring(0, 0, H * q, R + .03, .06, 'steel', 96)
    for k in range(4): a = k * pi / 2 + .6; p.box((R - .4) * cos(a), (R - .4) * sin(a), 1, .6, .08, H - 1.2, 'steel', a)
    for q in (-1, 1): p.box(0, q * .95, H + .05, 2 * R + .6, .22, .55, 'frame')
    p.box(0, 0, H + .6, 2 * R + .8, 2.5, .1, 'grate'); [p.rail([(-R - .4, q * 1.25, H + .7), (R + .4, q * 1.25, H + .7)]) for q in (-1, 1)]; p.agitator(0, 0, H + .7, 1.35); p.cyl(0, 0, H - 2.5, .14, 3.2, 'steel', n=12)
    p.rod((-2.4, -math.sqrt(R * R - 5.76) - .35, 1.5), (-2.4, -math.sqrt(R * R - 5.76) + .2, 1.5), .55, 'steel', 24); return p
def thickener(R, leg, wall, water):
    p = Part('THICKENER'); rim = leg + wall
    for k in range(16):
        a = k * pi / 8 + .1; x, y = (R - .4) * cos(a), (R - .4) * sin(a); p.box(x, y, 0, .4, .4, leg + .1, 'conc', a); p.box(x, y, 0, .9, .9, .3, 'conc', a)
    p.lathe(0, 0, [(.9, leg - 1.9), (R - .05, leg)], 'tank', 96); p.cyl(0, 0, leg - 2.6, .9, .8, 'dark', n=28); p.shell(0, 0, leg, R, wall, .12, 'tank', 128)
    p.lathe(0, 0, [(R, rim - 1.0), (R + .65, rim - 1.0), (R + .65, rim - .1), (R + .58, rim - .1), (R + .58, rim - .85), (R, rim - .85)], 'tank', 128); p.cyl(0, 0, rim - .75, R + .58, .1, water, n=128); p.cyl(0, 0, rim - .6, R - .12, .3, water, n=128)
    p.shell(0, 0, rim - 1.6, 1.9, 2.0, .08, 'tank', 40); p.cyl(0, 0, rim - .6, 1.8, .45, 'slurry_s', n=36)
    for q in (-1, 1): p.box(0, q * .95, rim + .15, 2 * R + 1.6, .2, .6, 'frame')
    p.box(0, 0, rim + .75, 2 * R + 2, 2.2, .1, 'grate'); [p.rail([(-R - 1, q * 1.1, rim + .85), (R + 1, q * 1.1, rim + .85)]) for q in (-1, 1)]; p.agitator(0, 0, rim + .85, .95); p.box(2.4, 0, rim + .85, 1.2, 1.0, 1.1, 'frp')
    p.ladder(-R - 1.35, 0, 0, rim + .8, pi / 2); return p
def mixer_settler():
    """Seri iki mikser + çökeltici; köpüklü yangın hattı ve örtülü yüzey."""
    L, W, H = CFG['sx']['settler']; mx = CFG['sx']['mixer']; p = Part('MIXER_SETTLER'); x0 = -7.6; z = .9
    p.box(x0 + L / 2, 0, 0, L + .8, W + .8, z, 'conc')
    for q in (-1, 1): p.box(x0 + L / 2, q * W / 2, z, L, .22, H, 'frp'); p.box(x0 + L * (q + 1) / 2, 0, z, .22, W, H, 'frp')
    for i in range(14): [p.box(x0 + L * (i + .5) / 14, q * (W / 2 + .16), z, .14, .2, H, 'frp') for q in (-1, 1)]
    p.box(x0 + L / 2, 0, z + .2, L - .3, W - .3, 1.45, 'org_s'); p.box(x0 + 1.4, 0, z + .4, .12, W - .4, 1.5, 'steel'); p.box(x0 + L - 1.6, 0, z + .4, .16, W - .4, 1.45, 'frp')
    for k in range(6):
        for q in range(4): p.box(x0 + L - 1.4 - 1.95 * k, -W / 2 + W * (q + .5) / 4, z + H + .02, 1.85, W / 4 - .1, .16, 'frp')
    for i, q in enumerate((-1, 1)):
        y = q * 3.25; p.box(-10.6, y, 0, mx, mx, 4.3, 'tank'); p.box(-10.6, y, 4.3, mx + .5, mx + .3, .12, 'grate'); p.agitator(-10.6, y, 4.42, 1.15)
    p.rail([(-7.6, -6.2, 4.42), (-13.6, -6.2, 4.42), (-13.6, 6.2, 4.42), (-7.6, 6.2, 4.42)]); p.stairs(-13.0, -9.4, 0, 4.4, 3.4, 1.0, 2)
    p.box(x0 + L / 2, W / 2 + .85, z + H - .1, L, 1.1, .1, 'grate'); p.rail([(x0, W / 2 + 1.4, z + H), (x0 + L, W / 2 + 1.4, z + H)]); p.tube([(x0 + .5, -W / 2 - .5, .4), (x0 + .5, -W / 2 - .5, z + H + .5), (x0 + L - .5, -W / 2 - .5, z + H + .5)], .09, 'p_fire', 8); return p
def hall(name, w, d, h, rise=3.0, open_front=0., frame='orange', vents=5, back_open=0.):
    """Beşik çatılı çelik bina; open_front = ön cephenin açık oranı."""
    p = Part(name); X, Y = w / 2, d / 2; p.box(0, 0, 0, w + 2, d + 2, .3, 'conc')
    p.corr((X, Y, h * back_open + .3), (-X, Y, h * back_open + .3), (0, 0, h * (1 - back_open) - .3), 'clad')
    for s in (-1, 1): p.corr((s * X, -Y * s, .3), (s * X, Y * s, .3), (0, 0, h - .3), 'clad'); p.add([(s * X, -Y, h), (s * X, Y, h), (s * X, 0, h + rise)], [(0, 1, 2)], 'clad'); p.corr((-X - .8, s * (Y + .8), h - .05), (X + .8, s * (Y + .8), h - .05), (0, -s * (Y + .8), rise + .15), 'roof', .8, .13)
    if open_front < 1: p.corr((-X, -Y, h * open_front + .3), (X, -Y, h * open_front + .3), (0, 0, h * (1 - open_front) - .3), 'clad')
    n = max(3, round(w / 9))
    for i in range(n + 1):
        x = -X + w * i / n
        for s in (-1, 1): p.box(x, s * (Y + .1), 0, .45, .5, h, frame)
        p.rod((x, -Y, h - .5), (x, 0, h + rise - .6), .16, frame, 6); p.rod((x, Y, h - .5), (x, 0, h + rise - .6), .16, frame, 6)
    if open_front: p.box(0, -Y - .1, h * open_front, w, .4, .5, frame); [p.box(-X + w * (i + .5) / n, -Y * .4, h - .8, 2.6, .4, .15, 'lamp') for i in range(n)]
    p.box(0, 0, h + rise, w + 1.4, 1.2, .2, 'roof')
    for i in range(vents): x = -X + w * (i + .5) / vents; p.cyl(x, 2.4, h + rise * .8, .8, 1.3, 'steel', n=24); p.cyl(x, 2.4, h + rise * .8 + 1.3, 1.1, .4, 'steel', .5, 24)
    return p
def ew_bank(L):
    p = Part('EW_CELLS'); W = 7.0; H = 3.6; p.box(0, 0, .3, L, W, .4, 'conc')
    for q in (-1, 1): p.box(0, q * W / 2, .3, L, .4, H, 'frp'); p.box(q * L / 2, 0, .3, .4, W, H, 'frp'); p.box(0, q * (W / 2 - .1), H + .3, L, .45, .16, 'copper')
    p.box(0, 0, .5, L - .4, W - .4, H - .55, 'elyte'); n = int(L / .75)
    for i in range(n): x = -L / 2 + .7 + i * (L - 1.4) / (n - 1); p.box(x, 0, H + .42, .16, W - .1, .14, 'copper' if i % 2 else 'lead'); p.box(x, 0, H - .1, .07, W - 1.3, .52, 'steel' if i % 2 else 'lead')
    for k in range(int(L / 6)): p.box(-L / 2 + 3 + 6 * k, 0, .3, .3, W + .5, H, 'frp')
    p.box(0, -W / 2 - 1, H - .1, L, 1.4, .1, 'grate'); p.rail([(-L / 2, -W / 2 - 1.7, H), (L / 2, -W / 2 - 1.7, H)]); return p
def ball_mill():
    p = Part('BALL_MILL'); z = 6.2
    for x in (-8.4, 8.4): p.box(x, 0, 0, 2.6, 6.4, 4.4, 'conc'); p.rod((x - 1, 0, z), (x + 1, 0, z), 2.0, 'dark', 36); p.box(x, 0, 4.0, 2.4, 5, 1.6, 'dark')
    p.rod((-6.2, 0, z), (6.2, 0, z), 5.0, 'mill', 72); [p.rod((s * 6.2, 0, z), (s * 7.6, 0, z), 5.0, 'mill', 72, 2.0) for s in (-1, 1)]
    for x in (-4.6, -1.6, 1.6, 4.6):
        for k in range(20): a = k * pi / 10; p.rod((x, 4.95 * cos(a), z + 4.95 * sin(a)), (x, 5.25 * cos(a), z + 5.25 * sin(a)), .16, 'dark', 8)
    for x in (5.35, 6.05): p.rod((x, 0, z), (x + .12, 0, z), 5.7, 'dark', 72)
    p.box(5.7, 0, 1.2, 1.6, 11.8, 2.2, 'yellow'); p.box(5.8, -8.2, 0, 4, 4, 1.8, 'conc'); p.rod((1.6, -8.2, 3.3), (6.4, -8.2, 3.3), 1.5, 'green', 32); p.rod((-11.6, 0, z + 2.4), (-9.0, 0, z + .4), 1.1, 'steel', 24); p.rail([(-10, -6.6, 0), (3, -6.6, 0)]); return p
def steel_tower(p, w, d, levels):
    for a in (-1, 0, 1):
        for b in (-1, 1): p.box(a * w / 2, b * d / 2, 0, .4, .4, levels[-1], 'frame'); p.box(a * w / 2, b * d / 2, 0, 1, 1, .35, 'conc')
    z0 = 0
    for z in levels:
        for b in (-1, 1): p.box(0, b * d / 2, z - .5, w, .25, .45, 'frame'); p.rod((-w / 2, b * d / 2, z0 + .3), (0, b * d / 2, z - .5), .09, 'frame', 6); p.rod((w / 2, b * d / 2, z0 + .3), (0, b * d / 2, z - .5), .09, 'frame', 6)
        p.deck(0, 0, z, w + .8, d + .8); z0 = z
def cyclones():
    p = Part('CYCLONE_CLUSTER'); steel_tower(p, 10, 10, [8, 15.2]); p.cyl(0, 0, 17.2, 1.3, 2.2, 'p_slurry', n=36); p.ring(0, 0, 15.8, 3.7, .5, 'steel')
    for k in range(10):
        a = k * pi / 5; c, q = cos(a), sin(a); p.cyl(3.5 * c, 3.5 * q, 17.4, .6, 1.5, 'green', n=20); p.cyl(3.5 * c, 3.5 * q, 15.2, .18, 2.2, 'green', .6, 20); p.rod((1.2 * c, 1.2 * q, 18.4), (3.0 * c, 3.0 * q, 18.4), .2, 'steel', 10); p.tube([(3.5 * c, 3.5 * q, 18.9), (3.5 * c, 3.5 * q, 19.7), (1.2 * c, 1.2 * q, 19.9), (0, 0, 19.9)], .2, 'steel', 8)
    p.stairs(-10.2, -3, 0, 15.2, 4.4); return p
def filter_press():
    p = Part('FILTER_PRESS'); z = 4.6                                                      # keki alttaki banda düşürmek için yükseltilmiş
    for x in (-5.4, 5.4): p.box(x, 0, z, .8, 3.2, 3.9, 'press'); [p.box(x, y, 0, .45, .45, z, 'frame') for y in (-1.5, 1.5)]
    p.rod((-7.2, 0, z + 2), (-5.4, 0, z + 2), .5, 'steel', 20); [p.box(0, q * 1.5, z + 2.6, 11, .22, .34, 'press') for q in (-1, 1)]
    for k in range(34): p.box(-4.2 + k * .26, 0, z + .4, .19, 2.8, 2.9, 'cloth' if k % 6 else 'cake')
    for q in (-1, 1): p.box(0, q * 2.5, z - .1, 12.4, 1.4, .1, 'grate'); p.rail([(-6.2, q * 3.2, z), (6.2, q * 3.2, z)])
    return p
def crystalliser():
    p = Part('EVAPORATOR_CRYSTALLISER'); steel_tower(p, 24, 12, [7, 14, 20.5])
    for i, x in enumerate((-8, 0, 8)):
        h = 25 - i * 1.2; p.cyl(x, .8, 13, 2.9, h - 13, 'ss', n=64); p.cyl(x, .8, h, 2.9, 1.6, 'ss', .8, 64); p.cyl(x, .8, 9.2, .7, 3.8, 'ss', 2.9, 64); s = 1 if i < 2 else -1
        p.cyl(x + 3.8 * s, -3, 5.4, 1.25, 13.5, 'ss', n=40); p.tube([(x, .8, h + 1.2), (x, .8, h + 3.6), (x + 3.9 * s, .8, h + 3.6), (x + 3.9 * s, .8, 17), (x + 3.9 * s, -3, 17)], .6, 'ss', 16)
    p.stairs(-17.4, -3, 0, 20.5, 4.4); return p
def silo(R=3.3):
    p = Part('LIME_SILO')
    for k in range(4): a = pi / 4 + k * pi / 2; p.box(2.8 * cos(a), 2.8 * sin(a), 0, .45, .45, 6.4, 'frame'); p.box(2.8 * cos(a), 2.8 * sin(a), 0, 1.1, 1.1, .35, 'conc')
    p.cyl(0, 0, 3, .5, 3.4, 'tank', R); p.cyl(0, 0, 6.4, R, 11.2, 'tank'); p.cyl(0, 0, 17.6, R, 1, 'tank', .8); [p.ring(0, 0, 6.4 + 2.24 * k, R + .03, .05, 'steel') for k in range(6)]
    p.rail([((R - .1) * cos(k * pi / 10), (R - .1) * sin(k * pi / 10), 17.6) for k in range(20)], True); p.box(0, 0, 18.5, 1.8, 1.8, 1.6, 'steel'); p.ladder(-R - .35, 0, 0, 17.6, pi / 2); return p
def scrubber():
    p = Part('EW_SCRUBBER'); p.box(0, 0, 0, 5, 9, .3, 'conc'); p.cyl(0, 1.8, .3, 1.7, 10, 'frp', n=48); p.cyl(0, 1.8, 10.3, 1.7, 1.2, 'frp', .7, 48); p.cyl(0, -2.6, .3, 1.2, 2.0, 'green', n=28); p.tube([(0, 1.8, 11.3), (0, 1.8, 12.6), (0, -2.6, 12.6), (0, -2.6, 2.2)], .6, 'frp', 16); p.cyl(1.2, -2.6, .3, .75, 19.7, 'frp', .6, 32); p.deck(0, 1.8, 8.6, 4.6, 4.6); p.ladder(2.4, 1.8, 0, 8.6, pi / 2); return p
def rectifier():
    p = Part('RECTIFIER'); p.box(0, 0, 0, 7.5, 6, .3, 'conc'); p.box(1.8, 0, .3, 2.6, 2.6, 3.0, 'frp')
    for q in (-1, 1): [p.box(.8 + k * .3, q * 1.75, .7, .1, .8, 2.4, 'frp') for k in range(8)]
    p.box(-1.9, 0, .3, 2.6, 4.2, 3.4, 'clad'); [p.box(-5.2, q, 2.6, 5, .3, .7, 'copper') for q in (-.9, .9)]; [p.box(-5.0, q, 0, .25, .25, 2.6, 'frame') for q in (-.9, .9)]; [p.cyl(1.8 + k, 0, 3.3, .13, 1.4, 'porcelain', n=12) for k in (-.8, 0, .8)]; return p
def boiler():
    p = Part('STEAM_BOILER'); p.box(0, 0, 0, 16, 10, .3, 'conc'); p.box(0, 0, .3, 13, 8, 9.5, 'clad'); p.box(0, 0, 9.8, 7, 4, 2.6, 'steel'); p.windows(-5, 5, -4.05, 4, 4); p.rod((-4, -5, 2.4), (-4, -4, 2.4), 1, 'dark', 28); p.rail([(-6.5, -4, 9.8), (6.5, -4, 9.8), (6.5, 4, 9.8), (-6.5, 4, 9.8)], True); p.ladder(6.9, 0, 0, 9.8, pi / 2); return p
def chimney(H=42):
    p = Part('STACK'); p.cyl(0, 0, 0, 3.6, 1.2, 'conc', n=48); f = lambda z: 2.3 - 1.0 * z / H
    for k in range(9): z = 1.2 + k * H / 9; p.cyl(0, 0, z, f(z), H / 9, 'red' if k in (5, 7) else 'wall', f(z + H / 9), 64)
    for z in (24, 40): p.lathe(0, 0, [(1.2, z), (2.9, z), (2.9, z + .1), (1.2, z + .1)], 'grate', 36); p.rail([(2.8 * cos(k * pi / 8), 2.8 * sin(k * pi / 8), z + .1) for k in range(16)], True)
    p.ladder(-2.6, 0, 1.2, 40, pi / 2); [p.cyl(1.9 * cos(a), 1.9 * sin(a), 41.4, .28, .5, 'beacon', n=12) for a in (0, 2.1, 4.2)]; return p
def office(name, w, d, fl):
    p = Part(name); p.box(0, 0, 0, w, d, fl * 3.4 + .6, 'wall'); p.box(0, 0, fl * 3.4 + .6, w + .6, d + .6, .4, 'dark')
    for f in range(fl): p.windows(-w / 2 + .6, w / 2 - .6, -d / 2 - .03, 1.3 + f * 3.4, int(w / 2.6), 1.8, 1.5, .65); [p.box(s * (w / 2 + .03), -d / 2 + 2.6 * (k + .6), 1.3 + f * 3.4, .12, 1.8, 1.5, 'window' if random.random() < .5 else 'glass') for s in (-1, 1) for k in range(int(d / 2.6))]
    p.box(0, -d / 2 - 1.4, 3.3, 5, 2.8, .2, 'dark'); [p.box(w * k, .8, fl * 3.4 + 1, 3, 2.2, 1.5, 'steel') for k in (-.22, .22)]; return p
def tanker():
    p = Part('ACID_TANKER'); [p.rod((x, q * 1.0, .52), (x, q * 1.28, .52), .52, 'rubber', 24) for x in (5.2, 2.6, -2.6, -3.8, -5.0) for q in (-1, 1)]
    p.box(0, 0, 1.0, 12, .9, .3, 'dark'); p.box(5.1, 0, .9, 2.2, 2.45, 2.5, 'red'); p.box(6.12, 0, 2.1, .2, 2.2, 1.0, 'glass'); p.rod((-5.7, 0, 2.35), (3.4, 0, 2.35), 1.15, 'steel', 40); [p.rod((x, 0, 2.35), (x + .08, 0, 2.35), 1.19, 'dark', 40) for x in (-4, -1.6, .8, 3)]; p.box(-1.2, 0, 3.5, 7, .7, .08, 'grate'); [p.box(6.24, q, 1.2, .08, .35, .25, 'lamp') for q in (-.85, .85)]; return p
def haul_truck():
    p = Part('ORE_TRUCK'); [p.rod((x, q * 1.0, .75), (x, q * 1.75, .75), .75, 'rubber', 26) for x in (3.2, -1.8, -3.4) for q in (-1, 1)]
    p.box(0, 0, 1.2, 9, 1.6, .5, 'dark'); p.box(3.6, 0, 1.4, 2.0, 2.9, 2.2, 'truck_y'); p.box(4.55, 0, 2.4, .2, 2.5, 1.0, 'glass'); p.box(-1.4, 0, 1.8, 6.4, 3.0, 1.9, 'truck_y'); p.box(-1.4, 0, 3.4, 5.8, 2.6, .8, 'ore'); [p.box(4.65, q, 1.5, .08, .4, .28, 'lamp') for q in (-1.1, 1.1)]; return p
def pickup():
    p = Part('PICKUP'); [p.rod((x, q * .72, .4), (x, q * .95, .4), .4, 'rubber', 20) for x in (1.6, -1.6) for q in (-1, 1)]; p.box(0, 0, .5, 5.2, 1.85, .6, 'white'); p.box(.4, 0, 1.1, 2.2, 1.65, .7, 'glass'); p.box(.35, 0, 1.75, 1.8, 1.55, .1, 'white'); p.box(-1.7, 0, 1.1, 1.8, 1.8, .3, 'dark'); [p.box(2.62, q, .75, .05, .3, .18, 'lamp') for q in (-.65, .65)]; return p
def person(v):
    p = Part('PERSON'); p.cyl(0, 0, 0, .17, .85, 'trouser', .2, 10); p.cyl(0, 0, .85, .22, .62, v, .25, 12); p.cyl(0, 0, 1.5, .11, .16, 'wall', n=10); p.cyl(0, 0, 1.62, .16, .16, 'white', .06, 12); return p
def heap(name, cx, cy, rx, ry, H, m, n=90, coll='10_FEED_GRINDING'):
    p = Part(name); vs = []
    for j in range(n):
        for i in range(n):
            u, v = 2.1 * i / (n - 1) - 1.05, 2.1 * j / (n - 1) - 1.05; q = math.hypot(u, v); vs.append((cx + rx * u, cy + ry * v, H * max(0, 1 - q) + (.5 * noise.fractal((u * 7 + cx, v * 7, 3), 1, 2, 4) * min(1, H / 8) if q < 1 else -.4)))
    p.add(vs, [(j * n + i, j * n + i + 1, (j + 1) * n + i + 1, (j + 1) * n + i) for j in range(n - 1) for i in range(n - 1)], m); p.build(coll)
def gallery(name, a, b, supports=(.3, .6, .9), w=3.2, h=3.0):
    """Kapalı konveyör galerisi, makas ayaklarla."""
    p = Part(name); a, b = Vector(a), Vector(b); d = b - a; f = d.normalized(); s = Vector((-f.y, f.x, 0)).normalized() * w / 2; u = Vector((0, 0, h))
    for q in (-1, 1): p.corr(a + s * q, b + s * q, u, 'clad', .9, .06)
    p.corr(a + s + u, b + s + u, -2 * s, 'roof', .9, .06); p.add([a - s, a + s, b + s, b - s], [(0, 1, 2, 3)], 'dark'); n = int(d.length / 5.5); o = -s if s.y > 0 else s
    for i in range(n): q = a + d * (i + .5) / n + o * 1.05; p.box(q.x, q.y, q.z + 1.4, 1.2, .12, .8, 'window', math.atan2(f.y, f.x))
    for t in supports:
        q = a + d * t; g = s.normalized()
        for k in (-1, 1): p.rod((q.x + g.x * k * (1.4 + q.z * .16), q.y + g.y * k * (1.4 + q.z * .16), 0), q + g * k * 1.4, .2, 'frame', 8)
        for z in range(4, int(q.z), 4): r = 1.4 + (q.z - z) * .16; p.rod((q.x - g.x * r, q.y - g.y * r, z), (q.x + g.x * r, q.y + g.y * r, z), .1, 'frame', 6)
    p.build('10_FEED_GRINDING')

# =====================================================================================
# 6. YERLEŞİM (nozullar NOZ sözlüğüne yazılır; borular buradan okur)
# =====================================================================================
def layout():
    U = '11_UTILITIES'; pad = Part('AREA_PADS')
    for x, y, w, d in ((14, 82, 78, 34), (-84, 17, 100, 66), (103, 15, 72, 70), (-64, -55, 68, 47), (103, -55, 68, 47), (110, 88, 108, 40), (-95, 88, 84, 58)): pad.box(x, y, 0, w, d, .12, 'pad')
    pad.build('01_SITE')
    # --- besleme: kapalı stok, kırıcı, öğütme
    heap('ORE_STOCKPILE_COVERED', -112, 92, 19, 13, 8, 'ore'); s = hall('STOCKPILE_SHED', 50, 34, 11, 6, .85, vents=0); s.build('05_BUILDINGS', (-112, 92, 0)); eq('stockpile shed', -112, 92, 51, 35, 17)
    k = hall('CRUSHER_BUILDING', 20, 17, 20, 2.5, 0, vents=2); k.windows(-8, 8, -8.7, 13, 4); k.windows(-8, 8, -8.7, 6, 4); k.box(0, -8.8, .3, 6, .2, 6, 'dark'); k.build('05_BUILDINGS', (-70, 88, 0)); eq('crusher', -70, 88, 20, 17, 23)
    k = hall('SAG_MILL_BUILDING', 30, 24, 27, 3.5, 0, vents=3); [k.windows(-13, 13, -12.2, z, 6) for z in (6, 13, 20)]; k.build('05_BUILDINGS', (-22, 86, 0)); eq('SAG building', -22, 86, 30, 24, 30)
    gallery('CONVEYOR_1', (-88, 90, 2), (-78, 89, 9), (.6,)); gallery('CONVEYOR_2', (-60, 88, 4), (-36, 87, 20), (.35, .7))
    copies(ball_mill(), '10_FEED_GRINDING', [(10, 82, .12, 0), (40, 82, .12, pi)]); eq('mill 1', 10, 82, 22, 12, 12); eq('mill 2', 40, 82, 22, 12, 12); cyclones().build('10_FEED_GRINDING', (25, 97, .12)); eq('cyclones', 25, 97, 10, 10, 18)
    p = Part('MILL_SUMP'); p.box(25, 80, .12, 4, 4.4, 3.4, 'dark'); [p.rod((25 + q * 6, 82, 6), (25 + q * 1.2, 80.6, 3.6), .6, 'steel', 16) for q in (-1, 1)]; [p.pump(25 + q, 74.6, .12, pi / 2) for q in (-1.4, 1.4)]; p.build('10_FEED_GRINDING')
    # --- liç: kaskad, bund içinde
    c = CFG['leach']; X = [-14 + i * c['pitch'] for i in range(c['n'])]; Z = [.5 + c['step'] * i for i in range(c['n'])]; Y = (6, 22); R, H = c['R'], c['H']; NOZ['LX'], NOZ['LZ'], NOZ['LY'] = X, Z, Y
    bund('LEACH', 14.5, 14, 72, 32, c['bund']); copies(leach_tank(R, H), '06_TANKS', [(x, y, z, 0) for x, z in zip(X, Z) for y in Y]); p = Part('LEACH_PLATFORMS')
    for i, (x, z) in enumerate(zip(X, Z)):
        t = z + H + .7
        for y in Y: p.cyl(x, y, .1, R + .7, z - .08, 'conc', n=72); eq('leach tank', x, y, 2 * R, 2 * R, H, z)
        p.box(x, 14, t - .1, c['pitch'], 2.6, .1, 'grate'); [p.rail([(x - 7, 14 + q * 1.3, t), (x + 7, 14 + q * 1.3, t)]) for q in (-1, 1)]; p.box(x, 14, t - .1, 2.4, 14, .1, 'grate'); [p.box(x + 6.6, 14 + q, .1, .35, .35, t - .2, 'frame') for q in (-1.1, 1.1)]
        if i: [p.box(x - 7, y - 2.4, z + H - 1.9, 3.6, 1.5, 1.2, 'frp') for y in Y]
    p.stairs(X[0] - 6.9 - 1.1, 12.8, .1, Z[0] + H + .7, 4.0, 1.1); p.build('15_ACCESS')
    # --- CCD: 1 numara liçin yanında, 6 numara ana köprünün yanında
    t = CFG['ccd']; NOZ['CCD'] = [(-52, 34), (-85, 34), (-118, 34), (-118, 3), (-85, 3), (-52, 3)]
    for j in range(3): copies(thickener(t['R'], t['leg'], t['wall'], f'clear{j}'), '07_CCD', [(*NOZ['CCD'][i], .12, 0) for i in (2 * j, 2 * j + 1)])
    for i, (x, y) in enumerate(NOZ['CCD']): eq(f'CCD {i + 1}', x, y, 2 * t['R'] + 1.3, 2 * t['R'] + 1.3, t['wall'], t['leg'])
    # --- SX: E1, E2, yıkama, sıyırma
    NOZ['SX'] = dict(E1=(-82, -41.4), W=(-46, -41.4), E2=(-82, -64.6), S=(-46, -64.6)); copies(mixer_settler(), '08_SX', [(*v, .12, 0) for v in NOZ['SX'].values()])
    for k, (x, y) in NOZ['SX'].items(): eq('SX ' + k, x - .7, y, 26.4, 13.4, 4.2)
    # --- PLS / raffinat ara tankları, organik-elektrolit ve asit tank çiftlikleri
    bund('PLS_RAFF', -117, -55, 24, 44); T = {'PLS': (-117, -41.4, 7, 9), 'RAFF': (-117, -68, 7, 9), 'LOADED': (-12, -65.5, 5, 9), 'STRIPPED': (1.5, -65.5, 5, 9), 'DILUENT': (15, -65.5, 5, 9), 'RICH': (-12, -41, 5, 9), 'LEAN': (1.5, -41, 5, 9), 'WASH': (15, -41, 5, 9)}
    bund('ORGANIC', 1.5, -66, 42, 19); bund('ELECTROLYTE', 1.5, -40.6, 42, 18.6); a, b = cone_tank('TANK_D14', 7, 9), cone_tank('TANK_D10', 5, 9); NOZ['T'] = T
    copies(a, '06_TANKS', [(*T[k][:2], .15, 0) for k in ('PLS', 'RAFF')]); copies(b, '06_TANKS', [(*T[k][:2], .15, 0) for k in list(T)[2:]])
    for k, (x, y, r, h) in T.items(): eq(k + ' tank', x, y, 2 * r, 2 * r, h + 1)
    bund('ACID_REAGENT', 44, -60, 28, 32, 1.4); acid = [(38, -53), (50.5, -53), (38, -67.5)]; NOZ['ACID'] = acid; copies(cone_tank('ACID_TANK', 4.6, 8.5, 'white'), '06_TANKS', [(x, y, .15, 0) for x, y in acid]); copies(cone_tank('REAGENT_TANK', 3.2, 6.5, 'frp'), '06_TANKS', [(51.5, -68, .15, 0)])
    for x, y in acid: eq('acid tank', x, y, 9.2, 9.2, 9.5)
    eq('reagent tank', 51.5, -68, 6.4, 6.4, 7.5)
    p = Part('ACID_UNLOADING_BAY'); p.box(45, -36.4, 0, 26, 7, .2, 'conc'); [p.box(45, -36.4 + q * 3.4, .2, 26, .3, .2, 'conc') for q in (-1, 1)]; p.box(45, -36.4, .2, 24, .4, .02, 'drain')
    for x in (34, 45, 56): [p.box(x, -36.4 + q * 3.3, 0, .3, .3, 6.2, 'frame') for q in (-1, 1)]
    p.corr((32.5, -40.4, 6.2), (57.5, -40.4, 6.2), (0, 8.2, .9), 'roof', .8, .1); [p.box(x, -36.4, 6.0, 2.4, .3, .12, 'lamp') for x in (39, 51)]; p.deck(47, -39.0, 3.6, 7, 1.1); p.ladder(43.2, -39.0, .2, 3.6, pi / 2); [p.box(x, -39.0, 0, .2, .2, 3.6, 'frame') for x in (44, 50)]
    p.cyl(56.5, -40.6, .2, .08, 2.6, 'green', n=10); p.cyl(56.5, -40.6, 2.8, .35, .1, 'green', n=16); p.build('15_ACCESS')                  # acil duş
    # --- EW: iki bina, hücreler, vinç, redresör, scrubber
    e = CFG['ew']; hs = [(111, -2), (111, 32)]; NOZ['EW'] = hs; copies(hall('EW_TANKHOUSE', e['L'], e['W'], e['H'], 3.4, .62), '05_BUILDINGS', [(*h, .12, 0) for h in hs]); copies(ew_bank(60), '09_EW', [(x - 1, y + q, .12, 0) for x, y in hs for q in (-6, 5.2)])
    p = Part('EW_CRANE'); [p.box(6, 0, z, 1.0, 22.6, .9, 'yellow') for z in (9.4,)]; p.box(6, -3, 10.3, 2.4, 2.2, 1.0, 'dark'); [p.rod((6, -6 + q, 6.4), (6, -6 + q, 9.6), .05, 'steel', 6) for q in (-2, 2)]; p.box(6, -6, 6.2, 2.2, 5, .3, 'yellow'); [p.box(5.2 + k * .5, -6, 4.9, .08, 4.6, 1.3, 'copper') for k in range(4)]; copies(p, '09_EW', [(*h, .12, 0) for h in hs])
    copies(rectifier(), '09_EW', [(153.5, y + q, .12, 0) for _, y in hs for q in (-6, 6)]); copies(scrubber(), '09_EW', [(72.6, y + 5.5, .12, 0) for _, y in hs])
    p = Part('CATHODE_YARD'); p.box(111, -19.2 + .6, 0, 60, 6, .15, 'pad')
    for k in range(9):
        for q in (0, 2.3):
            for h in range(random.randint(8, 16)): p.box(86 + k * 6 + q, -18.4, .3 + h * .11, 2.0, 2.0, .1, 'copper', random.uniform(-.03, .03))
    p.build('09_EW')
    for i, (x, y) in enumerate(hs): eq(f'EW hall {i + 1}', x, y, e['L'] + 1, e['W'] + 1.6, 15); eq('rectifiers', 153.5, y, 8, 19, 5); eq('scrubber', 72.6, y + 5.5, 5, 9, 13)
    # --- filtre presler, kapalı kek deposu
    f = (98, -61); NOZ['F'] = f; hall('FILTER_BUILDING', 44, 20, 13, 3, .72, vents=4).build('05_BUILDINGS', (*f, .12)); copies(filter_press(), '11_UTILITIES', [(f[0] - 13.6 + 14 * k, f[1] - 3.4, .3, 0) for k in range(3)]); eq('filter building', *f, 45, 21, 16)
    p = Part('CAKE_CONVEYOR'); p.box(f[0] + 4, f[1] - 3.4, 1.4, 50, 1.6, .15, 'belt'); p.box(f[0] + 4, f[1] - 3.4, 1.55, 49, 1.0, .4, 'cake'); [p.box(f[0] - 20 + 4 * k, f[1] - 3.4 + q, .3, .2, .2, 1.1, 'frame') for k in range(13) for q in (-.8, .8)]; p.build('11_UTILITIES')
    hall('CAKE_STORAGE', 22, 20, 9, 3, .85, vents=0).build('05_BUILDINGS', (136, -61, .12)); heap('FILTER_CAKE', 136, -61, 9, 8, 4.5, 'cake', 70, U); eq('cake storage', 136, -61, 23, 21, 12)
    # --- kristalizasyon, kazan, baca, nötralizasyon ve atık su
    crystalliser().build(U, (78, 84, .12)); boiler().build(U, (104, 84, .12)); chimney().build(U, (119, 90, 0)); p = Part('FLUE_DUCT'); p.tube([(110.4, 87, 7), (112.5, 87, 7), (112.5, 90, 7), (117.2, 90, 7)], 1.0, 'steel', 20); p.box(114.5, 90, 0, .4, .4, 6.1, 'frame'); p.build(U)
    eq('crystalliser', 78, 84, 25, 13, 28); eq('boiler', 104, 84, 13, 8, 12); eq('stack', 119, 90, 7, 7, 42)
    bund('NEUTRALISATION', 141, 80, 32, 20, .9); n1 = leach_tank(3.6, 6.5); n1.name = 'NEUTRALISATION_TANK'; copies(n1, '06_TANKS', [(130 + 9 * k, 76.5, .15, 0) for k in range(3)]); copies(silo(), U, [(135, 97, 0, 0), (145, 97, 0, 0)])
    for k in range(3): eq('neutralisation tank', 130 + 9 * k, 76.5, 7.2, 7.2, 7)
    p = Part('LIME_FEED'); [p.rod((x, 97, 3.4), (x - 5 if x > 140 else x - 4, 79, 8), .35, 'steel', 14) for x in (135, 145)]; p.build(U); th = thickener(5.5, 2.4, 2.6, 'clear2'); th.name = 'EFFLUENT_CLARIFIER'; th.build('06_TANKS', (152, 105, .12)); eq('clarifier', 152, 105, 12, 12, 3, 2)
    # --- kontrol/idari bina, laboratuvar, kantar, otopark
    office('CONTROL_ADMIN', 44, 12, 2).build('05_BUILDINGS', (103, -39.5, .12)); office('LABORATORY', 17, 12, 2).build('05_BUILDINGS', (138, -40, .12)); eq('control building', 103, -39.5, 44, 12, 8); eq('laboratory', 138, -40, 17, 12, 8)
    p = Part('WEIGHBRIDGE'); p.box(112, -92.6, 0, 60, 9, .14, 'asphalt'); p.box(112, -92.4, .14, 18, 3.4, .32, 'steel'); [p.box(112 + q * 11.6, -92.4, .14, 5.2, 3.4, .16, 'conc') for q in (-1, 1)]; p.box(112, -96.0 - 1.4, 0, 6, 3.2, 3.2, 'wall'); p.box(112, -95.7, 1.2, 3.4, .1, 1.2, 'window'); p.box(112, -97.4, 3.2, 7, 4.2, .25, 'dark'); [p.cyl(112 + q * 10, -94.8, 0, .1, 3.2, 'yellow', n=10) for q in (-1, 1)]; p.build('02_ROADS')
    # --- hava ve enstrüman kompresörleri
    p = Part('COMPRESSOR_HOUSE'); p.box(4, 42, 0, 30, 9, .25, 'conc'); [p.box(-6 + 7 * k, 42, .25, 5, 3.4, 3, 'frp') for k in range(3)]; p.cyl(16, 42, .25, 1.4, 5.4, 'tank', n=36); [p.box(a, b, .25, .25, .25, 5, 'frame') for a in (-10, 1, 12) for b in (38.4, 45.6)]; p.corr((-11.5, 37.6, 5.2), (13, 37.6, 5.2), (0, 9, .8), 'roof', .8, .1); p.build(U); eq('compressors', 1, 42, 22, 5, 4)
    # --- havuzlar
    y = -84 - 4 - CFG['pond_setback'] - 6.4 - 12; pond('RAFFINATE', -72, y, 50, 24, 'raf_w'); pond('PLS', -6, y, 50, 24, 'pls_w'); NOZ['PY'] = y
    pond('EVENT', -172, -52, 34, 34, 'evt_w'); pond('EVAPORATION_1', -172, 2, 34, 36, 'evt_w'); pond('PROCESS_WATER', -172, 58, 34, 36, 'pls_w'); barge('RAFF', -84, y + 6); barge('PLS', -18, y + 6)

# =====================================================================================
# 7. BORU KÖPRÜLERİ VE HATLAR
# =====================================================================================
RK, WANT = {}, []
def V(n, t, o, z): k = RK[n]; return Vector((t, k['c'] + o, z)) if k['ax'] == 'x' else Vector((k['c'] + o, t, z))
def near_road(p, m=.5): return any(a - m < p.x < c + m and b - m < p.y < d + m for a, b, c, d in RD)
def in_eq(p, m=0.): return any(a - m < p.x < c + m and b - m < p.y < d + m for _, a, b, c, d, _, _ in EQ)
def on_rack(p): return any((k['a'] - 1 <= p.x <= k['b'] + 1 and abs(p.y - k['c']) <= k['w'] / 2 + .3) if k['ax'] == 'x' else (k['a'] - 1 <= p.y <= k['b'] + 1 and abs(p.x - k['c']) <= k['w'] / 2 + .3) for k in RK.values())
def route(name, sv, start, racks, end, r=None, lv=None): WANT.append(dict(name=name, sv=sv, start=start, racks=racks, end=end, r=r or SERVICES[sv][2], lv=lv))
def allocate():
    """Hatları servise göre sıralar ve köprülerde yan yana gruplar; kat, hat boyunca sabittir."""
    zs = CFG['rack']
    for n, (ax, c, a, b, w) in RACKS.items(): RK[n] = dict(ax=ax, c=c, a=a, b=b, w=w, z=zs['ew' if ax == 'x' else 'ns'], fill=[w / 2 - .45] * 2, used=[])
    EXIT = {('x', 0): 5.55, ('x', 1): 9.75, ('y', 0): 6.45, ('y', 1): 10.75}                # alt kat aşağıdan, üst kat yukarıdan ayrılır
    for q in sorted(WANT, key=lambda q: SERVICES[q['sv']][0]):
        r = q['r']; pref = q['lv'] if q['lv'] is not None else SERVICES[q['sv']][1]; room = lambda i: all(RK[n]['fill'][i] - 2 * r > -RK[n]['w'] / 2 + .25 for n in q['racks'])
        i = pref if room(pref) or q['lv'] is not None else 1 - pref
        if not room(i): print('  KÖPRÜ DOLU:', q['name'], q['racks'])
        L = []
        for n in q['racks']: k = RK[n]; o = k['fill'][i] - r; k['fill'][i] -= 2 * r + .2; k['used'].append(q['name']); L.append((k['ax'], k['c'] + o, k['z'][i] + r))
        P = [Vector(p) for p in q['start']]; p = P[-1]; ax, c, z = L[0]; x = EXIT[ax, i]; t = (p.x, c) if ax == 'x' else (c, p.y); P += [Vector((p.x, p.y, x)), Vector((*t, x)), Vector((*t, z))]
        for (pa, pc, pz), (ax, c, z) in zip(L, L[1:]): t = (c, pc) if pa == 'x' else (pc, c); P += [Vector((*t, pz)), Vector((*t, z))]
        e = Vector(q['end'][0]); ax, c, z = L[-1]; x = EXIT[ax, i]; t = (e.x, c) if ax == 'x' else (c, e.y); P += [Vector((*t, z)), Vector((*t, x)), Vector((e.x, e.y, x))] + [Vector(v) for v in q['end']]
        q['lane'] = L[-1]; pipe(q['name'], q['sv'], P, r)
def pipe(name, sv, pts, r=None):
    r = r or SERVICES[sv][2]; Q = []
    for p in map(Vector, pts):
        if not Q or (p - Q[-1]).length > .12: Q.append(p)
    k = 1
    while k < len(Q) - 1:
        if (Q[k] - Q[k - 1]).normalized().dot((Q[k + 1] - Q[k]).normalized()) > .9995: Q.pop(k)
        else: k += 1
    p = Part('PIPE_' + name.replace(' ', '_')); p.tube(Q, r, 'p_' + sv, 14, 3.0)
    for a, b in ((Q[0], Q[1]), (Q[-1], Q[-2])): d = (b - a).normalized(); p.rod(a + d * r * .6, a + d * r * 1.3, r * 1.7, 'steel', 14); p.rod(a + d * r * 1.7, a + d * r * 2.4, r * 1.7, 'steel', 14)
    for a, b in zip(Q, Q[1:]):                          # köprü dışındaki yatay hatlara T mesnet
        d = b - a
        if abs(d.z) < .01 and d.length > 7:
            n = int(d.length // 7.5) or 1
            for i in range(1, n + 1):
                s = a + d * i / (n + 1)
                if s.z > .8 and not on_rack(s) and not near_road(s) and not in_eq(s): p.box(s.x, s.y, 0, .28, .28, s.z - r - .1, 'frame'); p.box(s.x, s.y, s.z - r - .12, .9, .9, .12, 'frame'); p.box(s.x, s.y, 0, .8, .8, .3, 'conc')
    p.build(sv); LINES.append((name, r, Q))
def racks():
    """Betonarme ayak, kolon, enine-boyuna kiriş, çapraz, üstte kablo tavası, yürüme yolu ve kafesli merdiven."""
    for n, k in RK.items():
        L = k['b'] - k['a']; m = max(1, round(L / CFG['rack']['bay'])); top = k['z'][1] + CFG['rack']['tray']; W = k['w']; p = Part('PIPE_RACK_' + n); ts = []; X = k['ax'] == 'x'
        B = lambda t, o, z, lt, lo, h, mt: p.box(*V(n, t, o, z), *((lt, lo) if X else (lo, lt)), h, mt)
        for i in range(m + 1):
            t = k['a'] + L * i / m; g = lambda u: any(near_road(V(n, u, q * W / 2, 0)) for q in (-1, 1)) or any(in_eq(V(n, u, q * W / 2, 0), .3) for q in (-1, 1))
            if g(t):
                for d in [s * .5 * j for j in range(1, 14) for s in (1, -1)]:
                    if k['a'] - .1 <= t + d <= k['b'] + .1 and not g(t + d): t += d; break
            if ts and abs(t - ts[-1]) < 1.5: continue
            ts.append(t)
            for q in (-1, 1): B(t, q * W / 2, 0, 1.2, 1.2, .6, 'conc'); B(t, q * W / 2, .6, .42, .42, top - .3, 'frame')
            for z in (*k['z'], top): B(t, 0, z - .5, .34, W, .48, 'frame')
            for a, b in ((.8, k['z'][0] - .6),): p.rod(V(n, t, -W / 2, a), V(n, t, W / 2, b), .09, 'frame', 6) if n in ('R4', 'R3') and i % 4 == 2 else None
        for z in (*k['z'], top):
            for q in (-1, 1): B((ts[0] + ts[-1]) / 2, q * W / 2, z - .5, ts[-1] - ts[0], .26, .44, 'frame')
        for a, b in list(zip(ts, ts[1:]))[1::4]: [(p.rod(V(n, a, q * W / 2, .8), V(n, b, q * W / 2, k['z'][0] - .6), .1, 'frame', 6), p.rod(V(n, b, q * W / 2, .8), V(n, a, q * W / 2, k['z'][0] - .6), .1, 'frame', 6)) for q in (-1, 1) if not near_road(V(n, (a + b) / 2, 0, 0), 1)]
        c = (ts[0] + ts[-1]) / 2; l = ts[-1] - ts[0]                                         # kablo tavaları ve bakım yolu
        for o in (-W * .28, -W * .02): B(c, o, top, l, .9, .06, 'steel'); [B(c, o + q * .45, top, l, .05, .22, 'steel') for q in (-1, 1)]; [B(c, o + q, top + .06, l, .14, .12, 'rubber') for q in (-.25, 0, .22)]
        B(c, W * .33, top, l, 1.1, .08, 'grate'); [p.rail([V(n, ts[0], W * .33 + q * .55, top + .08), V(n, ts[-1], W * .33 + q * .55, top + .08)], step=3) for q in (-1, 1)]
        e = V(n, ts[0], W * .33, 0); d = V(n, ts[0] - .6, W * .33, 0); p.ladder(d.x, d.y, 0, top, pi / 2 if X else 0)
        for a, b in list(zip(ts, ts[1:]))[::2]: q = V(n, (a + b) / 2, 0, k['z'][0] - .72); p.box(q.x, q.y, q.z, *((1.6, .3) if X else (.3, 1.6)), .12, 'lamp'); LAMPS.append((q.x, q.y, q.z - .3, q.x, q.y, 1500))
        p.build('13_PIPE_RACKS')
def pumps(name, x, y, rz=0., n=2, dy=2.4):
    p = Part('PUMPS_' + name); [p.pump(x - sin(rz) * dy * (i - (n - 1) / 2), y + cos(rz) * dy * (i - (n - 1) / 2), .12, rz) for i in range(n)]; p.build(U_)
U_ = '11_UTILITIES'

def piping():
    """HAT LİSTESİ. Her hat bir ekipman çıkışından başlar, bir ekipman girişinde biter."""
    X, Z, Y, T, CC, SX = NOZ['LX'], NOZ['LZ'], NOZ['LY'], NOZ['T'], NOZ['CCD'], NOZ['SX']; H = CFG['leach']['H']; R = CFG['ccd']['R']; rim = CFG['ccd']['leg'] + CFG['ccd']['wall'] + .12; U5 = X[-1]; fx, fy = NOZ['F']; py = NOZ['PY']
    # öğütme devresi
    pipe('cyclone feed', 'slurry', [(23.6, 74.6, 2), (23.6, 74.6, 13.4), (23.6, 89.4, 13.4), (23.6, 89.4, 22), (25, 97, 22), (25, 97, 19.6)], .4)
    for q in (-1, 1): pipe('cyclone underflow', 'slurry', [(25 + q * 3.7, 97, 15.6), (25 + q * 7.4, 97, 15.6), (25 + q * 26.6, 97, 14.4), (25 + q * 26.6, 82, 13.6), (25 + q * 26.6, 82, 8.6)], .32)
    pipe('SAG discharge', 'slurry', [(-7, 78, 5), (-4, 78, 5), (-4, 73.2, 5), (21.9, 73.2, 5), (21.9, 80, 5), (23.6, 80, 3.4)], .36)
    # liç
    zt = Z[-1] + H; route('cyclone overflow to leach', 'slurry', [(25, 94.4, 20), (25, 91, 20), (30.5, 91, 20), (30.5, 74, 14)], ['R4', 'R2'], [(49.6, 14, 12.2), (49.6, 14, zt + 2.4)], .34, 1)
    pipe('leach feed split', 'slurry', [(49.6, 14, zt + 2.4), (U5 + 3.2, 14, zt + 2.4)], .3)
    for y in Y: s = 1 if y > 14 else -1; pipe('leach feed', 'slurry', [(U5 + 3.2, 14, zt + 2.4), (U5 + 3.2, y - s * 2.6, zt + 2.4), (U5 + 3.2, y - s * 2.6, zt - .6)], .28)
    za = Z[0] + H - 1.4; pipe('leach discharge', 'slurry', [(X[0] - 5.7, 3.4, za), (-24, 3.4, za), (-24, 34, za - .3), (-37, 34, za - .5), (CC[0][0] + 1.0, 34, za - .8), (CC[0][0] + 1.0, 34, rim - .2)], .36); pipe('leach discharge B', 'slurry', [(X[0] - 5.7, 19.4, za), (-24, 19.4, za)], .34)
    # CCD: alt akım ileri, üst akım geri
    for i, (x, y) in enumerate(CC[:-1]):
        u, v = CC[i + 1]; dx = (u > x) - (u < x)
        if dx:
            m = (x + u) / 2; pipe(f'CCD{i + 1} underflow', 'slurry', [(x, y, 1.9), (x, y, 1.12), (m - dx * 1.7, y, 1.12)]); pumps(f'CCD{i + 1}', m, y, 0 if dx < 0 else pi, 1)
            pipe(f'CCD{i + 1} underflow lift', 'slurry', [(m - .1 * dx, y + .3, 1.6), (m - .1 * dx, y + .3, rim + 1.7), (u - dx * 1.0, y + .3, rim + 1.7), (u - dx * 1.0, y + .3, rim - .2)], .26)
            pipe(f'CCD{i + 2} overflow', 'raff' if i > 1 else 'pls', [(u - dx * (R - 3.4), v - 8.8, rim - 2.0), (m + dx * .9, v - 8.8, rim - 2.0), (m + dx * .9, v - 8.8, rim + 2.4), (m + dx * .9, y - .7, rim + 2.4), (x + dx * 1.0, y - .7, rim + 2.4), (x + dx * 1.0, y - .7, rim - .2)], .32)
        else:
            m = (y + v) / 2; pipe(f'CCD{i + 1} underflow', 'slurry', [(x, y, 1.9), (x, y, 1.12), (x, m + 1.7, 1.12)]); pumps(f'CCD{i + 1}', x, m, pi / 2, 1); pipe(f'CCD{i + 1} underflow lift', 'slurry', [(x + .3, m - .1, 1.6), (x + .3, m - .1, rim + 1.7), (x + .3, v + 1.0, rim + 1.7), (x + .3, v + 1.0, rim - .2)], .26)
            pipe(f'CCD{i + 2} overflow', 'raff', [(x - 4.4, v + R - 3, rim - 2.0), (x - 4.4, m, rim - 2.0), (x - 4.4, m, rim + 2.4), (x - 1.2, m, rim + 2.4), (x - 1.2, y - 1.0, rim + 2.4), (x - 1.2, y - 1.0, rim - .2)], .32)
    x6, y6 = CC[5]; pipe('CCD6 underflow', 'slurry', [(x6, y6, 1.9), (x6, y6, 1.12), (x6, -9.6, 1.12)]); pumps('CCD6', x6, -10.9, pi / 2)
    route('CCD6 underflow to filters', 'slurry', [(x6 - 1.2, -11.2, 1.9)], ['R1', 'R10'], [(fx - 21, fy + 4.4, 6.45), (fx - 20, fy + 4.4, 10.6)], .28, 0)
    route('filtrate to CCD6 wash', 'raff', [(fx - 20, fy + 6, 3.0), (fx - 22.8, fy + 6, 3.0)], ['R10', 'R1'], [(x6 + 7, -11.6, rim + 2.4), (x6 + 7, y6 - .6, rim + 2.4), (x6 + 1.0, y6 - .6, rim + 2.4), (x6 + 1.0, y6 - .6, rim - .2)], .26, 1)
    # PLS ve raffinat: ara tanklar + havuzlar
    def tk(n, k, s): x, y, r, h = T[n]; return (x + k, y + s * (r + .4), 2.2), (x + k, y + s * (r - .4), 2.2)
    a, b = tk('PLS', 2, 1); route('PLS to tank', 'pls', [(CC[0][0] + R - 1.5, CC[0][1] - 6.4, rim - 2.2), (-37, CC[0][1] - 6.4, rim - 2.2)], ['R5', 'R1'], [(-115, -33.6, 5.4), a, b], .38, 0)
    a, b = tk('PLS', -2, -1); route('PLS tank to E1', 'pls', [b, a], ['R6'], [(SX['E1'][0] - 11.8, SX['E1'][1] - 3.2, 5.5), (SX['E1'][0] - 11.8, SX['E1'][1] - 3.2, 4.0)], .34, 0)
    a, b = tk('PLS', 3, -1); route('PLS overflow to pond', 'pls', [b, a], ['R6', 'R8'], [(-99.6, -94.6, 6), (-99.6, -94.6, 1.2), (-26, -94.6, 1.2), (-26, -97.8, 2.6), (-26, py + 9, 2.6), (-26, py + 9, .6)], .3, 1)
    a, b = tk('PLS', 0, -1); route('PLS pond return', 'pls', [(-18, py + 7.8, 2.4), (-18, -97.8, 2.6), (-18, -93.4, 2.6), (-18, -93.4, 1.1), (-95.2, -93.4, 1.1)], ['R8', 'R6'], [(a[0], a[1], 5.5), a, b], .28, 0)
    a, b = tk('RAFF', 0, 1); f = lambda n, k: (SX[n][0] + k, SX[n][1] + (6.9 if SX[n][1] < -53 else -6.9), 1.9)
    route('raffinate to tank', 'raff', [f('E2', 10.6)], ['R6'], [(a[0], a[1], 5.5), a, b], .34, 0)
    a, b = tk('RAFF', 3.4, 1); route('raffinate to pond', 'raff', [b, a], ['R6', 'R8'], [(-101, -96.0, 6), (-101, -96.0, 2.4), (-92, -96.0, 2.4), (-92, py + 9, 2.4), (-92, py + 9, .6)], .3, 0)
    a, b = tk('RAFF', -3.2, 1); route('raffinate to grinding', 'raff', [b, a], ['R6', 'R7', 'R1', 'R2', 'R4'], [(27.4, 70.6, 5.5), (27.4, 79.6, 5.5), (26.4, 79.6, 5.5), (26.4, 79.6, 3.4)], .3, 1)
    # SX ters akım: sulu E1>E2, organik E2>E1>yüklü tank>yıkama>sıyırma>tank>E2
    def mi(n, k): x, y = SX[n]; s = 3.2 if y < -53 else -3.2; return [(x - 10.6 + k, y + s, 5.5), (x - 10.6 + k, y + s, 4.0)]
    route('E1 aqueous to E2', 'raff', [f('E1', 11.7)], ['R6'], mi('E2', -1.7), .28, 0); route('E2 organic to E1', 'org', [f('E2', 8.6)], ['R6'], mi('E1', 1.7), .24, 1)
    a, b = tk('LOADED', -2, 1); route('E1 organic to loaded tank', 'org', [f('E1', 7.3)], ['R6'], [a, b], .24, 1); a, b = tk('LOADED', 2, 1); route('loaded organic to wash', 'org', [b, a], ['R6'], mi('W', 1.7), .24, 1)
    route('wash organic to strip', 'org', [f('W', 8.6)], ['R6'], mi('S', 1.7), .24, 1); a, b = tk('STRIPPED', -2, 1); route('strip organic to tank', 'org', [f('S', 8.6)], ['R6'], [a, b], .24, 1); a, b = tk('STRIPPED', 2, 1); route('stripped organic to E2', 'org', [b, a], ['R6'], mi('E2', 1.7), .24, 1)
    pipe('diluent make-up', 'org', [(9.9, -65.5, 1.6), (6.6, -65.5, 1.6)], .16)
    # elektrolit
    a, b = tk('RICH', -2, -1); route('rich electrolyte to tank', 'rich', [f('S', 10.8)], ['R6'], [a, b], .26, 0); a, b = tk('LEAN', -2, -1); route('lean electrolyte to strip', 'lean', [b, a], ['R6'], mi('S', -1.7), .26, 0); a, b = tk('WASH', -2, -1); route('wash water', 'water', [b, a], ['R6'], mi('W', -2.3), .11, 1)
    for n, sv, k in (('RICH', 'rich', 2), ('LEAN', 'lean', 2)):
        a, b = tk(n, k, -1); route(n.lower() + ' electrolyte EW', sv, [b, a], ['R6', 'R9', 'R1', 'R2', 'R3'], [(143, 15, 5.6)], .3, 0)
    # asit
    p = NOZ['ACID']; [pipe('acid suction', 'acid', [(x - 4.9, y, 1.5), (31.4, y, 1.5)], .14) for x, y in (p[0], p[2])]; pipe('acid suction', 'acid', [(45.8, -53, 1.5), (43.6, -53, 1.5), (43.6, -60.2, 1.5), (31.4, -60.2, 1.5)], .14)
    pipe('acid suction header', 'acid', [(31.4, -67.5, 1.5), (31.4, -48.4, 1.5)], .16); pumps('ACID', 31.8, -46.6, pi / 2); pipe('acid unloading', 'acid', [(47, -39.0, 4.4), (47, -41.6, 4.4), (47, -41.6, 10.6), (50.5, -53, 11.4), (50.5, -53, 10.4)], .13)
    route('acid to leach', 'acid', [(30.6, -46.0, 2.0)], ['R9', 'R1', 'R2'], [(50.4, 9.2, 6.45), (50.4, 9.2, zt + 2.0)], .13, 0); h = lambda i: Z[i] + H + 2.0
    pipe('acid header', 'acid', [(50.4, 9.2, zt + 2.0), (50.4, 12.2, zt + 2.0)] + [q for i in range(4, -1, -1) for q in ((X[i] + 6.2, 12.2, h(i)), (X[i] - 6.2, 12.2, h(i)))], .13)
    for i, x in enumerate(X): [pipe('acid dosing', 'acid', [(x - 3.4, 12.2, h(i)), (x - 3.4, y + (3.4 if y < 14 else -3.4), h(i)), (x - 3.4, y + (3.4 if y < 14 else -3.4), h(i) - 2.6)], .09) for y in Y]
    # hava, buhar, yan akım, su, yangın
    pipe('process air header', 'air', [(-6, 40, 3), (-6, 32.4, 3), (X[-1] + 1.8, 32.4, 3)], .26); pipe('process air header W', 'air', [(-6, 32.4, 3), (X[0] - 2, 32.4, 3)], .24); [pipe('air to tank', 'air', [(x + 1.6, 32.4, 3), (x + 1.6, 27.4, 3)], .16) for x in X]
    pipe('air to front row', 'air', [(X[-1] + 1.8, 32.4, 3), (51.9, 32.4, 3), (51.9, -.8, 3), (X[0] + 1.6, -.8, 3)], .22); [pipe('air to tank', 'air', [(x + 1.6, -.8, 3), (x + 1.6, .6, 3)], .16) for x in X]
    route('steam to crystalliser', 'steam', [(104, 79.6, 9), (104, 74.4, 9)], ['R4'], [(86, 74, 9.75), (86, 78.6, 9.75)], .26, 1); route('bleed to crystalliser', 'rich', [(80, 18.4, 3), (80, 17.8, 3)], ['R3', 'R2', 'R4'], [(70, 74, 9.75), (70, 78.6, 9.75)], .2, 1)
    route('neutral slurry to filters', 'slurry', [(148, 72.4, 1.4), (148, 70.4, 1.4)], ['R4', 'R2', 'R1', 'R10'], [(fx - 21, fy + 3.2, 6.45), (fx - 20, fy + 3.2, 9.8)], .2, 0)
    route('process water', 'water', [(-133, -11, 1.6), (-132.4, -11, 1.6)], ['R1', 'R2', 'R4'], [(16, 71, 9.75), (16, 75, 8)], .28, 1)
    route('fire water', 'fire', [(-133, -12.4, 1.2), (-131.6, -12.4, 1.2)], ['R1', 'R7', 'R6'], [(24.6, -48.4, 6)], .18, 1)
    for x in (-131, -98.5, -28.6, 23.4, 60): p = Part('HYDRANT'); p.cyl(x, -32.4, 0, .22, 1.2, 'p_fire', n=14); p.rod((x - .4, -32.4, .9), (x + .4, -32.4, .9), .13, 'p_fire', 10); p.build('15_ACCESS')
    allocate()
    ln = {q['name']: q['lane'] for q in WANT}
    for n, sv, k in (('rich', 'rich', 0), ('lean', 'lean', 1.6)):
        _, yy, zz = ln[n + ' electrolyte EW']
        for x in (84, 106, 128):
            for y, s in ((10.9, -1), (19.1, 1)): pipe(n + ' to cells', sv, [(x + k, yy, zz), (x + k, yy, 5.6), (x + k, y, 5.6), (x + k, y, 3.2), (x + k, y + s * 1.6, 3.2)], .18)
    pipe('filter feed header', 'slurry', [(fx - 20, fy + 4.4, 10.6), (fx + 17, fy + 4.4, 10.6)], .26); pipe('filtrate header', 'raff', [(fx - 20, fy + 6, 3), (fx + 19, fy + 6, 3)], .24); pipe('neutral slurry tie-in', 'slurry', [(fx - 20, fy + 3.2, 9.8), (fx - 19, fy + 3.2, 9.8), (fx - 19, fy + 4.4, 10.5)], .18)
    for k in range(3): x = fx - 13.6 + 14 * k; pipe('filter feed drop', 'slurry', [(x - 6.2, fy + 4.4, 10.6), (x - 6.2, fy - 3.4, 10.6), (x - 6.2, fy - 3.4, 8.8)], .2); pipe('filtrate drop', 'raff', [(x + 5.4, fy - 2, 5.4), (x + 5.4, fy + 6, 5.4), (x + 5.4, fy + 6, 3)], .16)
    racks()

# =====================================================================================
# 8. OTOMATİK KONTROL
# =====================================================================================
def seg_box(a, b, bx, m=1.3):
    n, x0, y0, x1, y1, z0, z1 = bx; lo, hi = (x0 + m, y0 + m, z0 + .5), (x1 - m, y1 - m, z1 - .3); t0, t1 = 0., 1.
    for k in range(3):
        d = b[k] - a[k]
        if abs(d) < 1e-6:
            if a[k] < lo[k] or a[k] > hi[k]: return 0
        else: u, v = sorted(((lo[k] - a[k]) / d, (hi[k] - a[k]) / d)); t0, t1 = max(t0, u), min(t1, v)
    return (t1 - t0) * (b - a).length if t1 > t0 else 0
def seg_dist(p1, q1, p2, q2):
    d1, d2, r = q1 - p1, q2 - p2, p1 - p2; a, e, f, c, b = d1.dot(d1), d2.dot(d2), d2.dot(r), d1.dot(r), d1.dot(d2); n = a * e - b * b
    s = min(1, max(0, (b * f - c * e) / n)) if n > 1e-9 else 0; t = (b * s + f) / e if e > 1e-9 else 0
    if t < 0: t, s = 0, min(1, max(0, -c / a)) if a > 1e-9 else 0
    elif t > 1: t, s = 1, min(1, max(0, (b - c) / a)) if a > 1e-9 else 0
    return (p1 + d1 * s - p2 - d2 * t).length
def check():
    bad = []; segs = lambda Q: list(zip(Q, Q[1:]))
    for n, r, Q in LINES:
        for bx in EQ:
            if n.startswith('CCD') and bx[0].startswith('CCD'): continue        # taşma oluğundan çıkış
            if sum(seg_box(a, b, bx) for a, b in segs(Q)) > 1.5 and not (bx[0] == 'filter building' and 'filt' in n or bx[0] == 'filter building' and 'neutral' in n): bad.append(f'hat-ekipman: {n} / {bx[0]}')
        for a, b in segs(Q):
            if any(near_road(p, 0) and p.z - r < CFG['road_clear'] for p in [a.lerp(b, k / 24) for k in range(25)]): bad.append(f'yol üstü alçak hat: {n} {tuple(round(v) for v in a)}'); break
    RB = [('köprü ' + n, *((k['a'], k['c'] - k['w'] / 2, k['b'], k['c'] + k['w'] / 2) if k['ax'] == 'x' else (k['c'] - k['w'] / 2, k['a'], k['c'] + k['w'] / 2, k['b'])), 0, 12) for n, k in RK.items()]
    RO = [('yol', *r, 0, 1) for r in RD]
    for a, b in list(itertools.combinations(EQ, 2)) + [(a, b) for a in EQ for b in RB + RO]:
        ox, oy = min(a[3], b[3]) - max(a[1], b[1]), min(a[4], b[4]) - max(a[2], b[2])
        if ox > .1 and oy > .1: bad.append(f'ayak izi: {a[0]} / {b[0]}  {ox:.1f} x {oy:.1f} m')
    for (n1, r1, A), (n2, r2, B) in itertools.combinations(LINES, 2):
        m = min(seg_dist(*s, *t) for s in segs(A) for t in segs(B))
        if m < (r1 + r2) * .97:
            E = min([seg_dist(p, p, *t) for p in (A[0], A[-1]) for t in segs(B)] + [seg_dist(p, p, *t) for p in (B[0], B[-1]) for t in segs(A)])
            if E > r1 + r2 + .3:
                w = min(((seg_dist(*s, *t), s) for s in segs(A) for t in segs(B)), key=lambda q: q[0])[1]; bad.append(f'hat-hat: {n1} / {n2}  {m:.2f} m {tuple(round(v, 1) for v in w[0])}')
    L = sum((b - a).length for _, _, Q in LINES for a, b in segs(Q)); print(f'KONTROL: {len(EQ)} ekipman, {len(LINES)} hat, {L:.0f} m boru, {len(RK)} köprü, {len(bad)} uyarı')
    for b in bad: print('  -', b)
    return bad

# =====================================================================================
# 9. ARAZİ, ARAÇ, İNSAN, IŞIK, KAMERA
# =====================================================================================
def terrain():
    b = Part('SITE_GRADE'); b.box(-13, 10, -.6, 376, 214, .6, 'gravel'); b.build('01_SITE'); n = 420; vs = []; q = lambda t, a: math.copysign(abs(t) ** 1.7, t) * a
    for j in range(n):
        y = -260 + 2300 * (j / (n - 1)) ** 1.7
        for i in range(n):
            x = q(2 * i / (n - 1) - 1, 1100); d = max(abs(x + 13) - 188, abs(y - 0) - 140, 0); k = min(1, d / 30); far = max(0, min(1, (y - 330) / 720)); side = max(0, min(1, (abs(x) - 240) / 500))
            vs.append((x, y, -.75 + k * (.4 * noise.noise((x * .14, y * .14, 0)) + .2 * noise.noise((x * .6, y * .6, 3))) + (far * 88 + side * 14) * max(0, .5 + .75 * noise.fractal((x * .0035 + 3, y * .0035, 1.7), .9, 2.1, 7)) * min(1, far * 1.7 + side)))
    p = Part('DESERT'); p.add(vs, [(j * n + i, j * n + i + 1, (j + 1) * n + i + 1, (j + 1) * n + i) for j in range(n - 1) for i in range(n - 1)], 'soil'); p.build('01_SITE')
    m = M['soil']; t = m.node_tree; L = t.links; o = next(k for k in t.nodes if k.type == 'OUTPUT_MATERIAL'); bs = t.nodes['Principled BSDF']; N = t.nodes.new       # uzaklık pusu
    cd, r, em, mx = N('ShaderNodeCameraData'), N('ShaderNodeMapRange'), N('ShaderNodeEmission'), N('ShaderNodeMixShader'); r.inputs[1].default_value = 420; r.inputs[2].default_value = 1850; r.inputs[4].default_value = .5 if arg('--time') == 'day' else .72; em.inputs[0].default_value = (.42, .55, .72, 1) if arg('--time') == 'day' else (.115, .09, .125, 1)
    if arg('--view') != 'plan': L.new(cd.outputs['View Distance'], r.inputs[0]); L.new(r.outputs[0], mx.inputs[0]); L.new(bs.outputs[0], mx.inputs[1]); L.new(em.outputs[0], mx.inputs[2]); L.new(mx.outputs[0], o.inputs[0])
    st = []
    for k in range(3):
        p = Part('STONE'); a = 10; vs = [(0, 0, 1)] + [(sin(i * pi / 7) * cos(j * 2 * pi / a), sin(i * pi / 7) * sin(j * 2 * pi / a), cos(i * pi / 7)) for i in range(1, 7) for j in range(a)] + [(0, 0, -1)]
        vs = [Vector(v) * (1 + .5 * noise.noise(Vector(v) * 1.3 + Vector((9 * k, 0, 0)))) for v in vs]; f = [(0, 1 + j, 1 + (j + 1) % a) for j in range(a)] + [(1 + i * a + j, 1 + (i + 1) * a + j, 1 + (i + 1) * a + (j + 1) % a, 1 + i * a + (j + 1) % a) for i in range(5) for j in range(a)] + [(61, 51 + (j + 1) % a, 51 + j) for j in range(a)]
        p.add(vs, f, 'soil'); st.append(p.build('01_SITE', (0, -900, -50)).data)
    for _ in range(6500):
        x, y = random.uniform(-460, 460), random.uniform(-230, 470)
        if (abs(x + 13) < 196 and abs(y) < 148) or abs(y + 26) < 8: continue
        s = random.random() ** 3 * 1.4 + .18; o = place(random.choice(st), 'STONE', '01_SITE', (x, y, -.75 + s * .3), random.uniform(0, 6)); o.scale = (s, s * random.uniform(.7, 1.3), s * random.uniform(.5, .9))
def traffic():
    V_ = '16_VEHICLES_PEOPLE'; copies(tanker(), V_, [(45, -36.4, .2, pi), (12, -86, .16, pi)]); copies(haul_truck(), V_, [(-120, 56, .16, 0), (-140, 20, .16, pi / 2), (112, -92.4, .46, 0), (134, -78.6, .15, -pi / 2)])
    copies(pickup(), V_, [(-60, -28, .16, 0), (90, -24, .16, pi), (68, 20, .15, pi / 2), (-28, 20, .15, -pi / 2), (20, 52, .16, pi), (-90, -82, .16, 0), (122, -47, .15, pi / 2), (126, -47, .15, -pi / 2), (148, -47, .15, pi / 2), (152, -47, .15, pi / 2), (156, -47, .15, -pi / 2)])
    for v in ('hivis', 'hivis2'):
        S = []
        while len(S) < 38:
            x, y = random.choice(((random.uniform(-96, -32), -32.6), (random.uniform(80, 142), random.uniform(-21, -15.6)), (random.uniform(-20, 48), -5), (random.uniform(78, 116), random.uniform(-78, -73.2)), (random.uniform(4, 46), 72), (random.uniform(80, 120), -31.5), (random.uniform(-20, 20), -52), (62, random.uniform(-70, 40)), (random.uniform(-130, -40), -13), (random.uniform(-14, 42), 14)))
            z = NOZ['LZ'][min(4, max(0, round((x + 14) / 14)))] + CFG['leach']['H'] + .7 if y == 14 else .15
            if not in_eq(Vector((x, y, 0)), .4) or y == 14: S.append((x, y, z, random.random() * 6))
        copies(person(v), V_, S)
def lighting(scene, plan):
    p = Part('LIGHT_POLE'); p.cyl(0, 0, 0, .3, .5, 'conc', n=14); p.cyl(0, 0, .5, .14, 14.5, 'steel', .08, 12); p.rod((0, 0, 15), (0, 1.5, 15.2), .06, 'steel', 8); p.box(0, 1.6, 15.05, .5, 1.0, .16, 'dark'); p.box(0, 1.6, 15.0, .36, .8, .05, 'lamp'); S = []
    for x in range(-122, 162, 28): S += [(x, -31.6, 0, (x, 0)), (x, -78.4, 0, (x, 0)), (x, 48.6, 0, (x, 0))]
    S += [(x, -89.6, 0, (x, -120)) for x in (-104, -40, 26, 92, 130)] + [(-131.8, y, 0, (0, y)) for y in (-60, 20)] + [(71.2, y, 0, (120, y)) for y in (-44, 20)] + [(157, y, 0, (100, y)) for y in (-60, 14)] + [(x, 71, 0, (x, 100)) for x in (-90, -48, 62, 92, 126)]
    S = [s for s in S if not in_eq(Vector((s[0], s[1], 0)), .5) and not near_road(Vector((s[0], s[1], 0)), .2)]; copies(p, '17_LIGHTS_CAMERA', [(x, y, z, math.atan2(t[1] - y, t[0] - x) - pi / 2) for x, y, z, t in S])
    def lamp(kind, loc, e, tgt=None, **k):
        l = bpy.data.lights.new(kind, kind); l.energy = e; l.color = (1, .78, .52); [setattr(l, a, b) for a, b in k.items()]; o = bpy.data.objects.new(kind, l); o.location = loc; C['17_LIGHTS_CAMERA'].objects.link(o)
        if tgt: o.rotation_euler = (Vector(tgt) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    day = arg('--time') == 'day'
    if not plan and not day:
        for x, y, z, t in S: d = (Vector((*t, 0)) - Vector((x, y, 0))).normalized(); lamp('SPOT', (x + d.x * 1.6, y + d.y * 1.6, 14.8), 13500, (x + d.x * 9, y + d.y * 9, 0), spot_size=2.5, spot_blend=.7, shadow_soft_size=.35)
        for x, y, z, tx, ty, e in LAMPS: lamp('SPOT', (x, y, z), e, (x + .01, y, 0), spot_size=2.5, spot_blend=.7, shadow_soft_size=.3)
        for x, y in NOZ['EW']: [lamp('AREA', (x + k, y - 3, 11.2), 9000, (x + k, y - 3, 0), size=12) for k in (-22, 0, 22)]
        for x, y, w in ((NOZ['F'][0], NOZ['F'][1], 13), (-112, 86, 14), (136, -63, 0)): [lamp('AREA', (x + k, y - 3, 11.4 if w else 8), 7500, (x + k, y - 3, 0), size=9) for k in ((-w, 0, w) if w else (0,))]
        for i, x in enumerate(NOZ['LX']): [lamp('POINT', (x + 3.4, y - 2.6, NOZ['LZ'][i] + 19), 1500, shadow_soft_size=.25) for y in NOZ['LY']]
        for x, y in NOZ['CCD']: lamp('POINT', (x, y - 2, 16), 3000, shadow_soft_size=.25)
        for x, y, z, e in ((78, 74, 18, 3000), (66, 78, 26, 2500), (92, 76, 26, 2500), (104, 74, 13, 2500), (25, 84, 15, 3500), (10, 72, 14, 3200), (40, 72, 14, 3200), (-22, 68, 14, 3500), (-70, 74, 13, 3500), (119, 80, 20, 2500), (141, 68, 14, 2500)): lamp('POINT', (x, y, z), e, shadow_soft_size=.25)
    elif plan: lamp('SUN', (0, 0, 200), 3.4, (60, 90, 0), angle=.02)
    else:
        lamp('SUN', (-170, -210, 190), 5.6, (0, 0, 0), angle=.012); bpy.data.lights['SUN'].color = (1, .93, .83)
        for x, y in NOZ['EW'] + [NOZ['F']]: [lamp('AREA', (x + k, y - 3, 11), 9000, (x + k, y - 3, 0), size=12) for k in (-14, 14)]
    w = bpy.data.worlds.new('SKY'); scene.world = w; w.use_nodes = True; t = w.node_tree; bg = t.nodes['Background']; L = t.links; tc, sp, rp = [t.nodes.new(k) for k in ('ShaderNodeTexCoord', 'ShaderNodeSeparateXYZ', 'ShaderNodeValToRGB')]
    L.new(tc.outputs['Generated'], sp.inputs[0]); L.new(sp.outputs[2], rp.inputs[0]); L.new(rp.outputs[0], bg.inputs[0]); e = rp.color_ramp.elements; e[0].position = 0; e[0].color = (.70, .27, .10, 1); e[1].position = .6; e[1].color = (.02, .04, .12, 1)
    sky = ((.07, (.52, .24, .17, 1)), (.16, (.26, .17, .24, 1)), (.30, (.07, .11, .26, 1)))
    if day and not plan: e[0].color = (.62, .76, .92, 1); e[1].color = (.10, .24, .52, 1); sky = ((.10, (.42, .62, .88, 1)), (.30, (.17, .37, .72, 1)))
    for a, c in sky: e.new(a).color = c
    bg.inputs[1].default_value = .75 if day and not plan else 1.15
def camera(scene, plan):
    c = bpy.data.cameras.new('CAMERA'); o = bpy.data.objects.new('CAMERA', c); C['17_LIGHTS_CAMERA'].objects.link(o); scene.camera = o; c.clip_end = 6000
    if plan: c.type = 'ORTHO'; c.ortho_scale = 466; o.location = (-14, -9, 700)
    else:
        ex, ey, dist, lens, sx, sy, tx, ty = eval(arg('--cam', '(.34,.27,291,28,-.074,-.041,8,12)')); t = Vector((tx, ty, 7)); d = Vector((ex, -1, ey)).normalized() * dist; o.location = t + d; o.rotation_euler = (-d).to_track_quat('-Z', 'Y').to_euler(); c.lens = lens; c.shift_x = sx; c.shift_y = sy
    r = scene.render; r.engine = 'CYCLES'; k = scene.cycles; k.samples = int(arg('--samples', 128)); k.use_denoising = True; k.max_bounces = 5; k.sample_clamp_indirect = 4; k.sample_clamp_direct = 20; k.adaptive_threshold = .025; f = float(arg('--scale', 1)); r.resolution_x, r.resolution_y = int(2400 * f), int(1300 * f)
    if arg('--box'): x0, y0, x1, y1 = eval(arg('--box')); r.use_border = True; r.border_min_x, r.border_max_x, r.border_min_y, r.border_max_y = x0 / 2400, x1 / 2400, 1 - y1 / 1300, 1 - y0 / 1300
    scene.view_settings.view_transform = 'AgX'; scene.view_settings.look = 'AgX - Medium High Contrast'; scene.view_settings.exposure = .35 if plan else .3 if arg('--time') == 'day' else .95

def main():
    scene = reset(); materials(); plan = arg('--view') == 'plan'
    roads(); layout(); piping(); bad = check()
    if '--check' in ARGV: return bad
    terrain(); traffic(); lighting(scene, plan); camera(scene, plan); print('NESNE:', len(bpy.data.objects))
    if arg('--save'): bpy.ops.wm.save_as_mainfile(filepath=bpy.path.abspath(arg('--save')))
    if arg('--render'): scene.render.filepath = arg('--render'); bpy.ops.render.render(write_still=True); print('RENDER TAMAM')
if __name__ == '__main__':
    main()
