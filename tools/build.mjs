// Makes three things:
//   index.html           a small page that shows a loading bar and fetches the rest (src/boot.js)
//   game.js              the game's code
//   Tactix_offline.html  everything in one file (music apart), to double-click and play without internet. Not published.
// index.html records which commit each file is in, so the fast mirror can serve exactly that version. So to publish: build, commit, build again,
// commit again, then push both. A file that isn't committed yet is fetched from the site itself.
import { build } from 'esbuild'; import fs from 'node:fs'; import path from 'node:path'; import { execSync } from 'node:child_process';
const root = path.resolve(import.meta.dirname, '..'), A = path.join(root, 'assets'), REPO = 'dannyccash-web/tactix2', at = f => path.join(root, f), read = f => fs.readFileSync(at(f), 'utf8');
const mime = { webp: 'image/webp', mp3: 'audio/mpeg', woff2: 'font/woff2' }, list = fs.readdirSync(A).sort().filter(f => mime[f.split('.').pop()]);
const assets = whole => ({ name: 'assets', setup(b) {
  b.onResolve({ filter: /^virtual:assets$/ }, () => ({ path: 'assets', namespace: 'va' }));
  b.onLoad({ filter: /.*/, namespace: 'va' }, () => { const o = {}; if (whole) for (const f of list) if (!f.startsWith('Tactix_')) o[path.parse(f).name] = `data:${mime[f.split('.').pop()]};base64,` + fs.readFileSync(path.join(A, f), 'base64'); return { contents: 'export default ' + (whole ? JSON.stringify(o) : 'null'), loader: 'js' }; }); } });
const bundle = async (entry, whole) => (await build({ entryPoints: [at(entry)], bundle: true, minify: true, format: 'iife', target: 'es2022', write: false, plugins: [assets(whole)], legalComments: 'none' })).outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
const css = read('src/style.css'), page = (head, boot, js) => read('src/index.template.html').replace('<!--HEAD-->', () => head).replace('<!--BOOT-->', () => boot).replace('/*CSS*/', () => css).replace('/*JS*/', () => js);
fs.writeFileSync(at('game.js'), await bundle('src/main.js', false));
fs.writeFileSync(at('Tactix_offline.html'), page('', '', await bundle('src/main.js', true)));
// which commit last changed each file; none if it has changed since
const sha = {}, git = c => { try { return execSync('git ' + c, { cwd: root, encoding: 'utf8', maxBuffer: 1e8, stdio: ['ignore', 'pipe', 'ignore'] }); } catch { return ''; } };
{ let c = ''; for (const l of git('log --name-only --format=@%H -- assets game.js').split('\n')) if (l[0] === '@') c = l.slice(1); else if (l) sha[l] ??= c; for (const l of git('status --porcelain -uall -- assets game.js').split('\n')) if (l) delete sha[l.slice(3)]; }
const shas = [''], files = {}, entry = (n, f) => { const s = sha[f] || '', i = shas.includes(s) ? shas.indexOf(s) : shas.push(s) - 1; files[n] = [f.split('.').pop(), fs.statSync(at(f)).size, i]; };
entry('game', 'game.js'); for (const f of list) entry(path.parse(f).name, 'assets/' + f);
fs.writeFileSync(at('index.html'), page('<link rel="preconnect" href="https://cdn.jsdelivr.net" crossorigin>', '<div id="boot"><h1>TACTIX</h1><i><b></b></i><p>LOADING</p></div>', `window.__files=${JSON.stringify({ repo: REPO, shas, files })};${await bundle('src/boot.js', false)}`));
const kb = f => (fs.statSync(at(f)).size / 1e3).toFixed(0) + ' KB', loose = Object.keys(files).filter(n => !shas[files[n][2]]).length;
console.log(`index.html ${kb('index.html')}, game.js ${kb('game.js')}, Tactix_offline.html ${kb('Tactix_offline.html')}. ${loose ? loose + ' files not committed yet: commit, then build again before publishing' : 'ready to publish'}`);
