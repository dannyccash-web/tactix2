// Pure rules engine. No graphics, no timers: everything here can run in a test.
import { UNITS, MOVE_POOL, MED_PACK } from './data.js';
import { COLS, ROWS, BLOCKED, SPAWNS } from './level.js';

export const idx = (c, r) => c + r * COLS;
export const at = i => [i % COLS, Math.floor(i / COLS)];
export const inBoard = (c, r) => c >= 0 && c < COLS && r >= 0 && r < ROWS;
export const passable = (c, r) => inBoard(c, r) && !BLOCKED.has(idx(c, r));

const cube = (c, r) => { const z = r - (c - (c & 1)) / 2; return [c, -c - z, z]; };
const uncube = (x, z) => [x, z + (x - (x & 1)) / 2];

export function distance(c1, r1, c2, r2) {
  const a = cube(c1, r1), b = cube(c2, r2);
  return Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1]), Math.abs(a[2] - b[2]));
}
const EVEN = [[1, 0], [1, -1], [0, -1], [-1, -1], [-1, 0], [0, 1]];
const ODD = [[1, 1], [1, 0], [0, -1], [-1, 0], [-1, 1], [0, 1]];
export function neighbors(c, r) {
  return ((c & 1) ? ODD : EVEN).map(([dc, dr]) => [c + dc, r + dr]).filter(([a, b]) => inBoard(a, b));
}
function round(x, y, z) {
  let a = Math.round(x), b = Math.round(y), c = Math.round(z);
  const dx = Math.abs(a - x), dy = Math.abs(b - y), dz = Math.abs(c - z);
  if (dx > dy && dx > dz) a = -b - c; else if (dy <= dz) c = -a - b;
  return [a, c];
}
// A line that runs exactly along a hex edge is clear if either side of it is
// clear. That keeps sight mutual: if you can see them, they can see you.
export function lineOfSight(c1, r1, c2, r2) {
  const n = distance(c1, r1, c2, r2);
  if (n <= 1) return true;
  const a = cube(c1, r1), b = cube(c2, r2);
  return [1e-4, -1e-4].some(e => {
    for (let i = 1; i < n; i++) {
      const t = i / n, l = k => a[k] + (b[k] - a[k]) * t;
      const [x, z] = round(l(0) + e, l(1) + e, l(2) - 2 * e);
      const [c, r] = uncube(x, z);
      if (!passable(c, r)) return false;
    }
    return true;
  });
}

// Chance that d10 + atk beats d10 + def. Ties miss.
export function hitChance(atk, def) {
  let n = 0;
  for (let a = 1; a <= 10; a++) for (let d = 1; d <= 10; d++) if (a + atk > d + def) n++;
  return n / 100;
}

let uid = 0;
const makeUnit = (type, side, [col, row], n) => ({
  id: `${side}-${++uid}`, n, type, side, ...stats(type), maxHp: UNITS[type].hp,
  col, row, used: 0, attacked: false,
});
const stats = t => { const { name, speed, range, atk, def, dmg, hp, shots } = UNITS[t]; return { name, speed, range, atk, def, dmg, hp, shots }; };

export function createBattle({ player, meds = 0, enemy, enemyMeds = 0, rng = Math.random }) {
  return {
    turn: 1, side: 'player', phase: 'move', pool: MOVE_POOL, winner: null, rng,
    meds: { player: meds, enemy: enemyMeds },
    units: [
      ...player.map((t, i) => makeUnit(t, 'player', SPAWNS.player[i], i + 1)),
      ...enemy.map((t, i) => makeUnit(t, 'enemy', SPAWNS.enemy[i], i + 1)),
    ],
    tally: { shots: 0, hits: 0, kills: 0, lost: 0, damage: 0 },
  };
}
export const alive = (s, side) => s.units.filter(u => u.hp > 0 && (!side || u.side === side));
export const unitAt = (s, c, r) => s.units.find(u => u.hp > 0 && u.col === c && u.row === r);
export const other = side => (side === 'player' ? 'enemy' : 'player');
export const stepsLeft = (s, u) => Math.max(0, Math.min(u.speed - u.used, s.pool));

// Map of tile index -> { d, prev } for every tile the unit can reach.
export function reachable(s, u, max = stepsLeft(s, u)) {
  const start = idx(u.col, u.row), out = new Map([[start, { d: 0, prev: -1 }]]), q = [start];
  for (let h = 0; h < q.length; h++) {
    const cur = q[h], { d } = out.get(cur);
    if (d >= max) continue;
    for (const [c, r] of neighbors(...at(cur))) {
      const i = idx(c, r);
      if (out.has(i) || !passable(c, r) || unitAt(s, c, r)) continue;
      out.set(i, { d: d + 1, prev: cur }); q.push(i);
    }
  }
  out.delete(start);
  return out;
}
export function pathTo(s, u, c, r) {
  const m = reachable(s, u); let i = idx(c, r);
  if (!m.has(i)) return null;
  const p = [];
  while (m.has(i)) { p.unshift(at(i)); i = m.get(i).prev; }
  return p;
}
export function move(s, u, c, r) {
  if (s.phase !== 'move' || u.side !== s.side || u.hp <= 0) return null;
  const p = pathTo(s, u, c, r);
  if (!p) return null;
  u.used += p.length; s.pool -= p.length; u.col = c; u.row = r;
  return p;
}

export function targetStatus(u, t) {
  const d = distance(u.col, u.row, t.col, t.row), range = d <= u.range, sight = lineOfSight(u.col, u.row, t.col, t.row);
  return { d, range, sight, ok: range && sight };
}
export const targets = (s, u) => alive(s, other(u.side)).filter(t => targetStatus(u, t).ok);
export const canAttack = (s, u) => s.phase === 'attack' && u.side === s.side && u.hp > 0 && !u.attacked;

export function attack(s, u, t) {
  if (!canAttack(s, u) || t.hp <= 0 || t.side === u.side || !targetStatus(u, t).ok) return null;
  const d10 = () => 1 + Math.floor(s.rng() * 10);
  const a = d10(), d = d10(), hit = a + u.atk > d + t.def;
  u.attacked = true;
  const dealt = hit ? Math.min(t.hp, u.dmg) : 0;
  t.hp -= dealt;
  const killed = t.hp <= 0;
  if (u.side === 'player') {
    s.tally.shots++; if (hit) s.tally.hits++; if (killed) s.tally.kills++; s.tally.damage += dealt;
  } else if (killed) s.tally.lost++;
  if (!alive(s, t.side).length) { s.winner = u.side; s.phase = 'over'; }
  return { a, d, atk: u.atk, def: t.def, hit, dealt, killed };
}
export const canHeal = (s, u) => s.phase !== 'over' && s.meds[u.side] > 0 && u.side === s.side && u.hp > 0 && u.hp < u.maxHp;
export function heal(s, u) {
  if (!canHeal(s, u)) return 0;
  const b = u.hp; u.hp = Math.min(u.maxHp, u.hp + MED_PACK.heal); s.meds[u.side]--;
  return u.hp - b;
}
export function toAttackPhase(s) { if (s.phase === 'move') s.phase = 'attack'; }
export function endTurn(s) {
  if (s.phase === 'over') return;
  s.side = other(s.side);
  if (s.side === 'player') s.turn++;
  s.phase = 'move'; s.pool = MOVE_POOL;
  for (const u of alive(s, s.side)) { u.used = 0; u.attacked = false; }
}
