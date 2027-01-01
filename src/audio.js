// Interface and weapon sounds are Danny's own files (assets/snd_*.mp3; the Shock Trooper's is snd_electricity.mp3, from tactix_electricity.mp3). So is the music, streamed from
// assets/Tactix_Theme.mp3 (menus), Tactix_Battle.mp3 (matches), Tactix_Win.mp3 and Tactix_Loss.mp3 (results). Ricochet and death come from Tactix v1. Wind, impacts and the other small cues are synthesised here.
import { bytes, stream } from './assets.js';
// at = seconds of near-silence to skip at the start of the file, so the sound lands on the click or muzzle flash
const FILES = { select: { g: .5, at: .075, ui: 1 }, click: { g: .85, at: .09, ui: 1 }, sniper: { g: .62, at: .055 }, assault_rifle: { g: .85, at: .01 }, pistol: { g: .55, at: .08 }, grenade_launcher: { g: .8, at: .035 }, electricity: { g: .85, at: .03 }, mine: { g: .95, at: .02 } };
// Danny's running loop: when each footfall lands, in seconds. The soldiers' feet change on these.
const RUN = { g: .95, steps: [.1, .4, .66, .96, 1.22, 1.52, 1.82, 2.12, 2.42, 2.74, 3.04, 3.36, 3.68, 4, 4.28, 4.56, 4.74], loop: 5.04, lead: .05 }; let runner = null;
// when each round in assault_rifle.mp3 goes off, in seconds; the muzzle flashes follow it
export const BURST = [.02, .145, .26, .405, .515, .67, .76];
let ctx, master, sfx, ui, noise, wind, live = false; const buf = {}, vol = { music: .5, sfx: .8 }; let track, name;
function init() {
  const C = window.AudioContext || window.webkitAudioContext; if (!C || ctx) return; ctx = new C(); master = ctx.createDynamicsCompressor(); master.connect(ctx.destination); sfx = ctx.createGain(); ui = ctx.createGain(); sfx.gain.value = ui.gain.value = vol.sfx; sfx.connect(master); ui.connect(master);
  noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  ready(['snd_select', 'snd_click']);
}
// Get these sounds ready to play. A radio message keeps its whole name (vo_ambush); the rest drop the first part (snd_click is 'click').
const decoded = {}; export const ready = list => (ctx ? Promise.all(list.map(n => (decoded[n] ||= bytes(n).then(b => ctx.decodeAudioData(b)).then(b => { buf[n.startsWith('vo_') ? n : n.slice(4)] = b; }).catch(e => { delete decoded[n]; console.error('sound', n, e); })))) : Promise.resolve());
init(); // decoded up front so the very first click is heard
export function unlock() { if (!ctx) return; if (ctx.state === 'suspended') ctx.resume(); live = true; if (track?.paused && !held) start(track); }
for (const e of ['pointerdown', 'keydown']) addEventListener(e, unlock, true);
export function volume(k, v) { vol[k] = v; if (k === 'sfx' && sfx) { ui.gain.value = v; if (!held) sfx.gain.value = v; } if (k === 'music' && track) fade(track, 1, 0); }
// Music: one track at a time, cross-faded. Theme and Battle loop; Win and Loss play once, then the theme returns. Browsers may hold it until the first click or key press.
const LEVEL = { Theme: .55, Battle: .36, Win: .68, Loss: .62 }, ONCE = ['Win', 'Loss'];
const start = a => a.play().catch(() => {});
function fade(a, to, sec, done) { clearInterval(a.fader); const from = a.mix ?? 0, t0 = performance.now(), set = () => { const k = sec ? Math.min(1, (performance.now() - t0) / 1000 / sec) : 1; a.mix = from + (to - from) * k; a.volume = a.mix * vol.music * LEVEL[a.id]; if (k === 1) { clearInterval(a.fader); done?.(); } }; a.fader = setInterval(set, 40); set(); }
export function music(n) {
  if (n === name) return; name = n; const old = track; track = null; if (old) fade(old, 0, .7, () => { old.pause(); old.removeAttribute('src'); old.load(); });
  if (!n) return; const from = stream('Tactix_' + n), a = track = new Audio(from.shift()); a.id = n; a.loop = !ONCE.includes(n); if (!a.loop) a.onended = () => { if (track === a) music('Theme'); }; a.preload = 'auto'; a.onerror = () => { if (track !== a) return; if (from.length) { a.src = from.shift(); start(a); } else console.error('music', n); }; fade(a, 1, a.loop ? .7 : .05); start(a); window.__music = () => track && { id: track.id, playing: !track.paused, time: track.currentTime, volume: track.volume, error: track.error?.code };
}
let talk = null; // a radio message being played
let held = false; // paused: the battle goes quiet, menu buttons don't
export function pause(p) { if (!ctx) return; held = p; sfx.gain.value = p ? 0 : vol.sfx; for (const r of [runner, talk]) if (r) r.playbackRate.value = p ? 0 : 1; if (p) track?.pause(); else if (track) start(track); }
const out = (g, pan = 0) => { const n = ctx.createGain(); n.gain.value = g; if (ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = pan; n.connect(p); p.connect(sfx); } else n.connect(sfx); return n; };
function hiss(t, dur, f0, f1, g, type = 'lowpass', q = .8, pan) { const s = ctx.createBufferSource(); s.buffer = noise; const f = ctx.createBiquadFilter(); f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur); const e = out(0, pan); e.gain.setValueAtTime(g, t); e.gain.exponentialRampToValueAtTime(.0008, t + dur); s.connect(f); f.connect(e); s.start(t, Math.random()); s.stop(t + dur); }
function tone(t, dur, f0, f1, g, type = 'sine', pan) { const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + dur); const e = out(0, pan); e.gain.setValueAtTime(.0001, t); e.gain.linearRampToValueAtTime(g, t + .004); e.gain.exponentialRampToValueAtTime(.0008, t + dur); o.connect(e); o.start(t); o.stop(t + dur); }
function sample(n, g, rate = 1, pan) { if (!buf[n]) return; const s = ctx.createBufferSource(); s.buffer = buf[n]; s.playbackRate.value = rate; s.connect(out(g, pan)); s.start(); }
export function play(k, { g = 1, pan = 0 } = {}) {
  if (!ctx || !live) return; const F = FILES[k];
  if (F) { if (!buf[k]) return; const s = ctx.createBufferSource(); s.buffer = buf[k]; if (F.ui) { const n = ctx.createGain(); n.gain.value = F.g; s.connect(n); n.connect(ui); } else s.connect(out(F.g * g, pan)); s.start(0, F.at); (window.__snd ||= []).push(k); if (window.__snd.length > 60) window.__snd.shift(); return; }
  if (ctx.state !== 'running') return; const t = ctx.currentTime, r = .94 + Math.random() * .12;
  if (k === 'hit') { hiss(t, .09, 2600, 300, .4 * g, 'bandpass', 1.5, pan); tone(t, .08, 320, 90, .3 * g, 'triangle', pan); }
  if (k === 'marker') { tone(t, .05, 2300, 1900, .13, 'square'); tone(t + .055, .05, 2300, 1900, .1, 'square'); }
  if (k === 'explosion') { sample('grenade_launcher', 1 * g, .74 * r, pan); hiss(t, 1.5, 1400, 45, .9 * g, 'lowpass', .7, pan); tone(t, .9, 85, 24, 1 * g, 'sine', pan); hiss(t + .12, .7, 3800, 500, .16 * g, 'bandpass', .9, pan); } // barrels
  if (k === 'hurt') { tone(t, .3, 120, 35, .9); hiss(t, .25, 900, 90, .5); tone(t + .05, 1.2, 3400, 3300, .025); }
  if (k === 'ricochet') sample('ricochet', .5 * g, r, pan);
  if (k === 'death') { sample('death', .3 * g, .82, pan); hiss(t + .35, .3, 500, 60, .5 * g, 'lowpass', 1, pan); }
  if (k === 'hover') tone(t, .03, 1500, 1300, .02, 'square');
  if (k === 'deny') { tone(t, .1, 190, 150, .1, 'square'); tone(t + .1, .13, 150, 120, .1, 'square'); }
  if (k === 'throw') hiss(t, .22, 900, 3200, .16 * g, 'bandpass', 1.2, pan); if (k === 'arm') { tone(t, .05, 900, 700, .1 * g, 'square', pan); tone(t + .12, .09, 1500, 1500, .07 * g, 'sine', pan); tone(t + .24, .16, 2000, 2000, .07 * g, 'sine', pan); } // a mine leaving the hand, and arming itself
  if (k === 'tick') tone(t, .025, 1900 * r, 1500, .045, 'square'); if (k === 'switch') { hiss(t, .1, 500, 5000, .09, 'bandpass', 1.4); tone(t + .06, .04, 1200, 1400, .04, 'square'); }
  if (k === 'heal') [523, 659, 880].forEach((f, i) => tone(t + i * .08, .3, f, f, .09, 'triangle')); if (k === 'alarm') [0, .22].forEach(d => tone(t + d, .18, 430, 330, .09, 'sawtooth')); if (k === 'phase') { tone(t, .5, 110, 55, .35, 'triangle'); hiss(t, .5, 300, 3000, .06, 'bandpass', 1); }
}
// A radio message (assets/vo_*.mp3, made by tools/voice/make_voice.py). The music drops back while it plays. Returns { stop }.
export function voice(n) {
  const b = buf['vo_' + n]; (window.__vo ||= []).push([n, !!b && live]); if (!ctx || !live || !b) return { stop() {} }; const s = talk = ctx.createBufferSource(), g = ctx.createGain(), low = track; s.buffer = b; g.gain.value = 1.25 * vol.sfx; s.connect(g); g.connect(master); s.start(); if (low) fade(low, .32, .25); let on = true;
  const end = () => { if (!on) return; on = false; if (talk === s) talk = null; if (low && low === track) fade(low, 1, .8); }; s.onended = end; return { stop() { if (!on) return; const t = ctx.currentTime; g.gain.setTargetAtTime(0, t, .04); s.stop(t + .25); end(); } };
}
// Footsteps for one move. set(volume 0-1, pan) follows the runner; phase(seconds) gives the step count and how far through it is.
export function run() {
  const i0 = Math.random() * 6 | 0, at = RUN.steps[i0] - RUN.lead; let s, n, p;
  if (ctx && live && buf.running) { s = runner = ctx.createBufferSource(); s.buffer = buf.running; s.loop = true; s.loopStart = RUN.steps[0] - RUN.lead; s.loopEnd = RUN.loop - RUN.lead; n = ctx.createGain(); n.gain.value = 0; s.connect(n); if (ctx.createStereoPanner) { p = ctx.createStereoPanner(); n.connect(p); p.connect(sfx); } else n.connect(sfx); s.start(0, at); }
  const log = { g: 0, on: true }; (window.__runs ||= []).push(log); if (window.__runs.length > 40) window.__runs.shift();
  return { set(g, pan = 0) { log.g = g; if (!s) return; n.gain.setTargetAtTime(RUN.g * g, ctx.currentTime, .015); if (p) p.pan.setTargetAtTime(pan, ctx.currentTime, .05); },
    phase(sec) { const N = RUN.steps.length, L = RUN.loop - RUN.steps[0]; let q = sec + at - RUN.steps[0], base = 0; while (q >= L) { q -= L; base += N; } let i = -1; while (i + 1 < N && RUN.steps[i + 1] - RUN.steps[0] <= q) i++; const a = i < 0 ? -.3 : RUN.steps[i] - RUN.steps[0], b = i + 1 < N ? RUN.steps[i + 1] - RUN.steps[0] : L; return [base + i + 1, (q - a) / (b - a)]; },
    stop() { log.on = false; if (!s) return; const t = ctx.currentTime; n.gain.cancelScheduledValues(t); n.gain.setTargetAtTime(0, t, .05); s.stop(t + .3); if (runner === s) runner = null; s = null; } };
}
// The airship's engines (Danny's airship_idling.mp3, made into a loop). set(volume, pan, speed) follows it; the file is quiet, so it's lifted here.
export function engine() { if (!ctx || !buf.airship) return { set() {}, stop() {} }; const s = ctx.createBufferSource(), n = ctx.createGain(), p = ctx.createStereoPanner?.(); s.buffer = buf.airship; s.loop = true; s.loopStart = .05; s.loopEnd = buf.airship.duration - .05; n.gain.value = 0; s.connect(n); if (p) { n.connect(p); p.connect(sfx); } else n.connect(sfx); s.start(0, .05); const log = window.__hum = { g: 0 }; let on = true;
  return { set(g, pan = 0, rate = 1) { log.g = g; if (!on) return; const t = ctx.currentTime; n.gain.setTargetAtTime(g * 7, t, .08); p?.pan.setTargetAtTime(pan, t, .08); s.playbackRate.setTargetAtTime(rate, t, .2); }, stop() { if (!on) return; on = false; const t = ctx.currentTime; n.gain.cancelScheduledValues(t); n.gain.setTargetAtTime(0, t, .25); s.stop(t + 1.5); } }; }
export function ambience(on) { if (!ctx) return; if (!on) { wind?.stop(); wind = null; return; } if (wind) return; wind = ctx.createBufferSource(); wind.buffer = noise; wind.loop = true; const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 260; const l = ctx.createOscillator(), lg = ctx.createGain(); l.frequency.value = .09; lg.gain.value = 130; l.connect(lg); lg.connect(f.frequency); l.start(); const e = out(.11); wind.connect(f); f.connect(e); wind.start(); }
