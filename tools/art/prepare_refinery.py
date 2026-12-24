"""Turns Danny's refinery art into game-ready textures.   python3 prepare_refinery.py <art folder> <assets folder>
The art folder holds his files as: atlas.png (16 materials), props.png (barrel, crate, pump), yard.png and gantry.png (the painted
views, used here only for their clouds), warehouse.png (its notice board)."""
import cv2, numpy as np, sys
A, OUT = sys.argv[1] + '/', sys.argv[2]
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
rng = np.random.default_rng(5)
def finish(n, t, size, nm=0, grain=2.5, q=84):
    W, H = size if isinstance(size, tuple) else (size, size); a = t[..., 3:] if t.shape[2] == 4 else None; c = cv2.resize(t[..., :3], (W, H), interpolation=cv2.INTER_LANCZOS4)
    g = cv2.GaussianBlur(rng.normal(0, 1, (H, W)).astype(np.float32), (0, 0), .8, borderType=cv2.BORDER_REFLECT_101) * 5; b = cv2.GaussianBlur(c, (0, 0), 2.2); c = c + (c - b) * .45 + g[..., None] * grain * .4
    w('tx_' + n, np.dstack([c, cv2.resize(a, (W, H), interpolation=cv2.INTER_CUBIC)]) if a is not None else c, q)
    if nm:
        l = cv2.GaussianBlur(np.clip(c, 0, 255).astype(np.uint8), (0, 0), 1.4).astype(np.float32) @ np.array([.114, .587, .299], np.float32); dx = (np.roll(l, -1, 1) - np.roll(l, 1, 1)) / 255 * nm; dy = (np.roll(l, -1, 0) - np.roll(l, 1, 0)) / 255 * nm
        v = np.dstack([np.ones_like(l), dy, -dx]); v /= np.linalg.norm(v, axis=2, keepdims=True); w('nm_' + n, v * 127.5 + 127.5, 80)
at = cv2.imread(A + 'atlas.png').astype(np.float32); X = [(3, 311), (316, 625), (629, 938), (943, 1252)]; Y = [(3, 288), (317, 601), (630, 914), (943, 1227)]
cell = lambda r, c: at[Y[r][0]:Y[r][1], X[c][0]:X[c][1]]
# ribs repeat exactly, so cut a whole, even number of them and only blend the weathering
for n, c, lo, hi, k in (('r_brown', 0, 38, 50, 6), ('r_green', 1, 38, 50, 6), ('r_roof', 2, 54, 70, 4)):
    t = cell(0, c); p = period(t, 1, lo, hi); print(n, 'rib', p); finish(n, tile(t[:, 3:3 + p * k], edge=.8), 512, 3)
finish('r_plate', tile(cell(0, 3)[14:270, 10:300]), 512, 2.4)
t = cell(1, 0); p = period(t, 0, 170, 200); print('tank band', p); finish('r_tank', tile(t[20:20 + p, :], y=False), 512, 2.6)
finish('r_beige', tile(cell(1, 1)[6:278, 16:290]), 512, 2)
t = cell(1, 2); px, py = period(t, 1, 50, 90), period(t, 0, 50, 90); print('diamond', px, py); finish('r_diamond', tile(t[4:4 + py * 4 if py * 4 < 278 else 4 + py * 2, 4:4 + px * 4 if px * 4 < 300 else 4 + px * 2], edge=.8), 512, 2.6)
t = cell(1, 3); px, py = period(t, 1, 45, 80), period(t, 0, 18, 40); print('grating', px, py); kx, ky = 300 // px // 2 * 2, 280 // py // 2 * 2; t = tile(t[2:2 + py * ky, 2:2 + px * kx], edge=.8); lum = t.max(2); a = ss(46, 74, cv2.GaussianBlur(lum, (0, 0), .7)) * 255; finish('r_grate', np.dstack([np.maximum(t, 40), a]), 512)
finish('r_concrete', tile(cell(2, 0)), 1024, 3); finish('r_desert', tile(cell(2, 1)), 1024, 3); finish('r_sand', tile(cell(2, 2)), 512, 2.5)
t = cell(2, 3); finish('r_block', tile(t[75:245, :], y=False, edge=.86), (1024, 512), 2.6) # two whole courses
g = cell(3, 1); finish('r_window', g[4:281, 4:304], 256, 0); finish('r_oxide', tile(cell(3, 2)), 512, 2); finish('r_galv', tile(cell(3, 3)), 512, 1.6)
# ---- barrel: four side views, each covering a quarter turn, unrolled into one strip
P = cv2.imread(A + 'props.png', -1).astype(np.float32); W = 256; strip = []
for x0, x1 in ((205, 383), (541, 719), (877, 1056), (1214, 1393)):
    cx, R = (x0 + x1) / 2, (x1 - x0) / 2 - 2; th = (np.arange(W + 64) - 32 + .5) / W * np.pi / 2 - np.pi / 4; mx = np.repeat((cx + R * np.sin(th))[None], 384, 0).astype(np.float32); my = np.repeat((68 + np.arange(384) / 383 * 266)[:, None], W + 64, 1).astype(np.float32); strip.append(cv2.remap(P[..., :3], mx, my, cv2.INTER_CUBIC) / np.clip(np.cos(th) ** .22, .8, 1)[None, :, None])
