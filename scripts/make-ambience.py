"""Writes the three room loops in public/assets/audio. Every loop is built from
whole cycles, so it repeats without a click. Needs numpy and soundfile: python scripts/make-ambience.py"""
import os
import numpy as np
import soundfile as sf

OUT = os.path.join(os.path.dirname(__file__), '..', 'public', 'assets', 'audio')
rng = np.random.default_rng(7)

def air(rate, secs, lo, hi, slope):
    n = rate * secs
    f = np.fft.rfftfreq(n, 1 / rate)
    a = np.where((f > lo) & (f < hi), np.maximum(f, 1) ** -slope, 0)
    x = np.fft.irfft(a * np.exp(2j * np.pi * rng.random(len(f))), n)
    return x / np.abs(x).max()

def tone(rate, secs, parts):
    t = np.arange(rate * secs) / rate
    return sum(a * np.sin(2 * np.pi * f * t) for f, a in parts)

def ring(x, rate, at, freq, decay, gain, fall=0.0):
    t = np.arange(int(rate * decay * 6)) / rate
    s = gain * np.exp(-t / decay) * np.sin(2 * np.pi * (freq * t + fall * t * t))
    np.add.at(x, (int(at * rate) + np.arange(len(s))) % len(x), s)

def save(name, x, rate, peak):
    x = (x / np.abs(x).max() * peak * 32767).astype('<i2')
    sf.write(os.path.join(OUT, name), x, rate, subtype='PCM_16', compression_level=1.0)

os.makedirs(OUT, exist_ok=True)
# Night air in a brick room
save('room.flac', air(11025, 10, 35, 1400, 1.15), 11025, .6)
# Mains hum of an old bulb
save('lamp.flac', tone(11025, 2, [(100, 1), (200, .45), (300, .22), (500, .12), (1200, .03)]) + air(11025, 2, 900, 3000, .4) * .05, 11025, .5)
# Tiled room: extractor, a slow drip with echoes, the chain taking weight
R = 16000
x = air(R, 12, 40, 700, 1.3) * .5 + tone(R, 12, [(50, .12), (150, .05)])
for at in (1.1, 4.6, 8.3, 10.4):
    f = rng.uniform(900, 1400)
    for k, d in enumerate((0, .11, .19, .31, .46)):
        ring(x, R, at + d, f, .035, .55 * .55 ** k, 2600)
for at, f in ((3.0, 240), (3.25, 262), (9.2, 228)):
    ring(x, R, at, f, .16, .13); ring(x, R, at, f * 2.76, .1, .07)
save('next-room.flac', x, R, .7)
