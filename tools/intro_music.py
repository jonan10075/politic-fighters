"""Música de portada de Politic Fighters, compuesta y sintetizada por código.

Estilo: tema de presentación de recreativa de lucha de los 90, rock de sintetizador cañero a 155 bpm.
Lleva acordes de quinta de guitarra distorsionada, riff de cuerdas apagadas con la palma, bajo que empuja,
batería contundente, golpes de metales y una melodía heroica.
Va en mi menor natural. No usa la cadencia andaluza ni la menor armónica, para que no suene a flamenco ni a RPG.

Uso: python intro_music.py salida.mp3
Estructura: 2 compases de entrada (golpes) que suenan una vez + 22 compases en bucle.
"""
import json
import subprocess
import sys
import wave
from pathlib import Path

import numpy as np
from scipy.signal import butter, fftconvolve, sosfilt

SR = 44100
BPM = 155
STEP = 60 / BPM / 4            # semicorchea
BAR = 16 * STEP
INTRO_BARS, TOTAL_BARS = 2, 24
rng = np.random.default_rng(1990)


def hz(m):
    return 440.0 * 2 ** ((m - 69) / 12)


NOTE = {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11}


def m_(n):
    name, o = n[:-1], int(n[-1])
    return 12 * (o + 1) + NOTE[name[0]] + (1 if '#' in name else -1 if 'b' in name else 0)


def lp(x, fc, order=2):
    return sosfilt(butter(order, min(fc, SR * 0.45), 'low', fs=SR, output='sos'), x).astype(np.float32)


def hp(x, fc, order=2):
    return sosfilt(butter(order, fc, 'high', fs=SR, output='sos'), x).astype(np.float32)


def bp(x, lo, hi):
    return sosfilt(butter(2, [lo, hi], 'band', fs=SR, output='sos'), x).astype(np.float32)


def env(n, a=0.003, d=0.1, s=0.7, r=0.05, rel=True):
    a_, d_, r_ = max(1, int(a * SR)), max(1, int(d * SR)), int(r * SR) if rel else 0
    e = np.full(n + r_, s, np.float32)
    e[:a_] = np.linspace(0, 1, a_)[:n + r_]
    e[a_:a_ + d_] = np.linspace(1, s, d_)[:max(0, len(e) - a_)][:len(e[a_:a_ + d_])]
    if r_:
        e[n:] = np.linspace(e[n - 1], 0, r_)
    return e


def saw(f, n, phase=0.0):
    """Diente de sierra con menos aliasing (suma de armónicos limitada a la banda)."""
    t = np.arange(n) / SR
    if np.isscalar(f):
        ph = phase + f * t
        k = int(min(60, (SR / 2) // max(f, 20)))
        out = np.zeros(n, np.float32)
        for h in range(1, k + 1):
            out += np.sin(2 * np.pi * h * ph) / h
        return (out * 2 / np.pi).astype(np.float32)
    ph = phase + np.cumsum(f) / SR
    return (2 * (ph % 1.0) - 1).astype(np.float32)


def supersaw(f, n, voices=5, spread=0.012):
    out = np.zeros(n, np.float32)
    for v in range(voices):
        det = 1 + spread * ((v / (voices - 1)) * 2 - 1) if voices > 1 else 1
        out += saw(f * det, n, rng.random())
    return out / voices


# ---------------- batería ----------------
def kick():
    n = int(0.42 * SR); t = np.arange(n) / SR
    f = 48 + 140 * np.exp(-t * 32)
    body = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 7.5)
    click = hp(rng.uniform(-1, 1, n).astype(np.float32), 2500) * np.exp(-t * 300) * 0.5
    return np.tanh((body + click) * 1.6).astype(np.float32)


def snare():
    n = int(0.32 * SR); t = np.arange(n) / SR
    noise = bp(rng.uniform(-1, 1, n).astype(np.float32), 900, 9000) * np.exp(-t * 13)
    tone = (np.sin(2 * np.pi * 190 * t) + 0.5 * np.sin(2 * np.pi * 330 * t)) * np.exp(-t * 28)
    return np.tanh((noise * 1.4 + tone * 0.9) * 1.3).astype(np.float32)


def hat(open_=False):
    n = int((0.32 if open_ else 0.06) * SR); t = np.arange(n) / SR
    noise = hp(rng.uniform(-1, 1, n).astype(np.float32), 7000, 4)
    return (noise * np.exp(-t * (9 if open_ else 65))).astype(np.float32)


def crash():
    n = int(2.2 * SR); t = np.arange(n) / SR
    noise = hp(rng.uniform(-1, 1, n).astype(np.float32), 3500, 2)
    return (noise * np.exp(-t * 2.2) * (1 - np.exp(-t * 400))).astype(np.float32)


def tom(f0):
    n = int(0.45 * SR); t = np.arange(n) / SR
    f = f0 * (1 + 0.6 * np.exp(-t * 25))
    return np.tanh(np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 8) * 1.5).astype(np.float32)


