import test from 'node:test'; import assert from 'node:assert/strict';
import * as R from '../src/rules.js'; import * as AI from '../src/ai.js'; import { COLS, ROWS, BLOCKED, SPAWNS, center, hitSolid } from '../src/level.js';
import { ENEMY_SQUADS, UNITS, MED_PACK, SQUAD_BUDGET } from '../src/data.js';
const seeded = n => () => ((n = Math.imul(n ^ n >>> 15, 1 | n) + 0x6D2B79F5 | 0) >>> 0) / 2 ** 32;
const mk = (p, e, o = {}) => R.createBattle({ player: p, enemy: e, ...o });
const open = []; for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) if (R.passable(c, r)) open.push([c, r]);

test('neighbours are exactly the tiles at distance 1', () => {
  for (let i = 0; i < COLS * ROWS; i++) { const [c, r] = R.at(i), n = new Set(R.neighbors(c, r).map(x => R.idx(...x)));
    for (let j = 0; j < COLS * ROWS; j++) assert.equal(R.distance(c, r, ...R.at(j)) === 1, n.has(j)); } });
test('line of sight is mutual everywhere, and obstacles do block', () => {
  let blocked = 0; for (const a of open) for (const b of open) { const x = R.lineOfSight(...a, ...b); assert.equal(x, R.lineOfSight(...b, ...a)); if (!x) blocked++; }
  assert.ok(blocked > 500); assert.equal(R.lineOfSight(3, 2, 5, 1), false); });
test('nobody stands inside an obstacle, and neighbours can always reach each other', () => { for (const a of open) { assert.ok(hitSolid(center(...a), [center(...a)[0] + 1e-4, center(...a)[1]]) === 1, 'inside ' + a); for (const b of R.neighbors(...a)) if (R.passable(...b)) assert.ok(R.lineOfSight(...a, ...b), a + ' > ' + b); } });
test('soldiers of either side block a shot; the fallen do not', () => {
  for (const mine of [true, false]) { const s = mk(mine ? ['infantry', 'infantry'] : ['infantry'], mine ? ['infantry'] : ['infantry', 'infantry']), u = s.units[0], w = mine ? s.units[1] : s.units[1], t = s.units[2]; [u.col, u.row, w.col, w.row, t.col, t.row] = [2, 0, 2, 2, 2, 4]; if (mine) t.side = 'enemy';
    assert.equal(R.shot(s, u, t).by, w); assert.equal(R.attack(s, u, t), null); assert.ok(!R.targets(s, u).includes(t)); w.hp = 0; assert.ok(R.shot(s, u, t).sight); w.hp = 4; [w.col, w.row] = [1, 2]; assert.ok(R.attack(s, u, t)); } });
test('a shot is always between soldiers with nothing in between, whichever way it is fired', () => {
  const rnd = seeded(5); for (let i = 0; i < 4000; i++) { const s = mk(['infantry', 'elite', 'sniper'], ['infantry', 'elite', 'sniper']), p = [...open]; for (const u of s.units) [u.col, u.row] = p.splice(rnd() * p.length | 0, 1)[0]; for (const a of s.units) for (const b of s.units) if (a !== b) assert.equal(R.shot(s, a, b).sight, R.shot(s, b, a).sight); } });
test('adjacent always hits; aim falls with distance: sniper best, infantry next, elite worst', () => {
  for (const t of Object.keys(UNITS)) { assert.equal(R.hitChance(t, 1, 2), 100); for (let d = 1; d < 16; d++) { assert.ok(R.hitChance(t, d + 1) <= R.hitChance(t, d)); assert.ok(R.hitChance(t, d, 2) >= 5); } }
  for (let d = 2; d < 16; d++) { assert.ok(R.hitChance('sniper', d) > R.hitChance('infantry', d)); assert.ok(R.hitChance('infantry', d) >= R.hitChance('elite', d)); }
  for (let d = 2; d < 8; d++) assert.ok(R.hitChance('infantry', d) > R.hitChance('elite', d)); });
test('damage: elite hits hardest up close, sniper hardest far away', () => {
  assert.ok(R.damageAt('elite', 1) > R.damageAt('infantry', 1) && R.damageAt('elite', 1) > R.damageAt('sniper', 1)); assert.ok(R.damageAt('sniper', 9) > R.damageAt('infantry', 9) && R.damageAt('sniper', 9) > R.damageAt('elite', 9)); assert.ok(R.damageAt('elite', 1) > R.damageAt('elite', 7)); });
