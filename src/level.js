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
for (const b of Object.values(BOARDS)) {
  const mirror = ([c, r]) => [b.cols - 1 - c, b.rows - 1 - r];
  b.props = [...(b.centre || []), ...b.half, ...b.half.map(p => ({ ...p, mirrored: true, hexes: p.hexes.map(mirror) }))];
  b.barrels = b.props.filter(p => p.type === 'barrels'); b.barrels.forEach((p, i) => { p.barrel = i; }); // at most 30: see gone() in sight.js
  b.blocked = new Set(b.props.filter(p => p.type !== 'barrels').flatMap(p => p.hexes.map(([c, r]) => c + r * b.cols))); // for good; barrels can be cleared
  const west = b.starts.map((n, i) => (b.along === 'z' ? [n, b.rows - (i % 2 ? 1 : 2)] : [i % 2 ? 0 : 1, n])); b.spawns = { player: west, enemy: west.map(mirror) };
  b.walks = (b.walks || []).flatMap(w => [w, { ...w, col: b.cols - 1 - w.col, from: b.rows - 1 - w.to, to: b.rows - 1 - w.from }]);
}

// ---- the board in play. setBoard() changes all of these together; everything that imports them sees the new values.
// Below: where things really are, in metres. The 3D level and the sight rules both use these.
export const HEX = 1.5, STEP_X = HEX * 1.5, STEP_Z = HEX * Math.sqrt(3);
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
export function floorAt(x, z) { if (!BOARD.walks.length) return 0; for (const w of walkways()) if (Math.abs(x - w.x) <= WALK_HALF && z > w.z0 && z < w.z1) return Math.min(1, (z - w.z0) / w.run, (w.z1 - z) / w.run) * w.high; return 0; }
// 0: the ground, 1: a ramp, 2: a walkway
export const raised = (c, r) => { const w = BOARD.walks.find(w => w.col === c && r >= w.from && r <= w.to); return !w ? 0 : r < w.from + w.ramp || r > w.to - w.ramp ? 1 : 2; };
export const lift = (c, r) => (raised(c, r) ? floorAt(...center(c, r)) : 0);
// Can you walk between two hexes next to each other? Railings close the sides of ramps and walkways.
export const linked = (c1, r1, c2, r2) => c1 === c2 || !(raised(c1, r1) || raised(c2, r2));