DR = {'k': kick(), 's': snare(), 'h': hat(), 'o': hat(True), 'c': crash(),
      't1': tom(150), 't2': tom(115), 't3': tom(85)}
DR_GAIN = {'k': 0.7, 's': 0.62, 'h': 0.16, 'o': 0.18, 'c': 0.26, 't1': 0.55, 't2': 0.55, 't3': 0.6}
DR_PAN = {'k': 0, 's': 0.03, 'h': 0.35, 'o': 0.35, 'c': -0.3, 't1': 0.3, 't2': 0, 't3': -0.3}
DR_VERB = {'s': 0.35, 't1': 0.25, 't2': 0.25, 't3': 0.25, 'c': 0.15}


# ---------------- mesa de mezclas ----------------
N = int((TOTAL_BARS * BAR + 4) * SR)
dry = np.zeros((N, 2), np.float32)
verb = np.zeros((N, 2), np.float32)


def put(sig, t, gain, pan=0.0, send=0.0):
    i = int(round(t * SR))
    if i >= N:
        return
    seg = sig[:N - i] * gain
    L, R = np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4)
    dry[i:i + len(seg), 0] += seg * L; dry[i:i + len(seg), 1] += seg * R
    if send:
        verb[i:i + len(seg), 0] += seg * L * send; verb[i:i + len(seg), 1] += seg * R * send


def T(bar, step=0.0):
    return bar * BAR + step * STEP


def drums(bar, pat, gain=1.0):
    for k, steps in pat.items():
        for st in steps:
            put(DR[k], T(bar, st), DR_GAIN[k] * gain, DR_PAN[k], DR_VERB.get(k, 0))


# ---------------- instrumentos ----------------
def guitar(root, t, steps, mute, gain=1.0):
    """Acorde de quinta distorsionado (raíz, quinta, octava), grabado dos veces y abierto en estéreo."""
    dur = steps * STEP * (0.55 if mute else 0.92)
    n = int(dur * SR)
    for pan in (-0.75, 0.75):
        x = np.zeros(n, np.float32)
        for iv, g in ((0, 1.0), (7, 0.8), (12, 0.55)):
            x += supersaw(hz(root + iv), n, 3, 0.006) * g
        x = hp(x, 80)
        x = np.tanh(x * 9) * 0.6
        x = lp(x, 1500 if mute else 3800, 2)
        x = lp(x, 6000, 1)
        e = env(n, 0.002, 0.07 if mute else 0.25, 0.15 if mute else 0.75, 0.03 if mute else 0.06)
        put(np.pad(x, (0, len(e) - n)) * e, t + (0.004 if pan > 0 else 0), 0.42 * gain, pan, 0.06)


def bass(root, t, steps, gain=1.0):
    n = int(steps * STEP * 0.85 * SR)
    f = hz(root)
    x = saw(f, n) * 0.7 + np.sign(np.sin(2 * np.pi * f * np.arange(n) / SR)) * 0.25
    x = np.tanh(lp(x, 900) * 2.5) + np.sin(2 * np.pi * f * np.arange(n) / SR) * 0.25
    e = env(n, 0.002, 0.08, 0.7, 0.02)
    put(np.pad(x, (0, len(e) - n)) * e, t, 0.13 * gain, 0.0)


