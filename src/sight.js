// What one soldier can see of another. Works from the same shapes the player sees: the real obstacle models cut into small blocks
// and the solid pixels of each soldier's sprite. Anything transparent hides nothing.
import { CELL, TALL, SHAPES, OBSTACLES, MASKS } from './sightdata.js'; import { COLS, BOARD, center, lift, solids } from './level.js'; import { ART } from './data.js';
export const EYE = 1.68;
const PX = 1.86 / 539, FEET = 557, W = 64, H = 48, STEP = 12 * PX; // a sprite cell is 768 x 576 pixels, sampled every 12 (about 4 cm)
const ENOUGH = 12; // samples (about 4 x 4 cm each) that must show before a soldier counts as visible: about a hand's worth, so nobody is shot through a crack
const lat = i => (i + .5 - W / 2) * STEP, high = j => (FEET - (j + .5) * 12) * PX, J0 = Math.floor(FEET / 12);
const raw = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const built = {};
// Each board's obstacles, unpacked the first time it's needed. spans: for each kind of column, the solid stretches in it, as [bottom, top] in metres.
// bar: which barrel stack an obstacle is, as one bit, so ones that have gone off can be left out (see gone() below).
function here() { const id = BOARD.id; if (built[id]) return built[id]; const bits = raw(SHAPES[id] || ''), spans = [], [tall, n] = TALL[id] || [2.112, 64], UP = tall / n; // measured up to this height, in this many layers
  if (!bits.length) spans.push([]); for (let i = 0; i < bits.length; i += n / 8) { const l = []; let a = -1; for (let k = 0; k <= n; k++) { const on = k < n && bits[i + (k >> 3)] >> (7 - (k & 7)) & 1; if (on && a < 0) a = k; if (!on && a >= 0) { l.push(a * UP, k * UP); a = -1; } } spans.push(l); }
  if (BOARD.campaign) { const props = solids().map(s => { const c = Math.cos(s.a), n = Math.sin(s.a), X = Math.abs(c) * s.w / 2 + Math.abs(n) * s.d / 2, Z = Math.abs(n) * s.w / 2 + Math.abs(c) * s.d / 2, x = s.x - X, z = s.z - Z, w = Math.ceil(2 * X / CELL), h = Math.ceil(2 * Z / CELL), d = new Uint16Array(w * h), kinds = new Map(), one = s.parts || s.strips ? 0 : spans.push(s.y) - 1, strip = s.strips?.map(l => spans.push(l) - 1); /* strips: what each of a row of upright slices is made of */ if (one && !s.a) { d.fill(one); return { x, z, w, h, d, bar: s.bar || 0, x1: x + w * CELL, z1: z + h * CELL }; } /* parts: several blocks in one, each cell keeps what stands on it */ const id = (lx, lz) => { if (strip) return strip[Math.min(strip.length - 1, (lx / s.w + .5) * strip.length | 0)]; if (!s.parts) return one; let k = 0; s.parts.forEach((p, i) => { if (lx >= p[0] && lx <= p[1] && lz >= p[2] && lz <= p[3]) k |= 1 << i; }); if (!k) return 0; if (!kinds.has(k)) { const l = []; for (const [a, b] of s.parts.filter((_, i) => k >> i & 1).map(p => p.slice(4)).sort((a, b) => a[0] - b[0])) if (l.length && a <= l.at(-1) + .01) l[l.length - 1] = Math.max(b, l.at(-1)); else l.push(a, b); kinds.set(k, spans.push(l) - 1); } return kinds.get(k); }; for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const dx = x + (i + .5) * CELL - s.x, dz = z + (j + .5) * CELL - s.z; const lx = dx * c - dz * n, lz = dx * n + dz * c; if (Math.abs(lx) <= s.w / 2 && Math.abs(lz) <= s.d / 2) d[j * w + i] = id(lx, lz); } return { x, z, w, h, d, bar: s.bar || 0, x1: x + w * CELL, z1: z + h * CELL }; }); return built[id] = { tall: 4.8, spans, props, cover: new Map(), near: new Map(), memo: new Map() }; }
  const props = (OBSTACLES[id] || []).map(p => { const r = raw(p.d), d = new Uint16Array(p.w * p.h); let k = 0; for (let i = 0; i < r.length; i += 3) { d.fill(r[i + 1] | r[i + 2] << 8, k, k + r[i]); k += r[i]; } return { ...p, d, bar: p.b == null ? 0 : 1 << p.b, x1: p.x + p.w * CELL, z1: p.z + p.h * CELL }; });
  return built[id] = { tall, spans, props, cover: new Map(), near: new Map(), memo: new Map() }; }
