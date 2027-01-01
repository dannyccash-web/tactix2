import { level2, streetSolids } from './level2.js';
// The boards. Flat-top hexes, odd columns sit half a hex lower.
// Each layout is point-symmetric, so neither side has a terrain advantage. Only the first half is listed; the rest is mirrored.
export const BOARDS = {
  sector: { id: 'sector', name: 'SECTOR A-3', blurb: 'City block. Close quarters.', cols: 16, rows: 10, half: [
    { type: 'container', hexes: [[4, 1], [4, 2]] },
    { type: 'wall',      hexes: [[4, 6], [4, 7]] },
    { type: 'crates',    hexes: [[6, 5]] },
    { type: 'pillar',    hexes: [[6, 8]] },
    { type: 'truck',     hexes: [[7, 2], [8, 2]] },
  ], starts: [4, 6, 2, 8, 5, 3, 7, 1] },
  // barrels: tall = two layers high, which hides a soldier; otherwise one layer, which doesn't. Every barrel stack explodes when hit.
  refinery: { id: 'refinery', name: 'THE REFINERY', blurb: 'Desert yard. Explosive barrels.', cols: 20, rows: 14, half: [
    { type: 'pipe',    hexes: [[4, 2], [4, 3]] },
    { type: 'slab',    hexes: [[4, 9], [4, 10]] },
    { type: 'crates',  hexes: [[6, 6]] },
    { type: 'barrels', hexes: [[6, 7]] },
    { type: 'pump',    hexes: [[7, 11]] },
    { type: 'crates',  hexes: [[7, 3]] },
    { type: 'barrels', hexes: [[8, 3]], tall: true },
    { type: 'stack',   hexes: [[8, 6], [9, 5]] },
    { type: 'barrels', hexes: [[9, 8]], tall: true },
    { type: 'barrels', hexes: [[8, 9]] },
    { type: 'crates',  hexes: [[9, 11]] },
    { type: 'barrels', hexes: [[5, 5]] },
  ], starts: [6, 8, 4, 10, 7, 5, 9, 3] },
  // A long hall: the squads start at its two ends (along: 'z'), 'west' standing for the south one.
  // walks: raised walkways, each one column wide, from one row to another, with a ramp this many hexes long at both ends. high: metres.
  // They're railed, so the only way on or off is along the column. centre: props that are their own mirror image.
  factory: { id: 'factory', name: 'THE FACTORY', blurb: 'Machine hall. High walkways.', cols: 12, rows: 20, along: 'z', high: 2.6, walks: [{ col: 0, from: 2, to: 17, ramp: 2 }], centre: [
    { type: 'press', hexes: [[5, 9], [5, 10], [6, 9], [6, 10]] },
  ], half: [
    { type: 'lathe',      hexes: [[6, 5], [7, 4], [8, 5]] },
    { type: 'compressor', hexes: [[2, 6], [2, 7]] },
    { type: 'crates',     hexes: [[4, 3]], tall: true },
    { type: 'horses',     hexes: [[4, 6]] },
    { type: 'chest',      hexes: [[9, 5]] },
    { type: 'crates',     hexes: [[8, 8]], tall: true },
    { type: 'crates',     hexes: [[3, 9]], tall: true },
    { type: 'crates',     hexes: [[9, 11]], tall: true },
    { type: 'crates',     hexes: [[5, 7]], tall: true },
    { type: 'crates',     hexes: [[2, 2]], tall: true },
    { type: 'crates',     hexes: [[7, 2]] },
    { type: 'barrels',    hexes: [[1, 4]] },
    { type: 'barrels',    hexes: [[10, 7]] },
  ], starts: [5, 7, 3, 9, 6, 4, 8, 2] },
};
export const BOARD_ORDER = ['sector', 'refinery', 'factory'];
export const HEX = 1.5, STEP_X = HEX * 1.5, STEP_Z = HEX * Math.sqrt(3);
// The Campaign's levels in order; each one completed unlocks the next. SLOTS: how many the level screen shows, made or not.
export const CAMPAIGN = ['level1', 'level2'], SLOTS = 3;
// ---- the Campaign's first level: a T of bombed-out streets. Not symmetrical.
// foes: who is waiting and where. They hold still until one of them can see, and so shoot, one of the player's soldiers (see dormant in rules.js).
// The long arm runs west from the crossing (20 hexes), the short arm east (10) and the start street south (9). Each corner building has a way through
// (cut). In the left one a fallen slab (climb) leads up to a ledge with room for two (top), looking down on both streets.
// Each wreck lies across two hexes; turn is a little extra twist, and flip points it the other way.
{ const cols = 36, rows = 14, open = [], add = (c, r) => open.push([c, r]), OX = (cols - 1) * STEP_X / 2, OZ = (rows - .5) * STEP_Z / 2, x = c => c * STEP_X - OX, z = r => r * STEP_Z - OZ;
  for (let r = 0; r < 5; r++) for (let c = 0; c < cols; c++) add(c, r); for (let r = 5; r < rows; r++) for (let c = 20; c < 26; c++) add(c, r);
  const cut = [[19, 8], [18, 8], [18, 9], [17, 8], [17, 7], [17, 6], [17, 5], [16, 5], [16, 6], [16, 7], [16, 8], [26, 8], [27, 7], [27, 8], [28, 5], [28, 6], [28, 7], [28, 8], [29, 5], [29, 6], [29, 7]], climb = [[19, 8], [19, 7], [19, 6], [19, 5], [18, 6]];
  cut.concat(climb.slice(1)).forEach(p => add(...p));
  // edges of the streets and the two corner buildings, in metres. The 3D level and the sight rules both use these.
  const T = { n: z(-.5), s: z(5), w: x(20) - 1.5, e: x(25) + 1.5, west: x(0) - 1.5, east: x(35) + 1.5, south: z(14), lw: x(16) - 1.65, ls: z(9.5), re: x(29) + 1.65, rs: z(9),
    crate: [x(1), z(1.5)], cross: [(x(20) + x(25)) / 2, (z(-.5) + z(5)) / 2],
    lStreet: [x(16) - 1.15, x(17) + 1.1], lStem: [z(8) + .12, z(9.35)], rStreet: [x(28) - 1.1, x(29) + 1.15], rStem: [z(7.4), z(8.75)], wall: .36,
    ledge: { high: 3, x0: x(18) - 1.2, x1: x(20) - 1.5, z0: z(5), z1: z(6), z2: z(6.5), ramp: { x: x(19), x0: x(19) - 1.2, x1: x(20) - 1.5, z0: z(8), z1: z(6) } } };
  BOARDS.level1 = { id: 'level1', name: 'LEVEL 1', blurb: 'Retrieve the crate.', goal: 'RETRIEVE THE CRATE', campaign: true, tutorial: true, foe: 'vermillion', foeMeds: 1, voice: 'l1_intro',
    foes: [{ type: 'infantry', at: [3, 1] }, { type: 'infantry', at: [34, 3] }, { type: 'grenadier', at: [2, 3] }, { type: 'sniper', at: [35, 1] }], /* none of them can see the start street */ cols, rows, open, climb, T, half: [], centre: [
    { type: 'frame', hexes: [[21, 10], [21, 11]], turn: .16 }, { type: 'sedan', hexes: [[24, 5], [24, 6]], turn: -.2 }, { type: 'suv', hexes: [[23, 1], [24, 2]], turn: .1 },
    { type: 'sedan', hexes: [[17, 0], [18, 1]], turn: .12, flip: true }, { type: 'frame', hexes: [[12, 3], [13, 3]], turn: .1 }, { type: 'sedan', hexes: [[8, 1], [9, 0]], turn: -.12 }, { type: 'sedan', hexes: [[5, 3], [6, 4]], turn: .05, flip: true },
    { type: 'frame', hexes: [[28, 1], [29, 1]], turn: .14, flip: true }, { type: 'sedan', hexes: [[32, 3], [33, 3]], turn: -.18 },
    { type: 'barrier', hexes: [[14, 1]], turn: 1.3 }, { type: 'barrier', hexes: [[22, 8]], turn: .2 }, { type: 'barrier', hexes: [[30, 3]], turn: 1.75 }, { type: 'bags', hexes: [[3, 2]], turn: 1.5 }, { type: 'bags', hexes: [[10, 3]], turn: 1.35 }, { type: 'bags', hexes: [[26, 3]], turn: 1.8 },
    { type: 'package', hexes: [[1, 1]] } ],
    starts: [[22, 12], [23, 12], [21, 12], [24, 12], [22, 13], [23, 13], [20, 12], [25, 12]] }; }
