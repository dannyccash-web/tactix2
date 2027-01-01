// Enemy decisions for one soldier's turn: where to go, whether to shoot or heal, and where to end up afterwards.
// Uses only information and moves the player also has.
import { UNITS, MED_PACK, MINE } from './data.js'; import { BOARD, COLS, ROWS, raised } from './level.js';
import { alive, ready, fighters, escort, mineAt, mineSpots, harm, lineOfSight, at, idx, reachable, neighbors, steps, unitAt, shot, targets, stepsLeft, other, canHeal, canAct, splashed, toughen, stuns, distance, chain, barrelTargets, volatile, gone } from './rules.js';

const gain = (t, dmg) => Math.min(dmg, t.hp) / 1.5 + (dmg >= t.hp ? 2.5 + UNITS[t.type].cost * .5 : 0);
// a stun is worth about what the target would have done with the turn it loses
const daze = (u, t, q) => (stuns(u, q.d) && !t.stunned && q.dmg < t.hp ? 1.2 + UNITS[t.type].cost * .3 : 0);
// two hexes from the target with a teammate on a hex in between: they won't fire through their own man
const screened = (s, u, t, c = u.col, r = u.row) => distance(c, r, t.col, t.row) === 2 && neighbors(c, r).some(([a, b]) => { const x = distance(a, b, t.col, t.row) === 1 && unitAt(s, a, b); return x && x !== u && x.side === u.side && x.hp > 0; });
// what the barrels a shot sets off would be worth: the enemies they'd catch, less anyone of ours (standing at c, r if that's the shooter)
const boom = (s, u, t, c, r) => chain(s, u, t).reduce((n, { barrel: b }) => n + alive(s).reduce((m, x) => { const n = x === u ? harm(s, b, { col: c, row: r }) : harm(s, b, x); return n ? m + gain(x, n) * (x.side === u.side ? -1.4 : 1) : m; }, 0), 0);
// A grenade that would also catch its own side is a last resort: worth a little, so it's fired if there's nothing else, but never as much as a
// clean shot from here or from another hex. Worth nothing if it would kill one of their own without killing the target.
const LAST_RESORT = .15;
const worth = (s, u, t, c, r) => {
  if (!t.barrel && screened(s, u, t, c, r)) return 0; const q = shot(s, u, t, c, r); if (!q.sight) return 0; if (t.barrel) return q.hit / 100 * boom(s, u, t, c, r);
  let v = gain(t, q.dmg) + daze(u, t, q); if (!UNITS[u.type].splash) return q.hit / 100 * v;
  const hurt = splashed(s, u, t, c, r).map(x => [x, toughen(UNITS[u.type].splash, x.tough)]), own = hurt.filter(([x]) => x.side === u.side), b = boom(s, u, t, c, r); for (const [x, n] of hurt) if (x.side !== u.side) v += gain(x, n);
  if (own.length) { if (b < 0 || (q.dmg < t.hp && own.some(([x, n]) => n >= x.hp))) return 0; return q.hit / 100 * v * LAST_RESORT / own.length; } return q.hit / 100 * (v + b); };
