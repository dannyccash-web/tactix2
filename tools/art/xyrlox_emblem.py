# Danny's Xyrlox emblem, redrawn clean from his banner: two linked bars and the broken arms of an X, all cut level at top and bottom.
# Coordinates: s runs across the bars (toward the lower right), t along them (toward the upper right); 1 unit = 1 px of a 480 px logo.
import cv2, numpy as np, sys
W, G, HK, L, CUT, CORE, ARM, SX = 46, 30, 46, 58, 178, 15, 196, 1.1   # bar width, gap, hook width, half-length of the window, half-height of the level cuts, half-size of the centre square, arm length, widen    # bar width, gap, hook width, half-height of the level cuts, half-size of the centre square
s1, s2 = -(G + W), -G
B = [(s1, 400), (s2, 400), (s2, -L), (G - 13, -L), (G - 13, -(L + HK)), (s1, -(L + HK))]   # bar with its hook
AW = W * 1.3; C = [(s1 - 24 - ARM, -AW / 2), (s1 - 24, -AW / 2), (s1 - 24, AW / 2), (s1 - 24 - ARM, AW / 2)]                               # the X's upper-left arm
SQ = [(-CORE, -CORE), (CORE, -CORE), (CORE, CORE), (-CORE, CORE)]
rot = lambda P: [(-a, -b) for a, b in P]
xy = lambda P: np.array([((a + b) / 2 ** .5 * SX, (a - b) / 2 ** .5) for a, b in P])
def render(S=480, col=(255, 124, 185)):
    k = 4; m = np.zeros((S * k, S * k), np.uint8)
    for P in (B, rot(B), C, rot(C), SQ): cv2.fillPoly(m, [((xy(P) * .84 * (S / 480) + S / 2) * k).astype(np.int32)], 255, cv2.LINE_AA)
    c = int((S / 2 - CUT * S / 480) * k); m[:c] = 0; m[S * k - c:] = 0
    a = cv2.resize(m, (S, S), interpolation=cv2.INTER_AREA); return np.dstack([np.full((S, S), v, np.uint8) for v in col] + [a])
if __name__ == '__main__':
    L = render(); cv2.imwrite(sys.argv[1] if len(sys.argv) > 1 else 'logo_xyrlox.png', L)
