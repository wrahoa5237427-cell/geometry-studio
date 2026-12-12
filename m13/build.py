#!/usr/bin/env python3
"""Dựng bản giao từ m13/src + m13/static. Dùng: python3 -I m13/build.py"""
import os, shutil, hashlib, sys, re
R = os.path.dirname(os.path.abspath(__file__))
SRC, ST, OUT = f'{R}/src', f'{R}/static', os.path.normpath(f'{R}/../build/geometry-studio-dist')
shutil.rmtree(OUT, ignore_errors=True)
shutil.copytree(ST, OUT, ignore=shutil.ignore_patterns('*.bak*'))  # bản sao lưu *.bak-rNN không bao giờ vào bản giao
A = f'{OUT}/assets'
os.makedirs(A, exist_ok=True)
def put(name, ext):
    s = open(f'{SRC}/{name}.{ext}', encoding='utf8').read()
    h = hashlib.sha1(s.encode('utf8')).hexdigest()[:10]
    fn = f'{name}.{h}.{ext}'
    open(f'{A}/{fn}', 'w', encoding='utf8').write(s)
    return fn
def put_engine():
    parts = []
    for n in ENG_JS:
        t = open(f'{SRC}/engine/{n}', encoding='utf8').read().rstrip()
        parts.append('/* ===== ' + n + ' ===== */\n' + t + '\n')
    js = '/* Geometry Studio — ENGINE "Thế hình đẹp" (gộp: ' + ', '.join(ENG_JS) + ') */\n' + ';\n'.join(parts)
    css = open(f'{SRC}/engine/gs_engine.css', encoding='utf8').read()
    out = []
    for body, ext in ((js, 'js'), (css, 'css')):
        h = hashlib.sha1(body.encode('utf8')).hexdigest()[:10]
        fn = f'gs-engine.{h}.{ext}'
        open(f'{A}/{fn}', 'w', encoding='utf8').write(body)
        out.append(fn)
    return out
ENG_JS = ['place_labels.js', 'pose_opt.js', 'gs_metrics.js', 'gs_core.js', 'gs_bridge.js', 'gs_ui.js']
_eng = put_engine()
names = {'ENG': _eng[0], 'ENGCSS': _eng[1], 'JS': put('app', 'js'), 'CSS': put('app', 'css'), 'TZX': put('tzx', 'js'), 'FEAT': put('features', 'js'), 'MAC': put('macro', 'js'), 'XCH': put('xchg', 'js'), 'PRES': put('present', 'js')}
# Soi fact + Kết nối Claude (patch90): mã engine GSFacts đọc thẳng ở gsfact/engine (một nguồn), cầu nối/hộp thoại ở src/page
def put_text(base, ext, text):
    h = hashlib.sha1(text.encode('utf8')).hexdigest()[:10]
    fn = f'{base}.{h}.{ext}'
    open(f'{A}/{fn}', 'w', encoding='utf8').write(text)
    return fn
FACT = os.path.normpath(f'{R}/../gsfact/engine')
for _f in ('gs-facts-engine.js', 'gs-facts-extract.js'):
    if not os.path.isfile(f'{FACT}/{_f}'): sys.exit(f'Thiếu {FACT}/{_f} (engine Soi fact). Giải nén đủ gsfact/ cùng m13/.')
_core = open(f'{FACT}/gs-facts-engine.js', encoding='utf8').read().rstrip('\n') + '\n;\n' + open(f'{FACT}/gs-facts-extract.js', encoding='utf8').read()
names.update({'FACTSCORE': put_text('gs-facts-core', 'js', _core),
              'FACTSJS': put_text('gs-facts', 'js', open(f'{SRC}/page/gs_facts.js', encoding='utf8').read()),
              'FACTSCSS': put_text('gs-facts', 'css', open(f'{SRC}/page/gs_facts.css', encoding='utf8').read()),
              'CLAUDEJS': put_text('gs-claude', 'js', open(f'{SRC}/page/gs_claude.js', encoding='utf8').read()),
              'CLAUDECSS': put_text('gs-claude', 'css', open(f'{SRC}/page/gs_claude.css', encoding='utf8').read())})
shutil.copy(f'{SRC}/math.js', f'{A}/math.js')
shutil.copy(f'{SRC}/refine.css', f'{A}/refine.css')
h = open(f'{SRC}/index.html', encoding='utf8').read()
for k, v in names.items():
    if h.count('{{%s}}' % k) != 1: sys.exit(f'index.html: thiếu chỗ {{{{{k}}}}}')
    h = h.replace('{{%s}}' % k, v)
open(f'{OUT}/index.html', 'w', encoding='utf8').write(h)
# vỏ bọc bổ sung (nếu có): src/overlay/* chép đè lên dist
ov = f'{SRC}/overlay'
if os.path.isdir(ov):
    shutil.copytree(ov, OUT, dirs_exist_ok=True, ignore=shutil.ignore_patterns('*.bak*'))
print('OK', ' '.join(f'{k}={v}' for k, v in names.items()))
