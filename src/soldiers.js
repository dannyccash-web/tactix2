import * as THREE from 'three';
import { texture } from './assets.js'; import { ART } from './data.js'; import { Pass } from 'three/addons/postprocessing/Pass.js';
// Uniforms every soldier shares. MASK.k is 1 only while SoldierMask draws where soldiers are on screen (tZ: the scene's depth, to leave out the hidden parts).
export const MASK = { k: { value: 0 }, tZ: { value: null }, vp: { value: new THREE.Vector2(1, 1) } }, SOLDIER_LAYER = 2;
// The art is already lit, so the game's own shading on it is halved (Danny, December 24, 2026): SHADE 1 was the old look.
// Sheets are 4 x 3 cells of 768 x 576. Row 1: stand, aim, run right (2). Row 2: run left (2), run away (2).
// Row 3 is made from those by tools/art/prepare_soldiers.py: run toward the viewer (2), stand facing away.
const CW = 768, CH = 576, FEET = 557, PX = 1.86 / 539;
// where each gun barrel ends, in cell pixels: aiming at the viewer, to the right, to the left
const MUZZLE = { azure: { infantry: [[383, 110], [650, 288], [148, 298]], sniper: [[378, 145], [630, 314], [119, 313]], elite: [[439, 111], [596, 236], [155, 222]], carrier: [[384, 200], [384, 200], [384, 200]] }, verm: { infantry: [[385, 112], [652, 289], [144, 296]], sniper: [[380, 132], [679, 318], [85, 319]], grenadier: [[383, 113], [580, 306], [161, 292]] },
  xyr: { infantry: [[387, 131], [643, 270], [76, 270]], sniper: [[378, 121], [650, 280], [139, 308]], shock_trooper: [[287, 126], [605, 215], [185, 197]] } }; // the Shock Trooper's are his palms
const PALM2 = { xyr_shock_trooper: [485, 126] }; // his other palm, facing the viewer
// throwing a mine: a sheet per team, one row for each kind of soldier, seen from the front, the right, the left and behind; and where the mine is in each
const THROW = { azure: ['infantry', 'sniper', 'elite'], verm: ['infantry', 'sniper', 'grenadier'] }, HELD = {azure_infantry: [[311, 214], [464, 213], [303, 214], [511, 209]], azure_sniper: [[321, 214], [460, 212], [305, 212], [508, 211]], azure_elite: [[307, 211], [457, 210], [306, 210], [501, 210]], verm_infantry: [[291, 223], [467, 219], [291, 220], [515, 217]], verm_sniper: [[308, 227], [466, 225], [299, 226], [517, 226]], verm_grenadier: [[286, 222], [449, 219], [300, 222], [516, 222]]};
// per team: sprite lighting, rim and glow colour, and which painted colour counts as a lit eye or wire (0 cyan, 1 red, 2 purple)
const LOOK = { azure: [[.84, .90, .98], '#2fd6e0', 0], verm: [[.80, .80, .84], '#ff4a2e', 1], xyr: [[.83, .81, .88], '#b46cff', 2] };
const tex = {}; const get = n => (tex[n] ||= texture(n, { repeat: false }));
export const preloadSoldiers = () => Promise.all(Object.keys(THROW).map(t => get(`spr_${t}_throw`).ready).concat(Object.entries(MUZZLE).flatMap(([t, l]) => Object.keys(l).map(u => get(`spr_${t}_${u}`).ready))));
const VERT = 'varying vec2 vU;varying vec3 vW;varying float vD;void main(){vU=uv;vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;vec4 m=viewMatrix*w;vD=-m.z;gl_Position=projectionMatrix*m;}';
const FRAG = `varying vec2 vU;varying vec3 vW;varying float vD;uniform sampler2D map;uniform vec4 cell;uniform vec3 light,fogC,rimC,glowC;uniform float flash,dis,fogD,rim,px,eyeK,zap,fade,maskK,base;uniform sampler2D tZ;uniform vec2 vp;
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
void main(){vec2 u=cell.xy+vU*cell.zw;vec4 t=texture2D(map,u);float a=t.a;vec2 e=vec2(px,0.);
 float mk=1./max(1.,length(dFdx(u))/px); float up=mix(1.,textureLod(map,u+vec2(0.,px*2.5),0.).a,mk),sd=mix(1.,min(textureLod(map,u+e.xy*2.,0.).a,textureLod(map,u-e.xy*2.,0.).a),mk);
 float d=n(vU*26.)*.7+n(vU*70.)*.3; if(a<.42||d<dis) discard; if(maskK>.5){ if(gl_FragCoord.z>texture2D(tZ,gl_FragCoord.xy/vp).x+2e-5) discard; gl_FragColor=vec4(1.,1.,1.,fade); return; }
 float hi=max(t.b,t.g)-t.r*.7; float rr=max(t.r,.001); float eye=eyeK>1.5?smoothstep(.10,.32,t.b-t.g)*smoothstep(.06,.2,t.r-t.g):eyeK>.5?smoothstep(.13,.19,t.g/rr)*smoothstep(.30,.6,t.r)*(1.-smoothstep(.10,.25,t.b/rr)):smoothstep(.30,.62,hi);
 vec3 L=mix(vec3(1.),light,.5); vec3 c=t.rgb*L*mix(.81,1.06,smoothstep(0.,1.7,vW.y-base)); c+=L*.21*(1.-up)+rimC*(1.-sd)*(.02+rim*.7); c+=t.rgb*eye*.7; c+=t.rgb*rim*.35;
 c=mix(c,c*2.2+vec3(.55,.22,.10),flash*.75); c=mix(c,c*1.4+vec3(.24,.08,.5),zap*.36); c+=vec3(4.,1.5,.4)*smoothstep(.09,0.,d-dis)*step(.001,dis);
 c=mix(fogC,c,exp(-pow(vD*fogD,2.))); gl_FragColor=vec4(c,smoothstep(.36,.62,a)*fade); }`;
