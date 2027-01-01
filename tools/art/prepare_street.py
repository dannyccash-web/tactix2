"""Turns Danny's art for Campaign level 2 into game-ready files.   python3 prepare_street.py <art folder> <repo folder>
The art folder is his "Tactix Visual Assets" (weapons, backgrounds, portraits, sprites, textures, props, each with a "Campaign Level 2" folder);
beside it, airship_idling.mp3 and mine_explosion.mp3. Outlines and measurements go to src/streetshapes.js."""
import cv2, numpy as np, sys, json, subprocess, os
A, ROOT = sys.argv[1], sys.argv[2]; OUT = ROOT + '/assets'
P = lambda kind, n: f'{A}/{kind}/Campaign Level 2/campaign_level_2_{n}.png'
def rd(kind, n): im = cv2.imread(P(kind, n), -1); assert im is not None, n; return im
def w(n, im, q=84): cv2.imwrite(f'{OUT}/{n}.webp', np.clip(im, 0, 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, q])
def ss(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
GREY = np.array([.114, .587, .299], np.float32); rng = np.random.default_rng(8)
def tile(t, x=True, y=True, edge=.70): # seamless: fade each border into the same texture shifted by half
    for ax, on in ((1, x), (0, y)):
        if not on: continue
        n = t.shape[ax]; s = np.roll(t, n // 2, ax); d = np.abs(np.arange(n) - n / 2 + .5) / (n / 2); k = ss(edge, .97, d); k = k[None, :, None] if ax else k[:, None, None]; t = t * (1 - k) + s * k
    return t
def even(t, s=60): l = cv2.GaussianBlur(t, (0, 0), s, borderType=cv2.BORDER_REFLECT_101); return t - (l - l.mean((0, 1))) * .75
def normal(l, nm): dx = (np.roll(l, -1, 1) - np.roll(l, 1, 1)) / 255 * nm; dy = (np.roll(l, -1, 0) - np.roll(l, 1, 0)) / 255 * nm; v = np.dstack([np.ones_like(l), dy, -dx]); return v / np.linalg.norm(v, axis=2, keepdims=True) * 127.5 + 127.5
def finish(n, t, size=512, nm=2.4):
    c = cv2.resize(t, (size, size), interpolation=cv2.INTER_LANCZOS4); b = cv2.GaussianBlur(c, (0, 0), 2.2); c = c + (c - b) * .45; w('tx_s_' + n, c)
    if nm: w('nm_s_' + n, normal(cv2.GaussianBlur(np.clip(c, 0, 255).astype(np.uint8), (0, 0), 1.4).astype(np.float32) @ GREY, nm), 80)
# ---- materials
at = rd('textures', 'materials')[..., :3].astype(np.float32); E = [(4, 310), (317, 623), (631, 937), (943, 1249)]
for n, r, c, o in (('alley', 0, 0, dict(edge=.86)), ('block', 0, 1, dict(edge=.9)), ('teal', 0, 2, {}), ('packed', 0, 3, {}), ('cob', 1, 0, dict(edge=.86)), ('pave', 1, 1, dict(edge=.94)), ('paper', 2, 0, {}), ('wood', 2, 1, dict(edge=.9)), ('bare', 2, 2, {}), ('ceil', 2, 3, dict(edge=.9)), ('shut', 3, 0, dict(edge=.9)), ('beam', 3, 1, dict(edge=.9)), ('tarp', 3, 2, {}), ('pallet', 3, 3, dict(edge=.95))):
    t = at[E[r][0]:E[r][1], E[c][0]:E[c][1]]; finish(n, tile(even(t), **o), 1024 if n in ('pave', 'cob') else 512)
at = rd('textures', 'airship_parts')[..., :3].astype(np.float32); X = [(4, 440), (447, 883), (890, 1326), (1333, 1770)]; Y = [(4, 440), (447, 883)]
for i, n in enumerate(('hull', 'hull2', 'ramp', 'deck', 'bay', 'hatch', 'jet', 'fan')): t = at[Y[i // 4][0]:Y[i // 4][1], X[i % 4][0]:X[i % 4][1]]; finish('ship_' + n, tile(even(t), edge=.9) if n in ('hull', 'hull2', 'deck') else t, 512, 2 if n in ('hull', 'hull2', 'ramp', 'deck') else 0)
# ---- sheets: colours carried out past every edge so nothing of the background shows at a seam
def spread(c, k): _, l = cv2.distanceTransformWithLabels(1 - k, cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL); ids = np.zeros(l.max() + 1, np.int64); yy, xx = np.nonzero(k); ids[l[yy, xx]] = yy * k.shape[1] + xx; return np.where(k[..., None] > 0, c, c.reshape(-1, 3)[ids[l]])
def sheet(n, s, up=2, hole=None, alpha=False):
    a = s[..., 3]; k = cv2.erode((a > 235).astype(np.uint8), np.ones((3, 3), np.uint8))
    if hole is not None: k &= cv2.erode(hole, np.ones((3, 3), np.uint8))
    c = spread(s[..., :3].astype(np.float32), k); m = c.copy(); c = cv2.resize(c, None, fx=up, fy=up, interpolation=cv2.INTER_LANCZOS4); b = cv2.GaussianBlur(c, (0, 0), 2); c = c + (c - b) * .6
    if alpha: c = np.dstack([np.clip(c, 0, 255), cv2.resize(np.where(a > 128, 255, 0).astype(np.float32), None, fx=up, fy=up, interpolation=cv2.INTER_LINEAR)])
    w('tx_s_' + n, c, 82); w('nm_s_' + n, normal(cv2.GaussianBlur(m, (0, 0), .8) @ GREY, 2), 78)
solid = lambda s: (s[..., 3] > 128).astype(np.uint8)
def clean(m, small):
    for v in (1, 0):
        n, l, s, _ = cv2.connectedComponentsWithStats((m == v).astype(np.uint8), connectivity=4)
        for i in range(1, n):
            if s[i][4] < small: m[l == i] = 1 - v
    return m
def outline(m, eps=1.3, small=60): # [[outer, hole, hole ...] ...], each a flat list of x, y in sheet pixels
    m = cv2.copyMakeBorder(clean(m.copy(), small), 1, 1, 1, 1, cv2.BORDER_CONSTANT); cs, hi = cv2.findContours(m, cv2.RETR_CCOMP, cv2.CHAIN_APPROX_NONE); out = []
    if hi is None: return out
    f = lambda c: [int(v) - 1 for v in cv2.approxPolyDP(c, eps, True).ravel()]
    for i, c in enumerate(cs):
        if hi[0][i][3] >= 0 or cv2.contourArea(c) < small: continue
        g = [f(c)]; j = hi[0][i][2]
        while j >= 0:
            if cv2.contourArea(cs[j]) > 25: g.append(f(cs[j]))
            j = hi[0][j][0]
        if len(g[0]) >= 6: out.append([p for p in g if len(p) >= 6])
    return out
S = {}
# ---- walls: openings are painted black; they become holes. Window bars are kept apart, so they can be thin.
F = rd('textures', 'building_fronts'); body = solid(F); black = ((F[..., :3].max(2) < 16) & (body > 0)).astype(np.uint8); black = clean(cv2.morphologyEx(black, cv2.MORPH_CLOSE, np.ones((3, 3), np.uint8)), 260); body &= 1 - black; sheet('fronts', F, 2, body)
WALLS = {'open1': (66, 790, 12, 497, [(67, 66, 789, 79, .14), (67, 289, 789, 303, .12), (133, 246, 224, 256, .13), (267, 246, 358, 256, .13), (67, 306, 100, 496, .07), (755, 306, 789, 496, .07)]),
  'open2': (876, 1599, 12, 496, [(877, 66, 1597, 79, .14), (877, 289, 1597, 303, .12), (943, 246, 1033, 256, .13), (1077, 246, 1167, 256, .13), (877, 306, 911, 495, .07), (1565, 306, 1597, 495, .07)]),
  'shop': (66, 797, 628, 916, [(67, 668, 796, 686, .16), (67, 690, 112, 915, .08), (750, 690, 796, 915, .08), (316, 716, 350, 915, .08), (512, 716, 546, 915, .08)]),
  'side': (866, 1603, 519, 916, [(867, 560, 1602, 577, .14), (1024, 668, 1118, 678, .12), (1370, 668, 1462, 678, .12), (944, 612, 960, 915, .13), (1551, 542, 1566, 915, .13)])}
E9 = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (17, 17))
for n, (x0, x1, y0, gy, rel) in WALLS.items():
    m = np.zeros_like(body); m[y0:gy + 1, x0:x1] = body[y0:gy + 1, x0:x1]; m[gy - 8:gy + 1, x0 + 1:x1 - 1] = (m[gy - 10:gy - 8, x0 + 1:x1 - 1].max(0) > 0); m = clean(m, 200)
    thick = cv2.dilate(cv2.morphologyEx(m, cv2.MORPH_OPEN, E9), np.ones((3, 3), np.uint8)) & m; thin = clean(m & (1 - thick), 40); R = []
    for a, b, c, d, t in rel:
        long = c - a > d - b; k = max(1, round((c - a if long else d - b) / 28)); run = None
        for i in range(k + 1):
            q = (a + (c - a) * i // k, b, a + (c - a) * (i + 1) // k, d) if long else (a, b + (d - b) * i // k, c, b + (d - b) * (i + 1) // k)
            if i < k and thick[q[1]:q[3], q[0]:q[2]].mean() > .93: run = [run[0], run[1], q[2], q[3]] if run else list(q)
            elif run: R.append([*map(int, run), t]); run = None
    # what can be seen and shot through: the solid stretches of 60 upright strips, as heights in pixels above the ground
    strips = []; 
    for i in range(60):
        col = thick[:gy + 1, x0 + (x1 - x0) * i // 60: x0 + (x1 - x0) * (i + 1) // 60].mean(1)[::-1] > .5; r = []; on = False
        for h, v in enumerate(list(col) + [False]):
            if v != on: r.append(h); on = v
        strips.append([r[j + k] for j in range(0, len(r) - 1, 2) if r[j + 1] - r[j] > 5 for k in (0, 1)])
    S[n] = {'x': [x0, x1], 'y': gy, 'rel': R, 'thick': outline(thick, 1.5, 300), 'thin': outline(thin, 1.2, 40), 'strips': strips}; print(n, sum(len(p) // 2 for g in S[n]['thick'] for p in g))
# ---- props and the van
G = rd('props', 'street_props'); sheet('props', G, 2); m = solid(G); box = lambda x0, y0, x1, y1: (lambda q: (q.__setitem__((slice(y0, y1), slice(x0, x1)), m[y0:y1, x0:x1]), outline(cv2.morphologyEx(q, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8)), 1.3, 120))[1])(np.zeros_like(m))
S['alleyF'] = box(20, 8, 455, 264); S['alleyB'] = box(680, 8, 1124, 264); S['carF'] = box(16, 292, 456, 472); S['carB'] = box(674, 292, 1127, 472)
V = rd('props', 'wrecked_delivery_van'); sheet('van', V, 1.5, alpha=True); mv = solid(V)
def profile(b, axis):
    x0, y0, x1, y1 = b; q = cv2.morphologyEx(mv[y0:y1, x0:x1], cv2.MORPH_CLOSE, np.ones((9, 9), np.uint8)); q = q if axis == 0 else q.T; r = []
    for i in range(0, q.shape[0], 6):
        j = np.nonzero(q[i])[0]; o = (y0, x0)[axis]; p = (x0, y0)[axis]
        if len(j): r.append([i + o, int(j[0]) + p, int(j[-1]) + p])
    return r
S['vanP'] = {'side': profile((13, 116, 754, 472), 0), 'top': profile((13, 116, 754, 472), 1)}
# ---- the airship: the engine pod in front of the hull is painted out of the side view, since it's a part of its own
Z = rd('props', 'airship_sheet'); q = Z[84:232].copy()
for u in range(160, 263): src = 264 + int((u - 160) * .76); k = Z[84:232, src]; Z[96:206, u] = np.where(k[12:122, 3:] > 200, k[12:122], Z[96:206, u])
Z[96:206, 158:266, :3] = np.where(Z[96:206, 158:266, 3:] > 0, cv2.GaussianBlur(Z[96:206, 158:266, :3], (0, 0), .6), Z[96:206, 158:266, :3]); POD = rd('props', 'airship_sheet')[50:206, 160:266]
sheet('ship', Z, 2); c = spread(POD[..., :3].astype(np.float32), cv2.erode((POD[..., 3] > 235).astype(np.uint8), np.ones((3, 3), np.uint8))); w('tx_s_pod', cv2.resize(c, None, fx=3, fy=3, interpolation=cv2.INTER_LANCZOS4), 86)
# ---- mines: the picture for menus, the disc for the level, and the hands that hold and throw them
def bleed(im):
    c = im[..., :3]; a = im[..., 3] / 255; k = (a > .55).astype(np.float32); acc = c * k[..., None]; o = acc.copy(); got = k.copy()
    for s in (1.5, 4, 10): b = cv2.GaussianBlur(acc, (0, 0), s); q = cv2.GaussianBlur(k, (0, 0), s); f = (got == 0) & (q > 1e-3); o[f] = (b / np.maximum(q, 1e-4)[..., None])[f]; got[f] = 1
    return np.dstack([o, im[..., 3]])
def premul(im, fn): p = im.astype(np.float32).copy(); p[..., :3] *= p[..., 3:] / 255; p = fn(p); a = np.clip(p[..., 3:], 1, 255); p[..., :3] = np.clip(p[..., :3] * 255 / a, 0, 255); p[..., 3] = np.clip(p[..., 3], 0, 255); return p
sized = lambda c, W, H: premul(c, lambda p: cv2.resize(p, (W, H), interpolation=cv2.INTER_AREA if W < c.shape[1] else cv2.INTER_CUBIC))
def only(im): im = im.astype(np.float32); im[..., 3] = np.where(im[..., 3] < 24, 0, im[..., 3]); n, l, st, _ = cv2.connectedComponentsWithStats((im[..., 3] > 0).astype(np.uint8)); im[..., 3] *= l == 1 + np.argmax(st[1:, 4]); return im, st[1 + np.argmax(st[1:, 4])]
d, (x, y, W, H, _) = only(rd('props', 'energy_disc')); d = d[y:y + H, x:x + W]; w('item_mine', bleed(sized(d, 900, round(900 * H / W))), 88)
def unit_tile(q): # the little picture on the squad screen, on the same dark ground as the others
    WW, HH = 688, 312; g = np.dstack([np.full((HH, WW), v, np.float32) for v in (46, 40, 34)]) * (.55 + .6 * np.exp(-((np.mgrid[:HH, :WW][1] - WW * .42) / 230) ** 2 - ((np.mgrid[:HH, :WW][0] - HH * .35) / 190) ** 2))[..., None]; a = q[..., 3:] / 255; return np.clip(q[..., :3] * 1.1 + 4, 0, 255) * a + g * (1 - a)
q = np.zeros((312, 688, 4), np.float32); t = sized(d, 330, round(330 * H / W)); q[30:30 + t.shape[0], 170:500] = t; w('unit_mine', unit_tile(q), 90)
v = rd('props', 'energy_disc_views'); w('tx_s_mine', bleed(sized(v[17:697, 60:740], 512, 512)), 88)
for t, T in (('azure', 'azure'), ('verm', 'vermillion')):
    for a, b in (('hold', 'mine'), ('release', 'throw')): im, _ = only(rd('weapons', f'{T}_energy_disc_{a}')); im = cv2.copyMakeBorder(im, 0, 941 - im.shape[0], 0, 0, cv2.BORDER_REPLICATE); w(f'weapon_{t}_{b}', bleed(im), 88)
# ---- sprites. Every soldier stands 557 pixels down his 768 x 576 cell, as tall as in his own sheet.
CW, CH, FEET = 768, 576, 557
def place(c, tall, flip=False): # c: one cut-out figure. His feet, not his arms, go in the middle.
    k = tall / c.shape[0]; c = sized(c, max(1, round(c.shape[1] * k)), round(tall)); foot = np.nonzero(c[int(c.shape[0] * .93):, :, 3].max(0) > 120)[0]; mid = (foot[0] + foot[-1]) / 2; o = np.zeros((CH, CW, 4), np.float32); x = round(CW / 2 - mid); y = FEET - c.shape[0]; o[y:y + c.shape[0], x:x + c.shape[1]] = c; return o
sharp = lambda o: np.dstack([np.clip(o[..., :3] * 1.5 - cv2.GaussianBlur(o[..., :3], (0, 0), 1.3) * .5, 0, 255), o[..., 3]])
S['hand'] = {}
for t, T, l in (('azure', 'azure', ('infantry', 'sniper', 'elite')), ('verm', 'vermillion', ('infantry', 'sniper', 'grenadier'))):
    s = rd('sprites', f'{T}_energy_disc_sprites').astype(np.float32); s[..., 3] = np.where(s[..., 3] < 24, 0, s[..., 3]); n, lab, st, _ = cv2.connectedComponentsWithStats((s[..., 3] > 0).astype(np.uint8)); big = sorted([i for i in range(1, n) if st[i, 4] > 9000], key=lambda i: (round(st[i, 1] / 360), st[i, 0])); assert len(big) == 12; cells = []
    for j, i in enumerate(big):
        x, y, W, H, _ = st[i]; c = s[y:y + H, x:x + W].copy(); c[..., 3] *= lab[y:y + H, x:x + W] == i; own = cv2.imread(f'{OUT}/spr_{t}_{l[j // 4]}.webp', -1)[:CH, :CW, 3] > 120; rows = np.nonzero(own.any(1))[0]; f = place(c, rows[-1] - rows[0] + 1); cells.append(f)
        glow = (f[..., 3] > 200) & ((f[..., 0] - f[..., 2] > 70) if t == 'azure' else (f[..., 2] - f[..., 0] > 90) & (f[..., 1] > 130)); glow[:200] = 0; yy, xx = np.nonzero(glow); S['hand'].setdefault(f'{t}_{l[j // 4]}', []).append([int(np.median(xx)), int(np.median(yy))]) # where the mine is
    w(f'spr_{t}_throw', sharp(bleed(np.vstack([np.hstack(cells[i:i + 4]) for i in (0, 4, 8)]))), 86)
print(S['hand'])
yy, xx = np.mgrid[:CH, :CW].astype(np.float32); K = CW / 512
def front_run(c, side): hip, cx = 182 * K, 256 * K; k = ss(-9 * K, 9 * K, (xx - cx) * side); t = np.maximum(yy - hip, 0); return premul(c, lambda p: cv2.remap(p, xx, np.where(yy > hip, hip + t * (1 + k * .19), yy).astype(np.float32), cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT))
s = rd('sprites', 'crate_carrier_sheet').astype(np.float32); s[..., 3] = np.where(s[..., 3] < 24, 0, s[..., 3]); cell = [s[r * 384:(r + 1) * 384, c * 512:(c + 1) * 512] for r in (0, 1) for c in range(4)]; f = []
for c in cell: # the same scale for all, set by the standing one; run frames keep their place in the cell
    rows = np.nonzero((cell[0][..., 3] > 120).any(1))[0]; k = 539 / (rows[-1] - rows[0] + 1); foot = np.nonzero((c[..., 3] > 120).any(1))[0][-1]; M = np.float32([[k, 0, CW / 2 - 256 * k], [0, k, FEET - foot * k]]); f.append(premul(c, lambda p: cv2.warpAffine(p, M, (CW, CH), flags=cv2.INTER_CUBIC)))
o = [f[0], f[0], f[2], f[3], f[4], f[5], f[6], f[7], front_run(f[0], -1), front_run(f[0], 1), f[1], np.zeros((CH, CW, 4), np.float32)]; w('spr_azure_carrier', sharp(bleed(np.vstack([np.hstack(o[i:i + 4]) for i in (0, 4, 8)]))), 86)
r, (x, y, W, H, _) = only(rd('portraits', 'crate_carrier')); c = r[y:y + H, x:x + W]; q = cv2.copyMakeBorder(c, 60, 0, 300, 300, cv2.BORDER_CONSTANT, value=(0, 0, 0, 0)); Q = round(H * .34); hx = 300 + 445 - x + 0; w('por_azure_carrier', bleed(sized(q[10:10 + Q, hx - Q // 2 - 60:hx - Q // 2 - 60 + Q], 420, 420)), 88)
w('board_level2', cv2.resize(rd('backgrounds', 'landing_square')[..., :3], (1254, 706), interpolation=cv2.INTER_AREA), 84)
# ---- sounds: the airship's engines made into a loop without a seam, and the mine going off
SR = 44100; raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', os.path.join(A, '..', 'airship_idling.mp3'), '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-'], capture_output=True, check=True).stdout; a = np.frombuffer(raw, np.float32).reshape(-1, 2).copy(); on = np.nonzero(np.abs(a).max(1) > .01)[0]; a = a[on[0]:on[-1]]; n = int(1.5 * SR); k = np.linspace(0, 1, n)[:, None]; body_ = a[n:].copy(); body_[-n:] = a[-n:] * np.sqrt(1 - k) + a[:n] * np.sqrt(k)
L = 14 * SR; 
if len(body_) > 2 * L: b = body_[:L + n].copy(); b[:n] = b[:n] * np.sqrt(k) + body_[L:L + n] * np.sqrt(1 - k); body_ = b[:L]
pad = 2205; loop = np.vstack([body_[-pad:], body_, body_[:pad]]); print('engine loop', len(body_) / SR, 's, rms', float(np.sqrt((loop ** 2).mean()))); subprocess.run(['ffmpeg', '-y', '-v', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', '-b:a', '128k', f'{OUT}/snd_airship.mp3'], input=loop.astype(np.float32).tobytes(), check=True)
subprocess.run(['ffmpeg', '-y', '-v', 'error', '-i', os.path.join(A, '..', 'mine_explosion.mp3'), '-b:a', '160k', f'{OUT}/snd_mine.mp3'], check=True)
open(ROOT + '/src/streetshapes.js', 'w').write("// Made by tools/art/prepare_street.py from Danny's sheets. Do not edit by hand. All positions are in sheet pixels.\nexport default " + json.dumps(S, separators=(',', ':')) + ';\n'); print('ok')
