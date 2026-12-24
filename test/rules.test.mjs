import test from 'node:test'; import assert from 'node:assert/strict';
import * as R from '../src/rules.js'; import * as AI from '../src/ai.js'; import { COLS, ROWS, BLOCKED, SPAWNS, center } from '../src/level.js';
import { ENEMY_SQUADS, TEAMS, UNITS, MED_PACK, SQUAD_BUDGET } from '../src/data.js'; import * as D from '../src/data.js'; import { columnAt, aimPoint, travel, EYE } from '../src/sight.js';
const seeded = n => () => ((n = Math.imul(n ^ n >>> 15, 1 | n) + 0x6D2B79F5 | 0) >>> 0) / 2 ** 32;
const mk = (p, e, o = {}) => R.createBattle({ player: p, enemy: e, ...o });
const open = []; for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) if (R.passable(c, r)) open.push([c, r]);

test('neighbours are exactly the tiles at distance 1', () => {
  for (let i = 0; i < COLS * ROWS; i++) { const [c, r] = R.at(i), n = new Set(R.neighbors(c, r).map(x => R.idx(...x)));
    for (let j = 0; j < COLS * ROWS; j++) assert.equal(R.distance(c, r, ...R.at(j)) === 1, n.has(j)); } });
test('obstacles hide soldiers behind them', () => {
  let hidden = 0; for (const a of open) for (const b of open) if (!R.lineOfSight(...a, ...b)) hidden++; console.log('hidden pairs', hidden, 'of', open.length ** 2); assert.ok(hidden > 4000); assert.equal(R.lineOfSight(3, 1, 5, 1), false); });
test('nobody stands inside an obstacle, and neighbours always see each other', () => { for (const a of open) { assert.equal(columnAt(...center(...a)).length, 0); for (const b of R.neighbors(...a)) if (R.passable(...b)) assert.ok(R.lineOfSight(...a, ...b), a + ' > ' + b); } });
test('every allowed shot has a path from the eye to a visible spot that touches no obstacle', () => {
  let n = 0, graze = 0; for (const a of open) for (const b of open) { if (a === b || !R.lineOfSight(...a, ...b)) continue; const s = mk(['infantry'], ['infantry']), [u, t] = s.units; [u.col, u.row] = a; [t.col, t.row] = b; const p = aimPoint(s, u, t); if (!R.shot(s, u, t).sight) continue; const [x, z] = center(...a); if (travel({ x, y: EYE, z }, p) < .985) graze++; n++; } assert.ok(n > 5000); assert.ok(graze < n * .005, graze + ' of ' + n); });
test("Danny's screenshot: an enemy showing above the low crates can be shot", () => { const s = mk(['sniper', 'elite'], ['grenadier']), [u, w, e] = s.units; [u.col, u.row, w.col, w.row, e.col, e.row] = [3, 4, 6, 6, 8, 6]; assert.ok(R.shot(s, u, e).sight); assert.ok(aimPoint(s, u, e).y > .9); });
test('soldiers of either side block a shot only while they cover the target; the fallen do not', () => {
  for (const mine of [true, false]) { const s = mk(mine ? ['infantry', 'infantry'] : ['infantry'], mine ? ['infantry'] : ['infantry', 'infantry']), [u, w, t] = s.units; [u.col, u.row, w.col, w.row, t.col, t.row] = [2, 0, 2, 1, 2, 5];
    assert.equal(R.shot(s, u, t).by, w); if (t.side !== u.side) { assert.equal(R.attack(s, u, t), null); assert.ok(!R.targets(s, u).includes(t)); } w.hp = 0; assert.ok(R.shot(s, u, t).sight); w.hp = 4; [w.col, w.row] = [1, 1]; assert.ok(R.attack(s, u, t)); } });
test('either team can be played, and each starts on its own side', () => { const a = mk(['elite'], ['grenadier']), v = mk(['grenadier'], ['elite'], { team: 'vermillion' }); assert.deepEqual([v.units[0].col, v.units[0].row], [a.units[1].col, a.units[1].row]); assert.equal(v.units[0].team, 'vermillion'); assert.equal(v.units[1].team, 'azure'); });
test('adjacent always hits; aim falls with distance: sniper best, then elite, infantry, grenadier', () => {
  for (const t of Object.keys(UNITS)) { assert.equal(R.hitChance(t, 1, 2), 100); for (let d = 1; d < 16; d++) { assert.ok(R.hitChance(t, d + 1) <= R.hitChance(t, d)); assert.ok(R.hitChance(t, d, 2) >= 5); } }
  for (let d = 2; d < 16; d++) { const [a, b, c, e] = ['sniper', 'elite', 'infantry', 'grenadier'].map(t => R.hitChance(t, d)); assert.ok(a > b && b >= c && c >= e); }
  for (let d = 2; d < 8; d++) assert.ok(R.hitChance('elite', d) > R.hitChance('infantry', d) && R.hitChance('infantry', d) > R.hitChance('grenadier', d)); });