const masks = new Map(); for (const [k, f] of Object.entries(MASKS)) for (const [n, s] of Object.entries(f)) { const b = raw(s), m = new Uint8Array(W * H); for (let i = 0; i < W * H; i++) m[i] = b[i >> 3] >> (7 - (i & 7)) & 1; masks.set(k + n, m); }
// barrel stacks are measured as plain blocks, a little narrower than they really are
const stack = (top, half = .55) => { const m = new Uint8Array(W * H); for (let j = 0; j < J0; j++) for (let i = 0; i < W; i++) if (high(j) < top && Math.abs(lat(i)) < half) m[j * W + i] = 1; return m; }, LOW = stack(.94), HIGH = stack(1.86), FLAT = stack(.18, .24); // FLAT: a mine, as high as it looks from above
const maskOf = (u, frame) => u.barrel ? (u.mine ? FLAT : u.tall ? HIGH : LOW) : masks.get(`${ART[u.team] || 'azure'}_${u.type}${frame}`);

const NONE = [];
export const columnAt = (x, z, gone = 0) => { const { props, spans } = here(); for (const p of props) if (!(p.bar & gone) && x >= p.x && x < p.x1 && z >= p.z && z < p.z1) { const l = spans[p.d[((z - p.z) / CELL | 0) * p.w + ((x - p.x) / CELL | 0)]]; if (l.length) return l; } return NONE; };
const solidAt = (x, y, z, gone) => { const l = columnAt(x, z, gone), h = Math.min(y, here().tall - .01); for (let i = 0; i < l.length; i += 2) if (h >= l[i] && h < l[i + 1]) return true; return false; };
// how far (0 to 1) something flying from a to b gets before it runs into an obstacle
export function travel(a, b, gone = 0) { const n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / .02); for (let i = 1; i < n; i++) { const t = i / n; if (solidAt(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t, a.z + (b.z - a.z) * t, gone)) return t; } return 1; }

