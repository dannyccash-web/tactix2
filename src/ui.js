import { url } from './assets.js'; import * as A from './audio.js'; import { TACTICAL, TEAMS, MINE } from './data.js';
// every accent colour comes from these, so picking a team recolours the interface: yours first, the other side second
const HUES = { azure: ['#35e6ee', '53,230,238', '16,84,92', '6,30,34'], vermillion: ['#ff5d47', '255,93,71', '104,34,26', '44,14,12'], xyrlox: ['#b97cff', '185,124,255', '62,34,98', '24,13,40'] };
export const hue = t => HUES[t][0];
export function theme(t = 'azure', foe = t === 'azure' ? 'vermillion' : 'azure') { const r = document.documentElement.style, a = HUES[t], b = HUES[foe]; for (const [k, v] of [['--cy', a[0]], ['--c1', a[1]], ['--dk', a[2]], ['--dk2', a[3]], ['--rd', b[0]], ['--c2', b[1]]]) r.setProperty(k, v); }
export const $ui = () => document.getElementById('ui');
export function h(tag, o = {}, ...kids) { const e = document.createElement(tag); for (const [k, v] of Object.entries(o)) { if (v == null || v === false) continue; if (k === 'style') Object.assign(e.style, v); else if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k === 'html') e.innerHTML = v; else e.setAttribute(k, v === true ? '' : v); } e.append(...kids.flat().filter(x => x != null && x !== false)); return e; }
export const at = (x, y, w, hh) => ({ position: 'absolute', left: x + 'px', top: y + 'px', ...(w != null && { width: w + 'px' }), ...(hh != null && { height: hh + 'px' }) });
// Chamfered frame. cuts = [topLeft, topRight, bottomRight, bottomLeft] in px, or full polygon points.
export function frame(w, hh, { cuts = [0, 0, 0, 0], pts, stroke = 'rgba(200,214,220,.45)', fill = 'rgba(9,14,18,.78)', sw = 1.5, glow } = {}) {
  const [a, b, c, d] = cuts, i = sw / 2; pts ||= [[a + i, i], [w - b - i, i], [w - i, b + i], [w - i, hh - c - i], [w - c - i, hh - i], [d + i, hh - i], [i, hh - d - i], [i, a + i]];
  return h('span', { class: 'fr', html: `<svg width="${w}" height="${hh}" viewBox="0 0 ${w} ${hh}" style="overflow:visible;${glow ? `filter:drop-shadow(0 0 7px ${glow})` : ''}"><polygon points="${pts.map(p => p.join()).join(' ')}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/></svg>` });
}
export function button(label, o, on) { const { x, y, w, hh = 60, cls = '', disabled, snd = 'click', ...f } = o; return h('button', { class: 'btn ' + cls, style: x == null ? { position: 'relative', width: w + 'px', height: hh + 'px' } : at(x, y, w, hh), disabled, type: 'button', onclick: e => { if (snd) A.play(snd); on(e); }, onmouseenter: () => A.play('hover') }, frame(w, hh, f), h('span', { class: 'lb' }, label)); }
export const img = (n, style, cls) => h('img', { src: url(n), style, class: cls, alt: '', draggable: 'false' });
const S = (d, o = '') => `<svg viewBox="0 0 32 32" ${o}>${d}</svg>`;
export const ICON = {
  infantry: S('<path fill="currentColor" fill-rule="evenodd" d="M16 2c6.500 0 10.500 4 10.500 10l-.8 7-3.700 3.500-.8 5.500-3 2h-4.400l-3-2-.8-5.500L6.300 19l-.8-7C5.500 6 9.500 2 16 2ZM8.500 14l1 4 4.300 1.200.6-2.700Zm15 0-5.900 2.500.6 2.700 4.300-1.200ZM16 19l-1.300 3.500h2.600ZM12.500 24.500v3h1.500v-3Zm2.800 0v3h1.500v-3Zm2.800 0v3h1.500v-3Z"/>'),
  sniper: S('<g fill="none" stroke="currentColor" stroke-width="2"><circle cx="16" cy="16" r="10"/><path d="M16 1v9M16 22v9M1 16h9M22 16h9"/></g><circle cx="16" cy="16" r="1.800" fill="currentColor"/>'),
  elite: S('<path fill="currentColor" d="m16 2 2 7v19l-2 3-2-3V9ZM2 8l10 7v4L6.500 16ZM30 8l-10 7v4l5.500-3ZM7 18l5 3v4ZM25 18l-5 3v4Z"/>'),
  grenadier: '<svg viewBox="696.500 696 48 48"><g fill="currentColor"><path d="M734.320 720.690l-7.550-12.970c-.45-.78-1.290-1.260-2.190-1.260h-14.910c-.48 0-.77.53-.51.93l2.520 3.930h.06v5.590c-4.380 2.210-7.390 6.740-7.390 11.980 0 7.410 6.010 13.420 13.420 13.420s13.420-6.010 13.420-13.420c0-5.240-3.010-9.770-7.390-11.980v-5.590h.84l6.570 10.820c.5.82.81 1.740.91 2.700l1.020 9.540c.04.34.53.34.57 0l1.140-11.230c.09-.85-.1-1.710-.53-2.450Z"/><path d="M718.930 704.910c-.03-.25-.06-.5-.06-.76 0-3.160 2.570-5.730 5.730-5.730s5.730 2.570 5.730 5.730c0 1.520-.6 2.900-1.570 3.930l.81 1.390c1.420-1.330 2.320-3.220 2.320-5.320 0-4.020-3.270-7.290-7.290-7.290s-7.290 3.270-7.290 7.290c0 .26.010.51.040.76h1.570Z"/></g></svg>',
  shock_trooper: S('<path fill="currentColor" d="M19 1 6 18h8l-3 13 15-19h-8.500Z"/>'),
  med: S('<path fill="currentColor" fill-rule="evenodd" d="M5 5h22l2 2v18l-2 2H5l-2-2V7Zm8.500 5v3.500H10v5h3.500V22h5v-3.500H22v-5h-3.500V10Z"/>'),
  mine: S('<path fill="currentColor" fill-rule="evenodd" d="M16 6c8 0 14 4 14 9.500S24 26 16 26 2 21 2 15.500 8 6 16 6Zm0 3c-6 0-10.500 2.800-10.500 6S10 21 16 21s10.500-2.800 10.500-6S22 9 16 9Zm0 3c3.600 0 6 1.400 6 3s-2.400 3-6 3-6-1.400-6-3 2.400-3 6-3Z"/>'),
  carrier: S('<path fill="currentColor" fill-rule="evenodd" d="M11 5h10l2 2v3h5l2 2v14l-2 2H4l-2-2V12l2-2h5V7Zm1.500 3v2h7V8ZM5 16v3h6v-2h3v2h4v-2h3v2h6v-3Z"/>'),
  lock: S('<path fill="currentColor" fill-rule="evenodd" d="M9 13V9.500a7 7 0 0 1 14 0V13h2v15H7V13Zm3 0h8V9.500a4 4 0 0 0-8 0Zm2.700 7.500V24h2.600v-3.500a2.300 2.300 0 1 0-2.600 0Z"/>'),
  star: S('<path fill="currentColor" d="m16 2.200 4.200 8.900 9.800 1.300-7.200 6.700 1.900 9.700L16 24.100l-8.700 4.700 1.900-9.700L2 12.400l9.800-1.300Z"/>'),
  check: S('<path fill="none" stroke="currentColor" stroke-width="4" d="m5 17 7 7L27 8"/>'),
};
export const icon = (n, s = 28, c) => h('span', { class: 'ic', style: { width: s + 'px', height: s + 'px', color: c }, html: ICON[n] });
// a rating out of three
export const starRow = (n, s = 34) => h('span', { class: 'stars', role: 'img', 'aria-label': `${n} of 3 stars` }, [0, 1, 2].map(i => { const e = icon('star', s); if (i < n) e.classList.add('on'); return e; }));
export function modal(title, body, { w = 720, onclose, actions = [], cls = '' } = {}) {
  const close = () => { m.remove(); removeEventListener('keydown', key, true); onclose?.(); }; const key = e => { if ([...document.querySelectorAll('.modal')].pop() !== m) return; if (e.key === 'Escape') { e.stopImmediatePropagation(); e.preventDefault(); if (e.repeat || performance.now() - born < 250) return; A.play('click'); close(); } else if (e.key === 'Enter' && !e.repeat && !m.contains(document.activeElement?.closest('button,input'))) { e.stopImmediatePropagation(); e.preventDefault(); (m.querySelector('.acts .pri') || m.querySelector('.acts .btn'))?.click(); } }, born = performance.now();
  const m = h('div', { class: 'modal ' + cls, role: 'dialog', 'aria-label': title }, h('div', { class: 'sheet', tabindex: '-1', style: { width: w + 'px' } }, h('h2', {}, title), h('div', { class: 'body' }, body), h('div', { class: 'acts' }, ...actions.map(([l, f, p, w = 210]) => button(l, { w, hh: 56, cuts: [12, 0, 12, 0], cls: p ? 'pri' : '', stroke: p ? 'var(--cy)' : undefined, fill: p ? 'var(--cy)' : undefined }, () => { if (f?.() !== false) close(); })))));
  addEventListener('keydown', key, true); $ui().append(m); m.querySelector('.sheet').focus({ preventScroll: true }); /* not a button, which would show an outline; Enter still picks the main one */ m.close = close; return m;
}
// ---- saved settings and record
const load = (k, d) => { try { return { ...d, ...JSON.parse(localStorage.getItem(k) || '{}') }; } catch { return { ...d }; } }; const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
export const settings = load('tactix2.v2.settings', { music: 50, sfx: 80, sens: 50, invert: false, quality: 'high', motion: true, tutorial: true, tips: {} }); // tips: the tutorial pop-ups already seen
export const record = load('tactix2.v2.record', { played: 0, wins: 0, losses: 0, shots: 0, hits: 0, kills: 0, lost: 0, streak: 0, topStreak: 0 });
export const progress = load('tactix2.v2.campaign', {}); // best stars for each campaign level completed
export const unlocked = t => !!TEAMS[t].playable && (!TEAMS[t].unlock || progress[TEAMS[t].unlock] > 0);
// mines come with a campaign level too, for the teams that have hands drawn holding one
export const hasMines = t => progress[MINE.unlock] > 0 && MINE.art.includes(t);
const told = load('tactix2.v2.unlocks', {}); // teams whose unlocking has been announced
// the next newly unlocked team to announce, if any
export const freshTeam = () => Object.keys(TEAMS).find(t => TEAMS[t].unlock && unlocked(t) && !told[t]); export const freshMine = () => progress[MINE.unlock] > 0 && !told.mine; export const announced = t => { told[t] = true; save('tactix2.v2.unlocks', told); };
export const store = () => { save('tactix2.v2.campaign', progress); save('tactix2.v2.settings', settings); save('tactix2.v2.record', record); };
export const applyAudio = () => { A.volume('music', settings.music / 100); A.volume('sfx', settings.sfx / 100); };
export function settingsBody(onChange = () => {}) {
  const ch = (k, v) => { settings[k] = v; if (k === 'tutorial' && v) settings.tips = {}; /* switched on: start over */ store(); applyAudio(); onChange(k); };
  const range = (l, k) => { const o = h('output', {}, String(settings[k])); return h('label', { class: 'set' }, h('span', {}, l), h('input', { type: 'range', min: 0, max: 100, value: settings[k], oninput: e => { o.textContent = e.target.value; ch(k, +e.target.value); } }), o); };
  const seg = (l, k, opts) => { const box = h('div', { class: 'seg', role: 'group', 'aria-label': l }); opts.forEach(([v, t]) => box.append(h('button', { type: 'button', 'aria-pressed': String(settings[k] === v), onclick: e => { [...box.children].forEach(b => b.setAttribute('aria-pressed', 'false')); e.currentTarget.setAttribute('aria-pressed', 'true'); A.play('select'); ch(k, v); } }, t))); return h('div', { class: 'set' }, h('span', {}, l), box); };
  return [range('MUSIC', 'music'), range('EFFECTS', 'sfx'), range('LOOK SENSITIVITY', 'sens'), seg('INVERT LOOK', 'invert', [[false, 'OFF'], [true, 'ON']]), seg('GRAPHICS', 'quality', [['low', 'LOW'], ['medium', 'MEDIUM'], ['high', 'HIGH']]), seg('CAMERA SHAKE', 'motion', [[true, 'ON'], [false, 'OFF']]), seg('TUTORIAL', 'tutorial', [[true, 'ON'], [false, 'OFF']])];
}
const KEYS = `<dl><dt>Mouse</dt><dd>Look and aim</dd><dt>Click</dt><dd>Move to a space / fire</dd><dt>W A S D</dt><dd>Move one space</dd><dt>Right-click</dt><dd>Hold to zoom</dd><dt>R</dt><dd>Aim at the next clear shot</dd><dt>H</dt><dd>Use a med pack</dd><dt>M</dt><dd>Take out a mine, or put it away</dd>${TACTICAL ? '<dt>Tab</dt><dd>Tactical view</dd>' : ''}<dt>Space</dt><dd>Confirm</dd><dt>Enter</dt><dd>End this soldier's turn</dd><dt>Esc</dt><dd>Open or close the menu</dd></dl>`;
// the menu during a match: settings on the left, controls on the right
export const menuBody = onChange => h('div', { class: 'menu2' }, h('section', {}, h('h3', {}, 'SETTINGS'), ...settingsBody(onChange)), h('section', { class: 'rules keys', html: '<h3>CONTROLS</h3>' + KEYS }));
export const rulesBody = () => h('div', { class: 'rules', html: `<div>
<section><h3>TURNS</h3><p><b>One soldier at a time, alternating sides.</b> Your first soldier goes, then the enemy's first, then your second, and so on down each roster.</p><p>On a soldier's turn, move up to their speed and make <b>one attack</b>, in any order. You can move, shoot, then move again.</p></section>
<section><h3>COMBAT</h3><p>You can attack any enemy you have a clear shot at. Obstacles block shots, and so do other soldiers on either side.</p><p><b>An adjacent target is always hit, for full damage.</b> Both fall with distance. Snipers hold up best; Elites lose damage fastest.</p><p><b>Range</b> is how well a shot holds up over distance. <b>Evasiveness</b> makes a soldier harder to hit from a distance. <b>Toughness</b> cuts the damage of every hit, even up close.</p><p><b>A Grenadier's hit also does 2 damage to everyone next to the target, your own soldiers and the Grenadier included.</b> <b>A Shock Trooper's hit stuns:</b> the target loses their next turn. Aim at any soldier to see their stats.</p></section>
<section><h3>WALKWAYS</h3><p>Take a ramp up to see and shoot over cover.</p></section>
</div><div>
<section><h3>MED PACK</h3><p>Restores 5 HP to the soldier whose turn it is. Using one is free: they can still move and attack.</p></section>
<section><h3>BARRELS</h3><p>Shoot them and they explode. <b>Anyone one space away takes 2 damage and anyone two spaces away takes 1, your own soldiers too,</b> and any barrels or mines on the next space go up as well. They're marked orange on the minimap.</p></section>
<section><h3>MINES</h3><p>Press M, then click an empty space up to 3 away to throw one. It's free, like a med pack. <b>Stepping on a mine does 3 damage, with 2 to anyone next to it and 1 to anyone two spaces away,</b> either side. Your soldiers won't walk over a mine they've seen. Shoot a mine, yours or theirs, to set it off from a distance. Explosions set mines off too.</p></section>
<section><h3>WIN</h3><p>Eliminate the enemy squad. In the Campaign's second level, the crate carrier must also reach the airship alive.</p></section>
</div>` });
