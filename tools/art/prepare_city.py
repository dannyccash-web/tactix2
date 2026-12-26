"""Turns Danny's bombed-out city art into game-ready textures and outlines.   python3 prepare_city.py <art folder> <repo folder>
The art folder holds his files as: atlas.png (16 materials), fronts.png (three building fronts), sedan.png and frame.png (five views each),
props.png (barricade, barrier, sandbags, package) and ledge.png (the painted view used on the Campaign tile).
Outlines go to src/cityshapes.js: walls, windows and car frames are cut out along them, so the holes are real holes."""
import cv2, numpy as np, sys, json
A, ROOT = sys.argv[1] + '/', sys.argv[2]; OUT = ROOT + '/assets'
rng = np.random.default_rng(5)
def w(n, im, q=84): cv2.imwrite(f'{OUT}/{n}.webp', np.clip(im, 0, 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, q])
def ss(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def tile(t, x=True, y=True, edge=.70):
    """seamless: fade each border into the same texture shifted by half"""
    for ax, on in ((1, x), (0, y)):
        if not on: continue
        n = t.shape[ax]; s = np.roll(t, n // 2, ax); d = np.abs(np.arange(n) - n / 2 + .5) / (n / 2); k = ss(edge, .97, d); k = k[None, :, None] if ax else k[:, None, None]; t = t * (1 - k) + s * k
    return t
def even(t, s=60): l = cv2.GaussianBlur(t, (0, 0), s, borderType=cv2.BORDER_REFLECT_101); return t - (l - l.mean((0, 1))) * .75
def normal(l, nm): dx = (np.roll(l, -1, 1) - np.roll(l, 1, 1)) / 255 * nm; dy = (np.roll(l, -1, 0) - np.roll(l, 1, 0)) / 255 * nm; v = np.dstack([np.ones_like(l), dy, -dx]); return v / np.linalg.norm(v, axis=2, keepdims=True) * 127.5 + 127.5
GREY = np.array([.114, .587, .299], np.float32)
def finish(n, t, size=512, nm=2.4):
    W, H = size if isinstance(size, tuple) else (size, size); c = cv2.resize(t, (W, H), interpolation=cv2.INTER_LANCZOS4); b = cv2.GaussianBlur(c, (0, 0), 2.2); c = c + (c - b) * .45; w('tx_c_' + n, c)
    if nm: w('nm_c_' + n, normal(cv2.GaussianBlur(np.clip(c, 0, 255).astype(np.uint8), (0, 0), 1.4).astype(np.float32) @ GREY, nm), 80)
at = cv2.imread(A + 'atlas.png').astype(np.float32); X = [(4, 310), (317, 623), (630, 937), (943, 1249)]; Y = [(4, 309), (316, 623), (630, 936), (943, 1249)]
cell = lambda r, c: at[Y[r][0]:Y[r][1], X[c][0]:X[c][1]]
for n, r, c, o in (('brick', 0, 0, dict(edge=.86)), ('plaster', 0, 1, dict(edge=.8)), ('ochre', 0, 2, {}), ('conc', 0, 3, {}), ('walk', 1, 1, dict(edge=.9)), ('peel', 2, 0, dict(edge=.8)), ('char', 2, 3, {}), ('sheet', 3, 0, dict(edge=.88)), ('rust', 3, 1, {}), ('plank', 3, 2, dict(edge=.88)), ('roof', 3, 3, {})): finish(n, tile(even(cell(r, c)), **o))
for n, r, c, s in (('asphalt', 1, 0, 1024), ('rubble', 1, 2, 1024), ('bricks', 1, 3, 1024)): finish(n, tile(even(cell(r, c)), edge=.62), s, 2.8)
t = cell(2, 1); finish('tile', tile(t[59:261, 23:299], edge=.94), (512, 384), 2.4) # four tiles by three
# ---- sheets: colours carried out past every edge so nothing white shows at a seam
def spread(c, k): _, l = cv2.distanceTransformWithLabels(1 - k, cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL); ids = np.zeros(l.max() + 1, np.int64); yy, xx = np.nonzero(k); ids[l[yy, xx]] = yy * k.shape[1] + xx; return np.where(k[..., None] > 0, c, c.reshape(-1, 3)[ids[l]])
def sheet(n, src, up=2, hole=None, alpha=False):
    s = cv2.imread(A + src, -1); a = s[..., 3]; k = (a > 235).astype(np.uint8); k = cv2.erode(k, np.ones((3, 3), np.uint8))
    if hole is not None: k &= cv2.erode(hole, np.ones((3, 3), np.uint8))
    c = spread(s[..., :3].astype(np.float32), k); m = c.copy(); c = cv2.resize(c, None, fx=up, fy=up, interpolation=cv2.INTER_LANCZOS4); b = cv2.GaussianBlur(c, (0, 0), 2); c = c + (c - b) * .6
    if alpha: c = np.dstack([np.clip(c, 0, 255), cv2.resize(np.where(a > 128, 255, 0).astype(np.float32), None, fx=up, fy=up, interpolation=cv2.INTER_LINEAR)])
    w('tx_c_' + n, c, 82); w('nm_c_' + n, normal(cv2.GaussianBlur(m, (0, 0), .8) @ GREY, 2), 78)
def solid(src): m = (cv2.imread(A + src, -1)[..., 3] > 128).astype(np.uint8); return m
def clean(m, small): # drop crumbs and pinholes
    for v in (1, 0):
        n, l, s, _ = cv2.connectedComponentsWithStats((m == v).astype(np.uint8), connectivity=4)
        for i in range(1, n):
            if s[i][4] < small: m[l == i] = 1 - v
    return m
def outline(m, eps=1.3, small=60):
    """[[outer, hole, hole ...] ...], each a flat list of x, y in sheet pixels"""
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
# ---- building fronts: window and door openings are painted black; they become holes. Thin bars are kept apart from the walls, so they can be thin.
F = cv2.imread(A + 'fronts.png', -1); body = solid('fronts.png'); black = ((F[..., :3].max(2) < 16) & (body > 0)).astype(np.uint8); black = clean(cv2.morphologyEx(black, cv2.MORPH_CLOSE, np.ones((3, 3), np.uint8)), 260); body = body & (1 - black)
sheet('fronts', 'fronts.png', 2, body)
E9 = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (21, 21)); BOX = {'a': (27, 583), 'b': (607, 1160), 'c': (1182, 1749)}; GROUND = 872
RELIEF = {'a': [(28, 603, 580, 620, .14), (90, 811, 374, 824, .12), (28, 824, 90, 871, .07), (375, 824, 428, 871, .07), (522, 824, 580, 871, .07), (29, 548, 62, 602, .06), (552, 524, 580, 602, .06)],
  'b': [(608, 361, 1158, 382, .16), (608, 598, 1158, 617, .14), (656, 547, 741, 558, .13), (779, 547, 864, 558, .13), (903, 547, 988, 558, .13), (1029, 547, 1114, 558, .13), (608, 822, 672, 871, .07), (776, 822, 1158, 871, .07), (1130, 278, 1157, 360, .06), (609, 312, 645, 360, .06)],
  'c': [(1183, 101, 1748, 118, .16), (1183, 352, 1748, 369, .14), (1183, 594, 1748, 608, .14), (1235, 303, 1335, 314, .13), (1406, 303, 1504, 314, .13), (1580, 303, 1686, 314, .13), (1236, 541, 1336, 552, .13), (1405, 541, 1506, 552, .13), (1583, 541, 1685, 552, .13), (1231, 807, 1342, 819, .13), (1573, 807, 1685, 819, .13), (1374, 608, 1538, 630, .3), (1183, 119, 1216, 871, .07), (1714, 119, 1748, 871, .07), (1217, 856, 1380, 871, .07), (1535, 856, 1713, 871, .07)]}
def jag(x0, y0, x1, y1, amp, step=7): # a broken edge from one point to another
    n = max(2, int(abs(x1 - x0) / step)); xs = np.linspace(x0, x1, n); ys = np.linspace(y0, y1, n) + np.cumsum(rng.normal(0, amp * .45, n)) * .5 + rng.normal(0, amp * .4, n); ys[0], ys[-1] = y0, y1; p = []
    for i in range(n): p += [(xs[i], ys[i])] + ([(xs[i + 1], ys[i])] if i < n - 1 and rng.random() < .55 else []) # some of it breaks along the bricks
    return p
def front(name, box, cut=None, holes=()):
    x0, x1 = BOX[box]; m = np.zeros_like(body); m[:GROUND + 1, x0:x1] = body[:GROUND + 1, x0:x1]; m[GROUND - 14:GROUND + 1, x0 + 1:x1 - 1] |= (m[GROUND - 16:GROUND - 14, x0 + 1:x1 - 1].max(0) > 0)
    if cut: # everything above this broken line is gone
        p = [(x0 - 2, -5)] + [q for a, b in zip(cut, cut[1:]) for q in jag(*a, *b, 9)] + [(x1 + 2, -5)]; cv2.fillPoly(m, [np.array(p, np.int32)], 0)
    for cx, cy, rx, ry in holes: a = np.linspace(0, 2 * np.pi, 30, endpoint=False); r = 1 + rng.normal(0, .10, 30); cv2.fillPoly(m, [np.stack([cx + np.cos(a) * rx * r, cy + np.sin(a) * ry * r], 1).astype(np.int32)], 0)
    m = clean(m, 260); thick = cv2.morphologyEx(m, cv2.MORPH_OPEN, E9); thick = cv2.dilate(thick, np.ones((3, 3), np.uint8)) & m; thin = clean(m & (1 - thick), 40); rel = []
    for rx0, ry0, rx1, ry1, d in RELIEF[box]: # ledges and pillars that stand out from the wall, where they're still there
        long = rx1 - rx0 > ry1 - ry0; n = max(1, round((rx1 - rx0 if long else ry1 - ry0) / 28)); run = None
        for i in range(n + 1):
            q = (rx0 + (rx1 - rx0) * i // n, ry0, rx0 + (rx1 - rx0) * (i + 1) // n, ry1) if long else (rx0, ry0 + (ry1 - ry0) * i // n, rx1, ry0 + (ry1 - ry0) * (i + 1) // n)
            if i < n and thick[q[1]:q[3], q[0]:q[2]].mean() > .93: run = [run[0], run[1], q[2], q[3]] if run else list(q)
            elif run: rel.append([*map(int, run), d]); run = None
    S[name] = {'rel': rel, 'x': [x0, x1], 'thick': outline(thick, 1.5, 300), 'thin': outline(thin, 1.2, 40)}; print(name, sum(len(p) // 2 for g in S[name]['thick'] for p in g), sum(len(p) // 2 for g in S[name]['thin'] for p in g))
front('one', 'a'); front('two', 'b'); front('three', 'c')
front('one2', 'a', [(25, 548), (200, 640), (330, 612), (420, 655), (585, 600)])
front('two2', 'b', [(605, 330), (760, 372), (850, 500), (960, 585), (1060, 560), (1162, 470)])
front('three2', 'c', [(1180, 330), (1300, 345), (1400, 420), (1530, 330), (1640, 250), (1751, 180)], [(1460, 500, 62, 58)])
front('three3', 'c', [(1180, 60), (1290, 118), (1370, 240), (1480, 345), (1600, 372), (1751, 520)], [(1290, 760, 74, 66)])
# ---- the cars: textures, and the car frame's outlines
sheet('sedan', 'sedan.png', 1.5, alpha=True); sheet('frame', 'frame.png', 1.5)
M = solid('frame.png'); fr = lambda x0, y0, x1, y1: (lambda q: (q.__setitem__((slice(y0, y1), slice(x0, x1)), M[y0:y1, x0:x1]), outline(q, 1.4, 120))[1])(np.zeros_like(M))
S['frame'] = {'left': fr(20, 130, 755, 437), 'right': fr(788, 130, 1516, 437), 'front': fr(12, 580, 384, 744), 'nose': fr(12, 744, 384, 900), 'rear': fr(1132, 585, 1524, 902), 'top': fr(405, 560, 1113, 922)}
def profile(src, box, axis): # the outline of a view, as where it starts and ends in each row (axis 0) or column (axis 1)
    x0, y0, x1, y1 = box; m = solid(src)[y0:y1, x0:x1]; m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, np.ones((9, 9), np.uint8)); m = m if axis == 0 else m.T; r = []
    for i in range(0, m.shape[0], 6):
        q = np.nonzero(m[i])[0]; o = (y0, x0)[axis]; p = (x0, y0)[axis]
        if len(q): r.append([i + o, int(q[0]) + p, int(q[-1]) + p])
    return r
for n, L, FR in (('sedan', (5, 169, 760, 424), (10, 580, 388, 888)), ('frame', (23, 137, 752, 434), (15, 584, 381, 898))): S[n + 'P'] = {'side': profile(n + '.png', L, 0), 'top': profile(n + '.png', L, 1), 'front': profile(n + '.png', FR, 0)}
# ---- props
sheet('props', 'props.png', 2); P = solid('props.png'); pr = lambda x0, y0, x1, y1: (lambda q: (q.__setitem__((slice(y0, y1), slice(x0, x1)), P[y0:y1, x0:x1]), outline(q, 1.3, 200))[1])(np.zeros_like(P))
S['wallF'] = pr(38, 28, 490, 293); S['wallB'] = pr(733, 28, 1181, 293); S['barrier'] = pr(66, 350, 400, 486)
B = cv2.imread(A + 'props.png')[552:640, 1408:1512].astype(np.float32); finish('burlap', tile(even(B, 30), edge=.7), 256, 2)
c = cv2.imread(A + 'ledge.png'); w('card_campaign', cv2.resize(c, (1254, 706), interpolation=cv2.INTER_AREA), 84)
open(ROOT + '/src/cityshapes.js', 'w').write('// Made by tools/art/prepare_city.py from Danny\'s sheets. Do not edit by hand. All positions are in sheet pixels.\nexport default ' + json.dumps(S, separators=(',', ':')) + ';\n')