// barrels and mines worth a look: only those with someone from the other side next to them, or next to a barrel they'd set off
const fuses = (s, u) => volatile(s, u.side).filter(b => b.hp > 0 && chain(s, u, b).some(k => k.hurt.some(x => x.side !== u.side)));
const bestShot = (s, u, c, r) => Math.max(0, ...ready(s, other(u.side)).map(t => worth(s, u, t, c, r)), ...fuses(s, u).map(b => worth(s, u, b, c, r)));
// expected damage the other side could deal to u on this tile without moving
const exposure = (s, u, c, r) => ready(s, other(u.side)).reduce((n, f) => { const q = shot(s, f, { ...u, col: c, row: r }); return n + (q.sight ? q.hit / 100 * Math.min(q.dmg, u.hp) / 1.5 * (f.stunned ? .4 : 1) : 0); }, 0) / Math.sqrt(ready(s, other(u.side)).length || 1) + powder(s, u, c, r);
// the danger of standing near barrels someone on the other side can shoot
const powder = (s, u, c, r) => s.barrels.reduce((n, b) => (b.hp > 0 && distance(c, r, b.col, b.row) <= 2 ? n + Math.max(0, ...ready(s, other(u.side)).map(f => { const q = shot(s, f, b); return q.sight ? q.hit / 100 : 0; })) * Math.min(harm(s, b, { col: c, row: r }), u.hp) / 1.5 : n), 0);
function field(s, c, r) { // walking distance from a tile, ignoring soldiers
  const d = new Map([[idx(c, r), 0]]), q = [idx(c, r)];
  for (let h = 0; h < q.length; h++) for (const [a, b] of steps(...at(q[h]), s)) { const i = idx(a, b); if (!d.has(i)) { d.set(i, d.get(q[h]) + 1); q.push(i); } }
  return d;
}
// Walkways: how much this kind of soldier likes to be up there, and how far a tile is from the nearest one, on foot.
// Only snipers go looking for one: in 200 simulated matches that cost their side little, while sending infantry up as well cost more.
const high = () => BOARD.walks.length || BOARD.climb || BOARD.lofts; // is there anywhere to climb to?
export const PERCH = { sniper: 5 }; const climbs = new Map();
function climb(s, c, r) { const k = BOARD.id + gone(s); if (!climbs.has(k)) { const d = new Map(), q = []; for (let i = 0; i < COLS * ROWS; i++) if (raised(...at(i)) === 2) { d.set(i, 0); q.push(i); } for (let h = 0; h < q.length; h++) for (const [a, b] of steps(...at(q[h]), s)) { const i = idx(a, b); if (!d.has(i)) { d.set(i, d.get(q[h]) + 1); q.push(i); } } climbs.set(k, d); } return climbs.get(k).get(idx(c, r)) ?? 99; }
const perch = (s, u, c, r) => { const like = high() && (PERCH[u.type] || 0) * (s.perch?.[u.side] ?? 1); return like ? like * Math.max(0, 1 - climb(s, c, r) / 9) * Math.max(0, 1 - Math.max(0, s.quiet - 6) * .1) : 0; };
// how good a tile is to finish on: out of danger, but heading for this soldier's best range
function standing(s, u) {
  const nerve = Math.max(0, .9 - Math.max(0, s.quiet - 4) * .09); // the longer it stays quiet, the bolder they get
  const foes = ready(s, other(u.side)), f = foes.map(t => field(s, t.col, t.row)), best = Math.max(1, UNITS[u.type].best - Math.max(0, s.quiet - 4)), memo = new Map();
  // Snipers hang back: they'd rather stay about five hexes from the nearest enemy, creeping closer only once things go quiet.
  const keep = u.type === 'sniper' ? Math.max(2, 5 - Math.max(0, s.quiet - 6) * .5) : 0;
  return (c, r) => { const i = idx(c, r); if (!memo.has(i)) { const near = Math.min(...f.map((m, j) => Math.min(m.get(i) ?? 99, high() ? distance(c, r, foes[j].col, foes[j].row) + 2 : 99))); /* on foot, or as the bullet flies when there are walkways */ memo.set(i, -exposure(s, u, c, r) * nerve - Math.max(0, near - best) * (u.type === 'sniper' ? .25 : .55) - Math.max(0, keep - near) * .5 + perch(s, u, c, r)); } return memo.get(i); };
}
const options = (s, u) => [[u.col, u.row, 0], ...[...reachable(s, u)].map(([i, { d }]) => [...at(i), d]).filter(([c, r]) => !mineAt(s, c, r)?.known[u.side])]; // nobody steps on a mine they know about
const same = (u, c, r) => u.col === c && u.row === r;

export const planHeal = (s, u) => canHeal(s, u) && u.maxHp - u.hp >= MED_PACK.heal;
// First leg: the tile to act from, looking ahead to where the rest of the movement could take us.
export function planApproach(s, u) {
  const stand = standing(s, u), all = options(s, u), left = stepsLeft(s, u); let pick = null, top = -1e9;
  for (const [c, r, d] of all) {
    const rest = left - d; let after = stand(c, r);
    if (rest > 0) { const seen = new Set([idx(c, r)]); let ring = [[c, r]]; for (let k = 0; k < rest; k++) { const n = []; for (const p of ring) for (const [a, b] of steps(...p, s)) { const i = idx(a, b); if (seen.has(i) || (unitAt(s, a, b) && !same(u, a, b))) continue; seen.add(i); n.push([a, b]); after = Math.max(after, stand(a, b)); } ring = n; } }
    const v = (canAct(s, u) ? bestShot(s, u, c, r) * 2.2 : 0) + after - d * .02;
    if (v > top + 1e-6) { top = v; pick = [c, r]; }
  }
  return pick && !same(u, ...pick) ? pick : null;
}
export const planAttack = (s, u) => (canAct(s, u) ? [...targets(s, u).filter(t => !screened(s, u, t) && worth(s, u, t, u.col, u.row) > 0), ...(b => barrelTargets(s, u).filter(x => b.has(x) && worth(s, u, x, u.col, u.row) > 0))(new Set(fuses(s, u)))].sort((a, b) => worth(s, u, b, u.col, u.row) - worth(s, u, a, u.col, u.row))[0] || null : null);
// Second leg: with the action spent, use what movement is left to get somewhere better.
export function planRetreat(s, u) {
  const stand = standing(s, u); let pick = null, top = stand(u.col, u.row) + .15;
  for (const [c, r, d] of options(s, u)) { const v = stand(c, r) - d * .02; if (v > top) { top = v; pick = [c, r]; } }
  return pick && !same(u, ...pick) ? pick : null;
}