test('every open tile is connected; spawns are open and unique', () => {
  const s = mk(['infantry'], ['infantry']); s.units.pop(); assert.equal(R.reachable(s, s.units[0], 999).size, open.length - 1);
  const k = [...SPAWNS.player, ...SPAWNS.enemy]; assert.equal(new Set(k.map(x => R.idx(...x))).size, k.length); k.forEach(x => assert.ok(R.passable(...x))); });
test('turns alternate down each roster, skip the fallen and wrap round', () => {
  const s = mk(['infantry', 'sniper', 'elite'], ['elite', 'infantry']), seen = []; const [p1, p2, p3, e1, e2] = s.units;
  assert.deepEqual(R.queue(s, 6), [p1, e1, p2, e2, p3, e1]); for (let i = 0; i < 7; i++) { seen.push(s.active); R.endTurn(s); } assert.deepEqual(seen, [p1, e1, p2, e2, p3, e1, p1]);
  const t = mk(['infantry', 'sniper', 'elite'], ['elite']); t.units[1].hp = 0; R.endTurn(t); R.endTurn(t); assert.equal(t.active, t.units[2]); });
test('the example turn: move, attack, then use the rest of the movement', () => {
  const s = mk(['infantry'], ['infantry'], { rng: () => .999 }), [a, b] = s.units; const go = n => R.at([...R.reachable(s, a)].find(([, v]) => v.d === n)[0]);
  assert.ok(R.move(s, a, ...go(2))); assert.equal(R.stepsLeft(s, a), 3); [b.col, b.row] = [a.col, a.row - 1]; [b.col, b.row] = open.find(([c, r]) => R.distance(a.col, a.row, c, r) === 3 && R.lineOfSight(a.col, a.row, c, r));
  const x = R.attack(s, a, b); assert.equal(x.hit, false); assert.equal(R.attack(s, a, b), null); assert.ok(R.move(s, a, ...go(3))); assert.equal(R.stepsLeft(s, a), 0); assert.equal(R.reachable(s, a).size, 0); assert.equal(R.move(s, b, b.col, b.row), null); });
test('no range limit: any enemy in line of sight can be attacked, none without it', () => {
  let far = 0; for (const a of open) for (const b of open) { if (a === b) continue; const s = mk(['elite'], ['sniper']), [u, t] = s.units; [u.col, u.row] = a; [t.col, t.row] = b; const see = R.lineOfSight(...a, ...b); assert.equal(!!R.attack(s, u, t), see, a + ' ' + b); if (see) far = Math.max(far, R.distance(...a, ...b)); } assert.ok(far >= 12); });
test('one action per turn: a med pack uses it up', () => { const s = mk(['elite'], ['elite'], { meds: 2 }), u = s.units[0];
  assert.equal(R.heal(s, u), 0); u.hp = 1; assert.equal(R.heal(s, u), 3); assert.equal(R.heal(s, u), 0); assert.equal(R.canAct(s, u), false); assert.ok(R.stepsLeft(s, u) > 0); R.endTurn(s); R.endTurn(s); assert.equal(R.heal(s, u), 2); });
test('enemy squads cost the same as the player budget', () => ENEMY_SQUADS.forEach(q => assert.equal(q.units.reduce((n, t) => n + UNITS[t].cost, 0) + q.meds * MED_PACK.cost, SQUAD_BUDGET)));
test('150 AI-vs-AI matches all finish', () => { let turns = 0, wins = 0;
  for (let g = 0; g < 150; g++) { const q = ENEMY_SQUADS[g % 5], p = ENEMY_SQUADS[(g / 5 | 0) % 5], s = R.createBattle({ player: p.units, meds: 1, enemy: q.units, enemyMeds: 1, rng: seeded(g + 1) }); let k = 0;
    while (!s.over && k++ < 600) { const u = s.active; if (AI.planHeal(s, u)) assert.ok(R.heal(s, u)); let t = AI.planApproach(s, u); if (t) assert.ok(R.move(s, u, ...t)); t = AI.planAttack(s, u); if (t) assert.ok(R.attack(s, u, t)); if (s.over) break; t = AI.planRetreat(s, u); if (t) assert.ok(R.move(s, u, ...t)); R.endTurn(s); }
    assert.ok(s.over, 'match ' + g + ' stalled'); turns += k; if (s.winner === 'player') wins++; } console.log(`avg soldier turns ${(turns / 150).toFixed(0)}, first side wins ${(wins / 1.5).toFixed(0)}%`); });