BOARDS.level2 = level2(STEP_X, STEP_Z); // the second one has a file of its own
for (const b of Object.values(BOARDS)) {
  const mirror = ([c, r]) => [b.cols - 1 - c, b.rows - 1 - r];
  b.props = [...(b.centre || []), ...b.half, ...b.half.map(p => ({ ...p, mirrored: true, hexes: p.hexes.map(mirror) }))];
  b.barrels = b.props.filter(p => p.type === 'barrels'); b.barrels.forEach((p, i) => { p.barrel = i; }); // at most 30: see gone() in sight.js
  b.blocked = new Set(b.props.filter(p => p.type !== 'barrels').flatMap(p => p.hexes.map(([c, r]) => c + r * b.cols))); // for good; barrels can be cleared
  if (b.open) { const free = new Set(b.open.map(([c, r]) => c + r * b.cols)); for (let i = 0; i < b.cols * b.rows; i++) if (!free.has(i)) b.blocked.add(i); }
  const west = b.campaign ? b.starts : b.starts.map((n, i) => (b.along === 'z' ? [n, b.rows - (i % 2 ? 1 : 2)] : [i % 2 ? 0 : 1, n])); b.spawns = { player: west, enemy: b.foes ? b.foes.map(f => f.at) : west.map(mirror) };
  b.walks = (b.walks || []).flatMap(w => [w, { ...w, col: b.cols - 1 - w.col, from: b.rows - 1 - w.to, to: b.rows - 1 - w.from }]);
}

