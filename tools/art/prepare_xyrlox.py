"""Danny's Xyrlox art -> game files. Run from a folder holding:
   xs_{infantry,sniper,shock_trooper}.jpg   4 x 2 sprite sheets on white, same layout as the others
   x_{infantry,sniper,shock_trooper}.png    single renders, transparent
   team_fg_xyrlox.png, squad_bg_xyrlox.jpg, tactix_electricity.mp3, weapon_xyr_{sniper,shock_trooper}.png (1672 x 941 first-person frames)
Args: assets folder. The Xyrlox Infantry carries Azure's first-person rifle until he has his own (BORROW in src/fx.js).
The X emblem is drawn here from the one on Danny's banner."""
import cv2, numpy as np, sys, shutil
OUT = sys.argv[1]; CW, CH = 768, 576; K = CW / 512; UNITS = ('infantry', 'sniper', 'shock_trooper')
def w(n, im, q): cv2.imwrite(f'{OUT}/{n}.webp', np.clip(im, 0, 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, q])
def ss(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def key_white(im):                                   # white background -> transparency, holes included
    im = im.astype(np.float32); mn = im.min(2); near = (mn > 232).astype(np.uint8)
    n, l, s, _ = cv2.connectedComponentsWithStats(near, connectivity=4); bg = np.zeros(near.shape, np.uint8)
    edge = set(np.unique(np.concatenate([l[0], l[-1], l[:, 0], l[:, -1]]))) - {0}
    mean = np.bincount(l.ravel(), mn.ravel(), n) / np.maximum(np.bincount(l.ravel(), minlength=n), 1)
    for i in range(1, n):
        if i in edge or (s[i, 4] > 10 and mean[i] > 247): bg[l == i] = 1
    band = cv2.dilate(bg, np.ones((5, 5), np.uint8)); a = np.where(band > 0, np.clip((250 - mn) / 95, 0, 1), 1.); a[bg > 0] = 0
    c = (im - (1 - a[..., None]) * 255) / np.maximum(a[..., None], .12); return np.dstack([np.clip(c, 0, 255), a * 255])
def bleed(im, keep=.55):
    c = im[..., :3]; m = (im[..., 3] / 255 > keep).astype(np.float32); acc = c * m[..., None]; o = acc.copy(); got = m.copy()
    for s in (1.5, 4, 10):
        b = cv2.GaussianBlur(acc, (0, 0), s); q = cv2.GaussianBlur(m, (0, 0), s); f = (got == 0) & (q > 1e-3); o[f] = (b / np.maximum(q, 1e-4)[..., None])[f]; got[f] = 1
    return np.dstack([o, im[..., 3]])
def premul(im, fn):                                  # resample without dark or light fringes
    p = im.astype(np.float32).copy(); p[..., :3] *= p[..., 3:] / 255; p = fn(p); a = np.clip(p[..., 3:], 1, 255); p[..., :3] = np.clip(p[..., :3] * 255 / a, 0, 255); p[..., 3] = np.clip(p[..., 3], 0, 255); return p
size = lambda im, wh: premul(im, lambda p: cv2.resize(p, wh, interpolation=cv2.INTER_AREA))
def warp(c, mx, my): return premul(c, lambda p: cv2.remap(p, mx.astype(np.float32), my.astype(np.float32), cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT))
yy, xx = np.mgrid[:CH, :CW].astype(np.float32)
def front_run(c, side):                              # lift one leg of the standing frame, as if striding at you
    hip, cx = 182 * K, 256 * K; k = ss(-9 * K, 9 * K, (xx - cx) * side); t = np.maximum(yy - hip, 0); return warp(c, xx, np.where(yy > hip, hip + t * (1 + k * .19), yy))
def back_idle(a, b, dxa, dxb):                       # planted left leg from one stride, planted right leg from the other
    A = warp(a, xx + dxa * K * ss(170 * K, 235 * K, yy), yy); B = warp(b, xx + dxb * K * ss(170 * K, 235 * K, yy), yy); k = (ss(-3 * K, 3 * K, xx - 256 * K) * ss(165 * K, 190 * K, yy))[..., None]
    P = lambda q: np.dstack([q[..., :3] * q[..., 3:] / 255, q[..., 3]]); o = P(A) * (1 - k) + P(B) * k; al = np.clip(o[..., 3:], 1, 255); return np.dstack([np.clip(o[..., :3] * 255 / al, 0, 255), o[..., 3]])

# ---- combat sprite sheets: 4 x 3 cells of 768 x 576, the same as every other soldier
for u in UNITS:
    s = key_white(cv2.resize(cv2.imread(f'xs_{u}.jpg'), (4096, 1536), interpolation=cv2.INTER_AREA)); s = size(s, (CW * 4, CH * 2))
    f = [s[r * CH:(r + 1) * CH, c * CW:(c + 1) * CW] for r in (0, 1) for c in range(4)]
    f += [front_run(f[0], -1), front_run(f[0], 1), back_idle(f[6], f[7], 9, -6), np.zeros((CH, CW, 4), np.float32)]
    w(f'spr_xyr_{u}', bleed(np.vstack([np.hstack(f[i:i + 4]) for i in (0, 4, 8)])), 86)

# ---- single renders: squad hero, unit tile, battle portrait; the Shock Trooper also heads the team tile
def cut(n):
    r = cv2.imread(n, -1).astype(np.float32); r[..., 3] = np.where(r[..., 3] < 40, 0, r[..., 3]); _, l, st, _ = cv2.connectedComponentsWithStats((r[..., 3] > 0).astype(np.uint8)); k = 1 + np.argmax(st[1:, 4]); r[..., 3] *= l == k
    x, y, ww, hh, _ = st[k]; c = r[y:y + hh, x:x + ww]; return c, ww, hh, np.where((c[:int(hh * .07), :, 3] > 90).any(0))[0].mean()
def bust(c, hh, hx, WW, HH, frac, at, top, bg, gain):  # head-and-shoulders crop on a softly lit backdrop
    S = int(hh * frac); P = S * 2; pad = cv2.copyMakeBorder(c, P, 0, P, P, cv2.BORDER_CONSTANT, value=(0, 0, 0, 0)); x0 = int(P + hx - S * at); y0 = int(P - S * HH / WW * top); q = size(pad[y0:y0 + int(S * HH / WW), x0:x0 + S], (WW, HH))
    Y, X = np.mgrid[:HH, :WW]; g = np.dstack([np.full((HH, WW), v, np.float32) for v in bg]) * (.45 + .8 * np.exp(-((X - WW * at) / (WW * .33)) ** 2 - ((Y - HH * .35) / (HH * .62)) ** 2))[..., None]; a = q[..., 3:] / 255; return np.clip(q[..., :3] * gain + 6, 0, 255) * a + g * (1 - a)
BG = (52, 30, 44)                                    # dim violet behind the tiles (BGR)
for u in UNITS:
    c, ww, hh, hx = cut(f'x_{u}.png'); k = 1300 / hh
    w('full_xyr_' + u, bleed(size(c, (int(ww * k), 1300))), 90)
    w('unit_xyr_' + u, bust(c, hh, hx, 688, 312, .52, .5, .06, BG, 1.3), 90)
    S = int(hh * .34); x0 = int(hx - S * .52); pad = cv2.copyMakeBorder(c, 60, 0, S, S, cv2.BORDER_CONSTANT, value=(0, 0, 0, 0)); w('por_xyr_' + u, bleed(size(pad[0:S, x0 + S:x0 + 2 * S], (420, 420))), 88)
    if u == 'shock_trooper': w('team_xyrlox', bust(c, hh, hx, 644, 362, .365, .5, -.035, BG, 1.45), 90)

# ---- team select: the trio, standing on the same line as the other teams
f = cv2.imread('team_fg_xyrlox.png', -1).astype(np.float32); f[..., 3] = np.where(f[..., 3] < 24, 0, f[..., 3]); ys = np.where(f[..., 3].max(1) > 120)[0]; f = f[max(0, ys[-1] - 1212):]; ys = np.where(f[..., 3].max(1) > 120)[0]
c = np.zeros((1220, 1300, 4), np.float32); h, ww = f.shape[:2]; top = 1212 - ys[-1]; n = min(h, 1220 - top); x0 = (1300 - ww) // 2; c[top:top + n, max(0, x0):max(0, x0) + min(ww, 1300)] = f[:n, max(0, -x0):max(0, -x0) + min(ww, 1300)]; w('team_fg_xyrlox', bleed(c, .55), 90)
w('squad_bg_xyrlox', cv2.resize(cv2.imread('squad_bg_xyrlox.jpg'), (2576, 1450), interpolation=cv2.INTER_AREA), 86)

# ---- first-person weapons: Danny's Sniper rifle and Shock Trooper gauntlets, each a full 1672 x 941 frame
for u in ('sniper', 'shock_trooper'):
    g = cv2.imread(f'weapon_xyr_{u}.png', -1).astype(np.float32); g[..., 3] = np.where(g[..., 3] < 16, 0, g[..., 3])
    if u == 'sniper':  # drawn smaller in its frame than the other rifles: enlarge 1.2x about the bottom right corner to match them
        g = premul(g, lambda p: cv2.warpAffine(p, np.float32([[1.2, 0, -1672 * .2], [0, 1.2, -941 * .2]]), (1672, 941), flags=cv2.INTER_CUBIC))
    w('weapon_xyr_' + u, bleed(g, .55), 88)

# ---- the X: four blades, as on the banners and shoulder plates
Z = 2048; img = np.zeros((Z, Z, 4), np.uint8); col = (255, 124, 185, 255)  # BGR #b97cff
for q in range(4):
    a = np.pi / 4 + q * np.pi / 2; d = np.array([np.cos(a), np.sin(a)]); n2 = np.array([-d[1], d[0]])
    pts = [d * .045, d * .43 + n2 * .11, d * .985, d * .43 - n2 * .11]
    cv2.fillPoly(img, [np.array([(Z / 2 + p[0] * Z / 2 * .99, Z / 2 + p[1] * Z / 2 * .99) for p in pts], np.int32) * 1], col, cv2.LINE_AA)
w('logo_xyrlox', cv2.resize(img, (480, 480), interpolation=cv2.INTER_AREA), 92)
shutil.copy('tactix_electricity.mp3', f'{OUT}/snd_electricity.mp3')
print('done')
