import * as THREE from 'three';
import { texture } from './assets.js';
const PX = 1.86 / 578, AIM = 1.86 / 760;
const tex = {}; const get = n => (tex[n] ||= texture(n, { repeat: false }));
export const preloadSoldiers = () => Promise.all(['azure', 'verm'].flatMap(t => ['infantry', 'sniper', 'elite'].flatMap(u => [get(`spr_${t}_${u}`).ready, get(`aim_${t}_${u}`).ready])));
const VERT = 'varying vec2 vU;varying vec3 vW;varying float vD;void main(){vU=uv;vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;vec4 m=viewMatrix*w;vD=-m.z;gl_Position=projectionMatrix*m;}';
const FRAG = `varying vec2 vU;varying vec3 vW;varying float vD;uniform sampler2D map;uniform vec4 cell;uniform vec3 light,fogC,rimC,glowC;uniform float flash,dis,fogD,rim,px;
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
void main(){vec2 u=cell.xy+vU*cell.zw;vec4 t=texture2D(map,u);float a=t.a;vec2 e=vec2(px,0.);
 float mk=1./max(1.,length(dFdx(u))/px); float up=mix(1.,textureLod(map,u+vec2(0.,px*2.5),0.).a,mk),sd=mix(1.,min(textureLod(map,u+e.xy*2.,0.).a,textureLod(map,u-e.xy*2.,0.).a),mk);
 float d=n(vU*26.)*.7+n(vU*70.)*.3; if(a<.42||d<dis) discard;
 float hi=max(t.b,t.g)-t.r*.7; float rr=max(t.r,.001); float eye=rimC.r>.5?smoothstep(.13,.19,t.g/rr)*smoothstep(.30,.6,t.r)*(1.-smoothstep(.10,.25,t.b/rr)):smoothstep(.30,.62,hi);
 vec3 c=t.rgb*light*mix(.62,1.12,smoothstep(0.,1.7,vW.y)); c+=light*.42*(1.-up)+rimC*(1.-sd)*(.02+rim*.7); c+=t.rgb*eye*2.2; c=rimC.r>.5?mix(vec3(dot(c,vec3(.3,.6,.1))),c,.80):c; c+=t.rgb*rim*.35;
 c=mix(c,c*2.2+vec3(.55,.22,.10),flash*.75); c+=vec3(4.,1.5,.4)*smoothstep(.09,0.,d-dis)*step(.001,dis);
 c=mix(fogC,c,exp(-pow(vD*fogD,2.))); gl_FragColor=vec4(c,smoothstep(.36,.62,a)); }`;
const blob = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 2, 32, 32, 31); r.addColorStop(0, 'rgba(0,0,0,.8)'); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();

