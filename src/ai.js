// Enemy decisions. Uses only information and moves the player also has.
import { alive, at, idx, reachable, distance, lineOfSight, hitChance, targets, stepsLeft, neighbors, passable, other } from './rules.js';

const worth = (u, t) => {
  const p = hitChance(u.atk, t.def), dmg = Math.min(u.dmg, t.hp);
  return p * (dmg + (u.dmg >= t.hp ? 3 + t.maxHp * .3 : 0));
};
// Walking distance from every tile to a unit, ignoring other units.
function field(c, r) {
  const d = new Map([[idx(c, r), 0]]), q = [idx(c, r)];
  for (let h = 0; h < q.length; h++) for (const [a, b] of neighbors(...at(q[h]))) {
    const i = idx(a, b);
    if (!d.has(i) && passable(a, b)) { d.set(i, d.get(q[h]) + 1); q.push(i); }
  }
  return d;
}
export function planHeal(s) {
  if (!s.meds[s.side]) return null;
  return alive(s, s.side).filter(u => u.hp <= u.maxHp / 2).sort((a, b) => a.hp - b.hp)[0] || null;
}
export function moveOrder(s) {
  const foes = alive(s, other(s.side));
  const near = u => Math.min(...foes.map(f => distance(u.col, u.row, f.col, f.row) - u.range));
  return alive(s, s.side).sort((a, b) => near(a) - near(b));
}
// Best tile for a unit, or null to stay put. `remaining` = squadmates still to move.
export function planMove(s, u, remaining = 1) {
  const foes = alive(s, other(u.side));
  if (!foes.length) return null;
  const fields = foes.map(f => field(f.col, f.row));
  const score = (c, r, d) => {
    let best = 0, risk = 0, near = 99;
    foes.forEach((f, k) => {
      const dist = distance(c, r, f.col, f.row), sight = lineOfSight(c, r, f.col, f.row);
      if (sight && dist <= u.range) best = Math.max(best, worth(u, f));
      if (sight && dist <= f.range) risk += hitChance(f.atk, u.def) * f.dmg / foes.length;
      near = Math.min(near, fields[k].get(idx(c, r)) ?? 99);
    });
    return best * 3 - risk * 1.1 - (best ? 0 : Math.max(0, near - u.range + 1) * .9) - d * .05;
  };
  const max = stepsLeft(s, u), share = Math.ceil(s.pool / Math.max(1, remaining)) + 1;
  let pick = null, top = score(u.col, u.row, 0);
  for (const [i, { d }] of reachable(s, u, max)) {
    const [c, r] = at(i);
    const opens = foes.some(f => distance(c, r, f.col, f.row) <= u.range && lineOfSight(c, r, f.col, f.row));
    if (d > share && !opens) continue; // leave movement for the rest of the squad
    const v = score(c, r, d);
    if (v > top + 1e-6) { top = v; pick = [c, r]; }
  }
  return pick;
}
export function planAttack(s, u) {
  return targets(s, u).sort((a, b) => worth(u, b) - worth(u, a))[0] || null;
}
