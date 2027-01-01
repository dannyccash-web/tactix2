// The burnt-out SUV. Its panels are curved sheets that take their shape and their paint from the five views on
// Danny's vehicle sheet (tx_suv.webp keeps the sheet's layout). x = forward, y = up, metres, wheels on y = 0.
import * as THREE from 'three';
const AW = 1536, AH = 1024, S = 4.6 / 730, SF = 2.1 / 342, ST = 4.6 / 663, R = .455;
export const ENGINE = new THREE.Vector3(1.5, 1.46, 0);
const line = pts => x => { if (x <= pts[0][0]) return pts[0][1]; for (let i = 1; i < pts.length; i++) if (x <= pts[i][0]) { const [a, b] = [pts[i - 1], pts[i]]; return a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]); } return pts.at(-1)[1]; };
const X = u => 2.3 - (u - 17) * S, Y = v => (344 - v) * S;
// outlines read off the sheet
const topY = line([[745, 205], [735, 135], [712, 55], [692, 20], [540, 19], [360, 28], [300, 38], [245, 108], [226, 115], [190, 106], [130, 112], [60, 132], [48, 150], [30, 185]].map(([u, v]) => [X(u), Y(v)]));
const frontX = line([[290, 95], [262, 62], [250, 36], [208, 29], [196, 34], [180, 50], [140, 55], [118, 60], [110, 80], [108, 245], [38, 298], [12, 308]].map(([v, u]) => [Y(v), X(u)]));
const rearX = line([[290, 690], [255, 700], [248, 745], [204, 747], [197, 735], [135, 733], [60, 712], [12, 690]].map(([v, u]) => [Y(v), X(u)]));
const half = line([[.2, .93], [1.2, .955], [1.36, .94], [1.6, .87], [1.85, .80], [1.98, .75], [2.1, .66]]);
const AX = [X(148), X(595)], step = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const flare = (x, y) => Math.max(...AX.map(a => { const d = Math.hypot(x - a, y - .485); return y > .4 ? step(.80, .62, d) : 0; })) * .085;

