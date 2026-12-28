// Pure rules engine. No graphics, no timers: everything here can run in a test.
import { UNITS, MED_PACK, BARREL_BLAST, EVASIVENESS, TOUGHNESS, accuracyLoss, MIN_HIT, startsWest } from './data.js';
import { COLS, ROWS, BLOCKED, BARRELS, SPAWNS, BOARD, setBoard, linked } from './level.js'; import { look, lineOfSight, gone } from './sight.js';
export { lineOfSight, gone };

export const idx = (c, r) => c + r * COLS;
export const at = i => [i % COLS, Math.floor(i / COLS)];
export const inBoard = (c, r) => c >= 0 && c < COLS && r >= 0 && r < ROWS;
// Barrels are in the way until they've gone off. Without a match (s), every barrel is still standing.
export const passable = (c, r, s) => inBoard(c, r) && !BLOCKED.has(idx(c, r)) && !(s ? s.barrels.some(b => b.hp > 0 && b.col === c && b.row === r) : BARRELS.some(p => p.hexes[0][0] === c && p.hexes[0][1] === r));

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
// Where someone could walk to from here in one step, soldiers aside.
export const steps = (c, r, s) => neighbors(c, r).filter(([a, b]) => linked(c, r, a, b) && passable(a, b, s));
// % chance to hit at a distance. Adjacent never misses; every hex further takes some off, more against high Evasiveness.
export const hitChance = (type, d, evade = 0) => (d <= 1 ? 100 : Math.max(MIN_HIT, Math.round(100 - accuracyLoss(UNITS[type].acc) * (d - 1) * (1 + EVASIVENESS * evade))));
export const toughen = (n, tough = 0) => Math.max(1, Math.round(n * (1 - TOUGHNESS * tough))); // what's left of a hit after Toughness
export const damageAt = (type, d, tough = 0) => toughen(UNITS[type].dmg.find(([max]) => d <= max)[1], tough);

let uid = 0;
const makeUnit = (type, side, team, [col, row], n) => {
  const { name, speed, acc, evade, tough, hp, shots } = UNITS[type];
  return { id: `${side}-${++uid}`, n, type, side, team, name, speed, acc, evade, tough, hp, maxHp: hp, shots, col, row };
};
// Turns alternate: player's 1st soldier, enemy's 1st, player's 2nd, enemy's 2nd... Each side works down its own
// roster, skips the fallen, and starts again from the top.
export function createBattle({ player, meds = 0, enemy, enemyMeds = 0, team = 'azure', foe = team === 'azure' ? 'vermillion' : 'azure', rng = Math.random, board = 'sector' }) {
  if (BOARD.id !== board) setBoard(board);
  const west = BOARD.campaign || startsWest(team, foe), home = west ? SPAWNS : { player: SPAWNS.enemy, enemy: SPAWNS.player }; // each team starts under its own banners
  const s = {
    teams: { player: team, enemy: foe, west: west ? team : foe, east: west ? foe : team },
    dormant: !!BOARD.campaign && enemy.length > 0, // the enemy waits, unseen, until spring()
    side: 'player', active: null, used: 0, acted: false, quiet: 0, over: false, winner: null, rng, last: { player: 0, enemy: 0 },
    meds: { player: meds, enemy: enemyMeds }, board,
    barrels: BARRELS.map((p, i) => ({ id: `barrel-${i}`, barrel: true, i, name: 'BARRELS', col: p.hexes[0][0], row: p.hexes[0][1], tall: !!p.tall, evade: 0, tough: 0, hp: 1, maxHp: 1 })),
    units: [
      ...player.map((t, i) => makeUnit(t, 'player', team, home.player[i], i + 1)),
      ...enemy.map((t, i) => makeUnit(t, 'enemy', foe, home.enemy[i], i + 1)),
    ],
    tally: { shots: 0, hits: 0, kills: 0, lost: 0, damage: 0 },
  };
  s.active = s.units[0]; s.last.player = 1;
  return s;
}
const after = (s, side, n) => { const l = alive(s, side); return l.find(u => u.n > n) || l[0]; };
const next = (s, side) => s.dormant ? 'player' : (alive(s, other(side)).length ? other(side) : side); // with nobody on the other side, your own squad keeps taking turns
// The next `count` soldiers to act, starting with the active one.
export function queue(s, count = 7) {
  const out = [s.active], last = { ...s.last }; let side = s.side;
  while (out.length < count) { side = next(s, side); const u = after(s, side, last[side]); if (!u) break; last[side] = u.n; out.push(u); }
  return out;
}
export function endTurn(s) {
  if (s.over) return null;
  s.side = next(s, s.side); s.active = after(s, s.side, s.last[s.side]); s.last[s.side] = s.active.n; s.used = 0; s.acted = false; s.quiet++; // quiet = soldier turns since anyone fired
  return s.active;
}
export const alive = (s, side) => s.units.filter(u => u.hp > 0 && (!side || u.side === side));
export const unitAt = (s, c, r) => s.units.find(u => u.hp > 0 && u.col === c && u.row === r);
export const other = side => (side === 'player' ? 'enemy' : 'player');
export const stepsLeft = (s, u) => (u === s.active && !s.over ? Math.max(0, u.speed - s.used) : 0);

