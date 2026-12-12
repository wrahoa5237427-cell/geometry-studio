"""Chạy TẤT CẢ ví dụ trong help.js (EXAMPLES) trên web thật qua op draw_figure; đòi: ok, không lỗi lệnh, TikZ + ảnh có, lint không 'bad'.
   Ghi ảnh xem trước vào <out>/ex_<id>.png và TikZ vào <out>/ex_<id>.tex (để biên dịch XeLaTeX ở bước sau)."""
import sys, json, subprocess, base64, os
from e2e_lib import stack, op
WEB, OUT = sys.argv[1], sys.argv[2]
os.makedirs(OUT, exist_ok=True)
here = os.path.dirname(os.path.abspath(__file__))
ex = json.loads(subprocess.check_output(['node', os.path.join(here, 'dump_examples.mjs')]))
fails = []
with stack(WEB) as S:
    pg = S.newpage(preconnect=False)
    for e in ex:
        r = op(pg, 'draw_figure', e['call'])
        v = r.get('value') or {}
        ok = r['ok'] and v.get('ok') and v.get('tikz') and v.get('image')
        ev = v.get('evaluation') or {}
        verdict = ev.get('verdict')
        lint = [(q['level'], q['code'], q['message']) for q in (ev.get('lint') or [])]
        bad = [q for q in lint if q[0] == 'bad']
        print('%-16s ok=%s verdict=%s objs=%s ms=%s skipped=%s' % (e['id'], bool(ok), verdict, len(v.get('objects') or []), (v.get('optimize') or {}).get('ms'), (v.get('optimize') or {}).get('skipped')))
        for q in lint: print('      lint', q)
        if not ok: print('   ERR', r.get('error'), v.get('error'), v.get('hint')); fails.append(e['id'])
        elif bad: fails.append(e['id'] + ' (lint bad)')
        if v.get('hideErrors') or v.get('styleErrors'): print('   hide/style errors', v.get('hideErrors'), v.get('styleErrors')); fails.append(e['id'] + ' (hide/style)')
        if v.get('image'): open(os.path.join(OUT, 'ex_%s.png' % e['id']), 'wb').write(base64.b64decode(v['image']['data']))
        if v.get('tikz'): open(os.path.join(OUT, 'ex_%s.tex' % e['id']), 'w', encoding='utf-8').write(v['tikz'])
        if v.get('strokes') is not None: print('      strokes:', ', '.join('%s:%s' % (s['name'], s['kind']) for s in v['strokes']))
print('FAILS:', fails)
sys.exit(1 if fails else 0)
