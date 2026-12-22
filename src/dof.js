import * as THREE from 'three';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
// Lens blur that grows with distance. Everything up to `focus` metres stays sharp; past that the picture softens
// gradually. The first-person rifle is drawn afterwards, so it never blurs.
export class LensPass extends Pass {
  constructor(cam, gun) { super(); this.cam = cam; this.gun = gun; this.on = true; this.focus = 10; this.want = 10; this.amount = 1;
    const vertexShader = 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}', base = { depthTest: false, depthWrite: false, toneMapped: false, vertexShader }, U = this.U = { tD: { value: null }, tB: { value: null }, tZ: { value: null }, px: { value: new THREE.Vector2() }, nf: { value: new THREE.Vector2() }, foc: { value: 10 }, max: { value: 3 } };
    const head = `varying vec2 u;uniform sampler2D tD,tB;uniform highp sampler2D tZ;uniform vec2 px,nf;uniform float foc,max;
float Z(vec2 p){return nf.x*nf.y/(nf.y-texture2D(tZ,p).x*(nf.y-nf.x));}
float C(float z){float t=clamp((z-foc)/(foc*.9+24.),0.,1.);return max*t*(2.-t);}
`;
    // 1: blur at half size, ignoring sharp things in front. 2: blend it in by distance at full size.
    this.blur = new FullScreenQuad(new THREE.ShaderMaterial({ ...base, uniforms: U, fragmentShader: head + `void main(){vec4 c=texture2D(tD,u);float z=Z(u),r=C(z);if(r<.3){gl_FragColor=c;return;}
vec3 s=c.rgb/(1.+c.g);float w=1./(1.+c.g);for(int i=0;i<14;i++){float a=float(i)*2.39996,q=sqrt((float(i)+.6)/14.);vec2 p=u+vec2(cos(a),sin(a))*q*r*px;vec3 t=texture2D(tD,p).rgb;float zi=Z(p),k=(zi>z-.8?1.:clamp(C(zi)/r,0.,1.))/(1.+t.g);s+=t*k;w+=k;}
gl_FragColor=vec4(s/w,1.);}` }));
    this.mix = new FullScreenQuad(new THREE.ShaderMaterial({ ...base, uniforms: U, fragmentShader: head + `void main(){vec4 c=texture2D(tD,u);float r=C(Z(u));gl_FragColor=r<.4?c:vec4(mix(c.rgb,texture2D(tB,u).rgb,smoothstep(.4,1.5,r)),1.);}` }));
    this.half = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false }); }
  setSize(w, h) { this.half.setSize(Math.max(2, w >> 1), Math.max(2, h >> 1)); }
  update(dt) { this.focus += (this.want - this.focus) * (1 - Math.exp(-dt * 5)); this.needsSwap = this.on && this.amount > .02; }
  render(renderer, write, read) { const auto = renderer.autoClear, target = this.needsSwap ? write : read; renderer.autoClear = false;
    if (this.needsSwap) { const U = this.U; U.tD.value = read.texture; U.tZ.value = read.depthTexture; U.px.value.set(1 / read.width, 1 / read.height); U.nf.value.set(this.cam.near, this.cam.far); U.foc.value = this.focus; U.max.value = read.height * .0040 * this.amount; renderer.setRenderTarget(this.half); this.blur.render(renderer); U.tB.value = this.half.texture; renderer.setRenderTarget(target); this.mix.render(renderer); }
    else renderer.setRenderTarget(target);
    if (this.gun.m.visible) renderer.render(this.gun.scene, this.gun.lens); renderer.autoClear = auto; }
}