// ---- mines. One a turn at most, and only when somebody is near enough for it to matter: best on the way the crate carrier or the nearest soldier
// will go, best of all where none of them can see it land, and never where it would catch their own.
export function planMine(s, u) {
  const foes = ready(s, other(u.side)), spots = mineSpots(s, u); if (!spots.length || !foes.length) return null;
  const goal = BOARD.escort?.goal, way = new Map(); // how soon each hex on somebody's way will be crossed
  for (const f of foes) { if (distance(u.col, u.row, f.col, f.row) > 9) continue; const to = f.type === 'carrier' && goal ? goal : [u.col, u.row], far = field(s, ...to); let p = [f.col, f.row]; for (let k = 1; k <= f.speed + 1; k++) { const n = steps(...p, s).sort((a, b) => (far.get(idx(...a)) ?? 99) - (far.get(idx(...b)) ?? 99))[0]; if (!n || (far.get(idx(...n)) ?? 99) >= (far.get(idx(...p)) ?? 99)) break; p = n; way.set(idx(...p), Math.max(way.get(idx(...p)) || 0, (f.type === 'carrier' ? 1.6 : 1) * (k > f.speed ? .5 : 1))); } }
  let pick = null, top = 1.5;
  for (const [c, r] of spots) { const m = { mine: true, col: c, row: r }; let v = (way.get(idx(c, r)) || 0) * 1.5 + (foes.some(f => lineOfSight(f.col, f.row, c, r, s)) ? 0 : 1);
    for (const x of ready(s)) { const d = distance(x.col, x.row, c, r); if (d <= 2 && harm(s, m, x, d)) v += x.side === u.side ? -(x === u ? .4 : .9) * (3 - d) : .45 * (3 - d); }
    if (v > top) { top = v; pick = [c, r]; } }
  return pick;
}
// ---- the crate carrier. He makes for the airship, never away from it, and minds whoever in the squad is furthest along: one space behind them in a fight, up to two ahead while it's quiet. Under fire he looks for cover that still takes him forward.
export function planEscort(s, u) {
  const goal = BOARD.escort.goal, ways = route(s, goal, u.side), here = ways.get(idx(u.col, u.row)) ?? 99, men = fighters(s), foes = ready(s, other(u.side));
  const lead = men.length && alive(s, other(u.side)).length ? Math.min(...men.map(m => ways.get(idx(m.col, m.row)) ?? 99)) + (foes.length ? 1 : -2) : 0; let pick = null, top = -1e9;
  const all = [[u.col, u.row, 0], ...[...reachable(s, u)].map(([i, { d }]) => [...at(i), d])]; // a mine is a last resort, for when it's the only way through
  for (const [c, r, d] of all) { const w = ways.get(idx(c, r)) ?? 99; if (d && (w > here || (w < lead && w < here))) continue; const bad = mineAt(s, c, r)?.known[u.side]; const v = (here - w) * (foes.length ? .55 : 1) - (foes.length ? exposure(s, u, c, r) * .9 : 0) - d * .01 - (bad ? 3 : 0); if (v > top + 1e-6) { top = v; pick = [c, r]; } }
  return pick && !same(u, ...pick) ? pick : null;
}
// walking distance from the goal, counting a known mine as a long way round
function route(s, goal, side) { const d = new Map([[idx(...goal), 0]]), q = [[...goal, 0]]; while (q.length) { q.sort((a, b) => b[2] - a[2]); const [c, r, n] = q.pop(); if (n > d.get(idx(c, r))) continue; for (const [a, b] of steps(c, r, s)) { const i = idx(a, b), v = n + 1 + (mineAt(s, a, b)?.known[side] ? 9 : 0); if (v < (d.get(i) ?? 1e9)) { d.set(i, v); q.push([a, b, v]); } } } return d; }