// ---- the board in play. setBoard() changes all of these together; everything that imports them sees the new values.
// Below: where things really are, in metres. The 3D level and the sight rules both use these.
export let BOARD, COLS, ROWS, PROPS, BLOCKED, BARRELS, SPAWNS, OX, OZ;
export function setBoard(id) {
  BOARD = BOARDS[id]; ({ cols: COLS, rows: ROWS, props: PROPS, blocked: BLOCKED, barrels: BARRELS, spawns: SPAWNS } = BOARD);
  OX = (COLS - 1) * STEP_X / 2; OZ = (ROWS - .5) * STEP_Z / 2; return BOARD;
}
setBoard('sector');
export const center = (c, r) => [c * STEP_X - OX, (r + (c & 1) / 2) * STEP_Z - OZ];
// ---- raised walkways. Where one runs, in metres: its middle line x, its two ends z0 and z1, and how long each ramp is.
export const WALK_HALF = 1.1;
export const walkways = () => BOARD.walks.map(w => ({ ...w, x: center(w.col, 0)[0], z0: center(w.col, w.from)[1] - STEP_Z / 2, z1: center(w.col, w.to)[1] + STEP_Z / 2, run: w.ramp * STEP_Z, high: BOARD.high }));
// height of the floor at a point
export function floorAt(x, z) { if (BOARD.lofts) { for (const l of BOARD.lofts) { const q = z * l.dir; if (x < l.xr || x > l.x1 || q < l.zb || q > l.zf) continue; if (x < l.xt && q < l.zr) return (x - l.xr) / (l.xt - l.xr) * BOARD.T.high; return x >= l.xt || q > l.zu ? BOARD.T.high : 0; } return 0; } if (BOARD.climb) { const L = BOARD.T.ledge, q = L.ramp; return x < L.x0 || x > L.x1 + .1 || z < L.z0 - .1 ? 0 : x >= q.x0 && z >= q.z1 ? Math.max(0, Math.min(1, (q.z0 - z) / (q.z0 - q.z1))) * L.high : z <= L.z2 ? L.high : 0; } if (!BOARD.walks.length) return 0; for (const w of walkways()) if (Math.abs(x - w.x) <= WALK_HALF && z > w.z0 && z < w.z1) return Math.min(1, (z - w.z0) / w.run, (w.z1 - z) / w.run) * w.high; return 0; }
// 0: the ground, 1: a ramp, 2: a walkway
const rung = (c, r) => BOARD.climb.findIndex(p => p[0] === c && p[1] === r);
export const raised = (c, r) => { if (BOARD.lofts) return BOARD.level(c, r); if (BOARD.climb) { const i = rung(c, r); return i < 1 ? 0 : i < 3 ? 1 : 2; } const w = BOARD.walks.find(w => w.col === c && r >= w.from && r <= w.to); return !w ? 0 : r < w.from + w.ramp || r > w.to - w.ramp ? 1 : 2; };
export const lift = (c, r) => (raised(c, r) ? floorAt(...center(c, r)) : 0);
// Can you walk between two hexes next to each other? Railings close the sides of ramps and walkways.
export const linked = (c1, r1, c2, r2) => BOARD.joined ? BOARD.joined(c1, r1, c2, r2) : BOARD.climb ? !(raised(c1, r1) || raised(c2, r2)) || (rung(c1, r1) >= 0 && rung(c2, r2) >= 0 && Math.abs(rung(c1, r1) - rung(c2, r2)) === 1) : c1 === c2 || !(raised(c1, r1) || raised(c2, r2));

