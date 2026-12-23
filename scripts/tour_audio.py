#!/usr/bin/env python3
"""Makes the tour's narration and sound effects: public/audio/voice.mp3 and effects.mp3.

Run it after changing a sentence or the timing in src/tour.js. Everything is free and runs offline:
the voice is Kokoro (Apache 2.0), and every sound effect is synthesised below.

  pip install kokoro-onnx soundfile scipy
  Download kokoro-v1.0.onnx and voices-v1.0.bin from
  https://github.com/thewh1teagle/kokoro-onnx/releases/tag/model-files-v1.0
  python3 scripts/tour_audio.py path/to/kokoro-v1.0.onnx path/to/voices-v1.0.bin
"""
import hashlib, json, os, subprocess, sys, tempfile
import numpy as np
from scipy.signal import butter, fftconvolve, resample_poly, sosfilt

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
VOICE, SPEED, SR = 'af_heart', 0.96, 44100
CACHE = os.path.join(tempfile.gettempdir(), 'tour-voice'); os.makedirs(CACHE, exist_ok=True)
rng = np.random.default_rng(7)
script = lambda: json.loads(subprocess.check_output(['node', os.path.join(ROOT, 'scripts/tour-script.mjs')]))

# ---------- Narration ----------
def speak(lines):
    kokoro, out = None, []
    for l in lines:
        path = os.path.join(CACHE, hashlib.sha1(f'{VOICE}{SPEED}{l["text"]}'.encode()).hexdigest() + '.npy')
        if not os.path.exists(path):
            if kokoro is None:
                from kokoro_onnx import Kokoro
                kokoro = Kokoro(sys.argv[1], sys.argv[2])
            y, sr = kokoro.create(l['text'].replace('’', "'"), voice=VOICE, speed=SPEED, lang='en-us')
            loud = np.flatnonzero(np.abs(y) > 0.012 * np.abs(y).max())
            y = y[max(0, loud[0] - int(0.03 * sr)): loud[-1] + int(0.10 * sr)].copy()
            n = int(0.012 * sr); y[:n] *= np.linspace(0, 1, n); m = int(0.05 * sr); y[-m:] *= np.linspace(1, 0, m)
            np.save(path, resample_poly(y, 147, 80).astype(np.float32))  # 24 kHz to 44.1 kHz
        out.append(np.load(path))
    return out

# ---------- Sound effects ----------
band = lambda x, lo, hi: sosfilt(butter(2, [lo, hi], 'band', fs=SR, output='sos'), x)
low = lambda x, f: sosfilt(butter(2, f, fs=SR, output='sos'), x)
T = lambda d: np.arange(int(d * SR)) / SR
noise = lambda d: rng.standard_normal(int(d * SR))
def ring(freqs, decays, amps, d):
    t = T(d); return sum(a * np.sin(2 * np.pi * f * t + rng.uniform(0, 6)) * np.exp(-t / k) for f, k, a in zip(freqs, decays, amps)) * np.minimum(1, t / 0.0006)
def whoosh(d):
    n, x = noise(d + 0.4), np.linspace(0, 1, int((d + 0.4) * SR)); n = n[:len(x)]
    centre = np.sin(np.pi * x ** 0.8)  # the pitch rises, then falls, with the speed of the camera
    out = sum(band(n, f * 0.75, f * 1.35) * np.exp(-((centre - k / 5) / 0.24) ** 2) for k, f in enumerate([180, 270, 400, 600, 900, 1300]))
    return out * np.sin(np.pi * x) ** 2 * 0.5
def snap(): # a plastic clip letting go
    v = rng.uniform(0.92, 1.1); y = np.zeros(int(0.16 * SR)); a = ring([1750 * v, 2900 * v, 4600 * v], [.012, .008, .004], [.6, .4, .25], .12) + 0.35 * band(noise(.12), 1500, 7000) * np.exp(-T(.12) / .003)
    y[:len(a)] += a; k = int(0.021 * SR); y[k:k + len(a)] += 0.55 * a; return y
