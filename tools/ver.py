#!/usr/bin/env python3
"""版番号を付ける：python3 tools/ver.py 1.3.1
プログラムとCSSを「?v=版番号」付きのURLで読むようにして、前の版がブラウザに残っていても必ず新しい版が使われるようにする。
公開する前に毎回、新しい番号で実行する。"""
import json, pathlib, re, sys
v = sys.argv[1]
assert re.fullmatch(r'\d+(\.\d+)+', v), '版番号は 1.3.1 のように書く'
root = pathlib.Path(__file__).resolve().parent.parent
# プログラムどうしの import にも版番号を付ける（importmap は iPadOS 16.3 以前で使えず、起動しなくなるので使わない）
for p in sorted(root.glob('js/*.js')):
    t = p.read_text('utf8')
    u = re.sub(r"(\bfrom ')(?:three|(\.\.?/[\w./-]+?\.m?js))(?:\?v=[\d.]+)?'", lambda m: f"{m[1]}{m[2] or '../lib/three.module.min.js'}?v={v}'", t)
    if u != t: p.write_text(u, 'utf8')
f = root / 'index.html'; s = f.read_text('utf8')
for pat, new in [
    (r'href="css/style\.css[^"]*"', f'href="css/style.css?v={v}"'),
    (r'src="js/main\.js[^"]*"', f'src="js/main.js?v={v}"'),
    (r"window\.VER='[^']*'", f"window.VER='{v}'"),
]:
    s, n = re.subn(pat, lambda m: new, s, flags=re.S); assert n == 1, (pat, n)
f.write_text(s, 'utf8'); (root / 'version.json').write_text(json.dumps({'v': v}) + '\n', 'utf8'); print('Ver.' + v)
