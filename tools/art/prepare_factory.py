"""Turns Danny's factory art into game-ready textures.   python3 prepare_factory.py <art folder> <assets folder>
The art folder holds his files as: atlas.png (16 materials), machines.png (press, lathe, compressor) and props.png (crate, tool chest,
sawhorse, chain hoist). The last two keep their layout: src/factory.js wraps each view round its model by its place on the sheet."""
import cv2, numpy as np, sys
A, OUT = sys.argv[1] + '/', sys.argv[2]
rng = np.random.default_rng(5)
def w(n, im, q=84): cv2.imwrite(f'{OUT}/{n}.webp', np.clip(im, 0, 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, q])
def ss(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def period(t, ax, lo, hi):
    """how many pixels the pattern takes to repeat along an axis"""
    g = cv2.cvtColor(t.astype(np.uint8), cv2.COLOR_BGR2GRAY).astype(np.float32); g -= cv2.GaussianBlur(g, (0, 0), 25); g = g if ax else g.T; n = g.shape[1]
    s = [(g[:, :n - k] * g[:, k:]).mean() / np.sqrt((g[:, :n - k] ** 2).mean() * (g[:, k:] ** 2).mean()) for k in range(lo, hi)]; return lo + int(np.argmax(s))
def tile(t, x=True, y=True, edge=.70):
    """seamless: fade each border into the same texture shifted by half"""
    for ax, on in ((1, x), (0, y)):
        if not on: continue
        n = t.shape[ax]; s = np.roll(t, n // 2, ax); d = np.abs(np.arange(n) - n / 2 + .5) / (n / 2); k = ss(edge, .97, d); k = k[None, :, None] if ax else k[:, None, None]; t = t * (1 - k) + s * k
    return t
def even(t, s=60):
    """take out light and dark patches wider than s pixels, so repeats don't show"""
    l = cv2.GaussianBlur(t, (0, 0), s, borderType=cv2.BORDER_REFLECT_101); return t - (l - l.mean((0, 1))) * .75
def finish(n, t, size, nm=0, grain=2.5, q=84):
    W, H = size if isinstance(size, tuple) else (size, size); a = t[..., 3:] if t.shape[2] == 4 else None; c = cv2.resize(t[..., :3], (W, H), interpolation=cv2.INTER_LANCZOS4)
    g = cv2.GaussianBlur(rng.normal(0, 1, (H, W)).astype(np.float32), (0, 0), .8, borderType=cv2.BORDER_REFLECT_101) * 5; b = cv2.GaussianBlur(c, (0, 0), 2.2); c = c + (c - b) * .45 + g[..., None] * grain * .4
    w('tx_' + n, np.dstack([c, cv2.resize(a, (W, H), interpolation=cv2.INTER_CUBIC)]) if a is not None else c, q)
    if nm:
        l = cv2.GaussianBlur(np.clip(c, 0, 255).astype(np.uint8), (0, 0), 1.4).astype(np.float32) @ np.array([.114, .587, .299], np.float32); dx = (np.roll(l, -1, 1) - np.roll(l, 1, 1)) / 255 * nm; dy = (np.roll(l, -1, 0) - np.roll(l, 1, 0)) / 255 * nm
        v = np.dstack([np.ones_like(l), dy, -dx]); v /= np.linalg.norm(v, axis=2, keepdims=True); w('nm_' + n, v * 127.5 + 127.5, 80)
at = cv2.imread(A + 'atlas.png').astype(np.float32); X = [(3, 311), (317, 624), (630, 937), (944, 1251)]; Y = [(3, 280), (318, 593), (631, 893), (932, 1217)]
cell = lambda r, c: at[Y[r][0]:Y[r][1], X[c][0]:X[c][1]]
t = cell(0, 0); p = period(t, 1, 44, 64); print('rib', p); k = 300 // p // 2 * 2; finish('f_wall', tile(even(t[4:-4, 2:2 + p * k]), edge=.8), 512, 3)
t = cell(0, 2); p = period(t, 0, 60, 76); print('rivets', p); finish('f_rivet', tile(t[4:4 + p * 3, 8:-8], x=False, edge=.86), 512, 2.4)
finish('f_olive', tile(cell(0, 3)[4:-4, 4:-4]), 512, 2); finish('f_yellow', tile(cell(1, 0)[88:-4, 4:-4]), 512, 2); finish('f_oxide', tile(even(cell(1, 1)[4:-4, 4:-4])), 512, 2)
t = cell(1, 2); px, py = period(t, 1, 16, 28), period(t, 0, 16, 28); print('grating', px, py); finish('f_grate', tile(even(t[4:4 + py * 12, 4:4 + px * 12]), edge=.86), 512, 2.6)
finish('f_conc', tile(even(cell(2, 0)[3:-3, 3:-3]), edge=.62), 1024, 2.6); finish('f_oil', tile(cell(2, 1)[3:-3, 3:-3], edge=.6), 512, 0)
finish('f_block', tile(even(cell(2, 3)[3:-3, 3:-3]), edge=.8), 512, 2.4); t = cell(3, 2); finish('f_wood', tile(t[95:190, 26:-26], y=False), (512, 192), 2.4)
# the painted line, cut out of its concrete; it fades out where the paint has worn away
t = cell(2, 2)[6:-6, 128:190]; h = cv2.cvtColor(t.astype(np.uint8), cv2.COLOR_BGR2HSV).astype(np.float32); a = cv2.GaussianBlur(ss(120, 175, h[..., 1]) * 255, (0, 0), .7); finish('f_line', tile(np.dstack([np.maximum(t, [10, 90, 130]), a]), x=False), (96, 512))
# a window of 8 x 5 panes, made from the 12 in his drawing: mostly whole, a few broken, in a rusty frame
G = cell(3, 0); xs, ys = [7, 81, 156, 231, 304], [4, 93, 193, 284]; pane = [[cv2.resize(G[ys[r] + 5:ys[r + 1] - 4, xs[c] + 5:xs[c + 1] - 4], (128, 128), interpolation=cv2.INTER_CUBIC) for c in range(4)] for r in range(3)]
bad = [pane[0][3], pane[1][0], pane[2][2]]; good = [pane[r][c] for r in range(3) for c in range(4) if (r, c) not in ((0, 3), (1, 0), (2, 2))]
ox = np.tile(cv2.resize(cell(1, 1)[4:-4, 4:-4], (512, 512)), (2, 2, 1))
for n, broke in (('a', {(1, 2): 0, (1, 3): 1, (2, 2): 2, (4, 6): 1}), ('b', {(0, 5): 2, (3, 1): 1, (3, 5): 0, (3, 6): 1}), ('c', {(4, 0): 1, (2, 7): 0})):
    W = np.zeros((640, 1024, 3), np.float32); M = np.zeros((640, 1024), np.float32)
    for r in range(5):
        for c in range(8):
            p = bad[broke[r, c]] if (r, c) in broke else good[rng.integers(len(good))]; f = rng.integers(4); p = p[::-1] if f & 1 else p; p = p[:, ::-1] if f & 2 else p; W[r * 128:r * 128 + 128, c * 128:c * 128 + 128] = p * rng.uniform(.88, 1.06)
    for i in range(9): x = np.abs(np.arange(1024) - i * 128); M = np.maximum(M, (x < 7)[None] * (1 - x[None] / 16))
    for i in range(6): y = np.abs(np.arange(640) - i * 128); M = np.maximum(M, (y < 7)[:, None] * (1 - y[:, None] / 16))
    sh = cv2.GaussianBlur((M > 0).astype(np.float32), (0, 0), 7)[..., None]; W *= 1 - .35 * sh; W = np.where(M[..., None] > 0, ox[:640, :1024] * (.35 + M[..., None] * .55), W); w('tx_f_glass_' + n, cv2.resize(W, (768, 480), interpolation=cv2.INTER_AREA), 82)
# ---- the two sheets: labels off, colours carried out past every edge so nothing white shows at a seam, twice the size
def sheet(n, src, labels):
    s = cv2.imread(A + src, -1); a = s[..., 3].copy(); c = s[..., :3].astype(np.float32)
    for x0, y0, x1, y1 in labels: a[y0:y1, x0:x1] = 0
    k = cv2.erode((a > 235).astype(np.uint8), np.ones((3, 3))); _, l = cv2.distanceTransformWithLabels(1 - k, cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL); ids = np.zeros(l.max() + 1, np.int64); yy, xx = np.nonzero(k); ids[l[yy, xx]] = yy * k.shape[1] + xx; c = np.where(k[..., None] > 0, c, c.reshape(-1, 3)[ids[l]])
    c = cv2.resize(c, None, fx=2, fy=2, interpolation=cv2.INTER_LANCZOS4); b = cv2.GaussianBlur(c, (0, 0), 2); w('tx_' + n, c + (c - b) * .6, 84)
    m = cv2.resize(np.clip(c, 0, 255).astype(np.uint8), None, fx=.5, fy=.5, interpolation=cv2.INTER_AREA).astype(np.float32); l = cv2.GaussianBlur(m, (0, 0), .8) @ np.array([.114, .587, .299], np.float32); v = np.dstack([np.ones_like(l), (np.roll(l, -1, 0) - np.roll(l, 1, 0)) / 255 * 2, -(np.roll(l, -1, 1) - np.roll(l, 1, 1)) / 255 * 2]); v /= np.linalg.norm(v, axis=2, keepdims=True); w('nm_' + n, v * 127.5 + 127.5, 80)
sheet('f_machines', 'machines.png', [(0, 0, 1774, 40), (0, 0, 118, 887), (0, 740, 192, 780)]); sheet('f_props', 'props.png', [(0, 0, 1774, 46), (0, 0, 212, 887)])