// ---- an ambush: the enemy holds still until one of them can see, and so shoot, one of the player's soldiers.
// The enemy with the best shot at anyone right now, or null.
export const spotted = s => alive(s, 'enemy').flatMap(e => targets(s, e).map(t => [e, shot(s, e, t).hit])).sort((a, b) => b[1] - a[1])[0]?.[0] || null;
// Walking to a hex: the first one on the way where that happens, or null if they get there unseen.
export function tripped(s, u, c, r) { const p = pathTo(s, u, c, r), was = [u.col, u.row]; let at = null; for (const h of p || []) { [u.col, u.row] = h; if (spotted(s)) { at = h; break; } } [u.col, u.row] = was; return at; }
// It begins. first: who on the enemy's side goes first.
export function spring(s, first) { s.dormant = false; s.quiet = 0; if (first) s.last.enemy = first.n - 1; }
// Campaign rating: one star for winning, two with half the squad or more still standing, three with nobody lost.
export function stars(s) { if (s.winner !== 'player') return 0; const all = s.units.filter(u => u.side === 'player').length, left = alive(s, 'player').length; return left === all ? 3 : left * 2 >= all ? 2 : 1; }

// Map of tile index -> { d, prev } for every tile the unit can reach.
export function reachable(s, u, max = stepsLeft(s, u)) {
  const start = idx(u.col, u.row), out = new Map([[start, { d: 0, prev: -1 }]]), q = [start];
  for (let h = 0; h < q.length; h++) {
    const cur = q[h], { d } = out.get(cur);
    if (d >= max) continue;
    for (const [c, r] of steps(...at(cur), s)) {
      const i = idx(c, r);
      if (out.has(i) || unitAt(s, c, r)) continue;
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

// see: not fully behind an obstacle. by: the soldier covering what would show. sight: enough of them is in plain view, so they can be shot.
// It has to work both ways: nobody is shot by someone they couldn't see from where they stand.
export function shot(s, u, t, c = u.col, r = u.row) {
  const d = distance(c, r, t.col, t.row), { see, by, clear } = look(s, u, t, c, r), back = !see || !!t.barrel || lineOfSight(t.col, t.row, c, r, s);
  return { d, see: see && back, by: back ? by : null, sight: clear && back, hit: hitChance(u.type, d, t.evade), dmg: t.barrel ? 0 : damageAt(u.type, d, t.tough) };
}
export const targets = (s, u, c = u.col, r = u.row) => alive(s, other(u.side)).filter(t => shot(s, u, t, c, r).sight);
// barrels in plain view, which can be shot like a soldier
export const barrelTargets = (s, u, c = u.col, r = u.row) => s.barrels.filter(b => b.hp > 0 && shot(s, u, b, c, r).sight);
export const canAct = (s, u) => u === s.active && !s.acted && !s.over;

// whether a hit from this far away also stuns
export const stuns = (u, d) => { const k = UNITS[u.type].stun; return k === true || d <= (k || 0); };
// Everyone next to the target, who a grenade also catches: enemies, teammates and the shooter (standing at c, r). Not through a wall.
export const splashed = (s, u, t, c = u.col, r = u.row) => (UNITS[u.type].splash && !t.barrel ? alive(s).filter(x => { if (x === t) return false; const [a, b] = x === u ? [c, r] : [x.col, x.row]; return distance(a, b, t.col, t.row) === 1 && (lineOfSight(t.col, t.row, a, b, s) || lineOfSight(a, b, t.col, t.row, s)); }) : []);
// Barrels a hit sets off: the one that was shot, or any next to a soldier hit by a grenade.
const lit = (s, u, t) => (t.barrel ? [t] : UNITS[u.type].splash ? s.barrels.filter(b => b.hp > 0 && distance(b.col, b.row, t.col, t.row) === 1) : []);
// What a hit on t would set off, in order: each barrel stack and who its blast catches, of either side. One blast sets off the next.
export function chain(s, u, t) {
  const out = lit(s, u, t), seen = new Set(out);
  for (let i = 0; i < out.length; i++) for (const b of s.barrels) if (b.hp > 0 && !seen.has(b) && distance(b.col, b.row, out[i].col, out[i].row) === 1) { seen.add(b); out.push(b); }
  return out.map(b => ({ barrel: b, hurt: alive(s).filter(x => distance(x.col, x.row, b.col, b.row) === 1) }));
}
export const blastOn = x => toughen(BARREL_BLAST, x.tough);
export function attack(s, u, t) {
  const q = shot(s, u, t);
  if (!canAct(s, u) || t.hp <= 0 || t.side === u.side || !q.sight) return null;
  const roll = 1 + Math.floor(s.rng() * 100), hit = roll <= q.hit;
  s.acted = true; s.quiet = 0;
  const fuse = hit ? chain(s, u, t) : [], dealt = hit ? Math.min(t.hp, q.dmg) : 0;
  t.hp -= dealt;
  const killed = t.hp <= 0, stunned = hit && !killed && !t.barrel && stuns(u, q.d) && !t.stunned; if (stunned) t.stunned = true;
  const splash = hit && !t.barrel ? splashed(s, u, t).map(x => { const n = Math.min(x.hp, toughen(UNITS[u.type].splash, x.tough)); x.hp -= n; return { unit: x, dealt: n, killed: x.hp <= 0 }; }) : [];
  const blasts = fuse.map(({ barrel, hurt }) => { barrel.hp = 0; return { barrel, hurt: hurt.filter(x => x.hp > 0).map(x => { const n = Math.min(x.hp, blastOn(x)); x.hp -= n; return { unit: x, dealt: n, killed: x.hp <= 0 }; }) }; });
  const all = [{ unit: t, dealt, killed: killed && !t.barrel }, ...splash, ...blasts.flatMap(b => b.hurt)], down = side => all.filter(x => x.killed && x.unit.side === side).length;
  if (u.side === 'player') {
    s.tally.shots++; if (hit) s.tally.hits++; s.tally.damage += all.reduce((n, x) => n + (x.unit.side === 'enemy' ? x.dealt : 0), 0);
  }
  s.tally.kills += down('enemy'); s.tally.lost += down('player');
  // a blast can take the last of both squads at once; then whoever fired wins
  if (!alive(s, other(u.side)).length) { s.winner = u.side; s.over = true; } else if (!alive(s, u.side).length) { s.winner = other(u.side); s.over = true; }
  return { roll, chance: q.hit, d: q.d, hit, dealt, killed, splash, stunned, blasts };
}
// A stunned soldier's turn comes round as usual, but they lose it. True (and the stun wears off) when that's the active soldier now.
export function wakes(s) { const u = s.active; if (!u || !u.stunned || s.over) return false; u.stunned = false; return true; }
// Power-ups don't use the turn's action: use them before or after attacking, as many as you have.
export const canHeal = (s, u) => u === s.active && !s.over && s.meds[u.side] > 0 && u.hp < u.maxHp;
export function heal(s, u) {
  if (!canHeal(s, u)) return 0;
  const b = u.hp; u.hp = Math.min(u.maxHp, u.hp + MED_PACK.heal); s.meds[u.side]--;
  return u.hp - b;
}
