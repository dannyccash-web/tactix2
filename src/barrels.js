// Barrel stacks: the 3D model, and the scorch mark left once one has gone off. The Refinery and the Factory both use them.
// M needs the materials barrel, barrelRed, lid, lidRed, crateT, charred and charred2. drums collects the stacks in order.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { tilePos } from './kit.js';
const PI = Math.PI;
export function barrels({ rnd, mat4, decal }, M, scene, drums) {
  // one barrel, standing on its base: ribs and rims in the outline, art wrapped once round
  const shell = new THREE.LatheGeometry([[0, .31], [.02, .325], [.045, .31], [.31, .305], [.33, .325], [.35, .305], [.62, .305], [.64, .325], [.66, .305], [.885, .31], [.91, .325], [.93, .31], [.925, .29], [.895, .285]].map(([y, r]) => new THREE.Vector2(r, y)), 22); { const p = shell.attributes.position, u = shell.attributes.uv; for (let i = 0; i < p.count; i++) u.setXY(i, u.getX(i), p.getY(i) / .93); }
  const lid = new THREE.CircleGeometry(.29, 22).rotateX(-PI / 2).translate(0, .896, 0);
  function drumStack(pr, i) { const parts = {}, c = tilePos(...pr.hexes[0]), root = new THREE.Group(), pile = (k, g, m) => { g = g.clone().toNonIndexed(); g.applyMatrix4(m); (parts[k] ||= []).push(g); }, b = (x, y, z, red, lie) => { const m = lie == null ? mat4(x, y, z, rnd(0, 6)) : mat4(x, y + .32, z, lie, PI / 2); pile(red ? 'barrelRed' : 'barrel', shell, m); pile(red ? 'lidRed' : 'lid', lid, m); if (lie != null) pile(red ? 'lidRed' : 'lid', new THREE.CircleGeometry(.29, 22).rotateX(PI / 2).translate(0, .03, 0), m); };
    const s = .335, q = [[-s, -s], [s, -s], [s, s], [-s, s]], slab = y => { for (const x of [-.52, 0, .52]) { const g = new THREE.BoxGeometry(.2, .05, 1.4); pile('crateT', g, mat4(x, y + .075, 0)); } for (const z of [-.6, .6]) pile('crateT', new THREE.BoxGeometry(1.4, .05, .12), mat4(0, y + .025, z)); };
    if (pr.tall) { slab(0); q.forEach(([x, z], j) => b(x, .1, z, j % 2 === i % 2)); q.forEach(([x, z], j) => b(x, 1.035, z, j % 2 !== i % 2)); b(.98, 0, -.35, true); } else { slab(0); q.forEach(([x, z], j) => b(x, .1, z, j % 2 === i % 2)); b(-1, 0, .3, true); b(.35, 0, 1.02, false, rnd(1.2, 1.8)); }
    for (const [k, l] of Object.entries(parts)) { const m = new THREE.Mesh(mergeGeometries(l), M[k]); m.castShadow = m.receiveShadow = true; m.userData.barrel = i; root.add(m); }
    root.position.copy(c); root.rotation.y = (pr.mirrored ? PI : 0) + (i % 5) * .5; scene.add(root); drums.push(root); }
  function scorches() {
  // ---- scorch marks, one under each barrel stack, shown once it has gone off
  const burn = decal(256, 256, g => { const r = g.createRadialGradient(128, 128, 6, 128, 128, 124); r.addColorStop(0, 'rgba(8,6,5,.95)'); r.addColorStop(.42, 'rgba(16,12,9,.82)'); r.addColorStop(1, 'rgba(24,17,12,0)'); g.fillStyle = r; g.fillRect(0, 0, 256, 256); for (let i = 0; i < 46; i++) { const a = rnd(0, 6.28), l = rnd(60, 126); g.strokeStyle = `rgba(10,7,5,${rnd(.12, .4)})`; g.lineWidth = rnd(2, 9); g.beginPath(); g.moveTo(128 + Math.cos(a) * 30, 128 + Math.sin(a) * 30); g.lineTo(128 + Math.cos(a) * l, 128 + Math.sin(a) * l); g.stroke(); } });
  return drums.map((d, i) => { const g = new THREE.Group(), m = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 4.4).rotateX(-PI / 2), new THREE.MeshStandardMaterial({ map: burn, transparent: true, depthWrite: false, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2 })); m.position.y = .012; m.receiveShadow = true; g.add(m); for (let k = 0; k < 7; k++) { const s = new THREE.Mesh(k % 3 ? new THREE.CylinderGeometry(.3, .3, rnd(.2, .42), 9, 1, true, 0, rnd(1.2, 2.6)) : new THREE.CircleGeometry(.29, 14), M[k % 2 ? 'charred' : 'charred2']); s.position.set(rnd(-.95, .95), .05, rnd(-.95, .95)); s.rotation.set(PI / 2 + rnd(-.2, .2), rnd(-.2, .2), rnd(0, 6)); s.scale.setScalar(.8); if (k % 3) s.position.y = -.12; s.receiveShadow = true; g.add(s); } g.position.copy(d.position); g.rotation.y = i; g.visible = false; scene.add(g); return g; });
  }
  return { drumStack, scorches };
}