clunk = lambda: ring([118, 236, 410, 760], [.07, .05, .03, .018], [.9, .5, .35, .2], .4) + 0.25 * low(noise(.4), 1800) * np.exp(-T(.4) / .008)
tick = lambda: ring([2300 * rng.uniform(.95, 1.05), 3900], [.004, .0025], [.5, .3], .04)
pin = lambda: ring([1318.5, 2637], [.05, .025], [.5, .12], .25)
def slide(d): # tiles gliding apart
    x = np.linspace(0, 1, int(d * SR)); return band(noise(d), 240, 1500)[:len(x)] * np.sin(np.pi * x) ** 1.5 * 0.35 * (1 + 0.2 * np.sin(2 * np.pi * 17 * x * d))
def rail(d): # the lamp rolling along its rail
    x = np.linspace(0, 1, int(d * SR)); v = np.sin(np.pi * x) ** 0.8; ph = 2 * np.pi * np.cumsum(70 + 70 * v) / SR
    return v * (0.22 * band(noise(d), 700, 2600)[:len(x)] * (1 + 0.35 * np.sin(ph / 6)) + 0.10 * np.sin(ph) + 0.05 * np.sin(3 * ph))
def hum(d):
    t = T(d); env = np.minimum(1, t / 3) * np.minimum(1, (d - t) / 1.5)
    return env * (0.5 * np.sin(2 * np.pi * 120 * t) + 0.22 * np.sin(2 * np.pi * 240 * t + 1) + 0.1 * np.sin(2 * np.pi * 360 * t) + 0.5 * band(noise(d), 200, 900)[:len(t)])
def fan(d):
    t = T(d); up = 1 - np.exp(-t / 1.1); env = up ** 1.6 * np.minimum(1, (d - t) / 0.8); ph = 2 * np.pi * np.cumsum(96 * up) / SR
    return env * (band(noise(d), 150, 1100)[:len(t)] * (0.6 + 0.25 * np.sin(ph)) * 0.8 + 0.16 * np.sin(ph) + 0.05 * np.sin(2 * ph + 1))
def bubbles(d, rate, deep=False):
    y = np.zeros((int((d + .3) * SR), 2)); t = 0
    while (t := t + rng.exponential(1 / rate)) < d:
        f = rng.uniform(170, 480) if deep else np.exp(rng.uniform(np.log(480), np.log(1900))); k = (22 if deep else 26) / f + 0.006
        u = T(min(.28, k * 6)); b = np.sin(2 * np.pi * f * (u + (0.9 if deep else 1.6) * u * u)) * np.exp(-u / k) * np.minimum(1, u / .002) * rng.uniform(.25, 1) ** 1.6
        i, p = int(t * SR), rng.uniform(.25, .75); b = b[:len(y) - i]; y[i:i + len(b), 0] += b * np.sqrt(1 - p); y[i:i + len(b), 1] += b * np.sqrt(p)
    e = np.minimum(1, np.minimum(np.arange(len(y)) / SR / .6, (len(y) - np.arange(len(y))) / SR / .6)); return y * e[:, None]
def chime(end=False):
    y = np.zeros(int(3.2 * SR))
    for k, f in enumerate([523.25, 783.99, 1046.5] if not end else [392, 523.25, 659.26, 1046.5]):
        i = int(k * .13 * SR); u = T(3.2)[:len(y) - i]; y[i:] += (np.sin(2 * np.pi * f * u) * np.exp(-u / .8) + .22 * np.sin(2 * np.pi * f * 2.76 * u) * np.exp(-u / .12) + .15 * np.sin(2 * np.pi * f * 2 * u) * np.exp(-u / .4)) * np.minimum(1, u / .003) * .4
    return y
MIX = dict(whoosh=.34, snap=.30, clunk=.20, ticks=.17, pin=.075, slide=.34, rail=.36, hum=.035, fan=.20, bubbles=.15, chime=.17) # loudness of each kind
ROOM = np.exp(-T(.55) / .11) * noise(.55); ROOM = low(ROOM, 5200) / np.sqrt((ROOM ** 2).sum())