def brass(notes, t, steps=2, gain=1.0):
    """Golpe de metales sintéticos: ataque rápido y el filtro se abre y se cierra (el típico 'pa-PAM')."""
    n = int(steps * STEP * 1.2 * SR)
    x = np.zeros(n, np.float32)
    for m in notes:
        x += supersaw(hz(m), n, 5, 0.01)
    x /= len(notes)
    tt = np.arange(n) / SR
    bright = lp(x, 5500) * np.exp(-tt * 9) + lp(x, 1400) * (1 - np.exp(-tt * 9))
    e = env(n, 0.006, 0.25, 0.35, 0.12)
    put(np.pad(bright, (0, len(e) - n)) * e, t, 0.42 * gain, 0.0, 0.35)


def lead(phrase, bar0, gain=1.0):
    """Melodía heroica: supersierra con algo de saturación, ligado de entrada y vibrato."""
    pos = 0.0
    prev = None
    for note, ln in phrase:
        if note:
            m = m_(note)
            n = int(ln * STEP * 0.96 * SR)
            tt = np.arange(n) / SR
            start = hz(prev) if prev and abs(prev - m) <= 5 else hz(m - 1)
            f = hz(m) + (start - hz(m)) * np.exp(-tt * 60)         # entra deslizando
            vib = np.where(tt > 0.18, 0.006 * np.sin(2 * np.pi * 6 * tt) * np.minimum(1, (tt - 0.18) * 4), 0)
            f = f * (1 + vib)
            x = np.zeros(n, np.float32)
            for v, d in enumerate((-0.008, -0.003, 0, 0.003, 0.008)):
                x += saw(f * (1 + d), n, rng.random())
            x = np.tanh(x / 5 * 3.2)
            x = lp(hp(x, 250), 5200)
            e = env(n, 0.005, 0.15, 0.85, 0.06)
            sig = np.pad(x, (0, len(e) - n)) * e
            t = T(bar0, pos)
            put(sig, t, 0.32 * gain, 0.0, 0.28)
            put(sig, t + 3 * STEP, 0.07 * gain, -0.5)            # eco
            put(sig, t + 6 * STEP, 0.035 * gain, 0.5)
            prev = m
        pos += ln


def riser(t0, t1):
    n = int((t1 - t0) * SR)
    x = rng.uniform(-1, 1, n).astype(np.float32)
    out = np.zeros(n, np.float32)
    chunks = 24
    for c in range(chunks):
        a, b = c * n // chunks, (c + 1) * n // chunks
        fc = 400 * (12000 / 400) ** (c / chunks)
        out[a:b] = bp(x, fc * 0.7, min(fc * 1.4, 20000))[a:b]
    put(out * np.linspace(0, 1, n) ** 2, t0, 0.35, 0.0, 0.2)


# ---------------- la canción ----------------
E2, G2, A2, Bb2, B2, C3, D3 = m_('E2'), m_('G2'), m_('A2'), m_('Bb2'), m_('B2'), m_('C3'), m_('D3')
ROOT = {'E': E2, 'C': C3, 'D': D3, 'G': G2, 'A': A2, 'B': B2}


def hit(bar, step, ch, big=True):
    r = ROOT[ch]
    guitar(r, T(bar, step), 3, False, 1.1)
    brass([r + 12, r + 19, r + 24], T(bar, step), 3, 1.1)
    bass(r - 12, T(bar, step), 3, 1.2)
    drums(bar, {'k': [step], 'c': [step] if big else []})


# Entrada (compases 0-1): golpes «¡PAM, PAM, PAM!» y redoble con toms
for st in (0, 3, 6):
    hit(0, st, 'E')
hit(0, 10, 'D'); hit(0, 12, 'C', False)
for st in (0, 3, 6):
    hit(1, st, 'D')