test('damage: elite hits hardest up close, sniper hardest far away', () => {
  assert.ok(R.damageAt('elite', 1) > R.damageAt('infantry', 1) && R.damageAt('elite', 1) > R.damageAt('sniper', 1)); assert.ok(R.damageAt('sniper', 9) > R.damageAt('infantry', 9) && R.damageAt('sniper', 9) > R.damageAt('elite', 9)); assert.ok(R.damageAt('elite', 1) > R.damageAt('elite', 7)); });
test('every open tile is connected; spawns are open and unique', () => {
  const s = mk(['infantry'], ['infantry']); s.units.pop(); assert.equal(R.reachable(s, s.units[0], 999).size, open.length - 1);
  const k = [...SPAWNS.player, ...SPAWNS.enemy]; assert.equal(new Set(k.map(x => R.idx(...x))).size, k.length); k.forEach(x => assert.ok(R.passable(...x))); });
test('turns alternate down each roster, skip the fallen and wrap round', () => {
  const s = mk(['infantry', 'sniper', 'elite'], ['grenadier', 'infantry']), seen = []; const [p1, p2, p3, e1, e2] = s.units;
  assert.deepEqual(R.queue(s, 6), [p1, e1, p2, e2, p3, e1]); for (let i = 0; i < 7; i++) { seen.push(s.active); R.endTurn(s); } assert.deepEqual(seen, [p1, e1, p2, e2, p3, e1, p1]);
  const t = mk(['infantry', 'sniper', 'elite'], ['grenadier']); t.units[1].hp = 0; R.endTurn(t); R.endTurn(t); assert.equal(t.active, t.units[2]); });
test('the example turn: move, attack, then use the rest of the movement', () => {
  const s = mk(['infantry'], ['infantry'], { rng: () => .999 }), [a, b] = s.units; const go = n => R.at([...R.reachable(s, a)].find(([, v]) => v.d === n)[0]);
  assert.ok(R.move(s, a, ...go(2))); assert.equal(R.stepsLeft(s, a), 3); [b.col, b.row] = [a.col, a.row - 1]; [b.col, b.row] = open.find(([c, r]) => R.distance(a.col, a.row, c, r) === 3 && R.lineOfSight(a.col, a.row, c, r));
  const x = R.attack(s, a, b); assert.equal(x.hit, false); assert.equal(R.attack(s, a, b), null); assert.ok(R.move(s, a, ...go(3))); assert.equal(R.stepsLeft(s, a), 0); assert.equal(R.reachable(s, a).size, 0); assert.equal(R.move(s, b, b.col, b.row), null); });
test('no range limit: any enemy in line of sight can be attacked, none without it', () => {
  let far = 0; for (const a of open) for (const b of open) { if (a === b) continue; const s = mk(['elite'], ['sniper']), [u, t] = s.units; [u.col, u.row] = a; [t.col, t.row] = b; const see = R.shot(s, u, t).sight; assert.equal(!!R.attack(s, u, t), see, a + ' ' + b); if (see) far = Math.max(far, R.distance(...a, ...b)); } assert.ok(far >= 12); });
test('med packs are free: they never use up the action or moves, and several can be used in one turn', () => { const s = mk(['elite'], ['grenadier'], { meds: 3 }), [u, t] = s.units; [u.col, u.row, t.col, t.row] = [2, 4, 2, 5];
  assert.equal(R.heal(s, u), 0); u.hp = 1; assert.equal(R.heal(s, u), 5); assert.equal(R.heal(s, u), 5); assert.ok(R.canAct(s, u)); assert.equal(R.stepsLeft(s, u), u.speed); assert.ok(R.attack(s, u, t)); assert.equal(R.canAct(s, u), false); u.hp = u.maxHp - 2; assert.equal(R.heal(s, u), 2); assert.equal(R.heal(s, u), 0); assert.equal(R.heal(s, t), 0); });
