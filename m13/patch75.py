#!/usr/bin/env python3
# patch75: đưa engine "Thế hình đẹp" (v9.4 của người dùng) vào bản chính.
#  - chép mã engine vào m13/src/engine/ (không sửa app.js/features.js; engine tự bọc tikz2/draw/tzAutoUnit/wrapTikz/tzBuild/tzRender như bản v9.4)
#  - build.py gộp 6 tệp JS + CSS thành assets/gs-engine.<mã>.js/.css (placeholder {{ENG}}, {{ENGCSS}})
#  - index.html: CSS sau refine.css, JS sau cùng, đoạn nhận thư nhúng sớm (EARLY) trước mọi script
#  - _headers và thư viện nhúng (optimize / evaluate / lint)
#  - khác v9.4: hai tuỳ chọn tự đổi kết quả TikZ (engSize: engine chọn cỡ khi "Tự chọn"; engLab: engine đặt nhãn) mặc định TẮT,
#    để mã TikZ của người dùng không đổi khi họ chưa bật; nút Thế hình đẹp / Đánh giá hình vẫn dùng được ngay.
import ast, os, re, shutil
R = '/home/claude/gs/m13/'
E94 = '/home/claude/ext94/GS_Web_v9.4/engine/'
JS = ['place_labels.js', 'pose_opt.js', 'gs_metrics.js', 'gs_core.js', 'gs_bridge.js', 'gs_ui.js']
os.makedirs(R + 'src/engine', exist_ok=True)
for f in JS + ['gs_engine.css']:
    shutil.copyfile(E94 + f, R + 'src/engine/' + f)
for f in ('build.py', 'src/index.html', 'static/_headers', 'static/embed/geometry-studio-embed.js'):
    if not os.path.exists(R + f + '.bak-r75'): shutil.copyfile(R + f, R + f + '.bak-r75')
def rd(p): return open(R + p, encoding='utf-8').read()
def wr(p, t): open(R + p, 'w', encoding='utf-8').write(t)
def rep1(t, old, new, tag):
    c = t.count(old); assert c == 1, (tag, c); return t.replace(old, new)

# 1. mặc định tắt hai tuỳ chọn tự đổi TikZ + lời nhắc đúng khi tắt
g = rd('src/engine/gs_ui.js')
g = rep1(g, "if (TZ.engLab == null) TZ.engLab = 1;", "if (TZ.engLab == null) TZ.engLab = 0;", 'engLab')
g = rep1(g, "if (TZ.engSize == null) TZ.engSize = 1;", "if (TZ.engSize == null) TZ.engSize = 0;", 'engSize')
g = rep1(g, """} else parts.push('<span class="eng-mut">Chọn "Cỡ hình: Tự chọn" để engine quyết định cỡ.</span>');""",
         """} else parts.push(TZ.mode === 'auto' ? '<span class="eng-mut">Cỡ hình: web tự chọn như cũ. Bật “engine chọn khi Tự chọn” nếu muốn engine quyết định cỡ.</span>' : '<span class="eng-mut">Chọn "Cỡ hình: Tự chọn" rồi bật “engine chọn khi Tự chọn” để engine quyết định cỡ.</span>');""", 'stat')
open(R + 'src/engine/gs_ui.js', 'w', encoding='utf-8').write(g)

# 2. build.py: gộp engine
b = rd('build.py')
b = rep1(b, "names = {'JS': put('app', 'js'),", '''def put_engine():
    parts = []
    for n in ENG_JS:
        t = open(f'{SRC}/engine/{n}', encoding='utf8').read().rstrip()
        parts.append('/* ===== ' + n + ' ===== */\\n' + t + '\\n')
    js = '/* Geometry Studio — ENGINE "Thế hình đẹp" (gộp: ' + ', '.join(ENG_JS) + ') */\\n' + ';\\n'.join(parts)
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
names = {'ENG': _eng[0], 'ENGCSS': _eng[1], 'JS': put('app', 'js'),''', 'build')
wr('build.py', b)

# 3. index.html
ea = ast.parse(open(E94 + 'build_engine.py', encoding='utf-8').read())
EARLY = [ast.literal_eval(n.value) for n in ea.body if isinstance(n, ast.Assign) and n.targets[0].id == 'EARLY'][0]
h = rd('src/index.html')
h = rep1(h, '<link rel="stylesheet" href="assets/refine.css">', '<link rel="stylesheet" href="assets/refine.css">\n<link rel="stylesheet" href="assets/{{ENGCSS}}">', 'css')
h = rep1(h, '<script src="vendor/katex/katex.min.js" defer></script>', EARLY + '\n<script src="vendor/katex/katex.min.js" defer></script>', 'early')
h = rep1(h, '<script src="assets/{{PRES}}" defer></script>', '<script src="assets/{{PRES}}" defer></script>\n<script src="assets/{{ENG}}" defer></script>', 'js')
wr('src/index.html', h)

# 4. _headers
s = rd('static/_headers')
s = rep1(s, '/assets/present.*\n  Cache-Control: public, max-age=31536000, immutable\n', '/assets/present.*\n  Cache-Control: public, max-age=31536000, immutable\n/assets/gs-engine.*\n  Cache-Control: public, max-age=31536000, immutable\n', 'headers')
wr('static/_headers', s)

# 5. thư viện nhúng
e = rd('static/embed/geometry-studio-embed.js')
old = "getTikz: function (o) { return call('getTikz', { options: o }); },"
e = rep1(e, old, old + "\n      optimize: function (o) { return call('gs_optimize', { options: o }); },\n      evaluate: function () { return call('gs_evaluate'); },\n      lint: function () { return call('gs_lint'); },", 'embed')
wr('static/embed/geometry-studio-embed.js', e)
print('patch75 ok')