def effects(sounds, total, voice):
    dry, wet = np.zeros((total, 2)), np.zeros((total, 2))
    def put(y, at, g, pan=0, room=.22):
        if y.ndim == 1: y = np.stack([y * np.sqrt((1 - pan) / 2), y * np.sqrt((1 + pan) / 2)], 1) * 1.414
        i = int(at * SR)
        if i < 0: y, i = y[-i:], 0
        y = y[:max(0, total - i)]; dry[i:i + len(y)] += g * y; wet[i:i + len(y)] += g * room * y
    for s in sounds:
        k, d, g, pan = s['type'], s['d'], MIX[s['type']] * s.get('gain', 1), s.get('pan', 0)
        if k == 'whoosh':
            y = whoosh(d); p = np.linspace(-.5, .5, len(y)) * rng.choice([-1, 1]); put(np.stack([y * np.sqrt((1 - p) / 2), y * np.sqrt((1 + p) / 2)], 1) * 1.414, s['at'] - .2, g)
        elif k == 'ticks':
            for x in np.linspace(0, 1, s['n']): put(tick(), s['at'] + d * (np.arccos(1 - 2 * x) / np.pi), g)
        elif k == 'bubbles': put(bubbles(d, s['rate'], s.get('deep', False)), s['at'], g * (1.5 if s.get('deep') else 1), room=.9 if s.get('deep') else .35)
        elif k == 'chime': put(chime(s.get('end', False)), s['at'], g, room=.6)
        elif k in ('snap', 'clunk', 'pin'): put(globals()[k](), s['at'], g, pan, .35)
        else: put(globals()[k](d), s['at'], g, pan, .1)
    for c in (0, 1): dry[:, c] += fftconvolve(wet[:, c], np.roll(ROOM, c * 37))[:total] * .6
    # Step back while the narrator speaks
    talk = sosfilt(butter(1, 3, fs=SR, output='sos'), (np.abs(voice) > .02).astype(float)); return dry * (1 - .42 * np.clip(talk * 1.6, 0, 1))[:, None]

def encode(name, y, chain, rate):
    out = os.path.join(ROOT, 'public/audio', name); os.makedirs(os.path.dirname(out), exist_ok=True)
    ch = 1 if y.ndim == 1 else 2
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', str(ch), '-i', '-', '-af', chain, '-ar', str(SR), '-c:a', 'libmp3lame', '-b:a', rate, out], input=y.astype(np.float32).tobytes(), check=True)
    print(out, os.path.getsize(out) // 1024, 'KB')

lines = script()['lines']; clips = speak(lines); speech = {}
for l, y in zip(lines, clips): speech.setdefault(l['id'], []).append([l['text'], round(len(y) / SR, 3)])
with open(os.path.join(ROOT, 'src/narration.js'), 'w') as f:
    f.write('// Written by scripts/tour_audio.py: every narrated sentence and how many seconds it takes.\nexport const SPEECH = {\n' + ''.join(f'  {k}: [\n' + ''.join(f'    {json.dumps(x, ensure_ascii=False)},\n' for x in v) + '  ],\n' for k, v in speech.items()) + '};\n')
plan = script(); total = int(np.ceil(plan['duration'] * SR)); voice = np.zeros(total)
for l, y in zip(plan['lines'], clips): i = int(l['at'] * SR); voice[i:i + len(y)] += y
encode('voice.mp3', voice, 'highpass=f=75,acompressor=threshold=-20dB:ratio=2:attack=8:release=120,volume=VOL'.replace('VOL', '8dB') + ',alimiter=limit=0.84:level=false', '64k')
encode('effects.mp3', effects(plan['sounds'], total, voice), 'highpass=f=45,alimiter=limit=0.8:level=false', '96k')
print('length', round(plan['duration'], 1), 's')