test('enemy squads cost the same as the player budget', () => [0, 1, 2, 3, 4].forEach(i => { for (const t of ['azure', 'vermillion', 'xyrlox']) { const q = ENEMY_SQUADS[t][i]; assert.ok(q.units.every(u => TEAMS[t].units.includes(u))); assert.equal(q.units.reduce((n, t) => n + UNITS[t].cost, 0) + q.meds * MED_PACK.cost, SQUAD_BUDGET); } }));
test('150 AI-vs-AI matches all finish', () => { let turns = 0, wins = 0;
  for (let g = 0; g < 150; g++) { const T = ['azure', 'vermillion', 'xyrlox'], team = T[g % 3], foe = T[(g % 3 + 1 + (g / 3 | 0) % 2) % 3], q = ENEMY_SQUADS[foe][g % 5], p = ENEMY_SQUADS[team][(g / 5 | 0) % 5], s = R.createBattle({ team, foe, player: p.units, meds: 1, enemy: q.units, enemyMeds: 1, rng: seeded(g + 1) }); let k = 0;
    while (!s.over && k++ < 900) { const u = s.active; if (R.wakes(s)) { R.endTurn(s); continue; } while (AI.planHeal(s, u)) assert.ok(R.heal(s, u)); let t = AI.planApproach(s, u); if (t) assert.ok(R.move(s, u, ...t)); t = AI.planAttack(s, u); if (t) assert.ok(R.attack(s, u, t)); if (s.over) break; t = AI.planRetreat(s, u); if (t) assert.ok(R.move(s, u, ...t)); R.endTurn(s); }
    assert.ok(s.over, 'match ' + g + ' stalled'); turns += k; if (s.winner === 'player') wins++; } console.log(`avg soldier turns ${(turns / 150).toFixed(0)}, first side wins ${(wins / 1.5).toFixed(0)}%`); });

test('toughness: takes a share off every hit, at any distance; Snipers have none and Grenadiers the most', () => {
  assert.equal(R.damageAt('elite', 1, 0), 8); assert.equal(R.damageAt('elite', 1, 5), 5); assert.equal(R.damageAt('infantry', 1, 3), 4); assert.ok(R.toughen(1, 9) >= 1); assert.equal(UNITS.sniper.tough, 0); assert.ok(UNITS.grenadier.tough > UNITS.elite.tough && UNITS.elite.tough > UNITS.infantry.tough);
  const s = mk(['infantry'], ['grenadier'], { rng: () => 0 }), [u, t] = s.units; [u.col, u.row, t.col, t.row] = [2, 4, 2, 5]; assert.equal(R.attack(s, u, t).dealt, 4); assert.equal(t.hp, t.maxHp - 4); });
test('locked soldiers cost more than the Azure and Vermillion soldier of the same class', () => { const { LOCKED_UNITS: L } = D; for (const [a, l] of [['infantry', ['slasher', 'grunt']], ['sniper', ['assassin', 'sparkshooter']], ['grenadier', ['acid_reign', 'flame_thrower']]]) for (const k of l) assert.ok(L[k].cost > UNITS[a].cost && L[k].cost <= SQUAD_BUDGET); assert.ok(UNITS.shock_trooper.cost > UNITS.grenadier.cost); });
test('stun: a Shock Trooper hit costs the target their next turn, once; a miss or a kill stuns nobody', () => {
  const s = mk(['shock_trooper', 'infantry'], ['infantry', 'infantry'], { team: 'xyrlox', foe: 'azure', rng: () => 0 }), [u, p2, e1, e2] = s.units; [u.col, u.row, e1.col, e1.row] = [5, 4, 5, 5];
  const res = R.attack(s, u, e1); assert.ok(res.hit && res.stunned && e1.stunned); assert.equal(e1.hp, e1.maxHp - 6); R.endTurn(s); assert.equal(s.active, e1); assert.ok(R.wakes(s)); assert.equal(e1.stunned, false); R.endTurn(s); assert.equal(s.active, p2); R.endTurn(s); assert.equal(s.active, e2); assert.equal(R.wakes(s), false);
  const m = mk(['shock_trooper'], ['infantry'], { team: 'xyrlox', rng: () => .999 }), [a, b] = m.units; [a.col, a.row] = open.find(([c, r]) => R.distance(c, r, b.col, b.row) > 4 && R.lineOfSight(c, r, b.col, b.row)); assert.equal(R.attack(m, a, b).stunned, false); assert.ok(!b.stunned);
  const k = mk(['shock_trooper'], ['infantry'], { team: 'xyrlox', rng: () => 0 }), [x, y] = k.units; [x.col, x.row, y.col, y.row] = [5, 4, 5, 5]; y.hp = 3; assert.equal(R.attack(k, x, y).stunned, false); });
test('Xyrlox starts on whichever side its enemy leaves, under its own banners', () => {
  for (const [team, foe, west] of [['xyrlox', 'azure', 'azure'], ['xyrlox', 'vermillion', 'xyrlox'], ['azure', 'xyrlox', 'azure'], ['vermillion', 'xyrlox', 'xyrlox'], ['vermillion', 'azure', 'azure']]) { const s = mk(['infantry'], ['infantry'], { team, foe }); assert.equal(s.teams.west, west); const me = s.units[0]; assert.equal(me.col <= 1, west === team, team + ' v ' + foe); } });