drums(1, {'t1': [8, 9], 't2': [10, 11], 't3': [12, 13], 's': [14, 15], 'k': [8, 10, 12, 14]})
riser(T(1, 4), T(2))

# Riff (compases 2-9): cuerdas apagadas con la palma y acentos abiertos
RIFF_E = [(0, 0, 1, 1), (1, 0, 1, 1), (2, 0, 1, 1), (3, 3, 1, 0), (4, 0, 1, 1), (5, 0, 1, 1), (6, 5, 2, 0),
          (8, 0, 1, 1), (9, 0, 1, 1), (10, 7, 1, 0), (11, 5, 1, 0), (12, 3, 1, 0), (13, 0, 1, 1), (14, 0, 1, 1), (15, 0, 1, 1)]
RIFF_CH = [(0, 0, 3, 0), (3, 0, 1, 1), (4, 0, 1, 1), (5, 0, 1, 1), (6, 0, 2, 0), (8, 0, 1, 1), (9, 0, 1, 1),
           (10, 0, 1, 1), (11, 0, 1, 1), (12, 0, 4, 0)]


def riff_bar(bar, ch, stabs=False):
    r = ROOT[ch]
    pat = RIFF_E if ch == 'E' else RIFF_CH
    for st, iv, ln, mute in pat:
        guitar(r + iv, T(bar, st), ln, bool(mute))
    for st in range(0, 16, 2):
        bass(r - 12, T(bar, st), 2, 1.0 if st % 4 == 0 else 0.8)
    if stabs and ch != 'E':
        brass([r + 12, r + 19, r + 24], T(bar, 0), 3, 0.8)
        brass([r + 12, r + 19, r + 24], T(bar, 6), 2, 0.7)


GROOVE_A = {'k': [0, 3, 8, 10], 's': [4, 12], 'h': [0, 2, 4, 6, 8, 10, 12], 'o': [14]}
for i, ch in enumerate(['E', 'E', 'C', 'D', 'E', 'E', 'C', 'D']):
    riff_bar(2 + i, ch, stabs=i >= 4)
    drums(2 + i, GROOVE_A)
drums(2, {'c': [0]}); drums(6, {'c': [0]})
drums(9, {'s': [13, 14, 15]})

# Tema (compases 10-17): la melodía heroica
THEME_CH = ['E', 'C', 'G', 'D', 'E', 'C', 'D', 'E']
THEME = [
    [('E5', 3), ('E5', 1), ('G5', 2), ('B5', 2), ('E6', 6), ('D6', 2)],
    [('C6', 4), ('B5', 2), ('G5', 2), ('E5', 6), ('G5', 2)],
    [('D6', 3), ('D6', 1), ('B5', 2), ('G5', 2), ('D6', 4), ('E6', 2), ('D6', 2)],
    [('F#5', 6), ('A5', 2), ('D6', 8)],
    [('E5', 3), ('E5', 1), ('G5', 2), ('B5', 2), ('E6', 4), ('G6', 4)],
    [('G6', 4), ('F#6', 2), ('E6', 2), ('C6', 4), ('E6', 4)],
    [('F#6', 4), ('E6', 2), ('D6', 2), ('A5', 4), ('D6', 4)],
    [('E6', 8), ('D6', 2), ('B5', 2), ('G5', 2), ('B5', 2)],
]
GROOVE_B = {'k': [0, 7, 8, 10], 's': [4, 12], 'h': list(range(16))}
for i, ch in enumerate(THEME_CH):
    b, r = 10 + i, ROOT[ch]
    guitar(r, T(b, 0), 2, False)
    for st in range(2, 16):
        guitar(r, T(b, st), 1, True, 0.75)
    for st in range(0, 16, 2):
        bass(r - 12 + (12 if st % 4 == 2 else 0), T(b, st), 2)
    drums(b, GROOVE_B)
    if i % 2 == 1:
        brass([r + 12, r + 19, r + 24], T(b, 14), 2, 0.75)
