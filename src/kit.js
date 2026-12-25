// What both boards' 3D levels share: hex positions, a small toolbox for building geometry, team banners, and the ground's hex markings.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { texture, image } from './assets.js'; import { BOARD, COLS, ROWS, HEX, STEP_X, STEP_Z, OX, OZ, lift } from './level.js'; import { idx } from './rules.js'; import { PLAYABLE } from './data.js';
// the middle of a hex, on its floor: raised walkways and ramps count
export const tilePos = (c, r) => new THREE.Vector3(c * STEP_X - OX, lift(c, r), (r + (c & 1) / 2) * STEP_Z - OZ);
export const BOUNDS = { get x() { return OX + HEX; }, get z() { return OZ + STEP_Z / 2; } }; // of the board in play
export function tileFromPoint(p) {
  let best = null, d = HEX * HEX * .8; const c0 = Math.round((p.x + OX) / STEP_X);
  for (let c = c0 - 1; c <= c0 + 1; c++) { if (c < 0 || c >= COLS) continue; const r0 = Math.round((p.z + OZ) / STEP_Z - (c & 1) / 2);
    for (let r = r0 - 1; r <= r0 + 1; r++) { if (r < 0 || r >= ROWS) continue; const q = tilePos(c, r), e = (q.x - p.x) ** 2 + (q.z - p.z) ** 2; if (e < d) { d = e; best = [c, r]; } } }
  return best;
}
export const NOISE = `
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*vn(p);p=p*2.03+17.1;a*=.5;}return s;}`;

// rnd: repeatable random numbers. put/add collect geometry by material name; flush() merges each material into one mesh.
export function toolbox(scene, seed = 7) {
  const rnd = (a = 0, b = 1) => { seed = (seed * 16807) % 2147483647; return a + (b - a) * (seed / 2147483647); };
  const wait = []; const tex = (n, o) => { const t = texture(n, o); wait.push(t.ready); return t; };
  const bins = {}; const add = (k, g, m) => { g = g.index ? g.toNonIndexed() : g; for (const a of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(a)) g.deleteAttribute(a); if (m) g.applyMatrix4(m); (bins[k] ||= []).push(g); };
  const mat4 = (x, y, z, ry = 0, rx = 0, rz = 0) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), new THREE.Vector3(1, 1, 1));
  // box whose texture is measured in metres (s = metres per repeat; s=0 stretches one tile over each face)
  function box(w, h, d, s = 2.4) { const g = new THREE.BoxGeometry(w, h, d); if (s) { const uv = g.attributes.uv, dim = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]], o = rnd(), q = rnd(); for (let i = 0; i < 24; i++) { const [a, b] = dim[i >> 2]; uv.setXY(i, uv.getX(i) * a / s + o, uv.getY(i) * b / s + q); } } return g; }
  const put = (parent, k, g, x, y, z, ry = 0, rx = 0, rz = 0) => { const m = mat4(x, y, z, ry, rx, rz); if (parent) m.premultiply(parent); add(k, g, m); };
  function rock(r) { const g = new THREE.IcosahedronGeometry(r, 1), p = g.attributes.position, v = new THREE.Vector3(), k = rnd(0, 99); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const n = Math.sin(v.x * 9 / r * .3 + k) * Math.cos(v.z * 7 / r * .3 + k * 2) * .22 + 1; p.setXYZ(i, v.x * n, v.y * n * .62, v.z * n * 1.1); } g.computeVertexNormals(); return g; }
  const decal = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
  const wear = (g, w, h, n = 900) => { g.globalCompositeOperation = 'destination-out'; for (let i = 0; i < n; i++) { g.globalAlpha = rnd(.15, .8); const r = rnd() ** 3 * w * .03 + .6; g.beginPath(); g.arc(rnd(0, w), rnd(0, h), r, 0, 7); g.fill(); } g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; };
  const plane = (t, w, h, m, o = {}) => { const k = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: .9, polygonOffset: true, polygonOffsetFactor: -2, depthWrite: false, envMapIntensity: .4, ...o })); k.applyMatrix4(m); k.receiveShadow = true; scene.add(k); return k; };
  function flush(M, glow = []) { for (const [k, l] of Object.entries(bins)) { const m = new THREE.Mesh(mergeGeometries(l), M[k]); if (!glow.includes(k)) { m.castShadow = true; m.receiveShadow = true; } scene.add(m); delete bins[k]; } }
  const flap = [];
  // Banners show whichever team starts on their side of the sector, so they're repainted for each match (see banners() below)
  const flags = [], logos = {}, TINT = { azure: '#3d6fa8', vermillion: '#c23a2c', xyrlox: '#6a44a6' };
  async function banner(team, tint, x, y, z, ry, w = 2.4, h = 5) {
    const f = await image('tx_fabric'); await Promise.all(PLAYABLE.map(async n => { logos[n] = await image('logo_' + n); }));
    const paint = n => { const l = logos[n]; tint = TINT[n]; return decal(384, 800, (g, W, H) => { g.beginPath(); g.moveTo(0, 0); g.lineTo(W, 0); g.lineTo(W, H * .86); g.lineTo(W / 2, H); g.lineTo(0, H * .86); g.clip(); g.filter = 'grayscale(1) brightness(2.6) contrast(1.15)'; g.drawImage(f, 0, 0, W, W); g.drawImage(f, 0, W, W, W); g.drawImage(f, 0, 2 * W, W, W); g.filter = 'none'; g.globalCompositeOperation = 'multiply'; g.fillStyle = tint; g.fillRect(0, 0, W, H); g.globalCompositeOperation = 'source-over'; g.globalAlpha = .85; g.filter = 'grayscale(1) brightness(2.1)'; const s = W * .62; g.drawImage(l, (W - s) / 2, H * .3, s, s * l.height / l.width); g.filter = 'none'; g.globalAlpha = 1; }); };
    const g = new THREE.PlaneGeometry(w, h, 10, 20), m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: paint(team), alphaTest: .5, side: THREE.DoubleSide, roughness: .95, envMapIntensity: .4 }));
    m.position.set(x, y, z); m.rotation.y = ry; m.castShadow = true; scene.add(m); flap.push({ p: g.attributes.position, o: g.attributes.position.array.slice(), h, k: rnd(0, 9) }); flags.push({ m, west: BOARD.along === 'z' ? z > 0 : x < 0, team, paint });
  }

  // sway in the wind
  const wave = t => { for (const f of flap) { for (let i = 0; i < f.p.count; i++) { const y = f.o[i * 3 + 1], k = (f.h / 2 - y) / f.h; f.p.array[i * 3 + 2] = Math.sin(t * 1.5 + y * 1.3 + f.o[i * 3] * 1.1 + f.k) * .14 * k; } f.p.needsUpdate = true; } };
  const banners = (west, east) => { for (const b of flags) { const t = b.west ? west : east; if (!t || t === b.team) continue; b.team = t; b.m.material.map.dispose(); b.m.material.map = b.paint(t); b.m.material.needsUpdate = true; } };
  return { rnd, wait, tex, add, mat4, box, put, rock, decal, wear, plane, flush, banner, wave, banners };
}