S = np.zeros((384, W * 4, 3), np.float32); wt = np.zeros((1, W * 4, 1), np.float32); f = np.minimum(1, np.minimum(np.arange(W + 64) + 1, (np.arange(W + 64) + 1)[::-1]) / 64)[None, :, None]
for i, s in enumerate(strip): ix = (np.arange(W + 64) - 32 + i * W) % (W * 4); S[:, ix] += s * f; wt[:, ix] += f
S /= wt; finish('barrel', S, (1024, 384), 2.4)
def paint(c, to, keep=.18): # repaint the beige, leaving the rust
    h = cv2.cvtColor(np.clip(c, 0, 255).astype(np.uint8), cv2.COLOR_BGR2HSV).astype(np.float32); k = cv2.GaussianBlur((1 - ss(105, 150, h[..., 1])) * ss(70, 110, h[..., 2]), (0, 0), 1.2)[..., None]; l = (c @ np.array([.114, .587, .299], np.float32))[..., None] / 140; return c * (1 - k * (1 - keep)) + l * np.array(to[::-1], np.float32) * k * (1 - keep)
RED = (176, 44, 26); finish('barrel_red', paint(S, RED), (1024, 384))
T = P[92:306, 1505:1715]; o = np.dstack([T[..., :3], T[..., 3]]); finish('barrel_top', o, 256); finish('barrel_top_red', np.dstack([paint(o[..., :3], RED), o[..., 3]]), 256)
# ---- crate faces
for n, (x0, y0, x1, y1) in (('front', (172, 376, 416, 584)), ('side', (539, 376, 723, 584)), ('top', (1509, 381, 1721, 591))): finish('crate_' + n + '_r', P[y0:y1, x0:x1, :3], 512, 2.6)
B = cv2.imread(A + 'warehouse.png', -1).astype(np.float32); finish('r_notice', B[238:278, 425:462, :3], 128, 0, 1)
# ---- clouds, lifted off the painted blue sky: how much whiter than the sky behind it each pixel is
def cloud(f, x0, y0, x1, y1):
    c = cv2.imread(A + f)[y0:y1, x0:x1].astype(np.float32); h, wd = c.shape[:2]; r = c[..., 2]; edge = np.concatenate([r[0], r[-1], r[:, 0], r[:, -1]]); s = np.median(edge); a = ss(6, 78, r - s); e = np.minimum(np.minimum(np.arange(wd), np.arange(wd)[::-1])[None] / 26, np.minimum(np.arange(h), np.arange(h)[::-1])[:, None] / 14); a = cv2.GaussianBlur(a * np.clip(e, 0, 1), (0, 0), .8)
    c = c * (a[..., None] > .5) + (1 - (a[..., None] > .5)) * np.array([238, 236, 236], np.float32); k = min(500 / wd, 244 / h); o = np.zeros((256, 512, 4), np.float32); q = cv2.resize(np.dstack([c, a * 255]), None, fx=k, fy=k, interpolation=cv2.INTER_CUBIC); oy, ox = 128 - q.shape[0] // 2, 256 - q.shape[1] // 2; o[oy:oy + q.shape[0], ox:ox + q.shape[1]] = q; o[..., :3][o[..., 3] < 1] = 236; return o
L = [cloud('yard.png', 566, 2, 946, 128), cloud('yard.png', 846, 150, 1184, 228), cloud('gantry.png', 590, 40, 856, 112), cloud('yard.png', 1122, 28, 1330, 92), cloud('gantry.png', 876, 92, 1140, 156), cloud('yard.png', 616, 202, 764, 250)]
w('clouds', np.vstack([np.hstack(L[:2]), np.hstack(L[2:4]), np.hstack(L[4:])]), 88)