// Which spots on a soldier standing at b are behind an obstacle, seen from a. One byte for each sample: 1 = hidden.
// Kept once worked out. near: which barrels stand anywhere along that line; only those going off can change the answer.
function hiddenBy(ac, ar, bc, br, gone = 0) {
  const { props, spans, cover, near } = here(), pair = (ac + ar * COLS) * 1000 + bc + br * COLS, some = near.get(pair); let out;
  if (some !== undefined) { out = cover.get(pair + ':' + (gone & some)); if (out !== undefined) return out; } let met = 0;
  const [ax, az] = center(ac, ar), [bx, bz] = center(bc, br), L = Math.hypot(bx - ax, bz - az) || 1, rx = -(bz - az) / L, rz = (bx - ax) / L, E = EYE + lift(ac, ar), B = lift(bc, br); out = null; // E: how high the eye is, B: the floor under the soldier looked at
  for (let i = 0; i < W; i++) { const o = lat(i), dx = bx + rx * o - ax, dz = bz + rz * o - az, len = Math.hypot(dx, dz); let left = J0;
    for (const p of props) { let t0 = 0, t1 = 1; for (const [s, d, lo, hi] of [[ax, dx, p.x, p.x1], [az, dz, p.z, p.z1]]) { if (Math.abs(d) < 1e-9) { if (s < lo || s > hi) t0 = 2; continue; } const u = (lo - s) / d, v = (hi - s) / d; t0 = Math.max(t0, Math.min(u, v)); t1 = Math.min(t1, Math.max(u, v)); } if (t0 >= t1) continue; met |= p.bar; if (p.bar & gone) continue;
      const n = Math.ceil((t1 - t0) * len / (CELL * .8)); let was = -1;
      for (let k = 0; k <= n && left; k++) { const t = t0 + (t1 - t0) * k / n; if (t < .004) continue; const at = Math.min(p.h - 1, Math.max(0, (az + dz * t - p.z) / CELL | 0)) * p.w + Math.min(p.w - 1, Math.max(0, (ax + dx * t - p.x) / CELL | 0)); if (at === was) continue; was = at; const l = spans[p.d[at]];
        for (let q = 0; q < l.length; q += 2) { const lo = E + (l[q] - E) / t - B, hi = E + (l[q + 1] - E) / t - B; if (hi < 0 || lo > 2) continue; out ||= new Uint8Array(W * H); for (let j = Math.max(0, Math.ceil((FEET - hi / PX) / 12 - .5)); j < J0; j++) { if (high(j) < lo) break; if (!out[j * W + i]) { out[j * W + i] = 1; left--; } } } } } }
  near.set(pair, met); cover.set(pair + ':' + (gone & met), out); return out;
}
// Soldiers who might be standing in front: where they are across and along the view, and the shape they show.
function between(s, u, t, c, r) {
  const [ax, az] = center(c, r), [bx, bz] = center(t.col, t.row), L = Math.hypot(bx - ax, bz - az), fx = (bx - ax) / L, fz = (bz - az) / L, out = [];
  for (const x of s.units) { if (x.hp <= 0 || x.aboard || x.waiting || x.id === u.id || x.id === t.id) continue; const [px, pz] = center(x.col, x.row), dx = px - ax, dz = pz - az, al = dx * fx + dz * fz, ac = -dx * fz + dz * fx; if (al <= .2 || al >= L - .2 || Math.abs(ac) > 1.4 + 1.4 * al / L) continue; out.push({ unit: x, d: Math.hypot(al, ac), a: Math.atan2(ac, al), base: lift(x.col, x.row), m: maskOf(x, frameOf(s, x, ax, az)) }); }
  return out.sort((p, q) => p.d - q.d);
}
const frameOf = (s, x, ex, ez) => (x.barrel ? 0 : s.pose?.(x, ex, ez) ?? 0);
const covers = (b, o, y, L, E) => { const w = Math.atan2(o, L) - b.a, cs = Math.cos(w), i = Math.floor(b.d * Math.tan(w) / STEP + W / 2), j = Math.floor((FEET - (E + (y - E) * (b.d / cs) / Math.hypot(L, o) - b.base) / PX) / 12); return i >= 0 && i < W && j >= 0 && j < H && b.m[j * W + i] === 1; };
// which barrels have gone off, one bit each
export const gone = s => { let n = 0; if (s.barrels) for (const b of s.barrels) if (b.hp <= 0) n |= 1 << b.i; return n; };
// Walk the parts of t that someone at (c, r) can see. each(across, height) returns true to stop.
function scan(s, u, t, c, r, each) {
  const [ax, az] = center(c, r), [bx, bz] = center(t.col, t.row), L = Math.hypot(bx - ax, bz - az), hid = hiddenBy(c, r, t.col, t.row, gone(s) | (t.barrel && !t.mine ? 1 << t.i : 0)), m = maskOf(t, frameOf(s, t, ax, az)), bl = between(s, u, t, c, r), E = EYE + lift(c, r), B = lift(t.col, t.row); let open = 0, by = null;
  for (let k = 0; k < W; k++) { const i = W / 2 + (k & 1 ? -(k + 1) / 2 : k / 2); if (i < 0 || i >= W) continue; for (let j = 0; j < J0; j++) { if (!m[j * W + i] || hid?.[j * W + i]) continue; const y = high(j); open++; const b = bl.find(b => covers(b, lat(i), B + y, L, E)); if (b) { by ||= b.unit; continue; } if (each(lat(i), y)) return { open, by }; } }
  return { open, by };
}
// see: not fully hidden by obstacles. clear: some of them can actually be seen. by: the soldier covering what's left, if any.
export function look(s, u, t, c = u.col, r = u.row) { let n = 0; const q = scan(s, u, t, c, r, () => ++n >= ENOUGH), clear = n >= ENOUGH; return { clear, see: clear || q.open >= ENOUGH, by: clear || q.open < ENOUGH ? null : q.by }; }
// Where to aim: the visible spot nearest the middle of what shows. Null if nothing does.
export function aimPoint(s, u, t, c = u.col, r = u.row) {
  const l = []; scan(s, u, t, c, r, (o, y) => { l.push([o, y]); }); if (l.length < ENOUGH) return null;
  const chest = t.barrel ? [] : l.filter(p => Math.abs(p[0]) < .16 && p[1] > .95 && p[1] < 1.45), [mo, my] = chest.length > 12 ? [0, 1.25] : [0, 1].map(k => l.reduce((n, p) => n + p[k], 0) / l.length), [o, y] = l.reduce((a, b) => (Math.hypot(b[0] - mo, b[1] - my) < Math.hypot(a[0] - mo, a[1] - my) ? b : a));
  const [ax, az] = center(c, r), [bx, bz] = center(t.col, t.row), L = Math.hypot(bx - ax, bz - az); return { x: bx - (bz - az) / L * o, y: y + lift(t.col, t.row), z: bz + (bx - ax) / L * o };
}
// distance in metres from a spot on t's sprite to the nearest part of them that shows
export function nearest(s, u, t, o, y) { let d = 9; scan(s, u, t, u.col, u.row, (a, b) => { const q = Math.hypot(a - o, b - y); if (q < d) d = q; return d < STEP * .75; }); return d; }
// Can a soldier on one tile be seen from another, other soldiers aside?
const plain = { id: 0, type: 'infantry', team: 'azure' };
// Leave out the match (s) and every barrel counts as still standing.
export function lineOfSight(c1, r1, c2, r2, s) { if (c1 === c2 && r1 === r2) return true; const { memo } = here(), k = ((c1 + r1 * COLS) * 1000 + c2 + r2 * COLS) + ':' + (s ? gone(s) : 0); if (!memo.has(k)) memo.set(k, look({ units: [], barrels: s?.barrels }, plain, { ...plain, id: 1, col: c2, row: r2 }, c1, r1).clear); return memo.get(k); }