// a grid over a rectangle of the sheet; at(u, v) gives the 3D point, out = which way the panel faces
function sheet(out, u0, v0, u1, v1, nx, ny, at, maxEdge = .3) {
  const pos = [], uv = [], idx = [], P = [];
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const u = u0 + (u1 - u0) * i / nx, v = v0 + (v1 - v0) * j / ny, p = at(u, v); P.push(p); pos.push(...p); uv.push(u / AW, 1 - v / AH); }
  const far = (a, b) => Math.hypot(P[a][0] - P[b][0], P[a][1] - P[b][1], P[a][2] - P[b][2]) > maxEdge;
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + 1, c = a + nx + 1, d = c + 1; if (far(a, b) || far(a, c) || far(b, d) || far(c, d)) continue; idx.push(a, c, b, b, c, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  const n = g.attributes.normal; let s = 0; for (let i = 0; i < n.count; i++) s += n.getX(i) * out[0] + n.getY(i) * out[1] + n.getZ(i) * out[2];
  if (s < 0) { for (let i = 0; i < idx.length; i += 3) [idx[i], idx[i + 1]] = [idx[i + 1], idx[i]]; g.setIndex(idx); g.computeVertexNormals(); }
  return g.toNonIndexed();
}
function wheel(x, side, k) { // side: -1 = the vehicle's left
  const z0 = side * .72, z1 = side * 1.115, pos = [], uv = [], n = 36, r = R * .955, cx = 240 + k * 160 + 77, cy = 877, q = (a, b, c, d, ua, ub, uc, ud) => { pos.push(...a, ...b, ...c, ...b, ...d, ...c); uv.push(...ua, ...ub, ...uc, ...ub, ...ud, ...uc); }, U = (u, v) => [u / AW, 1 - v / AH];
  for (let i = 0; i < n; i++) { const a = i / n * 6.28319, b = (i + 1) / n * 6.28319, c = (t, z, rr) => [x + Math.cos(t) * rr, R + Math.sin(t) * rr, z], tri = t => { const f = t / 6 % 2; return 800 + 168 * (f > 1 ? 2 - f : f); }, va = tri(i), vb = i % 12 === 11 ? tri(i + .999) : tri(i + 1);
    q(c(a, z0, r), c(b, z0, r), c(a, z1, r), c(b, z1, r), U(24, va), U(24, vb), U(216, va), U(216, vb)); // tread
    const f = (t, rr) => U(cx - Math.cos(t) * rr * 75.5 / R * -side, cy - Math.sin(t) * rr * 75.5 / R);
    for (const [ra, rb, za, zb] of [[0, .2, .05, .05], [.2, .27, .05, 0], [.27, R, 0, 0]]) q(c(a, z1 - side * za, ra), c(b, z1 - side * za, ra), c(a, z1 - side * zb, rb), c(b, z1 - side * zb, rb), f(a, ra), f(b, ra), f(a, rb), f(b, rb)); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals();
  const p = g.attributes.position, m = g.attributes.normal; for (let i = 0; i < p.count; i++) { const flat = Math.abs(m.getZ(i)) > .5, ox = flat ? 0 : p.getX(i) - x, oy = flat ? 0 : p.getY(i) - R, l = flat ? 1 : Math.hypot(ox, oy) || 1; m.setXYZ(i, ox / l, oy / l, flat ? side : 0); }
  return g;
}
let made;
export function suvBody() {
  if (!made) {
    const parts = [
      sheet([0, 0, -1], 14, 8, 750, 292, 150, 58, (u, v) => { const x = X(u), y = Y(v); return [x, y, -half(y) - flare(x, y)]; }),
      sheet([0, 0, 1], 786, 8, 1520, 292, 150, 58, (u, v) => { const x = 2.3 - (1516 - u) * S, y = Y(v); return [x, y, half(y) + flare(x, y)]; }),
      sheet([1, 0, 0], 38, 381, 390, 676, 44, 90, (u, v) => { const y = (725 - v) * SF; return [frontX(y), y, (213.5 - u) * SF]; }, .2),
      sheet([-1, 0, 0], 1144, 381, 1504, 680, 40, 60, (u, v) => { const y = (725 - v) * SF; return [rearX(y), y, (u - 1321) * SF]; }),
      // hood, then roof; the windscreen between them belongs to the front view
      sheet([0, 1, 0], 462, 424, 628, 687, 40, 30, (u, v) => { const x = 2.3 - (u - 429) * ST, z = (555 - v) * ST; return [x, topY(x) - .015 - .10 * step(.55, .95, Math.abs(z)), z]; }),
      sheet([0, 1, 0], 688, 440, 1062, 672, 50, 26, (u, v) => { const x = 2.3 - (u - 429) * ST, z = (555 - v) * ST * .84; return [x, topY(x) - .02 - .07 * step(.5, .8, Math.abs(z)), z]; }),
      wheel(AX[0], -1, 0), wheel(AX[1], -1, 1), wheel(AX[1], 1, 2), wheel(AX[0], 1, 3)];
    let n = 0; parts.forEach(g => n += g.attributes.position.count); made = new THREE.BufferGeometry();
    for (const [k, w] of [['position', 3], ['normal', 3], ['uv', 2]]) { const a = new Float32Array(n * w); let o = 0; for (const g of parts) { a.set(g.attributes[k].array, o); o += g.attributes[k].array.length; } made.setAttribute(k, new THREE.BufferAttribute(a, w)); }
  }
  return made.clone();
}
// charred inside: fills the cabin, engine bay and underbody, so nobody sees through a wreck that blocks sight
export const suvDark = () => [[-.72, 1.17, 0, 2.3, 1.5, 1.12], [.1, .82, 0, 3.9, .72, 1.26], [1.42, .92, 0, 1.15, .72, 1.6], [-.02, .8, 0, 1.75, .7, 1.8], [-1.95, .85, 0, .5, .6, 1.7]].map(([x, y, z, w, h, d]) => new THREE.BoxGeometry(w, h, d).translate(x, y, z));

// ---- smoke from the engine bay: soft puffs that rise, spread, drift downwind and thin out
let puff;
function puffTexture() {
  if (puff) return puff; const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
  for (let i = 0; i < 60; i++) { const a = Math.random() * 6.28, d = Math.random() ** .7 * 66, r = 12 + Math.random() * 30, x = 128 + Math.cos(a) * d, y = 128 + Math.sin(a) * d, l = 70 + Math.random() * 185 | 0, q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, `rgba(${l},${l},${l},.42)`); q.addColorStop(1, `rgba(${l},${l},${l},0)`); g.fillStyle = q; g.fillRect(0, 0, 256, 256); }
  puff = new THREE.CanvasTexture(c); return puff;
}
// big: how wide and thick it is. born: when it started, so a new column rises from the ground instead of being there all at once
export function engineSmoke(at, U, fog, count = 44, born = -99, big = 1) {
  const g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(1, 1), seed = new Float32Array(count * 4); g.index = q.index; g.setAttribute('position', q.attributes.position); g.setAttribute('uv', q.attributes.uv); g.instanceCount = count;
  for (let i = 0; i < count; i++) seed.set([i / count, Math.random(), Math.random(), Math.random()], i * 4); g.setAttribute('seed', new THREE.InstancedBufferAttribute(seed, 4));
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { born: { value: born }, big: { value: big }, t: U.uTime, tac: U.uTac, map: { value: puffTexture() }, fogC: { value: fog.color } },
    vertexShader: `attribute vec4 seed;uniform float t,born,big;varying vec2 vU;varying float vA,vK,vD;
void main(){float k=fract(t/6.5+seed.x);vK=k;vec3 p=(modelMatrix*vec4(0.,0.,0.,1.)).xyz;float j=.32*(1.-k*.3)*big;p+=vec3((seed.y-.5)*j*1.6,k*3.5+k*k*.5,(seed.z-.5)*j*2.2);p.x+=pow(k,1.6)*1.25+sin(t*.5+seed.w*6.+k*3.)*.16*k;p.z+=cos(t*.37+seed.y*6.+k*2.5)*.22*k+k*k*.3;
float s=mix(.34,2.05,pow(k,.8))*(.75+seed.w*.5)*big,a=seed.z*6.28+(seed.y-.5)*t*.5;vec2 c=mat2(cos(a),-sin(a),sin(a),cos(a))*position.xy*s;vec4 v=viewMatrix*vec4(p,1.);v.xy+=c;vD=-v.z;vA=smoothstep(0.,.10,k)*pow(1.-k,1.35)*smoothstep(.5,2.2,vD)*step(k*6.5,t-born);vU=uv;gl_Position=projectionMatrix*v;}`,
    fragmentShader: `uniform sampler2D map;uniform vec3 fogC;uniform float tac,big;varying vec2 vU;varying float vA,vK,vD;
void main(){vec4 s=texture2D(map,vU);float e=smoothstep(.5,.28,length(vU-.5));vec3 c=mix(vec3(.045,.043,.042),vec3(.215,.223,.236),smoothstep(0.,.6,vK))*(.10+s.r*s.r*1.75);c=mix(c,fogC*.8,1.-exp(-pow(vD*.0125,2.)));gl_FragColor=vec4(c,min(1.,s.a*e*vA*mix(.92,.55,tac)*big));}` }));
  m.position.copy(at); m.frustumCulled = false; m.renderOrder = 5; return m;
}