const blob = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 2, 32, 32, 31); r.addColorStop(0, 'rgba(0,0,0,.8)'); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();

// which still pose shows when someone faces a (0 = straight at the viewer)
export const idlePose = a => { const b = Math.abs(a); return b <= 1.2 ? 0 : b >= 2.2 ? 10 : a > 0 ? 3 : 5; };

export class Soldier {
  constructor(scene, unit, pos, fog) {
    this.unit = unit; this.pos = pos.clone(); this.facing = unit.side === 'player' ? -Math.PI / 2 : Math.PI / 2; this.aiming = false; this.hurt = 0; this.fall = 0; this.dis = 0; this.fade = 1; this.gone = false; this.k = Math.random() * 9;
    const t = ART[unit.team], [lt, rc, ek] = LOOK[t]; this.map = get(`spr_${t}_${unit.type}`); this.row = THROW[t]?.indexOf(unit.type) ?? -1; if (this.row >= 0) this.tmap = get(`spr_${t}_throw`); this.held = HELD[`${t}_${unit.type}`]; this.tips = MUZZLE[t][unit.type]; this.palm2 = PALM2[`${t}_${unit.type}`]; this.running = false; this.foot = 0; this.lift = 0;
    this.mat = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, side: THREE.DoubleSide, alphaToCoverage: true, uniforms: { map: { value: this.map }, cell: { value: new THREE.Vector4(0, 2 / 3, 1 / 4, 1 / 3) }, light: { value: new THREE.Color(...lt) }, fogC: { value: fog.color }, fogD: { value: fog.density }, rimC: { value: new THREE.Color(rc) }, glowC: { value: new THREE.Color(rc) }, eyeK: { value: ek }, zap: { value: 0 }, fade: { value: 1 }, base: { value: 0 }, maskK: MASK.k, tZ: MASK.tZ, vp: MASK.vp, flash: { value: 0 }, dis: { value: 0 }, rim: { value: 0 }, px: { value: 1 / (CW * 4) } } });
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), this.mat); this.mesh.layers.enable(SOLDIER_LAYER); this.mesh.castShadow = true; this.mesh.userData.soldier = this;
    const dm = this.dm = this.map.clone(); dm.repeat.set(1 / 4, 1 / 3); dm.offset.set(0, 2 / 3); this.map.ready.then(() => { dm.image = this.map.image; dm.needsUpdate = true; });
    this.mesh.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: dm, alphaTest: .5, side: THREE.DoubleSide });
    this.root = new THREE.Group(); this.root.add(this.mesh); this.shadow = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: blob, transparent: true, depthWrite: false, opacity: .85, fog: false })); this.shadow.position.y = .015; this.shadow.renderOrder = 2;
    scene.add(this.root, this.shadow); this.scene = scene;
  }
  face(p) { this.facing = Math.atan2(-(p.x - this.pos.x), -(p.z - this.pos.z)); }
  get chest() { return new THREE.Vector3(this.pos.x, this.pos.y + 1.28, this.pos.z); }
  get eye() { return new THREE.Vector3(this.pos.x, this.pos.y + 1.68, this.pos.z); }
  // world position of the barrel tip in the pose now on screen
  muzzle(dir, second) { const i = { 1: 0, 3: 1, 5: 2 }[this.frame]; if (i == null) return this.chest.addScaledVector(dir, .7); const [x, y] = second && !i && this.palm2 ? this.palm2 : this.tips[i]; this.root.updateWorldMatrix(true, true); return this.mesh.localToWorld(new THREE.Vector3(x / CW - .5, .5 - y / CH, 0)).addScaledVector(dir, i ? .04 : .1); }
  // where the mine is in the hand of someone about to throw it
  hand() { if (!this.held) return this.chest; const [x, y] = this.held[this.toss ?? 0]; this.root.updateWorldMatrix(true, true); return this.mesh.localToWorld(new THREE.Vector3(x / CW - .5, .5 - y / CH, .05)); }
  // both hands of a soldier who fights with them, facing the viewer; otherwise just the one muzzle
  hands(dir) { return this.palm2 && this.frame === 1 ? [this.muzzle(dir), this.muzzle(dir, true)] : [this.muzzle(dir)]; }
  update(dt, t, cam) {
    if (this.gone) return;
    const dx = cam.position.x - this.pos.x, dz = cam.position.z - this.pos.z, toCam = this.tilt ? Math.atan2(Math.sin(Math.atan2(-dx, -dz)) * (1 - this.tilt), THREE.MathUtils.lerp(Math.cos(Math.atan2(-dx, -dz)), -1, this.tilt)) : Math.atan2(-dx, -dz);
    let a = this.facing - toCam; a = Math.atan2(Math.sin(a), Math.cos(a)); // 0 = looking at the camera
    const abs = Math.abs(a), right = a > 0, run = this.running, f = this.foot % 2, U = this.mat.uniforms, [s0, s1] = run ? [.65, 2.45] : this.aiming ? [.8, 2.45] : [1.2, 2.2];
    const n = this.frame = !run && !this.aiming ? idlePose(a) : abs <= s0 ? (run ? 8 + f : this.aiming ? 1 : 0) : abs >= s1 ? (run ? 6 + f : 10) : (right ? 2 : 4) + (run ? f : 1);
    U.cell.value.set((n % 4) / 4, 1 - ((n >> 2) + 1) / 3, 1 / 4, 1 / 3); this.dm.offset.set(U.cell.value.x, U.cell.value.y);
    if (this.throwing && this.tmap) { this.toss = abs <= .8 ? 0 : abs >= 2.35 ? 3 : right ? 1 : 2; U.map.value = this.tmap; U.cell.value.set(this.toss / 4, 1 - (this.row + 1) / 3, 1 / 4, 1 / 3); } else if (U.map.value !== this.map) U.map.value = this.map;
    const w = CW * PX, h = CH * PX, lift = -(CH - FEET) * PX, b = run ? this.lift * .06 : 0, breath = 1 + Math.sin(t * 1.7 + this.k) * .0045;
    const z = 1 + (this.tilt || 0) * .45; this.mesh.scale.set(w * z, h * breath * z, 1); this.mesh.position.set(0, (h * breath / 2 + lift) * z, 0);
    this.root.position.set(this.pos.x, this.pos.y + b, this.pos.z); U.base.value = this.pos.y; this.root.rotation.set(0, toCam + Math.PI, 0, 'YXZ');
    this.hurt = Math.max(0, this.hurt - dt * 4.5); this.root.rotation.z = (run ? (f ? 1 : -1) * .012 : 0) + this.hurt * .05; this.root.rotation.x = -this.fall * 1.45 - this.hurt * .09;
    U.flash.value = this.hurt; U.dis.value = this.dis; U.zap.value = this.unit.stunned && this.unit.hp > 0 ? (Math.random() < .22 ? .35 + Math.random() * .45 : .06) : 0; /* a stunned soldier crackles until their lost turn */ U.fade.value = this.fade; this.shadow.position.x = this.pos.x; this.shadow.position.y = this.pos.y + .015; this.shadow.position.z = this.pos.z; this.shadow.material.opacity = .85 * (1 - this.dis) * this.fade;
  }
  // from now on drawn see-through, so `fade` (1 to 0) can take him away smoothly
  fading() { const m = this.mat; m.alphaToCoverage = false; m.transparent = true; m.depthWrite = false; m.needsUpdate = true; this.shadow.material.transparent = true; }
  highlight(v) { this.mat.uniforms.rim.value = v; }
  show(v) { this.root.visible = v && !this.gone; this.shadow.visible = v && !this.gone; }
  remove() { this.gone = true; this.scene.remove(this.root, this.shadow); }
  dispose() { this.remove(); this.mat.dispose(); this.mesh.geometry.dispose(); }
}

