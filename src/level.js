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
