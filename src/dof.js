import * as THREE from 'three';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
// Lens blur that grows with distance. Everything up to `focus` metres stays sharp; past that the picture softens
// gradually. The first-person rifle is drawn afterwards, so it never blurs.
export class LensPass extends Pass {
  constructor(cam, gun) { super(); this.cam = cam; this.gun = gun; this.on = true; this.focus = 10; this.want = 10; this.amount = 1;
    this.mat = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, uniforms: { tD: { value: null }, tZ: { value: null }, px: { value: new THREE.Vector2() }, nf: { value: new THREE.Vector2() }, foc: { value: 10 }, max: { value: 3 } }, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: `varying vec2 u;uniform sampler2D tD;uniform highp sampler2D tZ;uniform vec2 px,nf;uniform float foc,max;
float Z(vec2 p){return nf.x*nf.y/(nf.y-texture2D(tZ,p).x*(nf.y-nf.x));}
float C(float z){float t=clamp((z-foc)/(foc*.9+24.),0.,1.);return max*t*(2.-t);}
void main(){vec4 c=texture2D(tD,u);float z=Z(u),r=C(z);if(r<.45){gl_FragColor=c;return;}
vec3 s=c.rgb/(1.+c.g);float w=1./(1.+c.g);for(int i=0;i<18;i++){float a=float(i)*2.39996,q=sqrt((float(i)+.6)/18.);vec2 p=u+vec2(cos(a),sin(a))*q*r*px;vec3 t=texture2D(tD,p).rgb;float zi=Z(p),k=(zi>z-.8?1.:clamp(C(zi)/r,0.,1.))/(1.+t.g);s+=t*k;w+=k;}
gl_FragColor=vec4(mix(c.rgb,s/w,smoothstep(.45,1.2,r)),1.);}` }); this.quad = new FullScreenQuad(this.mat); }
  update(dt) { this.focus += (this.want - this.focus) * (1 - Math.exp(-dt * 5)); this.needsSwap = this.on && this.amount > .02; }
  render(renderer, write, read) { const auto = renderer.autoClear, target = this.needsSwap ? write : read; renderer.autoClear = false; renderer.setRenderTarget(target);
    if (this.needsSwap) { const U = this.mat.uniforms; U.tD.value = read.texture; U.tZ.value = read.depthTexture; U.px.value.set(1 / read.width, 1 / read.height); U.nf.value.set(this.cam.near, this.cam.far); U.foc.value = this.focus; U.max.value = read.height * .0040 * this.amount; this.quad.render(renderer); }
    if (this.gun.m.visible) renderer.render(this.gun.scene, this.gun.lens); renderer.autoClear = auto; }
}