// Draws, at half resolution, where soldiers are on screen (white) and where they aren't (black), so the final pass can give
// soldier pixels half the tone mapping and colour grade the rest of the scene gets. Goes straight after the RenderPass.
export class SoldierMask extends Pass {
  constructor(scene, cam) { super(); this.scene = scene; this.cam = cam; this.needsSwap = false; this.rt = new THREE.WebGLRenderTarget(2, 2); this.clear = new THREE.Color(); }
  setSize(w, h) { this.rt.setSize(Math.max(1, w >> 1), Math.max(1, h >> 1)); }
  render(renderer, write, read) {
    read.resolveDepthBuffer = false; /* the depth picture is only needed up to here, and keeping it costs a PC a lot */ const { scene, cam } = this, bg = scene.background, layers = cam.layers.mask, auto = renderer.shadowMap.autoUpdate, a = renderer.getClearAlpha(); renderer.getClearColor(this.clear);
    MASK.tZ.value = read.depthTexture; MASK.vp.value.set(this.rt.width, this.rt.height); MASK.k.value = 1; scene.background = null; cam.layers.set(SOLDIER_LAYER); renderer.shadowMap.autoUpdate = false;
    renderer.setRenderTarget(this.rt); renderer.setClearColor(0, 0); renderer.clear(); renderer.render(scene, cam);
    MASK.k.value = 0; MASK.tZ.value = null; /* nothing may read it while it's drawn to */ scene.background = bg; cam.layers.mask = layers; renderer.shadowMap.autoUpdate = auto; renderer.setClearColor(this.clear, a); }
  dispose() { this.rt.dispose(); }
}
