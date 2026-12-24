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
};
export const BOARD_ORDER = ['sector', 'refinery'];
for (const b of Object.values(BOARDS)) {
  const mirror = ([c, r]) => [b.cols - 1 - c, b.rows - 1 - r];
  b.props = [...b.half, ...b.half.map(p => ({ ...p, mirrored: true, hexes: p.hexes.map(mirror) }))];
  b.barrels = b.props.filter(p => p.type === 'barrels'); b.barrels.forEach((p, i) => { p.barrel = i; }); // at most 30: see gone() in sight.js
  b.blocked = new Set(b.props.filter(p => p.type !== 'barrels').flatMap(p => p.hexes.map(([c, r]) => c + r * b.cols))); // for good; barrels can be cleared
  const west = b.starts.map((r, i) => [i % 2 ? 0 : 1, r]); b.spawns = { player: west, enemy: west.map(mirror) };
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
