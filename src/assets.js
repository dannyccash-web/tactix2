import data from 'virtual:assets';
import * as THREE from 'three';
export const url = n => { if (!data[n]) throw new Error('missing asset ' + n); return data[n]; };
export const bytes = n => { const b = atob(url(n).split(',')[1]), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u.buffer; };
const cache = new Map();
export const image = n => { if (!cache.has(n)) cache.set(n, new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = url(n); })); return cache.get(n); };
export function texture(n, { srgb = true, repeat = true, aniso = 8 } = {}) {
  const t = new THREE.Texture(); t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = aniso;
  t.ready = image(n).then(i => { t.image = i; t.needsUpdate = true; }); return t;
}
