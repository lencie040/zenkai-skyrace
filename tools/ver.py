#!/usr/bin/env python3
"""版番号を付ける：python3 tools/ver.py 1.3.1
プログラムとCSSを「?v=版番号」付きのURLで読むようにして、前の版がブラウザに残っていても必ず新しい版が使われるようにする。
公開する前に毎回、新しい番号で実行する。"""
import json, pathlib, re, sys
v = sys.argv[1]
assert re.fullmatch(r'\d+(\.\d+)+', v), '版番号は 1.3.1 のように書く'
root = pathlib.Path(__file__).resolve().parent.parent
mods = {'three': f'./lib/three.module.min.js?v={v}'}
mods.update({f'./{p.relative_to(root)}': f'./{p.relative_to(root)}?v={v}' for p in sorted(root.glob('js/*.js')) + [root / 'lib/meshopt_decoder.module.js']})
f = root / 'index.html'; s = f.read_text('utf8')
for pat, new in [
    (r'<script type="importmap">.*?</script>', '<script type="importmap">' + json.dumps({'imports': mods}, separators=(',', ':')) + '</script>'),
    (r'href="css/style\.css[^"]*"', f'href="css/style.css?v={v}"'),
    (r'src="js/main\.js[^"]*"', f'src="js/main.js?v={v}"'),
    (r"window\.VER='[^']*'", f"window.VER='{v}'"),
]:
    s, n = re.subn(pat, lambda m: new, s, flags=re.S); assert n == 1, (pat, n)
f.write_text(s, 'utf8'); (root / 'version.json').write_text(json.dumps({'v': v}) + '\n', 'utf8'); print('Ver.' + v)
