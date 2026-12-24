import * as menus from './menus.js'; import { prepare, Battle } from './battle.js'; import { h, applyAudio, record, $ui, modal } from './ui.js'; import * as A from './audio.js'; import { ENEMY_SQUADS, FIRST_SQUAD, PLAYABLE } from './data.js'; import { url } from './assets.js';
for (const w of [500, 600, 700]) { const f = new FontFace('Rajdhani', `url(${url('rajdhani-latin-' + w + '-normal')})`, { weight: String(w) }); document.fonts.add(f); f.load(); }
const fit = () => document.documentElement.style.setProperty('--s', Math.min(innerWidth / 1672, innerHeight / 941)); addEventListener('resize', fit); fit(); applyAudio();
const cv = document.getElementById('gl'); let squad, side = 'azure';
const toStart = () => { cv.style.visibility = 'hidden'; document.body.classList.remove('play'); A.music('Theme'); menus.start(toMode); }, toMode = () => menus.mode(toStart, toTeam), toTeam = () => menus.team(toMode, t => { side = t; toSquad(); }, side), toSquad = () => { cv.style.visibility = 'hidden'; A.music('Theme'); menus.squad(toTeam, s => { squad = s; play(); }, side); };
async function play() {
  menus.clear(); A.unlock(); const st = h('span', {}, 'LOADING'), l = h('div', { class: 'load' }, h('div', { class: 'in' }, h('b', {}, 'SECTOR A-3'), h('i', {}), st)); $ui().append(l); await new Promise(r => setTimeout(r, 60));
  try { await prepare(cv, t => { st.textContent = t; }); } catch (e) { console.error(e); l.remove(); toStart(); modal('GRAPHICS UNAVAILABLE', h('p', {}, 'This level needs WebGL 2. Turn on hardware acceleration in your browser settings, or try a current version of Chrome, Edge, Firefox or Safari.'), { w: 640, actions: [['OK']] }); return; }
  cv.style.visibility = 'visible'; document.body.classList.add('play'); // the enemy is one of the other teams, picked at random. The very first match is against the next team along, and its balanced squad.
  const others = PLAYABLE.filter(t => t !== side), foe = window.__foe || (record.played ? others[Math.random() * others.length | 0] : others[0]), foes = ENEMY_SQUADS[foe], e = foes[record.played ? Math.random() * foes.length | 0 : FIRST_SQUAD];
  const b = new Battle({ team: side, foe, player: squad.units, meds: squad.meds, enemy: e.units, enemyMeds: e.meds, rng: window.__rng || Math.random }, to => (to === 'again' ? play() : to === 'squad' ? toSquad() : toStart())); window.__battle = b; $ui().append(l); l.classList.add('out'); setTimeout(() => l.remove(), 700);
}
document.fonts.ready.then(toStart);