// The wrecks and cover in blocks, as [x0, x1, z0, z1, bottom, top] in metres from the middle, the car's nose at +x. Windows and gaps are left open, so they can be shot through; the SUV's cabin is dark and solid.
const both = l => l.flatMap(([a, b, c, d, ...y]) => [[a, b, c, d, ...y], [a, b, -d, -c, ...y]]), BULK = {
  sedan: { w: 4.5, d: 1.8, parts: [[-2.2, 2.2, -.86, .86, .18, .84], [.75, 2, -.75, .75, .84, .98], [-2.2, -1.5, -.75, .75, .84, .92], [-1.25, .3, -.62, .62, 1.34, 1.46], ...both([[.55, .75, .66, .78, .84, 1.12], [.35, .55, .6, .74, 1.1, 1.36], [-.38, -.28, .66, .78, .84, 1.36], [-1.45, -1.25, .6, .76, .84, 1.36], [1.18, 1.7, .6, .86, 0, .2], [-1.56, -1.04, .6, .86, 0, .2], [-.24, -.1, .2, .64, .84, 1.08], [-1.09, -.95, .2, .64, .84, 1.08]])] },
  frame: { w: 4, d: 1.7, parts: [[-1.6, 1.1, -.76, .76, 0, .3], [1.1, 1.75, -.4, .4, .3, .96], [-1.95, -1.75, -.78, .78, .1, .78], [1.75, 1.97, -.6, .6, .1, .75], [-1.5, -1.28, -.56, .56, 1.3, 1.5], [-1.2, -1.08, -.52, .52, 1.3, 1.42], [-.95, .1, -.42, .42, 1.42, 1.5], [0, .28, -.54, .54, 1.38, 1.48], [.2, .4, -.56, .56, 1.26, 1.4], [.38, .6, -.58, .58, 1.12, 1.27], ...both([[1.05, 1.95, .66, .8, .15, .86], [-1.95, -1.1, .66, .8, .15, .82], [.65, 1, .54, .78, .3, 1.1], [.4, .65, .46, .7, 1.04, 1.28], [-1.5, .4, .4, .58, 1.26, 1.47], [-.5, -.2, .52, .74, .3, 1.3], [-1.75, -1.3, .46, .72, .8, 1.3]])] },
  suv: { w: 4.6, d: 1.9, parts: [[-2.2, 2.2, -.9, .9, .34, 1.1], [-2.1, .4, -.74, .74, 1.62, 1.78], [-1.87, .43, -.56, .56, 1.1, 1.92], ...both([[1, 1.75, .6, .92, 0, .36], [-1.75, -1, .6, .92, 0, .36], [.45, .65, .66, .84, 1.1, 1.64], [-.4, -.26, .7, .84, 1.1, 1.64], [-1.3, -1.16, .7, .84, 1.1, 1.64], [-2.16, -2, .66, .84, 1.1, 1.64]])] },
  barrier: { w: 2.9, d: .82, parts: [[-1.2, 1.15, -.4, .4, 0, .2], [-1.18, 1.1, -.2, .2, .2, .95]] }, bags: { w: 2.5, d: .9, parts: [[-1.2, 1.2, -.42, .42, 0, .48], [-1.15, 1.15, -.4, .4, .48, .97]] }, package: { w: 1, d: .42, parts: [[-.5, .5, -.21, .21, 0, .4]] },
  van: { w: 5.2, d: 1.96, parts: [[-2.58, .7, -.97, .97, .36, 2.44], [.7, 1.25, -.95, .95, .36, 1.35], [1.25, 2.55, -.92, .92, .36, 1.2], [.6, 1, -.9, .9, 1.95, 2.35], ...both([[1, 1.5, .8, .95, 1.35, 1.9], [1.35, 2.03, .62, .95, 0, .4], [-1.85, -1.15, .62, .95, 0, .4]])] },
  dumpster: { w: 1.9, d: .95, parts: [[-.9, .9, -.45, .45, .08, 1.06]] }, cases: { w: 1.1, d: .66, parts: [[-.54, .54, -.32, .32, 0, 1]] },
  ship: { w: 13.4, d: 12.2, parts: [[-4.3, 4, -1.7, 1.7, 1.1, 4.8], [-4.3, 2.4, -2.6, 2.6, 1.5, 3.9], [4, 5.7, -1, 1, 1.9, 3.4], [-5.9, -4.3, -1.9, 1.9, 3.5, 4.8], [-7.2, -5.6, -1.85, 1.85, 0, .6], [-5.6, -4.3, -1.85, 1.85, .4, 1.1], ...both([[1.2, 3, 3.6, 5.4, 2.45, 4.8], [-3, 2.5, 2.4, 3.8, 3.8, 4.4], [2.8, 3.7, 1.7, 2.7, 0, 1.6], [-1.8, -.9, 1.7, 2.7, 0, 1.6]])] } };
