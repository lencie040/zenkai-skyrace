#!/usr/bin/env python3
"""リズムモードの曲データを作る。
使い方: python3 tools/songs.py 音声のフォルダ
フォルダに「曲ID.wav」(44.1kHz) を置いて実行すると、assets/song/曲ID.flac と js/songdata.js ができる。
拍の位置をそろえ、16分音符ごとに 音の立ち上がり(o)・低音の立ち上がり(l)・音量(v)・音の高さ(p) を 0〜35 で書き出す。"""
import sys, os, wave, json, subprocess
import numpy as np
from concurrent.futures import ProcessPoolExecutor
# ID: BPM, 1小節の拍数
SONGS = {'0016': (117.5, 4), '0017': (140, 4), '0018': (155, 4), '0019': (175.5, 1.5), '0020': (119.7, 4), '0021': (160, 7), '0022': (212, 4), '0027': (155, 3.5), '0028': (140, 4), '0068': (158, 4)}
SR, HOP = 44100, 220
D = '0123456789abcdefghijklmnopqrstuvwxyz'
enc = lambda a: ''.join(D[int(round(min(1, max(0, x)) * 35))] for x in a)

def one(a):
    src, i = a; bpm, m = SONGS[i]; w = wave.open(f'{src}/{i}.wav'); ch = w.getnchannels(); x = np.frombuffer(w.readframes(-1), '<i2').reshape(-1, ch).mean(1) / 32768
    n = 2048; win = np.hanning(n); p = np.pad(x, (n // 2, n)); K = len(x) // HOP
    X = np.array([np.abs(np.fft.rfft(p[k * HOP:k * HOP + n] * win)) for k in range(K)]); fr = np.fft.rfftfreq(n, 1 / SR)
    LX = np.log1p(20 * X); d = np.maximum(0, np.diff(LX, axis=0, prepend=LX[:1] * 0)); on = d.sum(1); lo = d[:, (fr > 25) & (fr < 220)].sum(1)
    # 拍の頭を 1ms きざみで合わせる（短い窓の音量の伸びを使う）
    e = np.sqrt(np.convolve(x ** 2, np.ones(256) / 256, 'same')[::44]); de = np.maximum(0, np.diff(np.log(e + 1e-3), prepend=np.log(1e-3))); beat = 60 / bpm; q = beat / 4; best = (-1, 0)
    ms = np.arange(len(de)) * 44 / SR
    for ph in np.arange(-.02, beat, .001):
        k = np.round((np.arange(ph, len(x) / SR - .05, beat / 2)) * SR / 44).astype(int); k = k[(k >= 2) & (k < len(de) - 8)]; s = sum(de[k + j] for j in range(0, 8)).sum()
        if s > best[0]: best = (s, ph)
    t0 = best[1]
    if t0 > beat * .75: t0 -= beat
    if beat * .4 < t0 < beat * .6: t0 -= beat / 2
    e2 = np.sqrt(np.convolve(x ** 2, np.ones(HOP * 4) / (HOP * 4), 'same')[::HOP])[:K]; end = np.where(e2 > e2.max() * .03)[0][-1] * HOP / SR
    N = int((end - t0) / q) + 1; g = lambda f, k, a, b: f[max(0, int((t0 + k * q + a) * SR / HOP)):max(1, int((t0 + k * q + b) * SR / HOP) + 1)]
    o = np.array([g(on, k, -.02, q * .45).max(initial=0) for k in range(N)]); l = np.array([g(lo, k, -.02, q * .45).max(initial=0) for k in range(N)]); v = np.array([g(e2, k, 0, q).mean() if len(g(e2, k, 0, q)) else 0 for k in range(N)])
    b = (fr > 150) & (fr < 3500); lf = np.log2(fr[b]); pc = []
    for k in range(N):
        s = g(X, k, q * .2, q * 1.1); s = s.mean(0)[b] ** 2 if len(s) else np.zeros(b.sum()); pc.append((s * lf).sum() / s.sum() if s.sum() > 1e-6 else np.nan)
    pc = np.array(pc); pc = np.where(np.isnan(pc), np.nanmedian(pc), pc); a1, a2 = np.percentile(pc, 5), np.percentile(pc, 95)
    nz = lambda a: a / (np.percentile(a, 97) or 1); rms = np.sqrt((x[:int(end * SR)] ** 2).mean()); gain = min(.17 / rms, 1.1 / np.abs(x).max())
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', f'{src}/{i}.wav', '-t', f'{min(len(x) / SR, end + .6):.3f}', '-map_metadata', '-1', '-sample_fmt', 's16', '-compression_level', '12', f'assets/song/{i}.flac'], check=True)
    return i, {'bpm': bpm, 'm': m, 't0': round(float(t0), 3), 'end': round(float(end), 2), 'g': round(float(gain), 2), 'o': enc(nz(o)), 'l': enc(nz(l)), 'v': enc(nz(v)), 'p': enc((pc - a1) / (a2 - a1 or 1))}

if __name__ == '__main__':
    os.makedirs('assets/song', exist_ok=True)
    with ProcessPoolExecutor(5) as ex: R = dict(ex.map(one, [(sys.argv[1], i) for i in SONGS if os.path.exists(f'{sys.argv[1]}/{i}.wav')]))
    open('js/songdata.js', 'w').write('// tools/songs.py が曲から自動で作ったデータ（手で直さない）\nexport const DATA = {\n' + ''.join(f"  '{k}': {json.dumps(v)},\n" for k, v in R.items()) + '};\n')
    for k, v in R.items(): print(k, v['bpm'], 't0', v['t0'], 'end', v['end'], 'gain', v['g'], 'slots', len(v['o'])); print('  o', v['o'][:96]); print('  v', v['v'][:96])
