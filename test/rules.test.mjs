import test from 'node:test'; import assert from 'node:assert/strict';
import * as R from '../src/rules.js'; import * as AI from '../src/ai.js'; import { COLS, ROWS, BLOCKED, SPAWNS } from '../src/level.js';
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
test('hit chances match d10 maths', () => { assert.equal(R.hitChance(0, 0), .45); assert.equal(R.hitChance(5, 1), .79); assert.ok(R.hitChance(0, 5) < .2); });
test('every open tile is connected; spawns are open and unique', () => {
  const s = mk(['infantry'], ['infantry']); s.units.pop(); assert.equal(R.reachable(s, s.units[0], 999).size, open.length - 1);
  const k = [...SPAWNS.player, ...SPAWNS.enemy]; assert.equal(new Set(k.map(x => R.idx(...x))).size, k.length); k.forEach(x => assert.ok(R.passable(...x))); });
test('movement spends the shared pool and the unit speed, never through units', () => {
  const s = mk(['elite', 'elite', 'sniper'], ['infantry']); const [a, b, c] = s.units; let left = 10;
  for (const u of [a, b, c]) { const far = [...R.reachable(s, u)].sort((x, y) => y[1].d - x[1].d)[0]; if (!far) continue;
    const p = R.move(s, u, ...R.at(far[0])); left -= p.length; assert.equal(s.pool, left); assert.ok(u.used <= u.speed); }
  assert.equal(s.pool, 0); assert.equal(R.reachable(s, c).size, 0); });
test('attack rules: phase, range, one shot per turn, ties miss', () => {
  const s = mk(['infantry'], ['infantry'], { rng: () => .5 }); const [a, b] = s.units; [b.col, b.row] = [a.col, a.row - 1];
  assert.equal(R.attack(s, a, b), null); R.toAttackPhase(s); const x = R.attack(s, a, b); assert.equal(x.hit, false); assert.equal(R.attack(s, a, b), null); });
test('med pack heals 3, capped at max', () => { const s = mk(['elite'], ['elite'], { meds: 2 }); const u = s.units[0];
  assert.equal(R.heal(s, u), 0); u.hp = 1; assert.equal(R.heal(s, u), 3); assert.equal(R.heal(s, u), 2); u.hp = 1; assert.equal(R.heal(s, u), 0); });
test('enemy squads cost the same as the player budget', () => ENEMY_SQUADS.forEach(q => assert.equal(q.units.reduce((n, t) => n + UNITS[t].cost, 0) + q.meds * MED_PACK.cost, SQUAD_BUDGET)));
test('300 AI-vs-AI matches all finish; report length and balance', () => {
  let turns = 0, wins = 0, max = 0, first = 0;
  for (let g = 0; g < 300; g++) { const rng = seeded(g + 1), q = ENEMY_SQUADS[g % 5], p = ENEMY_SQUADS[(g / 5 | 0) % 5];
    const s = R.createBattle({ player: p.units, meds: 1, enemy: q.units, enemyMeds: 1, rng }); let guard = 0, contact = 0;
    while (s.phase !== 'over' && guard++ < 400) { const h = AI.planHeal(s); if (h) R.heal(s, h); const o = AI.moveOrder(s);
      o.forEach((u, i) => { const m = AI.planMove(s, u, o.length - i); if (m) assert.ok(R.move(s, u, ...m)); }); R.toAttackPhase(s);
      for (const u of o) { const t = AI.planAttack(s, u); if (t && s.phase !== 'over') { assert.ok(R.attack(s, u, t)); contact ||= s.turn; } } R.endTurn(s); }
    assert.equal(s.phase, 'over', 'match ' + g + ' stalled'); turns += s.turn; max = Math.max(max, s.turn); first += contact; if (s.winner === 'player') wins++; }
  console.log(`avg turns ${(turns / 300).toFixed(1)}, longest ${max}, first shot turn ${(first / 300).toFixed(1)}, first-mover wins ${(wins / 3).toFixed(0)}%`); });