// ---- what blocks the view on a level with no measured shapes (see here() in sight.js): boxes as { x, z: middle, w, d: size, a: turned by, y: [bottom, top, ...] }
export function solids() {
  if (BOARD.street) return streetSolids(BOARD, place, BULK);
  const b = BOARD, t = b.T, k = t.wall, L = t.ledge, out = [], box = (x0, x1, z0, z1, ...y) => out.push({ x: (x0 + x1) / 2, z: (z0 + z1) / 2, w: x1 - x0, d: z1 - z0, a: 0, y: y.length ? y : [0, 4.8] });
  // a broken doorway: the wall above it, and ragged sides that close in towards the top (see doorway() in city.js). at: the wall's face, side: it runs along z
  const door = ([a, b], top, at, side) => { const w = b - a, put = (p, q, lo, hi) => (side ? box(at, at + k, p, q, lo, hi) : box(p, q, at, at + k, lo, hi)); put(a, b, top + .07, 4.8);
    for (let i = 0; i < 8; i++) { const lo = i / 8 * top, hi = (i + 1) / 8 * top, f = (i + .5) / 8, l = f < .72 ? f / .72 * .18 : .18 + (w * .3 - .18) * (f - .72) / .28, r = f < .7 ? f / .7 * .1 : .1 + (w * .28 - .1) * (f - .7) / .3; put(a, a + l, lo, hi); put(b - r, b, lo, hi); } };
  box(t.west - 2, t.east + 2, t.n - 1, t.n); box(t.west - 1.6, t.west, t.n, t.s, 0, 2.8); box(t.east, t.east + 1.6, t.n, t.s, 0, 2.8); box(t.w, t.e, t.south, t.south + 1.6, 0, 2.8); // north side, then the barricades
  box(t.west - 2, t.lw, t.s, t.s + 1); box(t.lw - k, t.lw, t.s + 1, t.ls); box(t.lw, t.w, t.ls, t.ls + k); box(t.w - 1, t.w, t.ls + k, t.south + 2); // left of the start street
  box(t.lw, t.lStreet[0], t.s, t.s + k); door(t.lStreet, 2.75, t.s, false); box(L.x0, L.x1, L.z0, L.z0 + .3, 0, 3.75); box(L.x1 - .3, L.x1, L.z0 + .3, L.z1, 0, 3.75); box(L.x0, L.x1 - .3, L.z0 + .3, L.z1, 0, 3); box(L.x0, L.ramp.x0, L.z1, L.z2, 0, 3); // the ledge and its broken wall
  for (let i = 0; i < 8; i++) { const q = L.ramp, d = (q.z0 - q.z1) / 8; box(q.x0, q.x1, q.z1 + i * d, q.z1 + (i + 1) * d, 0, L.high * (7.5 - i) / 8); }
  box(t.w - k, t.w, L.z1, 1.6, 0, 3.74); box(t.w - k, t.w, 1.6, t.lStem[0], 0, 3.95); door(t.lStem, 2.7, t.w - k, true); box(t.w - k, t.w, t.lStem[1], t.ls);
  box(t.re, t.east + 2, t.s, t.s + 1); box(t.re, t.re + k, t.s + 1, t.rs); box(t.e, t.re, t.rs, t.rs + k); box(t.e, t.e + 1, t.rs + k, t.south + 2); // right of it
  box(t.e, t.rStreet[0], t.s, t.s + k); door(t.rStreet, 2.85, t.s, false); box(t.rStreet[1], t.re, t.s, t.s + k); box(t.e, t.e + k, t.s + k, t.rStem[0]); door(t.rStem, 2.8, t.e, true); box(t.e, t.e + k, t.rStem[1], t.rs);
  // indoors: the counter on the left; on the right a piece of floor lying at a slant, and the heaps under it
  out.push({ x: -3.5, z: 6.1, w: 2.3, d: .8, a: .22, y: [.06, 1] }, { x: 20.9, z: -1.9, w: 2.4, d: 4.4, a: .3, parts: Array.from({ length: 12 }, (_, i) => { const x = -1.2 + i * .2, y = 1.6 + (x + .1) * Math.tan(.62); return [x, x + .2, -2.2, 2.2, y - .24, y + .24]; }) });
  for (const [x, z, r, h] of [[20.2, -2.6, .75, .9], [21, -.4, .6, .55], [19.6, -.4, .45, .5]]) box(x - r, x + r, z - r, z + r, 0, h);
  for (const p of b.props) { const q = place(p), s = BULK[p.type]; if (s) out.push({ x: q.x, z: q.z, w: s.w, d: s.d, a: q.a, parts: s.parts }); }
  return out;
}
// where a prop stands and which way it points, from the hexes it covers
export function place(p) { if (p.type === 'ship') return { x: BOARD.T.ship[0], z: BOARD.T.ship[1], a: 0 }; const l = p.hexes.map(h => center(...h)), x = l.reduce((n, v) => n + v[0], 0) / l.length, z = l.reduce((n, v) => n + v[1], 0) / l.length, a = l[1] ? Math.atan2(-(l[1][1] - l[0][1]), l[1][0] - l[0][0]) : 0; return { x, z, a: a + (p.turn || 0) + (p.flip ? Math.PI : 0) }; }
