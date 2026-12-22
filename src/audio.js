// Samples from Tactix 2 v1 layered with synthesised guns, steps, wind and interface sounds.
import { bytes } from './assets.js';
let ctx, master, sfx, noise, wind; const buf = {}, vol = { music: .5, sfx: .8 }; let track, name;
export function unlock() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  const C = window.AudioContext || window.webkitAudioContext; if (!C) return; ctx = new C(); master = ctx.createDynamicsCompressor(); master.connect(ctx.destination); sfx = ctx.createGain(); sfx.gain.value = vol.sfx; sfx.connect(master);
  noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  for (const n of ['shot', 'ricochet', 'death']) ctx.decodeAudioData(bytes('sfx_' + n)).then(b => buf[n] = b).catch(() => {});
  if (name) music(name, true);
}
export function volume(k, v) { vol[k] = v; if (k === 'sfx' && sfx) sfx.gain.value = v; if (k === 'music' && track) track.volume = v * .55; }
export function music(n, force) { if (n === name && !force) return; name = n; if (track) { track.pause(); track = null; } if (!n || !ctx) return; const a = new Audio(URL.createObjectURL(new Blob([bytes('music_' + n)], { type: 'audio/mpeg' }))); a.loop = n === 'score'; a.volume = vol.music * .55; a.play().catch(() => {}); track = a; }
export function duck(v) { if (track) track.volume = vol.music * .55 * v; }
export function pause(p) { if (!ctx) return; if (p) { track?.pause(); ctx.suspend(); } else { ctx.resume(); track?.play().catch(() => {}); } }
const out = (g, pan = 0) => { const n = ctx.createGain(); n.gain.value = g; if (ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = pan; n.connect(p); p.connect(sfx); } else n.connect(sfx); return n; };
function hiss(t, dur, f0, f1, g, type = 'lowpass', q = .8, pan) { const s = ctx.createBufferSource(); s.buffer = noise; const f = ctx.createBiquadFilter(); f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur); const e = out(0, pan); e.gain.setValueAtTime(g, t); e.gain.exponentialRampToValueAtTime(.0008, t + dur); s.connect(f); f.connect(e); s.start(t, Math.random()); s.stop(t + dur); }
function tone(t, dur, f0, f1, g, type = 'sine', pan) { const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + dur); const e = out(0, pan); e.gain.setValueAtTime(.0001, t); e.gain.linearRampToValueAtTime(g, t + .004); e.gain.exponentialRampToValueAtTime(.0008, t + dur); o.connect(e); o.start(t); o.stop(t + dur); }
function sample(n, g, rate = 1, pan) { if (!buf[n]) return; const s = ctx.createBufferSource(); s.buffer = buf[n]; s.playbackRate.value = rate; s.connect(out(g, pan)); s.start(); }
export function play(k, { g = 1, pan = 0 } = {}) {
  if (!ctx || ctx.state !== 'running') return; const t = ctx.currentTime, r = .94 + Math.random() * .12;
  if (k === 'shot') { hiss(t, .16, 7000, 500, .55 * g, 'lowpass', .7, pan); tone(t, .13, 190 * r, 42, .7 * g, 'sine', pan); hiss(t + .02, .75, 1500, 180, .11 * g, 'lowpass', .5, pan); sample('shot', .22 * g, 1.1 * r, pan); }
  if (k === 'sniper') { hiss(t, .3, 9000, 300, .8 * g, 'lowpass', .7, pan); tone(t, .32, 150, 28, 1 * g, 'sine', pan); hiss(t + .05, 1.9, 1300, 110, .22 * g, 'lowpass', .5, pan); sample('shot', .5 * g, .72, pan); hiss(t + .75, .05, 3000, 1500, .12 * g, 'bandpass', 4); hiss(t + .95, .05, 2200, 1200, .14 * g, 'bandpass', 4); }
  if (k === 'hit') { hiss(t, .09, 2600, 300, .4 * g, 'bandpass', 1.5, pan); tone(t, .08, 320, 90, .3 * g, 'triangle', pan); }
  if (k === 'marker') { tone(t, .05, 2300, 1900, .13, 'square'); tone(t + .055, .05, 2300, 1900, .1, 'square'); }
  if (k === 'hurt') { tone(t, .3, 120, 35, .9); hiss(t, .25, 900, 90, .5); tone(t + .05, 1.2, 3400, 3300, .025); }
  if (k === 'ricochet') sample('ricochet', .5 * g, r, pan);
  if (k === 'death') { sample('death', .3 * g, .82, pan); hiss(t + .35, .3, 500, 60, .5 * g, 'lowpass', 1, pan); }
  if (k === 'step') { hiss(t, .09, 900 * r, 140, .17 * g, 'lowpass', 1.2, pan); hiss(t + .03, .05, 4200, 2000, .025 * g, 'bandpass', 2, pan); }
  if (k === 'hover') tone(t, .03, 1500, 1300, .02, 'square'); if (k === 'click') { tone(t, .05, 900, 520, .09, 'square'); hiss(t, .03, 5000, 2000, .08, 'bandpass', 2); }
  if (k === 'confirm') { tone(t, .08, 520, 540, .09, 'square'); tone(t + .07, .14, 780, 800, .09, 'square'); } if (k === 'deny') { tone(t, .1, 190, 150, .1, 'square'); tone(t + .1, .13, 150, 120, .1, 'square'); }
  if (k === 'tick') tone(t, .025, 1900 * r, 1500, .045, 'square'); if (k === 'switch') { hiss(t, .1, 500, 5000, .09, 'bandpass', 1.4); tone(t + .06, .04, 1200, 1400, .04, 'square'); }
  if (k === 'heal') [523, 659, 880].forEach((f, i) => tone(t + i * .08, .3, f, f, .09, 'triangle')); if (k === 'alarm') [0, .22].forEach(d => tone(t + d, .18, 430, 330, .09, 'sawtooth')); if (k === 'phase') { tone(t, .5, 110, 55, .35, 'triangle'); hiss(t, .5, 300, 3000, .06, 'bandpass', 1); }
}
export function ambience(on) { if (!ctx) return; if (!on) { wind?.stop(); wind = null; return; } if (wind) return; wind = ctx.createBufferSource(); wind.buffer = noise; wind.loop = true; const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 260; const l = ctx.createOscillator(), lg = ctx.createGain(); l.frequency.value = .09; lg.gain.value = 130; l.connect(lg); lg.connect(f.frequency); l.start(); const e = out(.11); wind.connect(f); f.connect(e); wind.start(); }