export class Soldier {
  constructor(scene, unit, pos, fog) {
    this.unit = unit; this.pos = pos.clone(); this.facing = unit.side === 'player' ? -Math.PI / 2 : Math.PI / 2; this.aiming = false; this.walk = 0; this.stride = 0; this.hurt = 0; this.fall = 0; this.dis = 0; this.gone = false; this.k = Math.random() * 9;
    const t = unit.side === 'player' ? 'azure' : 'verm'; this.map = get(`spr_${t}_${unit.type}`); this.aim = get(`aim_${t}_${unit.type}`);
    this.mat = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, side: THREE.DoubleSide, alphaToCoverage: true, uniforms: { map: { value: this.map }, cell: { value: new THREE.Vector4(0, .5, .5, .5) }, light: { value: unit.side === 'player' ? new THREE.Color(.84, .90, .98) : new THREE.Color(.62, .62, .65) }, fogC: { value: fog.color }, fogD: { value: fog.density }, rimC: { value: new THREE.Color(unit.side === 'player' ? '#2fd6e0' : '#ff4a2e') }, glowC: { value: new THREE.Color(unit.side === 'player' ? '#2fd6e0' : '#ff4a2e') }, flash: { value: 0 }, dis: { value: 0 }, rim: { value: 0 }, px: { value: 1 / 1440 } } });
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), this.mat); this.mesh.castShadow = true; this.mesh.userData.soldier = this;
    const dm = this.map.clone(); dm.repeat.set(.5, .5); dm.offset.set(0, .5); this.map.ready.then(() => { dm.image = this.map.image; dm.needsUpdate = true; });
    this.mesh.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: dm, alphaTest: .5, side: THREE.DoubleSide });
    this.root = new THREE.Group(); this.root.add(this.mesh); this.shadow = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: blob, transparent: true, depthWrite: false, opacity: .85, fog: false })); this.shadow.position.y = .015; this.shadow.renderOrder = 2;
    scene.add(this.root, this.shadow); this.scene = scene;
  }
  face(p) { this.facing = Math.atan2(-(p.x - this.pos.x), -(p.z - this.pos.z)); }
  get chest() { return new THREE.Vector3(this.pos.x, 1.28, this.pos.z); }
  get eye() { return new THREE.Vector3(this.pos.x, 1.68, this.pos.z); }
  update(dt, t, cam) {
    if (this.gone) return;
    const dx = cam.position.x - this.pos.x, dz = cam.position.z - this.pos.z, toCam = this.tilt ? Math.atan2(Math.sin(Math.atan2(-dx, -dz)) * (1 - this.tilt), THREE.MathUtils.lerp(Math.cos(Math.atan2(-dx, -dz)), -1, this.tilt)) : Math.atan2(-dx, -dz);
    let a = this.facing - toCam; a = Math.atan2(Math.sin(a), Math.cos(a)); // 0 = looking at the camera
    const abs = Math.abs(a), sideOn = abs > .8 && abs < 2.45, right = a > 0, U = this.mat.uniforms;
    let w, h, ox = 0, lift, flip = 1;
    if (this.aiming && sideOn) { U.map.value = this.aim; U.cell.value.set(0, 0, 1, 1); U.px.value = 1 / 1024; w = 1024 * AIM; h = 768 * AIM; ox = (512 - 330) * AIM; lift = -2 * AIM; flip = right ? 1 : -1; }
    else { U.map.value = this.map; U.px.value = 1 / 1440; const v = abs <= .8 ? 0 : abs >= 2.45 ? 1 : right ? 3 : 2; U.cell.value.set((v % 2) * .5, v < 2 ? .5 : 0, .5, .5); w = 720 * PX; h = 640 * PX; lift = -20 * PX; }
    this.walk = Math.max(0, this.walk - dt * 5); const b = Math.abs(Math.sin(this.stride * 5.2)) * .055 * this.walk, breath = 1 + Math.sin(t * 1.7 + this.k) * .0045;
    const z = 1 + (this.tilt || 0) * .45; this.mesh.scale.set(w * flip * z, h * breath * z, 1); this.mesh.position.set(ox * flip * z, (h * breath / 2 + lift) * z, 0);
    this.root.position.set(this.pos.x, b, this.pos.z); this.root.rotation.set(0, toCam + Math.PI, 0, 'YXZ');
    this.hurt = Math.max(0, this.hurt - dt * 4.5); this.root.rotation.z = Math.sin(this.stride * 5.2) * .025 * this.walk + this.hurt * .05; this.root.rotation.x = -this.fall * 1.45 - this.hurt * .09;
    U.flash.value = this.hurt; U.dis.value = this.dis; this.shadow.position.x = this.pos.x; this.shadow.position.z = this.pos.z; this.shadow.material.opacity = .85 * (1 - this.dis);
  }
  highlight(v) { this.mat.uniforms.rim.value = v; }
  show(v) { this.root.visible = v && !this.gone; this.shadow.visible = v && !this.gone; }
  remove() { this.gone = true; this.scene.remove(this.root, this.shadow); }
  dispose() { this.remove(); this.mat.dispose(); this.mesh.geometry.dispose(); }
}
