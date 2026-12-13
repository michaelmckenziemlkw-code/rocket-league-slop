"""Rebuild Genesis sound bank. Source list and reproduction steps in docs/AUDIO_ENGINE.md."""
import json
from pathlib import Path
import subprocess
import sys

import numpy as np
from scipy import signal, ndimage

root = Path(__file__).resolve().parents[1] / 'src/audio'
sources = Path(sys.argv[1])
rate = 24000
cycle = 1200  # one engine cycle (720 degrees) at 2400 rpm
samples = []
index = {}


def read(name, start, duration, stereo=False):
    channels = 2 if stereo else 1
    data = subprocess.check_output([
        'ffmpeg', '-v', 'error', '-ss', str(start), '-i', str(sources / (str(name) + '.audio')),
        '-t', str(duration), '-ac', str(channels), '-ar', str(rate), '-f', 'f32le', '-'
    ])
    raw = np.frombuffer(data, dtype='<f4').astype(float)
    return raw.reshape(-1, 2).T if stereo else raw


def filter_band(x, low, high):
    return signal.sosfiltfilt(signal.butter(4, [low, high], btype='bandpass', fs=rate,
                                           output='sos'), x)


def save(name, x, rms=.135):
    # Gentle overload protection on sparse transients. Preserve stereo balance.
    x = x - x.mean(axis=-1, keepdims=True)
    x = .97 * np.tanh(x * rms / (.97 * np.sqrt(np.mean(x ** 2))))
    index[name] = [sum(a.size for a in samples), x.shape[-1], 1 if x.ndim == 1 else 2]
    samples.append(x.flatten())


def join(x, count, coherent=False):
    # Overlap the tail onto the head using a raised cosine.
    a = .5 - .5 * np.cos(np.linspace(0, np.pi, count))
    b = 1 - a
    if not coherent:
        a, b = np.sqrt(a), np.sqrt(b)
    result = x[..., :-count].copy()
    result[..., :count] = a * x[..., :count] + b * x[..., -count:]
    return result


def crank(x, anchors):
    # Heterodyne the third engine order. Correct the guide track with
    # unwrapped residual phase, then resample by crank angle, not time.
    t = np.arange(len(x)) / rate
    f = np.interp(t, *zip(*anchors))
    phase = np.cumsum(f / rate)
    residual = signal.sosfiltfilt(
        signal.butter(3, 17, fs=rate, output='sos'), x * np.exp(-2j * np.pi * phase))
    err = np.unwrap(np.angle(residual)) / (2 * np.pi)
    phase += ndimage.gaussian_filter1d(err, 80)
    if np.min(np.diff(phase)) <= 0:
        raise ValueError('Check firing order track')
    return phase / 6


