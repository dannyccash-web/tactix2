"""Makes the Field Lieutenant's radio messages.   python3 make_voice.py <folder with kokoro.onnx and voices.bin> <repo folder> [message ...]
Name messages to make only those and keep the others as they are.
Needs: pip install kokoro-onnx soundfile scipy, and ffmpeg. The voice is Kokoro (Apache 2.0), an open model; the files are at
github.com/thewh1teagle/kokoro-onnx, release model-files-v1.0. To change a line, edit LINES and run it again; the captions follow along.
Writes assets/vo_*.mp3 and src/voicelines.js (who speaks, the words, and when each part starts)."""
import sys, json, subprocess, numpy as np
from kokoro_onnx import Kokoro; from scipy.signal import butter, sosfilt
K, ROOT = sys.argv[1], sys.argv[2]; SR = 24000; rng = np.random.default_rng(7)
SPEAKER = 'FIELD LT. MERCER'
# each part: what the caption says, what the voice is given (spelled the way it should sound), speed, pause after it in seconds
LINES = {
  'l1_intro': [("Azure Sky, this is Field Lieutenant Mercer.",) * 2 + (1.0, .32), ("Recon has spotted a crate at the far west end of the street.",) * 2 + (1.02, .26), ("We believe it's holding supplies. Maybe ammo.",) * 2 + (1.02, .34),
               ("Take a left at the intersection and secure it.",) * 2 + (1.04, .26), ("Stay sharp out there. Mercer out.",) * 2 + (1.03, 0)],
  'ambush': [("It's an ambush!", "It's an ambush!", 1.12, .08), ("Vermillion soldiers, both ends of the street!", "Vermilion soldiers, both ends of the street!", 1.2, .08), ("Take cover and return fire!", "Take cover, and return fire!", 1.17, 0)],
  'victory': [("That's the last of them.", "That's the last of them.", 1.0, .25), ("Mission accomplished, Azure Sky.", "Mission accomplished, Azure Sky.", .98, .28), ("Outstanding work. Return to base.", "Outstanding work. Return to base.", 1.0, 0)],
  'l2_intro': [("Azure Sky, that crate is full of pre-war tech.", "Azure Sky, that crate is full of pree-war tech.", 1.02, .26), ("Command wants it back at base. Today.",) * 2 + (1.02, .3), ("There's an airship waiting at the end of the street.",) * 2 + (1.04, .24),
               ("Get your crate carrier on board. He's unarmed, so keep him alive.",) * 2 + (1.05, .28), ("Expect Vermillion in the alleys and the upper floors.", "Expect Vermilion in the alleys, and the upper floors.", 1.06, .22), ("And watch your step. They've got mines.",) * 2 + (1.03, .26), ("Mercer out.",) * 2 + (1.03, 0)],
  'l2_contact': [("Contact! Vermillion on the street!", "Contact! Vermilion on the street!", 1.18, .08), ("Protect the carrier!", "Protect the carrier!", 1.14, 0)],
  'l2_clear': [("Street's clear!", "Street's clear!", 1.1, .1), ("Carrier, get that crate aboard!", "Carrier, get that crate aboard!", 1.1, 0)],
  'l2_aboard': [("The crate is aboard.", "The crate is aboard.", 1.04, .14), ("Now finish them off, so we can lift off.", "Now finish them off, so we can lift off.", 1.08, 0)],
  'l2_win': [("Crate secured. Airship is away.", "Crate secured. Airship is away.", 1.0, .3), ("Mission accomplished, Azure Sky.",) * 2 + (.98, .28), ("Let's find out what's inside that thing.",) * 2 + (1.0, 0)],
  'l2_lost': [("We've lost the carrier.", "We've lost the carrier.", .98, .25), ("Mission failed. Fall back, Azure Sky.",) * 2 + (1.0, 0)],
}
ONLY = sys.argv[3:]
k = Kokoro(K + '/kokoro.onnx', K + '/voices.bin'); VOICE = (k.get_voice_style('am_onyx') * .42 + k.get_voice_style('am_fenrir') * .58).astype(np.float32)
def trim(x): i = np.nonzero(np.abs(x) > .012)[0]; return x[max(0, i[0] - 240):i[-1] + 900]
band = lambda x, lo, hi, n=4: sosfilt(butter(n, [lo, hi], 'band', fs=SR, output='sos'), x)
noise = lambda n: rng.normal(0, 1, n)
def key(n, up): # the handset keyed or let go: a click and a burst of static
    t = np.arange(n) / SR; b = band(noise(n), 700, 3600, 2) * (np.exp(-t * 26) * .55 + .10 * np.exp(-t * 7)); c = np.sin(2 * np.pi * (1500 if up else 950) * t) * np.exp(-t * 210) * .7; return b * .5 + c
def beep(): n = int(.15 * SR); t = np.arange(n) / SR; e = np.minimum(1, np.minimum(t, t[-1] - t) / .006); return (np.sin(2 * np.pi * 1310 * t) * (t < .075) + np.sin(2 * np.pi * 985 * t) * (t >= .075)) * e * .17
def radio(x):
    x = np.concatenate([np.zeros(int(.17 * SR)), x, np.zeros(int(.14 * SR))]); n = len(x); t = np.arange(n) / SR
    e = np.sqrt(sosfilt(butter(1, 18, fs=SR, output='sos'), x ** 2).clip(1e-7)); x = x / (e + .045) * .17            # squeezed level, as a field radio does
    y = band(x, 380, 3100); y = y + band(y, 1100, 2400, 2) * .75; y = np.tanh(y * 4.2) * .5; y = band(y, 330, 3300, 3)   # narrow, a little overdriven
    f = 1 - .16 * np.clip(band(noise(n), .7, 5, 1) * 9, 0, 1) ** 2; hum = band(noise(n), 500, 3000, 2) * (.034 + .014 * np.sin(t * 2.1)); y = y * f + hum * (1 + .8 * (e < .02)) # slight fading, and hiss underneath
    a, b = key(int(.17 * SR), True), key(int(.26 * SR), False); y[:len(a)] += a; return np.concatenate([y, b * .9 + np.pad(beep(), (int(.03 * SR), len(b) - int(.03 * SR) - int(.15 * SR)))])
old = open(ROOT + '/src/voicelines.js').read(); out = json.loads(old.split('VOICE = ', 1)[1].rstrip().rstrip(';')) if ONLY else {}
for name, parts in LINES.items():
    if ONLY and name not in ONLY: continue
    x, cues, at = [], [], .17
    for cap, say, speed, gap in parts:
        s, sr = k.create(say, voice=VOICE, speed=speed, lang='en-us'); assert sr == SR; s = trim(s.astype(np.float64)); cues.append([round(at, 2), cap]); x += [s, np.zeros(int(gap * SR))]; at += len(s) / SR + gap
    y = radio(np.concatenate(x)); y *= .82 / np.abs(y).max(); subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-c:a', 'libmp3lame', '-b:a', '64k', f'{ROOT}/assets/vo_{name}.mp3'], input=y.astype(np.float32).tobytes(), check=True)
    out[name] = {'len': round(len(y) / SR, 2), 'cues': cues}; print(name, out[name], 'rms', round(float(np.sqrt((y ** 2).mean())), 3))
open(ROOT + '/src/voicelines.js', 'w').write('// Made by tools/voice/make_voice.py. cues: [when a line starts in seconds, its caption]\nexport const SPEAKER = ' + json.dumps(SPEAKER) + ';\nexport const VOICE = ' + json.dumps(out) + ';\n')
