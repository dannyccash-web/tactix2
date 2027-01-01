// Pure rules engine. No graphics, no timers: everything here can run in a test.
import { UNITS, MED_PACK, MINE, EVASIVENESS, TOUGHNESS, accuracyLoss, MIN_HIT, startsWest } from './data.js';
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
export function createBattle({ player, meds = 0, mines = 0, enemy, enemyMeds = 0, enemyMines = 0, team = 'azure', foe = team === 'azure' ? 'vermillion' : 'azure', rng = Math.random, board = 'sector' }) {
  if (BOARD.id !== board) setBoard(board);
  const west = BOARD.campaign || startsWest(team, foe), home = west ? { ...SPAWNS } : { player: SPAWNS.enemy, enemy: SPAWNS.player }; // each team starts under its own banners
  if (BOARD.posts && enemy.length) { const left = { sniper: [...BOARD.posts.sniper], other: [...BOARD.posts.other] }; home.enemy = enemy.map(t => { const l = left[t] || left.other; return l.splice(Math.min(l.length - 1, rng() * l.length | 0), 1)[0]; }); } // hiding places picked at random
  const s = {
    teams: { player: team, enemy: foe, west: west ? team : foe, east: west ? foe : team },
    dormant: !!BOARD.campaign && enemy.length > 0, // the enemy waits, unseen, until spring()
    side: 'player', active: null, used: 0, acted: false, quiet: 0, over: false, winner: null, rng, last: { player: 0, enemy: 0 },
    meds: { player: meds, enemy: enemyMeds }, packs: { player: mines, enemy: enemyMines }, mines: [], laid: 0, board,
    barrels: BARRELS.map((p, i) => ({ id: `barrel-${i}`, barrel: true, i, name: 'BARRELS', col: p.hexes[0][0], row: p.hexes[0][1], tall: !!p.tall, evade: 0, tough: 0, hp: 1, maxHp: 1 })),
    units: [
      ...player.map((t, i) => makeUnit(t, 'player', team, home.player[i], i + 1)),
      ...(BOARD.escort ? [makeUnit('carrier', 'player', team, BOARD.escort.at, player.length + 1)] : []), // goes last
      ...enemy.map((t, i) => makeUnit(t, 'enemy', foe, home.enemy[i], i + 1)),
    ],
    tally: { shots: 0, hits: 0, kills: 0, lost: 0, damage: 0 },
  };
  if (BOARD.wake) for (const u of s.units) if (u.side === 'enemy') u.waiting = true;
  s.active = s.units[0]; s.last.player = 1;
  return s;
}
// Someone lying in wait keeps his place in the order, and his turns pass in silence; otherwise the few who are awake would act again and again.
const after = (s, side, n) => { const l = alive(s, side); return l.find(u => u.n > n) || l[0]; };
const next = (s, side) => s.dormant ? 'player' : (alive(s, other(side)).length ? other(side) : side); // with nobody on the other side, your own squad keeps taking turns
// The next `count` soldiers to act, starting with the active one.
export function queue(s, count = 7) {
  const out = [s.active], last = { ...s.last }; let side = s.side;
  for (let k = 0; out.length < count && k < 99; k++) { side = next(s, side); const u = after(s, side, last[side]); if (!u) break; last[side] = u.n; if (!u.waiting) out.push(u); }
  return out;
}
export function endTurn(s) {
  if (s.over) return null;
  do { s.side = next(s, s.side); s.active = after(s, s.side, s.last[s.side]); s.last[s.side] = s.active.n; } while (s.active.waiting); s.used = 0; s.acted = false; s.quiet++; // quiet = soldier turns since anyone fired
  return s.active;
}
// alive: still in the fight, which the crate carrier isn't once he's aboard the airship. ready: also not lying in wait (see wakers).
export const alive = (s, side) => s.units.filter(u => u.hp > 0 && !u.aboard && (!side || u.side === side));
export const ready = (s, side) => alive(s, side).filter(u => !u.waiting);
export const unitAt = (s, c, r) => s.units.find(u => u.hp > 0 && !u.aboard && u.col === c && u.row === r);
export const escort = s => s.units.find(u => u.type === 'carrier'), fighters = s => alive(s, 'player').filter(u => u.type !== 'carrier');
export const other = side => (side === 'player' ? 'enemy' : 'player');
export const stepsLeft = (s, u) => (u === s.active && !s.over ? Math.max(0, u.speed - s.used) : 0);