def engine(name, x, phase, centre, turns, rpm, power, coast=False):
    overlap = max(3, turns // 4)
    start = round(phase[int(centre * rate)] - (turns + overlap) / 2)
    order = start + np.arange((turns + overlap) * cycle) / cycle
    assert phase[0] <= order[0] and phase[-1] >= order[-1], name
    # Suppress the microphone's bass resonance and off-order background.
    y = np.interp(order, phase, x)
    y = join(y, overlap * cycle, True)
    fft = np.fft.rfft(y)
    bins = np.arange(len(fft)) / turns
    hz = bins * rpm / 120
    band = np.exp(-((bins - np.round(bins)) / .17) ** 2)
    fft *= (.30 + .70 * band) * np.interp(hz, [0, 40, 100, 440, 1300, 4800, 8800, 10500],
                                          [0, .1, .6, .9, 2.4, 2, .5, 0])
    # Preserve the recorded variation in each combustion, match the phase
    # of the strongest orders between adjacent load/rpm layers.
    for harmonic in [2, 3, 4, 5, 6, 9, 12, 18, 24]:
        k = harmonic * turns
        fft[k] = abs(fft[k]) * np.exp(1j * (harmonic - 6) * .81)
    fft[6 * turns] *= .44
    y = np.fft.irfft(fft)
    y /= np.std(y)
    # Exhaust pulse harmonics for the dry direct path. The recording
    # retains the actual induction noise, mechanical texture and exhaust rasp.
    theta = np.arange(len(y)) * (2 * np.pi / cycle)
    for h, amp in [(2,.16),(3,.54),(4,.17),(5,.12),(6,.72),(9,.18),(12,.35),(18,.19),(24,.09)]:
        bright = power if h > 6 else 1
        y += amp * bright * np.cos(h * theta + (h - 6) * .81)
    if coast:
        y = filter_periodic(y, rpm, 3800)
    save(name, y)


def filter_periodic(x, rpm, cutoff):
    hz = np.fft.rfftfreq(len(x), 2400 / (rate * rpm))
    return np.fft.irfft(np.fft.rfft(x) / (1 + (hz / cutoff) ** 4))


# CARSMANIA, GT3 (997). Time in seconds relative to the selected take.
pull = read(202256455, 438, 4.04)
track = crank(pull, [(0,175),(.65,177),(.9,194),(1.15,220),(1.4,227),
                     (1.65,239),(2.15,275),(2.65,310),(3.4,360),(4.04,395)])
for name, t, n, rpm, power in [
    ('low', .47, 16, 3000, .55), ('throat', 1.47, 28, 4500, .8),
    ('pull', 2.35, 33, 5700, 1), ('howl', 3.10, 34, 6800, 1.2),
    ('peak', 3.67, 32, 7800, 1.4)]:
    engine(name, pull, track, t, n, rpm, power)
lift = read(202256455, 307.82, .81)
lift_track = crank(lift, [(0,246),(.33,218),(.58,196),(.81,176)])
engine('coast', lift, lift_track, .39, 19, 4200, .28, True)
# Third gear, slightly different exhaust path on the same recording.
top = read(202256455, 442.29, .94)
top_track = crank(top, [(0,325),(.36,334),(.86,353)])
engine('trailing', top, top_track, .47, 34, 6850, .35, True)
# High-order rasp as the 997 passes the microphone. Track the fifth
# harmonic around 1.5 kHz and reject background and the low exhaust note.
passby = read(202256455, 312.42, 1.43)
guide = [(0, 294), (.23, 289), (.48, 310), (.73, 324),
         (.98, 339), (1.23, 358), (1.43, 369)]
order = np.cumsum(np.interp(np.arange(len(passby)) / rate, *zip(*guide)) / (6 * rate))
rasp = filter_band(passby, 900, 8200)
detail = np.interp(2 + np.arange(60 * cycle) / cycle, order, rasp)
save('induction', join(detail, 10 * cycle))
# The 997 with Fi Exhaust has a strong 101 Hz idle partial.
idle = read(202319067, 17, 5.2)
save('idle', join(filter_band(idle, 43, 9900), rate // 2))

for name, source, start, seconds, overlap, low, high, stereo in [
    ('forest', 529897, 7, 17, 2, 190, 10700, True),
    ('rain', 451151, 2, 11, 1, 130, 10800, True),
    ('paddock', 693499, 1, 18, 2, 70, 2600, False),
    ('rolling', 591079, .4, 4.4, .55, 55, 8900, False),
    ('rubber', 71740, 3.35, 2.1, .47, 620, 7400, False),
]:
    a = filter_band(read(source, start, seconds, stereo), low, high)
    save(name, join(a, int(rate * overlap)), .095)
for i, t in enumerate([11.95, 31.95]):
    a = filter_band(read(117558, t, .29), 92, 9400)
    a *= signal.windows.tukey(len(a), .18)
    save('shift' + str(i), a, .115)

pcm = np.round(np.concatenate(samples) * 32767).astype('<i2')
subprocess.run(['ffmpeg','-y','-v','error','-f','s16le','-ar',str(rate),'-ac','1',
                '-i','-','-compression_level','10',str(root / 'bank.flac')],
               input=pcm.tobytes(), check=True)
(root / 'bank.json').write_text(json.dumps(index, indent=2) + '\n')