// ---- the ground's hex markings: a small texture with one pixel per hex, and the shader code that draws it
export function hexState() {
  const state = new Uint8Array(COLS * ROWS * 4), map = new THREE.DataTexture(state, COLS, ROWS); map.needsUpdate = true;
  return { map,
    // kind: 'reach' | 'path' | 'sel' | 'range' | 'foe'
    paint(fn) { state.fill(0); fn((c, r, kind) => { const i = idx(c, r) * 4; if (kind === 'reach') state[i] = 255; if (kind === 'path') state[i + 1] = 128; if (kind === 'sel') state[i + 1] = 255; if (kind === 'range') state[i + 2] = 255; if (kind === 'foe') state[i + 3] = 255; }); map.needsUpdate = true; } };
}
// needs uniforms tState, uOrigin, uTeam, uFoe, uGrid, uTime, and vViewPosition; wp is the point on the ground in metres
export const hexCode = () => `const float R=${HEX.toFixed(4)}, S3=1.7320508;
vec2 hexAt(vec2 p){ p+=uOrigin; float q=p.x/(1.5*R); float r=p.y/(S3*R)-q*.5; float x=q,z=r,y=-x-z; float a=floor(x+.5),b=floor(y+.5),c=floor(z+.5); vec3 d=abs(vec3(a-x,b-y,c-z)); if(d.x>d.y&&d.x>d.z)a=-b-c; else if(d.y<=d.z)c=-a-b; return vec2(a,c+floor(a*.5)); }
vec2 hexC(vec2 h){ return vec2(h.x*1.5*R,(h.y+mod(h.x,2.)*.5)*S3*R)-uOrigin; }
vec4 stAt(vec2 h){ if(h.x<0.||h.y<0.||h.x>${COLS - 1}.||h.y>${ROWS - 1}.) return vec4(0.); return texture2D(tState,(h+.5)/vec2(${COLS}.,${ROWS}.)); }`;
// bright: on sunlit ground, darken under the markings first so their colours hold
// on: a shader expression, 0 where nothing should show
export const hexMarks = (bright, on) => ` { vec2 h=hexAt(wp); vec4 st=stAt(h); vec2 lp=wp-hexC(h); float ap=R*S3*.5, best=-1.; vec2 bd=vec2(0.); for(int i=0;i<6;i++){ float a=float(i)*1.0471976+.5235988; vec2 d=vec2(cos(a),sin(a)); float t=dot(lp,d); if(t>best){best=t;bd=d;} }
   float ed=ap-best, aa=fwidth(ed)+.004; vec4 nb=stAt(hexAt(hexC(h)+bd*ap*2.)); float dist=length(vViewPosition); float wd=1.+min(dist*.045,.7);
   float line=1.-smoothstep(.018*wd,.018*wd+aa,ed); bool inb=h.x>=0.&&h.y>=0.&&h.x<=${COLS - 1}.&&h.y<=${ROWS - 1}.; float reach=step(.2,st.r), nreach=step(.2,nb.r); float rng=step(.2,st.b), nrng=step(.2,nb.b);
   float rim=1.-smoothstep(.055*wd,.055*wd+aa,ed); float glow=exp(-ed*4.5); vec3 e=vec3(0.);
   if(inb) e+=uTeam*line*uGrid*.22;
   e+=uTeam*reach*(.012+line*.27+(1.-nreach)*(rim*1.1+glow*.22)); e+=uTeam*rng*(1.-nrng)*(rim*.75+glow*.10);
   float path=step(.2,st.g)*(1.-step(.75,st.g)), sel=step(.75,st.g); float pulse=.75+.25*sin(uTime*5.);
   e+=uTeam*path*(.13+line*.6); e+=uTeam*sel*(.22*pulse+(1.-smoothstep(.09,.09+aa,ed))*1.7*pulse+glow*.4);
   vec3 en=uFoe; float foe=step(.75,st.a); e+=en*foe*(.10+(1.-smoothstep(.06,.06+aa,ed))*1.1+glow*.25);
   ${on ? `e*=${on};` : ''}${bright ? 'e*=.62; outgoingLight*=1.-clamp(max(e.r,max(e.g,e.b))*1.5,0.,.8); ' : ''}outgoingLight+=e; }`;
