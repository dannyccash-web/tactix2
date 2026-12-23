// Level 1: "Sector A-3". Flat-top hexes, odd columns sit half a hex lower.
// The layout is point-symmetric, so neither side has a terrain advantage.
export const COLS = 16, ROWS = 10;
const half = [
  { type: 'container', hexes: [[4, 1], [4, 2]] },
  { type: 'wall',      hexes: [[4, 6], [4, 7]] },
  { type: 'crates',    hexes: [[6, 5]] },
  { type: 'pillar',    hexes: [[6, 8]] },
  { type: 'truck',     hexes: [[7, 2], [8, 2]] },
];
const mirror = ([c, r]) => [COLS - 1 - c, ROWS - 1 - r];
export const PROPS = [...half, ...half.map(p => ({ ...p, mirrored: true, hexes: p.hexes.map(mirror) }))];
export const BLOCKED = new Set(PROPS.flatMap(p => p.hexes.map(([c, r]) => c + r * COLS)));
const rows = [4, 6, 2, 8, 5, 3, 7, 1];
export const SPAWNS = {
  player: rows.map((r, i) => [i % 2 ? 0 : 1, r]),
  enemy: rows.map((r, i) => mirror([i % 2 ? 0 : 1, r])),
};

// ---- where things really are, in metres. The 3D level and the shooting rules both use these.
export const HEX = 1.5, STEP_X = HEX * 1.5, STEP_Z = HEX * Math.sqrt(3), OX = (COLS - 1) * STEP_X / 2, OZ = (ROWS - .5) * STEP_Z / 2;
export const center = (c, r) => [c * STEP_X - OX, (r + (c & 1) / 2) * STEP_Z - OZ];
// Outline of each model: half its width and length, plus any turn it has within its hexes.
const SHAPE = { container: [1.2, 2.6, 0], wall: [1.03, 2.6, 0], crates: [1.08, 1.08, 0], pillar: [.8, .8, 0], truck: [2.4, 1.02, Math.PI / 2 + .1] };
export const SOLIDS = PROPS.map(p => {
  const pts = p.hexes.map(h => center(...h)), [x, z] = pts.reduce((a, b) => [a[0] + b[0], a[1] + b[1]]).map(v => v / pts.length), d = pts[1] ? [pts[1][0] - pts[0][0], pts[1][1] - pts[0][1]] : [0, 1];
  const [hx, hz, turn] = SHAPE[p.type], ry = Math.atan2(d[0], d[1]) + (p.mirrored ? Math.PI : 0) + turn; return { type: p.type, x, z, hx, hz, sin: Math.sin(ry), cos: Math.cos(ry) };
});
const PAD = .1; // room a bullet needs to clear a corner
// How far along the line a -> b (0 to 1) it meets an obstacle, or 1 if it never does.
export function hitSolid([ax, az], [bx, bz], pad = PAD) {
  let best = 1;
  for (const s of SOLIDS) {
    const L = (x, z) => [(x - s.x) * s.cos - (z - s.z) * s.sin, (x - s.x) * s.sin + (z - s.z) * s.cos], p = L(ax, az), q = L(bx, bz), h = [s.hx + pad, s.hz + pad]; let t0 = 0, t1 = 1;
    for (let k = 0; k < 2 && t0 <= t1; k++) { const d = q[k] - p[k]; if (Math.abs(d) < 1e-9) { if (Math.abs(p[k]) > h[k]) t0 = 2; continue; } const a = (-h[k] - p[k]) / d, b = (h[k] - p[k]) / d; t0 = Math.max(t0, Math.min(a, b)); t1 = Math.min(t1, Math.max(a, b)); }
    if (t0 <= t1) best = Math.min(best, t0);
  }
  return best;
}
// How far along a -> b it meets someone standing at p, or 1 if it passes them.
export const BODY = .42;
export function hitBody([ax, az], [bx, bz], [px, pz], rad = BODY) {
  const dx = bx - ax, dz = bz - az, n = dx * dx + dz * dz, t = ((px - ax) * dx + (pz - az) * dz) / n, off = (ax + dx * t - px) ** 2 + (az + dz * t - pz) ** 2;
  if (off >= rad * rad) return 1; const e = t - Math.sqrt((rad * rad - off) / n); return e > 0 && e < 1 ? e : 1;
}