drums(10, {'c': [0]}); drums(14, {'c': [0]})
lead([n for bar in THEME for n in bar], 10)

# Puente (compases 18-21): doble bombo, sube la tensión
BRIDGE_CH = ['C', 'D', 'E', 'E']
BRIDGE = [
    [('G5', 2), ('C6', 2), ('E6', 4), ('D6', 2), ('C6', 2), ('B5', 4)],
    [('A5', 2), ('D6', 2), ('F#6', 4), ('E6', 2), ('D6', 2), ('A5', 4)],
    [('B5', 2), ('E6', 2), ('G6', 4), ('F#6', 2), ('E6', 2), ('D6', 2), ('B5', 2)],
    [('E6', 16)],
]
for i, ch in enumerate(BRIDGE_CH):
    b, r = 18 + i, ROOT[ch]
    for st in (0, 3, 6):
        guitar(r, T(b, st), 3 if st < 6 else 2, False)
        brass([r + 12, r + 19, r + 24], T(b, st), 2, 0.7)
    for st in range(8, 16):
        guitar(r, T(b, st), 1, True, 0.8)
    for st in range(0, 16, 2):
        bass(r - 12, T(b, st), 2)
    drums(b, {'k': list(range(0, 16, 2)) + [3, 7, 11, 15], 's': [4, 12], 'h': [0, 2, 4, 6, 8, 10, 12, 14], 'c': [0]})
lead([n for bar in BRIDGE for n in bar], 18, 1.05)

# Corte (compases 22-23): golpes secos y redoble para volver al riff
for st in (0, 3, 6):
    hit(22, st, 'E')
hit(22, 10, 'C'); hit(22, 12, 'D')
for st in (0, 3, 6):
    hit(23, st, 'E', st == 0)
drums(23, {'t1': [8, 9], 't2': [10, 11], 't3': [12, 13], 's': [14, 15], 'k': [8, 10, 12, 14]})
riser(T(23, 6), T(24))

# ---------------- reverb, bucle y master ----------------
ir_n = int(1.6 * SR)
tir = np.arange(ir_n) / SR
irs = [lp(rng.uniform(-1, 1, ir_n).astype(np.float32), 6000) * np.exp(-tir * 3.5) for _ in range(2)]
wet = np.stack([fftconvolve(verb[:, c], irs[c])[:N] for c in range(2)], axis=1) * 0.18
mix = dry + wet

loop_start = int(round(T(INTRO_BARS) * SR))
loop_end = int(round(T(TOTAL_BARS) * SR))
tail = mix[loop_end:]
mix = mix[:loop_end].copy()
mix[loop_start:loop_start + len(tail)] += tail[:loop_end - loop_start]  # la cola del final entra en el inicio del bucle

mix = np.stack([hp(mix[:, c], 30, 2) for c in range(2)], axis=1)
# master: volumen parecido al resto de pistas del juego (unos -14 dB RMS) y limitador suave de picos
mix *= 10 ** (-14.5 / 20) / np.sqrt((mix ** 2).mean())
a = np.abs(mix)
mix = np.where(a > 0.7, np.sign(mix) * (0.7 + 0.25 * np.tanh((a - 0.7) / 0.25)), mix).astype(np.float32)

out = Path(sys.argv[1] if len(sys.argv) > 1 else 'portada.mp3')
wav = out.with_suffix('.wav')
with wave.open(str(wav), 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes((mix * 32767).astype(np.int16).tobytes())
subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', str(wav), '-codec:a', 'libmp3lame', '-b:a', '160k', str(out)], check=True)
meta = {'loopStart': loop_start / SR, 'len': loop_end / SR}
out.with_suffix('.json').write_text(json.dumps(meta), encoding='utf-8')
rms = float(np.sqrt((mix ** 2).mean()))
print(f'{out.name}: {loop_end / SR:.2f} s (bucle desde {loop_start / SR:.3f} s), RMS {20 * np.log10(rms):.1f} dBFS')
print('wav de revisión:', wav)