// ---- an ambush: the enemy holds still until one of them can see, and so shoot, one of the player's soldiers.
// The enemy with the best shot at anyone right now, or null.
export const spotted = s => BOARD.wake ? wakers(s)[0] || null : alive(s, 'enemy').flatMap(e => targets(s, e).map(t => [e, shot(s, e, t).hit])).sort((a, b) => b[1] - a[1])[0]?.[0] || null;
// Walking to a hex: the first one on the way where that happens, or null if they get there unseen.
export function tripped(s, u, c, r) { const p = pathTo(s, u, c, r), was = [u.col, u.row]; let at = null; for (const h of p || []) { [u.col, u.row] = h; if (spotted(s)) { at = h; break; } } [u.col, u.row] = was; return at; }
// Where they wait one by one (wake): those who'd join in now, because one of the player's side is close enough and in plain view. Best shot first.
export const wakers = s => (BOARD.wake ? alive(s, 'enemy').filter(e => e.waiting).map(e => [e, Math.max(0, ...alive(s, 'player').filter(t => distance(e.col, e.row, t.col, t.row) <= BOARD.wake).map(t => { const q = shot(s, e, t); return q.sight ? q.hit : 0; }))]).filter(x => x[1]).sort((a, b) => b[1] - a[1]).map(x => x[0]) : []);
// They join in. The first one named takes the enemy's next turn.
export function wake(s, list) { if (!list.length) return; for (const e of list) e.waiting = false; s.dormant = false; s.quiet = 0; s.last.enemy = list[0].n - 1; }
// It begins. first: who on the enemy's side goes first.
export function spring(s, first) { s.dormant = false; s.quiet = 0; if (first) s.last.enemy = first.n - 1; }
// Campaign rating: one star for winning, two with half the squad or more still standing, three with nobody lost.
export function stars(s) { if (s.winner !== 'player') return 0; const squad = s.units.filter(u => u.side === 'player' && u.type !== 'carrier'), all = squad.length, left = squad.filter(u => u.hp > 0).length; return left === all ? 3 : left * 2 >= all ? 2 : 1; }

// Map of tile index -> { d, prev } for every tile the unit can reach.
// The crate carrier can squeeze past his own squad, so they can't box him in, but he can't stop where one of them stands. all: with the spaces he only passes through.
export function reachable(s, u, max = stepsLeft(s, u)) {
  const start = idx(u.col, u.row), out = new Map([[start, { d: 0, prev: -1 }]]), q = [start], past = [];
  for (let h = 0; h < q.length; h++) {
    const cur = q[h], { d } = out.get(cur);
    if (d >= max) continue;
    for (const [c, r] of steps(...at(cur), s)) {
      const i = idx(c, r);
      if (out.has(i)) continue; const o = unitAt(s, c, r); if (o) { if (u.type !== 'carrier' || o.side !== u.side) continue; past.push(i); }
      out.set(i, { d: d + 1, prev: cur }); if (!mineAt(s, c, r)?.known[u.side]) q.push(i); // a mine they know about can be stepped on, but no path runs over it
    }
  }
  out.delete(start); out.all = past.length ? new Map(out) : out; for (const i of past) out.delete(i);
  return out;
}
export function pathTo(s, u, c, r) {
  const m = reachable(s, u); let i = idx(c, r);
  if (!m.has(i)) return null;
  const p = [];
  while (m.all.has(i)) { p.unshift(at(i)); i = m.all.get(i).prev; }
  return p;
}
export function move(s, u, c, r) {
  if (u !== s.active || s.over) return null;
  const p = pathTo(s, u, c, r);
  if (!p) return null;
  // step by step: a mine in the way goes off, and that's as far as they get
  for (let i = 0; i < p.length; i++) { [u.col, u.row] = p[i]; s.used++; if (s.mines.length) { const m = mineAt(s, ...p[i]); if (m) { p.length = i + 1; p.blasts = setOff(s, [m], m.side); break; } notice(s); } }
  board(s, u); return p;
}
// The crate carrier at the foot of the airship's ramp goes aboard.
function board(s, u) { const g = BOARD.escort?.goal; if (!g || u.type !== 'carrier' || u.hp <= 0 || u.col !== g[0] || u.row !== g[1]) return; u.aboard = true; wake(s, alive(s, 'enemy').filter(e => e.waiting)); settle(s, 'player'); } // whoever is still hiding comes out to stop the airship
// Is it over? by: whoever did the last damage wins if both sides fall together. With a crate to deliver, the enemy squad has to be down and the
// carrier aboard; losing him, or the whole squad while enemies are left, loses it.
function settle(s, by) {
  const foes = alive(s, 'enemy').length, c = escort(s); let w = null;
  if (c) w = c.hp <= 0 ? 'enemy' : !foes ? (c.aboard ? 'player' : null) : fighters(s).length ? null : 'enemy';
  else if (!alive(s, other(by)).length) w = by; else if (!alive(s, by).length) w = other(by);
  if (w) { s.winner = w; s.over = true; } else if (BOARD.wake) s.dormant = foes > 0 && !ready(s, 'enemy').length; // quiet again until the next one wakes
}
// The street is clear and the crate isn't aboard yet: the carrier can make a run for it.
export const clear = s => !s.over && !!escort(s) && !escort(s).aboard && !alive(s, 'enemy').length;
// He runs all the way, past any mines. Returns his path.
export function dash(s) { const u = escort(s), g = BOARD.escort.goal; for (const m of s.mines) m.known.player = true; let m = reachable(s, u, 999); if (!m.has(idx(...g))) { s.mines = []; m = reachable(s, u, 999); } const p = []; for (let i = idx(...g); m.all.has(i); i = m.all.get(i).prev) p.unshift(at(i)); [u.col, u.row] = g; board(s, u); return p; }

