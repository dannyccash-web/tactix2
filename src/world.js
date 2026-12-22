// Builds the Sector A-3 battlefield out of the industrial texture atlas.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { texture, image } from './assets.js';
import { COLS, ROWS, PROPS } from './level.js';
import { idx } from './rules.js';

export const HEX = 1.5, STEP_X = HEX * 1.5, STEP_Z = HEX * Math.sqrt(3);
const OX = (COLS - 1) * STEP_X / 2, OZ = (ROWS - .5) * STEP_Z / 2;
export const tilePos = (c, r) => new THREE.Vector3(c * STEP_X - OX, 0, (r + (c & 1) / 2) * STEP_Z - OZ);
export const BOUNDS = { x: OX + HEX, z: OZ + STEP_Z / 2 };
export function tileFromPoint(p) {
  let best = null, d = HEX * HEX * .8; const c0 = Math.round((p.x + OX) / STEP_X);
  for (let c = c0 - 1; c <= c0 + 1; c++) { if (c < 0 || c >= COLS) continue; const r0 = Math.round((p.z + OZ) / STEP_Z - (c & 1) / 2);
    for (let r = r0 - 1; r <= r0 + 1; r++) { if (r < 0 || r >= ROWS) continue; const q = tilePos(c, r), e = (q.x - p.x) ** 2 + (q.z - p.z) ** 2; if (e < d) { d = e; best = [c, r]; } } }
  return best;
}
const FOG = new THREE.Color('#66737f');
const NOISE = `
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*vn(p);p=p*2.03+17.1;a*=.5;}return s;}`;

