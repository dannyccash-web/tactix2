// Pictures and sounds by name. Online they're fetched as they're needed (src/boot.js does the fetching); Tactix_offline.html has them all inside.
import data from 'virtual:assets';
import * as THREE from 'three';
const L = window.__loader, NAMES = data ? Object.keys(data) : L.names;
export const names = re => NAMES.filter(n => re.test(n));
export const ready = n => !!data || L.ready(n);
export const url = n => { if (data) { if (!data[n]) throw new Error('missing asset ' + n); return data[n]; } return L.url(n); };
// load these now; show(0 to 1) follows along
export const need = (list, show) => (data ? Promise.resolve() : L.need(list, show));
// load these when nothing more urgent is waiting
export const soon = list => { if (!data) for (const n of list) L.load(n, true).catch(() => {}); };
// how much has been downloaded and asked for so far, in bytes
export const traffic = () => (data ? { got: 0, want: 0 } : { ...L.count });
// music streams, so it isn't fetched first: the places to try, in order
export const stream = n => (data ? [`assets/${n}.mp3`] : [...new Set(L.places(n))]);
export const bytes = async n => { if (!data) return (await L.load(n)).arrayBuffer(); const b = atob(url(n).split(',')[1]), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u.buffer; };
const cache = new Map();
export const image = n => { if (!cache.has(n)) { const p = need([n]).then(() => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('bad picture ' + n)); i.src = url(n); })); p.catch(() => cache.delete(n)); cache.set(n, p); } return cache.get(n); };
export function texture(n, { srgb = true, repeat = true, aniso = 8 } = {}) {
  const t = new THREE.Texture(); t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = aniso;
  t.ready = image(n).then(i => { t.image = i; t.needsUpdate = true; }); return t;
}
