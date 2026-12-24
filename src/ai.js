// Enemy decisions for one soldier's turn: where to go, whether to shoot or heal, and where to end up afterwards.
// Uses only information and moves the player also has.
import { UNITS, MED_PACK } from './data.js';
import { alive, at, idx, reachable, neighbors, passable, unitAt, shot, targets, stepsLeft, other, canHeal, canAct, splashed, toughen, stuns, distance } from './rules.js';

const gain = (t, dmg) => Math.min(dmg, t.hp) / 1.5 + (dmg >= t.hp ? 2.5 + UNITS[t.type].cost * .5 : 0);
// a stun is worth about what the target would have done with the turn it loses
const daze = (u, t, q) => (stuns(u, q.d) && !t.stunned && q.dmg < t.hp ? 1.2 + UNITS[t.type].cost * .3 : 0);
// two hexes from the target with a teammate on a hex in between: they won't fire through their own man
const screened = (s, u, t, c = u.col, r = u.row) => distance(c, r, t.col, t.row) === 2 && neighbors(c, r).some(([a, b]) => { const x = distance(a, b, t.col, t.row) === 1 && unitAt(s, a, b); return x && x !== u && x.side === u.side && x.hp > 0; });
const worth = (s, u, t, c, r) => { if (screened(s, u, t, c, r)) return 0; const q = shot(s, u, t, c, r); return q.sight ? q.hit / 100 * splashed(s, u, t).reduce((n, x) => n + gain(x, toughen(UNITS[u.type].splash, x.tough)), gain(t, q.dmg) + daze(u, t, q)) : 0; };
const bestShot = (s, u, c, r) => Math.max(0, ...alive(s, other(u.side)).map(t => worth(s, u, t, c, r)));
// expected damage the other side could deal to u on this tile without moving
const exposure = (s, u, c, r) => alive(s, other(u.side)).reduce((n, f) => { const q = shot(s, f, { ...u, col: c, row: r }); return n + (q.sight ? q.hit / 100 * Math.min(q.dmg, u.hp) / 1.5 * (f.stunned ? .4 : 1) : 0); }, 0) / Math.sqrt(alive(s, other(u.side)).length || 1);
function field(c, r) { // walking distance from a tile, ignoring soldiers
  const d = new Map([[idx(c, r), 0]]), q = [idx(c, r)];
  for (let h = 0; h < q.length; h++) for (const [a, b] of neighbors(...at(q[h]))) { const i = idx(a, b); if (!d.has(i) && passable(a, b)) { d.set(i, d.get(q[h]) + 1); q.push(i); } }
  return d;
}
// how good a tile is to finish on: out of danger, but heading for this soldier's best range
function standing(s, u) {
  const nerve = Math.max(0, .9 - Math.max(0, s.quiet - 4) * .09); // the longer it stays quiet, the bolder they get
  const f = alive(s, other(u.side)).map(t => field(t.col, t.row)), best = Math.max(1, UNITS[u.type].best - Math.max(0, s.quiet - 4)), memo = new Map();
  // Snipers hang back: they'd rather stay about five hexes from the nearest enemy, creeping closer only once things go quiet.
  const keep = u.type === 'sniper' ? Math.max(2, 5 - Math.max(0, s.quiet - 6) * .5) : 0;
  return (c, r) => { const i = idx(c, r); if (!memo.has(i)) { const near = Math.min(...f.map(m => m.get(i) ?? 99)); memo.set(i, -exposure(s, u, c, r) * nerve - Math.max(0, near - best) * (u.type === 'sniper' ? .25 : .55) - Math.max(0, keep - near) * .5); } return memo.get(i); };
}
const options = (s, u) => [[u.col, u.row, 0], ...[...reachable(s, u)].map(([i, { d }]) => [...at(i), d])];
const same = (u, c, r) => u.col === c && u.row === r;

export const planHeal = (s, u) => canHeal(s, u) && u.maxHp - u.hp >= MED_PACK.heal;
// First leg: the tile to act from, looking ahead to where the rest of the movement could take us.
export function planApproach(s, u) {
  const stand = standing(s, u), all = options(s, u), left = stepsLeft(s, u); let pick = null, top = -1e9;
  for (const [c, r, d] of all) {
    const rest = left - d; let after = stand(c, r);
    if (rest > 0) { const seen = new Set([idx(c, r)]); let ring = [[c, r]]; for (let k = 0; k < rest; k++) { const n = []; for (const p of ring) for (const [a, b] of neighbors(...p)) { const i = idx(a, b); if (seen.has(i) || !passable(a, b) || (unitAt(s, a, b) && !same(u, a, b))) continue; seen.add(i); n.push([a, b]); after = Math.max(after, stand(a, b)); } ring = n; } }
    const v = (canAct(s, u) ? bestShot(s, u, c, r) * 2.2 : 0) + after - d * .02;
    if (v > top + 1e-6) { top = v; pick = [c, r]; }
  }
  return pick && !same(u, ...pick) ? pick : null;
}
export const planAttack = (s, u) => (canAct(s, u) ? targets(s, u).filter(t => !screened(s, u, t)).sort((a, b) => worth(s, u, b) - worth(s, u, a))[0] || null : null);
// Second leg: with the action spent, use what movement is left to get somewhere better.
export function planRetreat(s, u) {
  const stand = standing(s, u); let pick = null, top = stand(u.col, u.row) + .15;
  for (const [c, r, d] of options(s, u)) { const v = stand(c, r) - d * .02; if (v > top) { top = v; pick = [c, r]; } }
  return pick && !same(u, ...pick) ? pick : null;
}