test('splash: a hit does 1 to each enemy next to the target, never to your own side, and nothing on a miss', () => {
  const set = (rng) => { const s = mk(['grenadier', 'infantry'], ['sniper', 'infantry', 'infantry', 'elite'], { team: 'vermillion', rng }), [u, f, t, a, far, b] = s.units; const P = (x, c, r) => { x.col = c; x.row = r; }; const spot = open.find(([c, r]) => R.neighbors(c, r).filter(n => R.passable(...n)).length === 6 && open.some(o => R.distance(...o, c, r) === 3 && R.lineOfSight(...o, c, r))), n = R.neighbors(...spot); P(t, ...spot); P(far, ...open.find(o => R.distance(...o, ...spot) === 6)); P(u, ...open.find(o => R.distance(...o, ...spot) === 3 && R.lineOfSight(...o, ...spot))); const by = n.sort((p, q) => R.distance(...q, u.col, u.row) - R.distance(...p, u.col, u.row)); P(a, ...by[0]); P(b, ...by[1]); P(f, ...by[2]); return { s, u, f, t, a, b, far }; };
  { const { s, u, f, t, a, b, far } = set(() => 0), h = [f, t, a, b, far].map(x => x.hp), res = R.attack(s, u, t); assert.ok(res.hit); assert.deepEqual([f, t, a, b, far].map((x, i) => h[i] - x.hp), [0, 5, 2, 2, 0]); assert.deepEqual(res.splash.map(x => x.unit), [a, b]); assert.equal(s.tally.damage, 9); }
  { const { s, u, t, a, b } = set(() => .999), res = R.attack(s, u, t); assert.equal(res.hit, false); assert.equal(res.splash.length, 0); assert.equal(a.hp, a.maxHp); assert.equal(b.hp, b.maxHp); }
  { const { s, u, t, a, b, far } = set(() => 0); t.hp = 2; a.hp = b.hp = 1; far.hp = 0; const res = R.attack(s, u, t); assert.ok(res.killed); assert.equal(res.splash.filter(x => x.killed).length, 2); assert.equal(s.tally.kills, 3); assert.equal(s.winner, 'player'); } });
test('no other soldier splashes', () => { const s = mk(['infantry'], ['infantry', 'infantry']); assert.equal(R.splashed(s, ...s.units).length, 0); });
test('for every soldier and any Evasiveness: adjacent is 100% and full damage, then neither ever rises with distance', () => {
  const full = t => R.damageAt(t, 1); for (const t of Object.keys(UNITS)) for (let f = 0; f <= 7; f++) { assert.equal(R.hitChance(t, 1, f), 100); for (let d = 1; d < 20; d++) { const a = R.hitChance(t, d, f), b = R.hitChance(t, d + 1, f); assert.ok(b < a || (a === 5 && b === 5)); assert.ok(R.damageAt(t, d + 1) <= R.damageAt(t, d)); } }
  for (let d = 2; d < 20; d++) { const k = t => R.damageAt(t, d) / full(t); assert.ok(k('sniper') >= k('infantry') && k('infantry') >= k('elite'), 'share kept at ' + d); } });
test("the AI won't shoot through a teammate standing between it and a target two hexes away", () => {
  const s = mk(['infantry'], ['infantry', 'infantry'], { team: 'azure' }), [a, e, mate] = s.units;
  const [c, r] = open.find(([c, r]) => R.passable(c, r + 1) && R.passable(c, r + 2) && R.lineOfSight(c, r, c, r + 2)); [e.col, e.row, a.col, a.row] = [c, r, c, r + 2]; s.active = e; s.side = 'enemy'; assert.ok(R.shot(s, e, a).sight);
  [mate.col, mate.row] = [c, r + 1]; assert.equal(AI.planAttack(s, e), null);
  [mate.col, mate.row] = SPAWNS.enemy[4]; assert.equal(AI.planAttack(s, e), a);
});
test('no // comment in the source hides code after it on the same line', async () => {
  const fs = await import('node:fs'); for (const f of fs.readdirSync('src').filter(f => f.endsWith('.js') && f !== 'sightdata.js')) fs.readFileSync('src/' + f, 'utf8').split('\n').forEach((l, i) => {
    const m = l.replace(/(['"`])(?:\\.|(?!\1).)*\1/g, '""').match(/(?:^|[^:])\/\/ (.*)$/); if (m) assert.ok(!/;\s*(this\.|const |let |for \(|if \()/.test(m[1]), `${f}:${i + 1} ${m[1].slice(0, 80)}`); }); });
