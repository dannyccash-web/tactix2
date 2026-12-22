// Bundles the game, art, fonts and sound effects into index.html, which runs by double-clicking it.
// The two music tracks (assets/Tactix_*.mp3) stay separate and stream, so the page opens quickly.
import { build } from 'esbuild'; import fs from 'node:fs'; import path from 'node:path';
const root = path.resolve(import.meta.dirname, '..'), A = path.join(root, 'assets');
const mime = { webp: 'image/webp', mp3: 'audio/mpeg', woff2: 'font/woff2' };
const assets = { name: 'assets', setup(b) {
  b.onResolve({ filter: /^virtual:assets$/ }, () => ({ path: 'assets', namespace: 'va' }));
  b.onLoad({ filter: /.*/, namespace: 'va' }, () => { const o = {};
    for (const f of fs.readdirSync(A).sort()) { const [n, e] = [path.parse(f).name, f.split('.').pop()]; if (mime[e] && !n.startsWith('Tactix_')) o[n] = `data:${mime[e]};base64,` + fs.readFileSync(path.join(A, f), 'base64'); }
    return { contents: 'export default ' + JSON.stringify(o), loader: 'js' }; }); } };
const r = await build({ entryPoints: [path.join(root, 'src/main.js')], bundle: true, minify: true, format: 'iife', target: 'es2022', write: false, plugins: [assets], legalComments: 'none' });
const css = fs.readFileSync(path.join(root, 'src/style.css'), 'utf8');
const js = r.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
const html = fs.readFileSync(path.join(root, 'src/index.template.html'), 'utf8').replace('/*CSS*/', () => css).replace('/*JS*/', () => js);
fs.writeFileSync(path.join(root, 'index.html'), html); console.log('index.html', (html.length / 1e6).toFixed(1) + ' MB');