export async function buildWorld(renderer) {
  const scene = new THREE.Scene(); scene.fog = new THREE.FogExp2(FOG, .0125); scene.background = FOG.clone();
  let seed = 7; const rnd = (a = 0, b = 1) => { seed = (seed * 16807) % 2147483647; return a + (b - a) * (seed / 2147483647); };
  const wait = []; const tex = (n, o) => { const t = texture(n, o); wait.push(t.ready); return t; };
  const M = {}; const std = (k, map, nm, o = {}) => M[k] = new THREE.MeshStandardMaterial({ map: map && tex(map), normalMap: nm ? tex(nm, { srgb: false }) : null, roughness: .9, metalness: 0, envMapIntensity: .55, ...o });
  std('wall', 'tx_wall', 'nm_wall', { color: new THREE.Color(1.75, 1.8, 1.86), normalScale: new THREE.Vector2(.5, .5) }); std('block', 'tx_aggregate', null, { color: '#a9adb0' }); std('pale', 'tx_pave', 'nm_pave', { color: '#c4c6c4' });
  std('steel', 'tx_steel', 'nm_steel', { metalness: .45, roughness: .55, envMapIntensity: 1.1, color: new THREE.Color(1.5, 1.5, 1.5) }); std('corr', 'tx_corrugated', 'nm_corrugated', { metalness: .35, roughness: .6, envMapIntensity: .9, color: new THREE.Color(1.4, 1.4, 1.4) });
  std('corrBlue', 'tx_corrugated', 'nm_corrugated', { metalness: .3, roughness: .6, color: new THREE.Color(.95, 1.22, 1.45) }); std('corrRed', 'tx_corrugated', 'nm_corrugated', { metalness: .3, roughness: .6, color: new THREE.Color(1.9, .72, .56) });
  std('crate', 'tx_crate', 'nm_crate', { metalness: .3, roughness: .5, envMapIntensity: 1, color: new THREE.Color(1.5, 1.5, 1.45) }); std('barrier', 'tx_barrier', 'nm_barrier', {}); std('hazard', 'tx_hazard', null, { roughness: .7 });
  std('rust', 'tx_rust', null, { metalness: .3, roughness: .8 }); std('vehicle', 'tx_vehicle', null, { metalness: .3, roughness: .65 }); std('glass', 'tx_glass', null, { metalness: .2, roughness: .18, envMapIntensity: 1.6, color: '#6d7780' });
  std('rubble', 'tx_rubble', 'nm_rubble', { color: '#b4b8bb' }); std('grate', 'tx_grating', null, { metalness: .6, roughness: .5 }); std('dark', null, null, { color: '#0c0f12', roughness: .8 });
  M.warm = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffb56b').multiplyScalar(4.2) }); M.red = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ff3420').multiplyScalar(4) });

  // ---- static geometry, merged per material
  const bins = {}; const add = (k, g, m) => { g = g.index ? g.toNonIndexed() : g; for (const a of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(a)) g.deleteAttribute(a); if (m) g.applyMatrix4(m); (bins[k] ||= []).push(g); };
  const mat4 = (x, y, z, ry = 0, rx = 0, rz = 0) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), new THREE.Vector3(1, 1, 1));
  // box whose texture is measured in metres (s = metres per repeat; s=0 stretches one tile over each face)
  function box(w, h, d, s = 2.4) { const g = new THREE.BoxGeometry(w, h, d); if (s) { const uv = g.attributes.uv, dim = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]], o = rnd(), q = rnd(); for (let i = 0; i < 24; i++) { const [a, b] = dim[i >> 2]; uv.setXY(i, uv.getX(i) * a / s + o, uv.getY(i) * b / s + q); } } return g; }
  const put = (parent, k, g, x, y, z, ry = 0, rx = 0, rz = 0) => { const m = mat4(x, y, z, ry, rx, rz); if (parent) m.premultiply(parent); add(k, g, m); };
  function rock(r) { const g = new THREE.IcosahedronGeometry(r, 1), p = g.attributes.position, v = new THREE.Vector3(), k = rnd(0, 99); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const n = Math.sin(v.x * 9 / r * .3 + k) * Math.cos(v.z * 7 / r * .3 + k * 2) * .22 + 1; p.setXYZ(i, v.x * n, v.y * n * .62, v.z * n * 1.1); } g.computeVertexNormals(); return g; }
  function rubble(x, z, n, spread, big = .26) { for (let i = 0; i < n; i++) { const a = rnd(0, 6.28), d = Math.sqrt(rnd()) * spread, r = rnd(.05, big); put(null, 'rubble', rock(r), x + Math.cos(a) * d, r * .3, z + Math.sin(a) * d, rnd(0, 6)); } }
  function jersey(P, x, z, ry, len = 2.6, k = 'barrier') { const s = new THREE.Shape([[-.36, 0], [.36, 0], [.36, .14], [.17, .42], [.13, .98], [-.13, .98], [-.17, .42], [-.36, .14]].map(p => new THREE.Vector2(...p))); const g = new THREE.ExtrudeGeometry(s, { depth: len, bevelEnabled: true, bevelSize: .025, bevelThickness: .025, bevelSegments: 1 }); g.translate(0, 0, -len / 2); const p = g.attributes.position, u = g.attributes.uv; for (let i = 0; i < p.count; i++) u.setXY(i, (p.getZ(i) + p.getX(i) * .5) / 1.5, p.getY(i) / 1.35); put(P, k, g, x, 0, z, ry); }
  function crate(P, x, y, z, ry, w = 1.5, h = .85, d = 1) { put(P, 'crate', box(w, h, d, 0), x, y + h / 2, z, ry); const m = mat4(x, y, z, ry); if (P) m.premultiply(P); add('steel', box(w + .05, .05, d + .05, 1), mat4(0, h * .66, 0).premultiply(m)); for (const s of [-1, 1]) add('steel', box(.1, h + .05, d + .08, 1), mat4(s * w * .31, h / 2, 0).premultiply(m)); }
  function strip(P, x, y, z, w, ry = 0, k = 'warm') { put(P, 'dark', box(w + .16, .2, .12), x, y, z, ry); put(P, k, new THREE.BoxGeometry(w, .08, .16), x, y, z, ry); }
  function rail(P, x0, x1, y, z) { const w = x1 - x0; for (const h of [.55, 1.05]) put(P, 'steel', box(w, .05, .05, 1), (x0 + x1) / 2, y + h, z); for (let x = x0; x <= x1 + .01; x += w / Math.max(1, Math.round(w / 1.6))) put(P, 'steel', box(.06, 1.05, .06, 1), x, y + .52, z); }

  // ---- decals and banners painted on canvas
  const decal = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
  const wear = (g, w, h, n = 900) => { g.globalCompositeOperation = 'destination-out'; for (let i = 0; i < n; i++) { g.globalAlpha = rnd(.15, .8); const r = rnd() ** 3 * w * .03 + .6; g.beginPath(); g.arc(rnd(0, w), rnd(0, h), r, 0, 7); g.fill(); } g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; };
  const stencil = txt => decal(512, 512, (g, w, h) => { g.fillStyle = 'rgba(205,205,196,.8)'; g.font = '700 250px Rajdhani,sans-serif'; g.textAlign = 'center'; g.fillText(txt, w / 2, 250); for (let i = 0; i < 5; i++) { g.beginPath(); g.moveTo(20 + i * 100, 480); g.lineTo(80 + i * 100, 340); g.lineTo(130 + i * 100, 340); g.lineTo(70 + i * 100, 480); g.fill(); } wear(g, w, h); });
  const plane = (t, w, h, m, o = {}) => { const k = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: .9, polygonOffset: true, polygonOffsetFactor: -2, depthWrite: false, envMapIntensity: .4, ...o })); k.applyMatrix4(m); k.receiveShadow = true; scene.add(k); return k; };
  const flap = [];
  async function banner(team, tint, x, y, z, ry, w = 2.4, h = 5) {
    const [f, l] = await Promise.all([image('tx_fabric'), image('logo_' + team)]);
    const t = decal(384, 800, (g, W, H) => { g.beginPath(); g.moveTo(0, 0); g.lineTo(W, 0); g.lineTo(W, H * .86); g.lineTo(W / 2, H); g.lineTo(0, H * .86); g.clip(); g.filter = 'grayscale(1) brightness(2.6) contrast(1.15)'; g.drawImage(f, 0, 0, W, W); g.drawImage(f, 0, W, W, W); g.drawImage(f, 0, 2 * W, W, W); g.filter = 'none'; g.globalCompositeOperation = 'multiply'; g.fillStyle = tint; g.fillRect(0, 0, W, H); g.globalCompositeOperation = 'source-over'; g.globalAlpha = .85; g.filter = 'grayscale(1) brightness(2.1)'; const s = W * .62; g.drawImage(l, (W - s) / 2, H * .3, s, s * l.height / l.width); g.filter = 'none'; g.globalAlpha = 1; });
    const g = new THREE.PlaneGeometry(w, h, 10, 20), m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: t, alphaTest: .5, side: THREE.DoubleSide, roughness: .95, envMapIntensity: .4 }));
    m.position.set(x, y, z); m.rotation.y = ry; m.castShadow = true; scene.add(m); flap.push({ p: g.attributes.position, o: g.attributes.position.array.slice(), h, k: rnd(0, 9) });
  }

  // ---- cover on the board. Every obstacle is taller than a soldier, because every obstacle blocks sight.
  const foot = [];
  for (const pr of PROPS) {
    const pts = pr.hexes.map(h => tilePos(...h)), c = pts.reduce((a, b) => a.clone().add(b)).divideScalar(pts.length), dir = pts[1] ? pts[1].clone().sub(pts[0]) : new THREE.Vector3(0, 0, 1);
    const ry = Math.atan2(dir.x, dir.z) + (pr.mirrored ? Math.PI : 0), P = mat4(c.x, 0, c.z, ry), far = pr.mirrored; pts.forEach(p => foot.push(p));
    if (pr.type === 'container') { const k = far ? 'corrRed' : 'corrBlue', L = 4.9, W = 2.2, H = 2.45;
      put(P, k, box(W, H, L, 1.8), 0, H / 2 + .08, 0); for (const x of [-1, 1]) { for (const z of [-1, 1]) put(P, 'steel', box(.2, H + .14, .2, 1), x * W / 2, H / 2 + .08, z * L / 2); for (const y of [.12, H + .08]) put(P, 'steel', box(.18, .18, L, 1), x * W / 2, y, 0); }
      for (const z of [-1, 1]) for (const y of [.12, H + .08]) put(P, 'steel', box(W, .18, .18, 1), 0, y, z * L / 2); for (const x of [-.62, -.2, .2, .62]) put(P, 'steel', new THREE.CylinderGeometry(.03, .03, H - .2, 6), x, H / 2 + .08, L / 2 + .06);
      crate(P, -.35, H + .14, -1.1, .3); rubble(c.x + 1.3, c.z + 2.2, 7, .6, .18); }
    if (pr.type === 'wall') { put(P, 'wall', box(1.7, 3.5, 5, 3.4), 0, 1.75, 0); put(P, 'pale', box(2, .3, 5.2, 2.2), 0, 3.6, 0); put(P, 'pale', box(2.05, .35, 5.15, 2.2), 0, .17, 0); for (const z of [-1.7, 0, 1.7]) put(P, 'wall', box(1.95, 3.3, .3, 2), 0, 1.75, z * 1.35);
      const t = stencil(far ? 'V-7' : 'A-3'); for (const s of [1, -1]) plane(t, 1.7, 1.7, mat4(s * .862, 2.15, s * 1.12, s * Math.PI / 2).premultiply(P));
      crate(P, 1.28, 0, -1.5, Math.PI / 2, 1.3, .75, .8); strip(P, .95, 3.1, 0, 1.1, Math.PI / 2); strip(P, -.95, 3.1, 0, 1.1, Math.PI / 2); rubble(c.x - 1.1, c.z - 2, 8, .6, .22); }
    if (pr.type === 'crates') { crate(P, 0, 0, -.55, 0, 2.1, 1.05, 1); crate(P, .05, 0, .55, 0, 2, 1.05, 1); crate(P, 0, 1.05, -.1, .14, 1.7, .95, 1.15); crate(P, .1, 2, 0, -.25, 1, .5, .7); }
    if (pr.type === 'pillar') { const g = new THREE.BoxGeometry(1.45, 3.1, 1.45, 5, 9, 5).toNonIndexed(), p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv; for (let i = 0; i < p.count; i++) { let x = p.getX(i), y = p.getY(i), z = p.getZ(i); if (y > 1.1) y -= Math.abs(Math.sin(x * 5 + z * 3) * .55 + Math.cos(z * 7) * .25) * (y - 1.1) * .9; const j = Math.sin(x * 11 + y * 4) * Math.cos(z * 9 + y * 3) * .05 * (y > .4 ? 2 : 1); p.setXYZ(i, x * (1 + j), y, z * (1 + j)); const nx = Math.abs(n.getX(i)), ny = Math.abs(n.getY(i)); u.setXY(i, (nx > .5 ? z : x) / 2.2, (ny > .5 ? z : y) / 2.2); } g.computeVertexNormals(); put(P, 'pale', g, 0, 1.55, 0);
      put(P, 'block', box(1.9, .5, 1.9, 1.4), 0, .25, 0); for (let i = 0; i < 9; i++) put(P, 'rust', new THREE.CylinderGeometry(.022, .022, rnd(.7, 1.3), 5), rnd(-.5, .5), 3.1, rnd(-.5, .5), 0, rnd(-.35, .35), rnd(-.35, .35)); rubble(c.x, c.z, 22, 1.35, .3); }
    if (pr.type === 'truck') { const s = new THREE.Shape([[-2.25, .5], [-2.3, 1.0], [-2.2, 1.18], [-1.95, 2.02], [.45, 2.06], [1.05, 1.3], [2.15, 1.16], [2.3, .95], [2.3, .5]].map(p => new THREE.Vector2(...p))), g = new THREE.ExtrudeGeometry(s, { depth: 1.7, bevelEnabled: true, bevelSize: .07, bevelThickness: .1, bevelSegments: 2 }); g.translate(0, 0, -.85); const u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) / 1.7, u.getY(i) / 1.7);
      const Q = P.clone().multiply(mat4(0, -.12, 0, Math.PI / 2 + .1, 0, .03)); put(Q, 'vehicle', g, 0, 0, 0);
      for (const z of [-1, 1]) { put(Q, 'dark', box(.95, .52, .04), -1.22, 1.62, z * .965); put(Q, 'dark', box(.8, .52, .04), -.12, 1.62, z * .965); put(Q, 'rust', box(3.4, .12, .16, 1), 0, .5, z * .95); for (const x of [-1.4, 1.4]) { put(Q, 'dark', new THREE.CylinderGeometry(.52, .52, .1, 20), x, .56, z * .93, 0, Math.PI / 2); const flat = x > 0 && z > 0; put(Q, 'dark', new THREE.TorusGeometry(.33, .15, 8, 18), x, flat ? .36 : .44, z * .98); put(Q, 'rust', new THREE.CylinderGeometry(.2, .2, .22, 10), x, flat ? .36 : .44, z * .98, 0, Math.PI / 2); } }
      put(Q, 'dark', box(.04, .55, 1.5), .78, 1.66, 0, 0, 0, .67); put(Q, 'dark', box(.05, .55, 1.45), -2.17, 1.58, 0, 0, 0, -.28); put(Q, 'dark', box(.05, .22, 1.3), 2.38, .98, 0); put(Q, 'steel', box(.16, .18, 1.9, 1), 2.42, .62, 0); put(Q, 'steel', box(1.7, .06, 1.3, 1), -.8, 2.2, 0); rubble(c.x, c.z + 1.3, 9, 1.5, .16); }
  }

  // ---- compound around the board
  const WX = BOUNDS.x + 4.2, WZ = BOUNDS.z + 3.6;
  const side = (x, z, ry, len, n) => { const P = mat4(x, 0, z, ry); let cur = -len / 2; for (let i = 0; i < n; i++) { const w = len / n, h = [6.5, 9, 5.4, 7.6][(i + (ry > 1 ? 1 : 0)) % 4] + rnd(-.4, .4), dp = 5 + rnd(0, 2), cx = cur + w / 2, back = -dp / 2 - rnd(0, .7); cur += w;
      put(P, 'wall', box(w, h, dp, 4.2), cx, h / 2, back); put(P, 'pale', box(w + .1, .45, dp + .4, 2.4), cx, h, back); put(P, 'block', box(w, .7, .5, 1.6), cx, .35, back + dp / 2 + .1);
      for (let k = 0; k <= 2; k++) put(P, k % 2 ? 'steel' : 'wall', box(.55, h - .3, .5, 2.4), cx - w / 2 + .3 + k * (w - .6) / 2, h / 2, back + dp / 2 + .16);
      rail(P, cx - w / 2 + .1, cx + w / 2 - .1, h + .2, back + dp / 2); strip(P, cx - w * .24, h - 1.1, back + dp / 2 + .12, 1.5); if (i % 2) strip(P, cx + w * .24, 3.1, back + dp / 2 + .12, 1);
      if (i % 3 === 0) { put(P, 'dark', box(2.6, 3, .1), cx + w * .22, 1.5, back + dp / 2 + .04); put(P, 'corr', box(2.4, 2.8, .1, 1.6), cx + w * .22, 1.4, back + dp / 2 + .07); put(P, 'hazard', box(2.8, .22, .14, 1), cx + w * .22, 3.05, back + dp / 2 + .1); }
      if (i % 2 === 0) { const u = h + rnd(2.5, 6); put(P, 'wall', box(w * .5, u, 3, 4.6), cx + rnd(-1, 1), h + u / 2 - .2, back - dp * .6); strip(P, cx, h + u * .7, back - dp * .6 + 1.55, 1.2); for (let k = 0; k < 3; k++) put(P, 'steel', new THREE.CylinderGeometry(.03, .06, rnd(3, 5.5), 5), cx + k * .5 - .5, h + u + 1.6, back - dp * .6); put(P, 'red', new THREE.SphereGeometry(.09, 6, 6), cx, h + u + 4, back - dp * .6); } } };
  side(0, -WZ, 0, WX * 2 + 8, 5); side(0, WZ, Math.PI, WX * 2 + 8, 5); side(-WX, 0, Math.PI / 2, WZ * 2 + 6, 3); side(WX, 0, -Math.PI / 2, WZ * 2 + 6, 3);
  for (const s of [-1, 1]) { // elevated walkways on the long sides, light towers on the corners
    const P = mat4(0, 0, s * (WZ - 1.1), s < 0 ? 0 : Math.PI); put(P, 'grate', box(24, .12, 1.7, .9), 3, 4.3, 0); for (const z of [-.85, .85]) put(P, 'steel', box(24, .34, .14, 1.6), 3, 4.2, z); rail(P, -9, 15, 4.36, .8);
    for (let x = -9; x <= 15; x += 6) { put(P, 'steel', box(.3, 4.2, .3, 1.5), x, 2.1, .6); put(P, 'steel', box(.12, 1.7, .12, 1), x, 3.5, .1, 0, .8); strip(P, x + 3, 4, .86, 1.1); }
    for (const e of [-1, 1]) { const x = e * (WX - 1.4), z = s * (WZ - 1.6); put(null, 'steel', box(.42, 8.4, .42, 1.6), x, 4.2, z); const L = mat4(x, 8.5, z, Math.atan2(-x, -z)); put(L, 'steel', box(2.3, .9, .2, 1.4), 0, 0, 0, 0, .3); for (let k = 0; k < 8; k++) put(L, 'warm', new THREE.BoxGeometry(.36, .26, .06), (k % 4) * .54 - .81, k > 3 ? .2 : -.2, .16, 0, .3); }
    for (let i = 0; i < 8; i++) { const x = -BOUNDS.x + 2.4 + i * 4.75; if (i % 4 !== 2) jersey(null, x, s * (BOUNDS.z + .75), Math.PI / 2 + rnd(-.09, .09), 2.6, i % 2 ? 'pale' : 'barrier'); else { crate(null, x, 0, s * (BOUNDS.z + 1), rnd(-.2, .2)); crate(null, x + .1, .85, s * (BOUNDS.z + 1.05), rnd(-.3, .3), 1.1, .6, .8); } }
    for (let i = 0; i < 5; i++) { const z = -BOUNDS.z + 3 + i * 5.2; if (i % 2 === 0) jersey(null, s * (BOUNDS.x + .8), z, rnd(-.08, .08)); else rubble(s * (BOUNDS.x + 1), z, 12, 1, .3); }
    put(null, s < 0 ? 'corrBlue' : 'corrRed', box(2.4, 2.6, 6, 1.8), s * (WX - 1.6), 1.3, s * 7.5); put(null, 'corr', box(2.4, 2.6, 6, 1.8), s * (WX - 1.7), 3.9, s * 7.9, .06);
  }
  await Promise.all([banner('azure', '#3d6fa8', -WX + .35, 5.2, -3.2, Math.PI / 2), banner('azure', '#3d6fa8', -WX + .35, 5.2, 3.4, Math.PI / 2), banner('vermillion', '#c23a2c', WX - .35, 5.2, -3.4, -Math.PI / 2), banner('vermillion', '#c23a2c', WX - .35, 5.2, 3.2, -Math.PI / 2), banner('vermillion', '#c23a2c', 11, 4.9, -WZ + .45, 0, 1.9, 4), banner('azure', '#3d6fa8', -11, 4.9, WZ - .45, Math.PI, 1.9, 4)]);
  for (let i = 0; i < 26; i++) rubble(rnd(-BOUNDS.x, BOUNDS.x), rnd(-BOUNDS.z, BOUNDS.z), 3, .5, .085);
  for (const [k, l] of Object.entries(bins)) { const m = new THREE.Mesh(mergeGeometries(l), M[k]); if (!['warm', 'red'].includes(k)) { m.castShadow = true; m.receiveShadow = true; } scene.add(m); }

  // ---- dry grass tufts
  { const t = decal(128, 128, (g) => { for (let i = 0; i < 34; i++) { const x = 64 + rnd(-16, 16); g.strokeStyle = `hsl(${rnd(38, 62)},${rnd(18, 32)}%,${rnd(20, 42)}%)`; g.lineWidth = rnd(1, 2.6); g.beginPath(); g.moveTo(x, 128); g.quadraticCurveTo(x + rnd(-8, 8), 70, x + rnd(-52, 52), rnd(8, 74)); g.stroke(); } });
    const g = mergeGeometries([0, 1, 2].map(i => new THREE.PlaneGeometry(.7, .5).translate(0, .24, 0).rotateY(i * 1.05))); const n = 170, im = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ map: t, alphaTest: .35, alphaToCoverage: true, side: THREE.DoubleSide, roughness: 1, envMapIntensity: .3 }), n); const o = new THREE.Object3D();
    for (let i = 0; i < n; i++) { const nearProp = i % 3 === 0, f = foot[i % foot.length]; nearProp ? o.position.set(f.x + rnd(-1.4, 1.4), 0, f.z + rnd(-1.4, 1.4)) : i % 3 === 1 ? o.position.set(rnd(-BOUNDS.x - 2, BOUNDS.x + 2), 0, (rnd() < .5 ? -1 : 1) * (BOUNDS.z + rnd(.2, 2.2))) : o.position.set(rnd(-BOUNDS.x, BOUNDS.x), 0, rnd(-BOUNDS.z, BOUNDS.z)); o.rotation.y = rnd(0, 6); o.scale.setScalar(rnd(.35, 1.05)); o.updateMatrix(); im.setMatrixAt(i, o.matrix); } im.receiveShadow = true; scene.add(im); }

  // ---- ground: paving, gravel, puddles that mirror the scene, and the hex overlay
  const state = new Uint8Array(COLS * ROWS * 4), stateTex = new THREE.DataTexture(state, COLS, ROWS); stateTex.needsUpdate = true;
  const aoTex = decal(512, 384, (g, w, h) => { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); const k = w / (WX * 2); g.filter = 'blur(9px)'; g.fillStyle = 'rgba(0,0,0,.72)'; for (const p of foot) { g.beginPath(); g.arc((p.x + WX) * k, (p.z + WX * .75) * k, 1.55 * k, 0, 7); g.fill(); } }); aoTex.colorSpace = THREE.NoColorSpace; aoTex.flipY = false;
  const mirror = new THREE.WebGLRenderTarget(512, 288, { type: THREE.HalfFloatType }), mirrorCam = new THREE.PerspectiveCamera(), mirrorMat = new THREE.Matrix4();
  const U = { tState: { value: stateTex }, tAO: { value: aoTex }, tRub: { value: tex('tx_rubble') }, tWet: { value: tex('tx_wet') }, tMirror: { value: mirror.texture }, mMirror: { value: mirrorMat }, uMirror: { value: 1 }, uTime: { value: 0 }, uTeam: { value: new THREE.Color('#35e6ee') }, uGrid: { value: 0 }, uTac: { value: 0 }, uOrigin: { value: new THREE.Vector2(OX, OZ) }, uAOs: { value: new THREE.Vector2(WX, WX * .75) } };
  const gm = new THREE.MeshStandardMaterial({ map: tex('tx_pave'), normalMap: tex('nm_pave', { srgb: false }), roughness: .92, envMapIntensity: .5, normalScale: new THREE.Vector2(.9, .9) });
  gm.onBeforeCompile = s => { Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW; varying vec4 vM; uniform mat4 mMirror;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=(modelMatrix*vec4(position,1.)).xyz; vM=mMirror*vec4(vW,1.);');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vW; varying vec4 vM; uniform sampler2D tState,tAO,tRub,tWet,tMirror; uniform float uMirror,uTime,uGrid,uTac; uniform vec3 uTeam; uniform vec2 uOrigin,uAOs; float gWet;
${NOISE}
const float R=${HEX.toFixed(4)}, S3=1.7320508;
vec2 hexAt(vec2 p){ p+=uOrigin; float q=p.x/(1.5*R); float r=p.y/(S3*R)-q*.5; float x=q,z=r,y=-x-z; float a=floor(x+.5),b=floor(y+.5),c=floor(z+.5); vec3 d=abs(vec3(a-x,b-y,c-z)); if(d.x>d.y&&d.x>d.z)a=-b-c; else if(d.y<=d.z)c=-a-b; return vec2(a,c+floor(a*.5)); }
vec2 hexC(vec2 h){ return vec2(h.x*1.5*R,(h.y+mod(h.x,2.)*.5)*S3*R)-uOrigin; }
vec4 stAt(vec2 h){ if(h.x<0.||h.y<0.||h.x>${COLS - 1}.||h.y>${ROWS - 1}.) return vec4(0.); return texture2D(tState,(h+.5)/vec2(${COLS}.,${ROWS}.)); }`)
      .replace('#include <map_fragment>', `
 vec2 wp=vW.xz; float n1=fbm(wp*.16+3.), n2=fbm(wp*.55+9.); vec2 w2=mat2(.8,.6,-.6,.8)*wp;
 vec3 pv=mix(texture2D(map,wp/3.6).rgb,texture2D(map,w2/5.3+.37).rgb,smoothstep(.42,.56,n2)); vec3 rb=texture2D(tRub,wp/2.1).rgb; vec3 wt=texture2D(tWet,w2/4.).rgb;
 float gr=smoothstep(.55,.66,n1+(n2-.5)*.35); vec3 col=mix(pv*.92,rb*.95,gr); float damp=smoothstep(.40,.52,fbm(wp*.23+31.)); col=mix(col,col*.55+wt*.12,damp*.75);
 gWet=smoothstep(.555,.60,fbm(wp*.2+57.)+(n2-.5)*.12)*(1.-gr*.5)*(1.-uTac*.85); col=mix(col,col*.30,gWet);
 float ao=texture2D(tAO,(wp+uAOs)/(uAOs*2.)).r; if(abs(wp.x)>uAOs.x||abs(wp.y)>uAOs.y) ao=1.; col*=ao*(.8+.45*fbm(wp*3.));
 diffuseColor.rgb*=col;`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n normal=normalize(mix(normal,normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz),clamp(gWet*.96,0.,1.)));`)
      .replace('#include <roughnessmap_fragment>', `float roughnessFactor=mix(roughness-damp*.34,.15,gWet);`)
      .replace('#include <opaque_fragment>', `
 outgoingLight=min(outgoingLight,vec3(1.3)); vec3 V=normalize(vViewPosition); float fr=pow(1.-clamp(dot(normal,V),0.,1.),3.5);
 if(uMirror>.5){ vec2 muv=vM.xy/vM.w; muv+=(vec2(vn(wp*2.4+uTime*.35),vn(wp*2.4-uTime*.3))-.5)*.012*gWet+(vec2(n2,n1)-.5)*.05*(1.-gWet); vec3 mr=texture2D(tMirror,clamp(muv,0.002,.998)).rgb; float k=mix(damp*.10,.92,gWet)*(.18+.82*fr); outgoingLight=mix(outgoingLight,mr,clamp(k,0.,1.)); }
 { vec2 h=hexAt(wp); vec4 st=stAt(h); vec2 lp=wp-hexC(h); float ap=R*S3*.5, best=-1.; vec2 bd=vec2(0.); for(int i=0;i<6;i++){ float a=float(i)*1.0471976+.5235988; vec2 d=vec2(cos(a),sin(a)); float t=dot(lp,d); if(t>best){best=t;bd=d;} }
   float ed=ap-best, aa=fwidth(ed)+.004; vec4 nb=stAt(hexAt(hexC(h)+bd*ap*2.)); float dist=length(vViewPosition); float wd=1.+min(dist*.045,.7);
   float line=1.-smoothstep(.018*wd,.018*wd+aa,ed); bool inb=h.x>=0.&&h.y>=0.&&h.x<=${COLS - 1}.&&h.y<=${ROWS - 1}.; float reach=step(.2,st.r), nreach=step(.2,nb.r); float rng=step(.2,st.b), nrng=step(.2,nb.b);
   float rim=1.-smoothstep(.055*wd,.055*wd+aa,ed); float glow=exp(-ed*4.5); vec3 e=vec3(0.);
   if(inb) e+=uTeam*line*uGrid*.22;
   e+=uTeam*reach*(.012+line*.27+(1.-nreach)*(rim*1.1+glow*.22)); e+=uTeam*rng*(1.-nrng)*(rim*.75+glow*.10);
   float path=step(.2,st.g)*(1.-step(.75,st.g)), sel=step(.75,st.g); float pulse=.75+.25*sin(uTime*5.);
   e+=uTeam*path*(.13+line*.6); e+=uTeam*sel*(.22*pulse+(1.-smoothstep(.09,.09+aa,ed))*1.7*pulse+glow*.4);
   vec3 en=vec3(1.,.24,.16); float foe=step(.75,st.a); e+=en*foe*(.10+(1.-smoothstep(.06,.06+aa,ed))*1.1+glow*.25);
   outgoingLight+=e; }
#include <opaque_fragment>`); };
  const pg = new THREE.PlaneGeometry(90, 80, 1, 1); { const u = pg.attributes.uv; for (let i = 0; i < 4; i++) u.setXY(i, u.getX(i) * 25, u.getY(i) * 22); }
  const ground = new THREE.Mesh(pg, gm); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);

  // ---- sky and painted skyline
  const sky = new THREE.Mesh(new THREE.SphereGeometry(190, 32, 20), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { t: U.uTime }, vertexShader: 'varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec3 d;uniform float t;${NOISE}
void main(){vec3 n=normalize(d);vec2 p=n.xz/(max(n.y,0.)+.22);float a=fbm(p*1.1+t*.006),b=fbm(p*2.6+a*1.6-t*.01);float c=smoothstep(.28,.78,a*.6+b*.5);vec3 lo=vec3(.052,.068,.088),hi=vec3(.31,.36,.42);vec3 k=mix(lo,hi,c*c);k+=vec3(.16,.18,.2)*pow(max(0.,dot(n,normalize(vec3(.35,.42,-.8)))),6.)*c;float h=smoothstep(.34,.0,n.y);k=mix(k,vec3(.135,.17,.205),h*.85);gl_FragColor=vec4(k,1.);}` })); sky.renderOrder = -10; scene.add(sky);
  const st = tex('skyline'); st.wrapS = THREE.MirroredRepeatWrapping; st.wrapT = THREE.ClampToEdgeWrapping; st.repeat.set(4, 1);
  const line = new THREE.Mesh(new THREE.CylinderGeometry(120, 120, 56, 64, 1, true), new THREE.MeshBasicMaterial({ map: st, side: THREE.BackSide, transparent: true, depthWrite: false, fog: false, color: '#aaaca8' })); line.position.y = 32; line.rotation.y = 1.2; line.renderOrder = -9; scene.add(line);

  // ---- light
  scene.add(new THREE.HemisphereLight('#b4c4d4', '#57504a', 2.0));
  const sun = new THREE.DirectionalLight('#dbe7f5', 2.5); sun.position.set(17, 26, -21); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -27, right: 27, top: 24, bottom: -24, near: 5, far: 75 }); sun.shadow.bias = -.0004; sun.shadow.normalBias = .04; sun.shadow.radius = 4; scene.add(sun);
  for (const [x, y, z, i] of [[-WX + 2, 3.4, -9, 26], [WX - 2, 3.4, 9, 26], [-9, 3.6, -WZ + 2, 24], [9, 3.6, WZ - 2, 24], [6, 3.6, -WZ + 2, 24], [-6, 3.6, WZ - 2, 24]]) { const l = new THREE.PointLight('#ffae66', i, 13, 1.8); l.position.set(x, y, z); scene.add(l); }

  // ---- drifting ash
  const N = 700, ap = new Float32Array(N * 3); for (let i = 0; i < N; i++) { ap[i * 3] = rnd(-24, 24); ap[i * 3 + 1] = rnd(0, 9); ap[i * 3 + 2] = rnd(-19, 19); }
  const ag = new THREE.BufferGeometry(); ag.setAttribute('position', new THREE.BufferAttribute(ap, 3)); const ash = new THREE.Points(ag, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: U.uTime }, vertexShader: 'uniform float t;varying float a;void main(){vec3 p=position;p.x=mod(p.x+t*.35+24.,48.)-24.;p.y=mod(p.y-t*.16+sin(t*.6+p.x)*.2,9.);p.z+=sin(t*.4+position.x*3.)*.5;vec4 m=modelViewMatrix*vec4(p,1.);a=smoothstep(26.,3.,-m.z)*smoothstep(.4,1.4,-m.z);gl_PointSize=clamp(26./-m.z,1.,7.);gl_Position=projectionMatrix*m;}', fragmentShader: 'varying float a;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(vec3(.62,.66,.7),a*.42*smoothstep(.5,.1,d));}' })); ash.frustumCulled = false; scene.add(ash);

  await Promise.all(wait);
  // environment reflections come from the same sky
  { const es = new THREE.Scene(), s2 = sky.clone(); s2.scale.setScalar(.2); es.add(s2); const l2 = line.clone(); l2.scale.setScalar(.2); l2.position.y = 4; es.add(l2); const floor = new THREE.Mesh(new THREE.CircleGeometry(40, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#23272a' })); floor.position.y = -1.6; es.add(floor); const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(es, .02, .1, 100).texture; pm.dispose(); }

  // mirror pass for the puddles
  const tgt = new THREE.Vector3(), clip = [new THREE.Plane(new THREE.Vector3(0, 1, 0), .02)], bias = new THREE.Matrix4().set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1);
  function renderMirror(cam, hide) {
    cam.updateMatrixWorld(); mirrorCam.position.setFromMatrixPosition(cam.matrixWorld); cam.getWorldDirection(tgt); tgt.add(mirrorCam.position); tgt.y *= -1; mirrorCam.position.y *= -1;
    mirrorCam.up.set(0, 1, 0).applyQuaternion(cam.quaternion); mirrorCam.up.y *= -1; mirrorCam.lookAt(tgt); mirrorCam.projectionMatrix.copy(cam.projectionMatrix); mirrorCam.updateMatrixWorld(); mirrorCam.matrixWorldInverse.copy(mirrorCam.matrixWorld).invert();
    mirrorMat.copy(bias).multiply(mirrorCam.projectionMatrix).multiply(mirrorCam.matrixWorldInverse);
    const was = hide.map(o => o.visible); ground.visible = false; hide.forEach(o => o.visible = false); const sh = renderer.shadowMap.autoUpdate; renderer.shadowMap.autoUpdate = false; renderer.clippingPlanes = clip; renderer.setRenderTarget(mirror); renderer.clear(); renderer.render(scene, mirrorCam); renderer.setRenderTarget(null); renderer.clippingPlanes = []; renderer.shadowMap.autoUpdate = sh; ground.visible = true; hide.forEach((o, i) => o.visible = was[i]);
  }
  return { scene, U, sun, ground, renderMirror, resizeMirror: (w, h) => mirror.setSize(w, h), sky, line,
    // kind: 'reach' | 'path' | 'sel' | 'range' | 'foe'
    paint(fn) { state.fill(0); fn((c, r, kind) => { const i = idx(c, r) * 4; if (kind === 'reach') state[i] = 255; if (kind === 'path') state[i + 1] = 128; if (kind === 'sel') state[i + 1] = 255; if (kind === 'range') state[i + 2] = 255; if (kind === 'foe') state[i + 3] = 255; }); stateTex.needsUpdate = true; },
    tick(t) { U.uTime.value = t; for (const f of flap) { for (let i = 0; i < f.p.count; i++) { const y = f.o[i * 3 + 1], k = (f.h / 2 - y) / f.h; f.p.array[i * 3 + 2] = Math.sin(t * 1.5 + y * 1.3 + f.o[i * 3] * 1.1 + f.k) * .14 * k; } f.p.needsUpdate = true; } } };
}