// ---- mines. known: which sides have seen it lie there. Your own are always known; the other side's once one of yours has had it in view.
export const mineAt = (s, c, r) => s.mines.find(m => m.col === c && m.row === r);
export function notice(s) { for (const m of s.mines) for (const side of ['player', 'enemy']) if (!m.known[side] && ready(s, side).some(u => lineOfSight(u.col, u.row, m.col, m.row, s))) m.known[side] = true; }
// Where this soldier could throw one: empty hexes up to three away that they can see.
export const mineSpots = (s, u) => { const out = []; if (u !== s.active || s.over || u.type === 'carrier' || !s.packs[u.side]) return out; const g = BOARD.escort?.goal;
  for (let c = u.col - MINE.range; c <= u.col + MINE.range; c++) for (let r = u.row - MINE.range - 1; r <= u.row + MINE.range + 1; r++) { const d = inBoard(c, r) ? distance(u.col, u.row, c, r) : 0; if (!d || d > MINE.range || !passable(c, r, s) || unitAt(s, c, r) || mineAt(s, c, r) || (g && g[0] === c && g[1] === r)) continue; if (lineOfSight(u.col, u.row, c, r, s)) out.push([c, r]); } return out; };
export const canMine = (s, u) => u === s.active && !s.over && u.type !== 'carrier' && s.packs[u.side] > 0;
export function throwMine(s, u, c, r) { if (!mineSpots(s, u).some(p => p[0] === c && p[1] === r)) return null; const m = { id: `mine-${++s.laid}`, mine: true, barrel: true, name: 'MINE', side: u.side, team: u.team, col: c, row: r, evade: 0, tough: 0, hp: 1, maxHp: 1, known: { [u.side]: true } }; s.mines.push(m); s.packs[u.side]--; notice(s); return m; }

// see: not fully behind an obstacle. by: the soldier covering what would show. sight: enough of them is in plain view, so they can be shot.
// It has to work both ways: nobody is shot by someone they couldn't see from where they stand.
export function shot(s, u, t, c = u.col, r = u.row) {
  const d = distance(c, r, t.col, t.row), { see, by, clear } = look(s, u, t, c, r), back = !see || !!t.barrel || lineOfSight(t.col, t.row, c, r, s);
  return { d, see: see && back, by: back ? by : null, sight: clear && back, hit: hitChance(u.type, d, t.evade), dmg: t.barrel ? 0 : damageAt(u.type, d, t.tough) };
}
export const targets = (s, u, c = u.col, r = u.row) => ready(s, other(u.side)).filter(t => shot(s, u, t, c, r).sight);
// barrels and mines in plain view, which can be shot like a soldier. Either side's mines, as long as the shooter's side knows they're there.
export const volatile = (s, side) => [...s.barrels, ...s.mines.filter(m => m.known[side])];
export const barrelTargets = (s, u, c = u.col, r = u.row) => volatile(s, u.side).filter(b => b.hp > 0 && shot(s, u, b, c, r).sight);
export const canAct = (s, u) => u === s.active && !s.acted && !s.over;

