// The Campaign's second level: a long street to an airship. North is -z, and the squad walks east (+x). Not symmetrical.
// Outdoors: the street, two side streets, three alleys and the landing square. Indoors: buildings A, B and C, each with a room, a ramp along
// its back wall and a second floor looking over the street, and D, a shop with a second way out into an alley.
// A hex whose middle lies on the wall along the street can only be a doorway.
import SHAPES from './streetshapes.js';
export const FRONT = { open1: { w: 13.5, sy: .015 }, open2: { w: 13.5, sy: .015 }, shop: { w: 11.25, sy: .0154 } }; // how wide each enterable front is, and metres per pixel going up
const box = (a, b, c, d) => { const l = []; for (let x = a; x <= b; x++) for (let y = c; y <= d; y++) l.push([x, y]); return l; }, key = p => p[0] + ',' + p[1];
export function level2(SX, SZ) {
  const cols = 42, rows = 15, OX = (cols - 1) * SX / 2, OZ = (rows - .5) * SZ / 2, x = c => c * SX - OX, z = r => r * SZ - OZ, W = c => x(c) - SX / 2, E = c => x(c) + SX / 2;
  // side streets and alleys: [kind, first column, last column, which side]. solid: closed buildings, [first, last, side, stories]
  const cuts = [['alley', 5, 6, 'n'], ['side', 16, 19, 'n'], ['alley', 28, 29, 'n'], ['side', 8, 11, 's'], ['alley', 21, 22, 's']];
  const solid = [[0, 4, 'n', 2], [7, 9, 'n', 1], [20, 22, 'n', 3], [30, 31, 'n', 2], [0, 3, 's', 1], [4, 7, 's', 3], [12, 14, 's', 2], [23, 25, 's', 1]];
  const zone = new Map(), out = [...box(0, 31, 5, 9), ...box(32, 41, 3, 11), ...cuts.flatMap(([, a, b, s]) => (s === 'n' ? box(a, b, 0, 4) : box(a, b, 10, 14)))]; out.forEach(p => zone.set(key(p), 'out'));
  const T = { n: z(4.5), s: z(10), west: W(0), sq: W(32), east: E(41) + .4, q0: z(2.5), q1: z(12), backN: z(-.5), backS: z(15), high: 3, goal: [x(35), z(7.5)], ship: [E(41) - 7, z(7.5)], ramp: [], cuts: cuts.map(([kind, a, b, s]) => ({ kind, x0: W(a), x1: E(b), n: s === 'n' })), solid: solid.map(([a, b, s, h]) => ({ x0: W(a), x1: E(b), n: s === 'n', h })) };
  const onWall = ([c, r]) => (c & 1 ? r === 4 : r === 10), S = SZ;
  // a building with a second floor. Everything is given for the north side; on the south side it is the same with z turned round.
  const loft = (name, c0, side, front, tint) => { const f = side === 'n' ? r => r : r => 14 - r, dir = side === 'n' ? 1 : -1, door = [c0 + 1, f(4)], room = box(c0, c0 + 2, 1, 4).map(([c, r]) => [c, f(r)]).filter(p => key(p) === key(door) || !onWall(p)), ramp = [[c0 + 3, f(1)], [c0 + 4, f(1)]], up = [[c0 + 5, f(1)], [c0 + 5, f(2)], ...box(c0 + 3, c0 + 5, 3, 4).map(([c, r]) => [c, f(r)]).filter(p => !onWall(p))];
    room.forEach(p => zone.set(key(p), 'room' + name)); ramp.forEach(p => zone.set(key(p), 'ramp' + name)); up.forEach(p => zone.set(key(p), 'up' + name));
    return { name, side, dir, front, tint, door, room, ramp, up, perch: [c0 + 4, f(4)], x0: W(c0), x1: E(c0 + 5), xr: E(c0 + 2), xt: E(c0 + 4), doorX: x(c0 + 1), zf: T.n, zb: -6.75 * S, zr: -5.25 * S, zu: -4.9 * S }; }; // xr: where the ramp starts, xt: its top, zf: the street wall, zb: the back wall, zr: the ramp's near edge, zu: the second floor's back edge (all as if on the north side)
  const A = loft('A', 10, 'n', 'open1', 0), B = loft('B', 15, 's', 'open2', 0), C = loft('C', 26, 's', 'open1', 1); C.perch = [31, 10]; B.perch = [19, 10];
  const D = { name: 'D', x0: W(23), x1: E(27), zf: T.n, zb: -6.75 * S, doorX: x(25), door: [25, 4], side: [27, 2], sideZ: z(2.5), front: 'shop', room: box(23, 27, 1, 4).filter(p => key(p) === '25,4' || !onWall(p)) }; D.room.forEach(p => zone.set(key(p), 'roomD'));
  const lofts = [A, B, C], doors = new Map(lofts.map(l => ['room' + l.name, [key(l.door)]])); doors.set('roomD', [key(D.door), key(D.side)]); const ramps = new Map(lofts.map(l => ['ramp' + l.name, l])), level = new Map(); for (const l of lofts) { l.ramp.forEach(p => level.set(key(p), 1)); l.up.forEach(p => level.set(key(p), 2)); }
  // Can you step between two hexes next to each other? Between places only at a doorway, at the foot of a ramp, or at its top.
  const joined = (a, b) => { const p = zone.get(a), q = zone.get(b); if (p === q) return true; if (!p || !q) return false; if (p === 'out' || q === 'out') { const d = doors.get(p === 'out' ? q : p); return !!d && d.includes(p === 'out' ? b : a); } const l = ramps.get(p) || ramps.get(q); if (!l) return false; const o = ramps.has(p) ? q : p, me = ramps.has(p) ? a : b, it = ramps.has(p) ? b : a; return o === 'room' + l.name ? me === key(l.ramp[0]) : o === 'up' + l.name && me === key(l.ramp[1]) && it === key(l.up[0]); };
  // the airship's hull stands on these hexes; its wings and engines are high enough to walk under
  const hull = box(36, 41, 3, 11).filter(([c, r]) => Math.abs(z(r + (c & 1) / 2) - T.ship[1]) < 3.3);
  const P = (type, hexes, turn = 0, o = {}) => ({ type, hexes, turn, ...o });
  return { id: 'level2', name: 'LEVEL 2', blurb: 'Escort the crate.', goal: 'GET THE CRATE TO THE AIRSHIP', campaign: true, street: true, budget: 17, foe: 'vermillion', foeMeds: 0, foeMines: 3, voice: 'l2_intro', cols, rows, open: [...zone.keys()].map(k => k.split(',').map(Number)), T, lofts, shop: D, half: [], joined: (c1, r1, c2, r2) => joined(c1 + ',' + r1, c2 + ',' + r2), level: (c, r) => level.get(c + ',' + r) || 0,
    // the crate carrier: where he starts and where the airship's ramp meets the ground
    escort: { at: [1, 7], goal: [35, 7] },
    // Vermillion waits. Each one joins the fight on his own, once he can see one of the player's side from this many hexes away or is hurt (see wakers in rules.js).
    // There are more hiding places than soldiers, so they aren't always in the same ones.
    wake: 8, foes: [{ type: 'sniper', at: A.perch }, { type: 'infantry', at: [8, 13] }, { type: 'sniper', at: C.perch }, { type: 'infantry', at: [17, 1] }, { type: 'infantry', at: [29, 1] }],
    posts: { sniper: [A.perch, B.perch, C.perch], other: [[6, 1], [8, 13], [17, 1], [22, 13], [26, 2], [29, 1]] },
    centre: [P('sedan', [[4, 9], [5, 8]], .1, { smoke: true }), P('frame', [[8, 5], [9, 5]], .12), P('suv', [[13, 9], [14, 9]], -.08, { smoke: true }), P('frame', [[18, 1], [18, 2]], .1), P('sedan', [[20, 5], [21, 5]], .06, { flip: true }), P('van', [[24, 9], [25, 8]], .12, { smoke: true }), P('sedan', [[30, 5], [31, 5]], -.05),
      ...[[7, 5], [12, 9], [15, 5], [20, 9], [27, 5], [32, 10]].map(h => P('barrels', [h])),
      P('barrier', [[9, 7]], 1.57), P('bags', [[17, 7]], 1.5), P('barrier', [[23, 7]], 1.7), P('bags', [[28, 7]], 1.62), P('barrier', [[34, 4]], 1.35), P('dumpster', [[5, 2]], 1.57), P('dumpster', [[21, 12]], -1.57), P('dumpster', [[28, 3]], 1.57), P('cases', [[34, 10]], .3), P('cases', [[38, 3]], -.2), P('ship', hull)],
    starts: [[2, 6], [2, 7], [2, 5], [2, 8], [1, 6], [1, 8], [1, 5], [2, 9]] };
}
// ---- what blocks the view here, as boxes (see solids() in level.js)
export function streetSolids(b, place, BULK) {
  const t = b.T, out = [], box = (x0, x1, z0, z1, ...y) => out.push({ x: (x0 + x1) / 2, z: (z0 + z1) / 2, w: x1 - x0, d: z1 - z0, a: 0, y: y.length ? y : [0, 4.8] });
  // the same, for a building on either side: z is given as if on the north side
  const both = dir => (x0, x1, z0, z1, ...y) => box(x0, x1, Math.min(z0 * dir, z1 * dir), Math.max(z0 * dir, z1 * dir), ...y);
  for (const s of t.solid) { const k = both(s.n ? 1 : -1); k(s.x0, s.x1, t.n - 1, t.n); k(s.x0, s.x0 + .6, t.backN, t.n - 1); k(s.x1 - .6, s.x1, t.backN, t.n - 1); }
  for (const c of t.cuts) both(c.n ? 1 : -1)(c.x0, c.x1, t.backN - .9, t.backN + .7, 0, c.kind === 'side' ? 3 : 2.6);
  box(t.west - 1.6, t.west, t.n, t.s, 0, 2.8); box(t.sq - .2, t.east, t.q0 - 1, t.q0); box(t.sq - .2, t.east, t.q1, t.q1 + 1); box(t.east, t.east + 1, t.q0 - 1, t.q1 + 1); box(t.sq - .6, t.sq, t.q0 - .9, t.n); // the barricade behind the start, and the walls round the square
  const front = (l, dir) => { const F = FRONT[l.front], sh = SHAPES[l.front], k = 15; for (let i = 0; i < 60; i += k) { const w = (l.x1 - l.x0) / 60; out.push({ x: l.x0 + (i + k / 2) * w, z: (l.zf - .19) * dir, w: w * k, d: .38, a: 0, strips: sh.strips.slice(i, i + k).map(s => s.map(v => v * F.sy)) }); } };
  for (const l of b.lofts) { const k = both(l.dir); front(l, l.dir); k(l.x0, l.x0 + .4, l.zb - .3, l.zf - .38); k(l.x0, l.x1, l.zb - .36, l.zb); k(l.x1 - .36, l.x1, l.zb, -3.9 * 2.598); k(l.x1 - .36, l.x1, -3.9 * 2.598, l.zf - .38, 0, 3.72); // party wall, back wall, and the end wall, which is low towards the street
    k(l.xr, l.x1 - .36, l.zu, l.zf - .38, 0, 3); k(l.xt, l.x1 - .36, l.zb, l.zu, 0, 3); k(l.xr, l.xt, l.zr, l.zu, 0, 3.7); k(l.xr - .3, l.xr, l.zr, l.zf - .38); // the second floor is solid underneath; a wall divides it from the room
    for (let i = 0; i < 8; i++) { const w = (l.xt - l.xr) / 8; k(l.xr + i * w, l.xr + (i + 1) * w, l.zb, l.zr, 0, t.high * (i + .5) / 8); } }
  { const l = b.shop, zz = l.sideZ, e = l.x1 - .4; front(l, 1); box(l.x0, l.x0 + .4, l.zb, l.zf - .38, 0, 3.9); box(l.x0, l.x1, l.zb - .36, l.zb, 0, 3.9); box(e, l.x1, l.zb, zz - 1.3, 0, 3.9); box(e, l.x1, zz + 1.3, l.zf - .38, 0, 3.9); box(e, l.x1, zz - 1.3, zz + 1.3, 2.6, 3.9); }
  b.props.forEach(p => { const q = place(p), s = BULK[p.type]; if (p.type === 'barrels') out.push({ x: q.x, z: q.z, w: 1.36, d: 1.36, a: (p.barrel % 5) * .5, y: [0, 1.03], bar: 1 << p.barrel }); else if (s) out.push({ x: q.x, z: q.z, w: s.w, d: s.d, a: q.a, parts: s.parts }); });
  return out;
}
