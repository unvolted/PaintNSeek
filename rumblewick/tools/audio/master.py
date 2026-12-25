"""Turns raw recordings into the files the game ships.

  python3 tools/audio/master.py            reads audio-raw/*.wav (or .mp3), writes public/audio/*.mp3

Raw names: <sound>_1.wav, <sound>_2.wav ... for effects, music_<track>.wav for music. The source may be the built-in
synthesizer (synth.py) or generated audio. Effects are trimmed and levelled. Loops get a crossfaded seam and 0.1 s of
repeated material on both sides, so that codec padding never lands inside the loop (see src/audio/audio.ts)."""
import json, os, subprocess, sys
from concurrent.futures import ThreadPoolExecutor
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.join(HERE, '..', '..'); RAW = os.path.join(ROOT, 'audio-raw'); OUT = os.path.join(ROOT, 'public', 'audio')
SR = 44100; PAD = 0.1
DATA = json.load(open(os.path.join(ROOT, 'src', 'data', 'audio.json')))

def read(path, ch): return np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-f', 'f32le', '-ac', str(ch), '-ar', str(SR), '-'], stdout=subprocess.PIPE, check=True).stdout, np.float32).reshape(-1, ch).copy()
def write(path, x, rate): subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ac', str(x.shape[1]), '-ar', str(SR), '-i', '-', '-c:a', 'libmp3lame', '-b:a', rate, path], input=x.astype(np.float32).tobytes(), check=True)
def find(name): return next((p for e in ('wav', 'mp3') if os.path.exists(p := os.path.join(RAW, f'{name}.{e}'))), None)
def level(x, rms, peak=.89):
    e = np.sqrt(np.mean(np.square(x[np.abs(x).max(1) > .01])) + 1e-12); x = x * (rms / e); return np.tanh(x / peak) * peak if np.abs(x).max() > peak else x
def loop(x, seam=.4, exact=False):
    """Fades the end into the beginning, then repeats a little on both sides. Exact loops keep their length."""
    n = int(seam * SR)
    if not exact: k = np.linspace(0, 1, n)[:, None]; x[:n] = x[:n] * np.sqrt(k) + x[-n:] * np.sqrt(1 - k); x = x[:-n]
    p = int(PAD * SR); return np.concatenate([x[-p:], x, x[:2 * p]]), len(x) / SR
def one(job):
    name, kind, d = job; src = find(name)
    if not src: return name, None
    if kind == 'fx':
        x = read(src, 1); on = np.nonzero(np.abs(x[:, 0]) > .008)[0]
        if len(on): x = x[max(0, on[0] - 60):on[-1] + 1]
        x = x[:int((d['seconds'] + .4) * SR)]; f = min(len(x), int(.03 * SR)); x[-f:] *= np.linspace(1, 0, f)[:, None]; write(os.path.join(OUT, name + '.mp3'), level(x, .16), '80k'); return name, len(x) / SR
    x, n = loop(read(src, 1 if kind == 'loop' else 2), .3, os.path.exists(src + '.exact')); write(os.path.join(OUT, name + '.mp3'), level(x, .12), '80k' if kind == 'loop' else '128k'); return name, n
def main():
    os.makedirs(OUT, exist_ok=True)
    jobs = [(f'{n}_{i + 1}', 'loop' if d.get('loop') else 'fx', d) for n, d in DATA['sfx'].items() for i in range(d['variants'])] + [(f'music_{n}', 'music', d) for n, d in DATA['music'].items()]
    with ThreadPoolExecutor(4) as ex: done = dict(ex.map(one, jobs))
    missing = [n for n, v in done.items() if v is None]
    json.dump({n: round(v, 4) for (n, k, _), v in zip(jobs, done.values()) if k != 'fx' and v}, open(os.path.join(ROOT, 'src', 'audio', 'loops.json'), 'w'), indent=1)
    print(len(done) - len(missing), 'files written', 'missing: ' + ' '.join(missing) if missing else ''); sys.exit(bool(missing))
if __name__ == '__main__': main()