// whether a hit from this far away also stuns
export const stuns = (u, d) => { const k = UNITS[u.type].stun; return k === true || d <= (k || 0); };
// Everyone next to the target, who a grenade also catches: enemies, teammates and the shooter (standing at c, r). Not through a wall.
export const splashed = (s, u, t, c = u.col, r = u.row) => (UNITS[u.type].splash && !t.barrel ? alive(s).filter(x => { if (x === t) return false; const [a, b] = x === u ? [c, r] : [x.col, x.row]; return distance(a, b, t.col, t.row) === 1 && (lineOfSight(t.col, t.row, a, b, s) || lineOfSight(a, b, t.col, t.row, s)); }) : []);
// ---- things that blow up: barrel stacks and mines. What each does to someone, by how far away they are: both the same, whoever they are and however tough. A blast doesn't go through walls.
const bare = (s, k) => (k.mine ? s : { barrels: s.barrels.map(b => (b === k ? { ...b, hp: 0 } : b)) }); // a stack doesn't shield anyone from itself
export const harm = (s, k, x, d = distance(x.col, x.row, k.col, k.row)) => (d > 2 || (d && !lineOfSight(k.col, k.row, x.col, x.row, bare(s, k))) ? 0 : MINE.dmg[d]);
// What goes off once these do, in order, and who each blast catches, of either side. One sets off the next if it's on a hex beside it.
function spread(s, seeds) { const out = [...seeds], seen = new Set(out); for (let i = 0; i < out.length; i++) for (const b of [...s.barrels, ...s.mines]) if (b.hp > 0 && !seen.has(b) && distance(b.col, b.row, out[i].col, out[i].row) === 1) { seen.add(b); out.push(b); } return out.map(k => ({ barrel: k, hurt: alive(s).filter(x => harm(s, k, x) > 0) })); }
// Set them off. Returns each blast with the damage it did.
function setOff(s, seeds, by) { const out = spread(s, seeds).map(({ barrel, hurt }) => { const hits = hurt.filter(x => x.hp > 0).map(x => [x, Math.min(x.hp, harm(s, barrel, x))]); barrel.hp = 0; return { barrel, hurt: hits.map(([unit, dealt]) => { unit.hp -= dealt; unit.waiting = false; return { unit, dealt, killed: unit.hp <= 0 }; }) }; }); s.mines = s.mines.filter(m => m.hp > 0);
  for (const { hurt } of out) for (const x of hurt) { if (x.unit.side === 'enemy') { if (by === 'player') s.tally.damage += x.dealt; if (x.killed) s.tally.kills++; } else if (x.killed) s.tally.lost++; } s.quiet = 0; settle(s, by); return out; }
// Barrels and mines a hit sets off: the ones that were shot, or any of either next to a soldier hit by a grenade.
const lit = (s, u, t) => (t.barrel ? [t] : UNITS[u.type].splash ? [...s.barrels, ...s.mines].filter(b => b.hp > 0 && distance(b.col, b.row, t.col, t.row) === 1) : []);
// What a hit on t would set off, in order: each barrel stack and who its blast catches, of either side. One blast sets off the next.
export function chain(s, u, t) {
  return spread(s, lit(s, u, t));
}
export function attack(s, u, t) {
  const q = shot(s, u, t);
  if (!canAct(s, u) || t.hp <= 0 || (!t.barrel && t.side === u.side) || (t.mine && !t.known[u.side]) || !q.sight) return null;
  const roll = 1 + Math.floor(s.rng() * 100), hit = roll <= q.hit;
  s.acted = true; s.quiet = 0; t.waiting = false;
  const fuse = hit ? lit(s, u, t) : [], dealt = hit ? Math.min(t.hp, q.dmg) : 0;
  t.hp -= dealt;
  const killed = t.hp <= 0, stunned = hit && !killed && !t.barrel && stuns(u, q.d) && !t.stunned; if (stunned) t.stunned = true;
  const splash = hit && !t.barrel ? splashed(s, u, t).map(x => { const n = Math.min(x.hp, toughen(UNITS[u.type].splash, x.tough)); x.hp -= n; x.waiting = false; return { unit: x, dealt: n, killed: x.hp <= 0 }; }) : [];
  const all = [{ unit: t, dealt, killed: killed && !t.barrel }, ...splash], down = side => all.filter(x => x.killed && x.unit.side === side).length;
  if (u.side === 'player') {
    s.tally.shots++; if (hit) s.tally.hits++; s.tally.damage += all.reduce((n, x) => n + (x.unit.side === 'enemy' ? x.dealt : 0), 0);
  }
  s.tally.kills += down('enemy'); s.tally.lost += down('player');
  const blasts = fuse.length ? setOff(s, fuse, u.side) : [];
  // a blast can take the last of both squads at once; then whoever fired wins
  if (!s.over) settle(s, u.side);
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
