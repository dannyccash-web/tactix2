// Pure rules engine. No graphics, no timers: everything here can run in a test.
import { UNITS, MED_PACK, DEF_PENALTY, MIN_HIT } from './data.js';
import { COLS, ROWS, BLOCKED, SPAWNS, center, hitSolid, hitBody } from './level.js';

export const idx = (c, r) => c + r * COLS;
export const at = i => [i % COLS, Math.floor(i / COLS)];
export const inBoard = (c, r) => c >= 0 && c < COLS && r >= 0 && r < ROWS;
export const passable = (c, r) => inBoard(c, r) && !BLOCKED.has(idx(c, r));

const cube = (c, r) => { const z = r - (c - (c & 1)) / 2; return [c, -c - z, z]; };

export function distance(c1, r1, c2, r2) {
  const a = cube(c1, r1), b = cube(c2, r2);
  return Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1]), Math.abs(a[2] - b[2]));
}
const EVEN = [[1, 0], [1, -1], [0, -1], [-1, -1], [-1, 0], [0, 1]];
const ODD = [[1, 1], [1, 0], [0, -1], [-1, 0], [-1, 1], [0, 1]];
export function neighbors(c, r) {
  return ((c & 1) ? ODD : EVEN).map(([dc, dr]) => [c + dc, r + dr]).filter(([a, b]) => inBoard(a, b));
}
// Can one tile see another? True when a straight line between them misses the real outline of every obstacle.
const seen = new Map();
export function lineOfSight(c1, r1, c2, r2) {
  const a = idx(c1, r1), b = idx(c2, r2), k = Math.min(a, b) * 1000 + Math.max(a, b);
  if (!seen.has(k)) seen.set(k, hitSolid(center(c1, r1), center(c2, r2)) === 1);
  return seen.get(k);
}
// The first soldier, from either side, standing in the way of a shot from (c, r) at t.
export function inTheWay(s, u, t, c = u.col, r = u.row) {
  const a = center(c, r), b = center(t.col, t.row); let best = 1, who = null;
  for (const x of s.units) { if (x.hp <= 0 || x.id === u.id || x.id === t.id) continue; const k = hitBody(a, b, center(x.col, x.row)); if (k < best) { best = k; who = x; } }
  return who;
}

// % chance to hit at a distance. Adjacent never misses; after that the shooter's aim and the target's Defense count.
export const hitChance = (type, d, def = 0) => (d <= 1 ? 100 : Math.max(MIN_HIT, Math.min(100, 100 - UNITS[type].drop * (d - 1) - DEF_PENALTY * def)));
export const damageAt = (type, d) => UNITS[type].dmg.find(([max]) => d <= max)[1];

let uid = 0;
const makeUnit = (type, side, [col, row], n) => {
  const { name, speed, def, hp, shots } = UNITS[type];
  return { id: `${side}-${++uid}`, n, type, side, name, speed, def, hp, maxHp: hp, shots, col, row };
};
// Turns alternate: player's 1st soldier, enemy's 1st, player's 2nd, enemy's 2nd... Each side works down its own
// roster, skips the fallen, and starts again from the top.
export function createBattle({ player, meds = 0, enemy, enemyMeds = 0, rng = Math.random }) {
  const s = {
    side: 'player', active: null, used: 0, acted: false, quiet: 0, over: false, winner: null, rng, last: { player: 0, enemy: 0 },
    meds: { player: meds, enemy: enemyMeds },
    units: [
      ...player.map((t, i) => makeUnit(t, 'player', SPAWNS.player[i], i + 1)),
      ...enemy.map((t, i) => makeUnit(t, 'enemy', SPAWNS.enemy[i], i + 1)),
    ],
    tally: { shots: 0, hits: 0, kills: 0, lost: 0, damage: 0 },
  };
  s.active = s.units[0]; s.last.player = 1;
  return s;
}
const after = (s, side, n) => { const l = alive(s, side); return l.find(u => u.n > n) || l[0]; };
// The next `count` soldiers to act, starting with the active one.
export function queue(s, count = 7) {
  const out = [s.active], last = { ...s.last }; let side = s.side;
  while (out.length < count) { side = other(side); const u = after(s, side, last[side]); if (!u) break; last[side] = u.n; out.push(u); }
  return out;
}
export function endTurn(s) {
  if (s.over) return null;
  s.side = other(s.side); s.active = after(s, s.side, s.last[s.side]); s.last[s.side] = s.active.n; s.used = 0; s.acted = false; s.quiet++; // quiet = soldier turns since anyone fired
  return s.active;
}
export const alive = (s, side) => s.units.filter(u => u.hp > 0 && (!side || u.side === side));
export const unitAt = (s, c, r) => s.units.find(u => u.hp > 0 && u.col === c && u.row === r);
export const other = side => (side === 'player' ? 'enemy' : 'player');
export const stepsLeft = (s, u) => (u === s.active && !s.over ? Math.max(0, u.speed - s.used) : 0);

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
  if (u !== s.active || s.over) return null;
  const p = pathTo(s, u, c, r);
  if (!p) return null;
  s.used += p.length; u.col = c; u.row = r;
  return p;
}

// see: no obstacle between them. by: a soldier in the line of fire. sight: a clear shot, nothing in between.
export function shot(s, u, t, c = u.col, r = u.row) {
  const d = distance(c, r, t.col, t.row), see = lineOfSight(c, r, t.col, t.row), by = see ? inTheWay(s, u, t, c, r) : null;
  return { d, see, by, sight: see && !by, hit: hitChance(u.type, d, t.def), dmg: damageAt(u.type, d) };
}
export const targets = (s, u, c = u.col, r = u.row) => alive(s, other(u.side)).filter(t => shot(s, u, t, c, r).sight);
export const canAct = (s, u) => u === s.active && !s.acted && !s.over;

export function attack(s, u, t) {
  const q = shot(s, u, t);
  if (!canAct(s, u) || t.hp <= 0 || t.side === u.side || !q.sight) return null;
  const roll = 1 + Math.floor(s.rng() * 100), hit = roll <= q.hit;
  s.acted = true; s.quiet = 0;
  const dealt = hit ? Math.min(t.hp, q.dmg) : 0;
  t.hp -= dealt;
  const killed = t.hp <= 0;
  if (u.side === 'player') {
    s.tally.shots++; if (hit) s.tally.hits++; if (killed) s.tally.kills++; s.tally.damage += dealt;
  } else if (killed) s.tally.lost++;
  if (!alive(s, t.side).length) { s.winner = u.side; s.over = true; }
  return { roll, chance: q.hit, d: q.d, hit, dealt, killed };
}
export const canHeal = (s, u) => canAct(s, u) && s.meds[u.side] > 0 && u.hp < u.maxHp;
export function heal(s, u) {
  if (!canHeal(s, u)) return 0;
  const b = u.hp; u.hp = Math.min(u.maxHp, u.hp + MED_PACK.heal); s.meds[u.side]--; s.acted = true;
  return u.hp - b;
}
